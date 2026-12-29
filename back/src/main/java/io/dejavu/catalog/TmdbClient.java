package io.dejavu.catalog;

import com.fasterxml.jackson.databind.JsonNode;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.*;
import org.springframework.web.server.ResponseStatusException;

@Component
class TmdbClient {
    private record Request(String path, Map<String, String> fields) {}

    private final RestClient rest;
    private final boolean configured;
    private final Clock clock;
    private final AtomicLong retryAt = new AtomicLong();
    private final Cache<Request, JsonNode> cache = Caffeine.newBuilder()
            .maximumSize(600).expireAfterWrite(Duration.ofMinutes(10)).build();

    @Autowired
    TmdbClient(RestClient.Builder builder, @Value("${dejavu.tmdb-token}") String token) {
        this(builder.requestFactory(requestFactory()), token, Clock.systemUTC());
    }

    private static JdkClientHttpRequestFactory requestFactory() {
        var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(8));
        return factory;
    }

    TmdbClient(RestClient.Builder builder, String token, Clock clock) {
        configured = !token.isBlank();
        this.clock = clock;
        rest = builder.baseUrl("https://api.themoviedb.org/3")
                .defaultHeaders(headers -> {
                    headers.setAccept(java.util.List.of(MediaType.APPLICATION_JSON));
                    if (configured) headers.setBearerAuth(token.strip());
                }).build();
    }

    JsonNode get(String path, String language, Map<String, String> params) {
        if (!configured) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "catalog_unconfigured");
        var fields = new TreeMap<>(params);
        fields.put("language", "fr".equals(language) ? "fr-FR" : "en-US");
        return cache.get(new Request(path, Map.copyOf(fields)), this::fetch);
    }

    private JsonNode fetch(Request request) {
        var remaining = retryAt.get() - clock.millis();
        if (remaining > 0) throw new RateLimited((remaining + 999) / 1000);
        try {
            var body = rest.get().uri(builder -> {
                builder.path(request.path());
                request.fields().forEach((key, value) -> builder.queryParam(key, "{" + key + "}"));
                return builder.build(request.fields());
            }).retrieve().body(JsonNode.class);
            if (body != null) return body;
        } catch (RestClientResponseException failure) {
            var status = failure.getStatusCode().value();
            if (status == 404) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "not_found");
            if (status == 429) {
                var headers = failure.getResponseHeaders();
                var delay = retrySeconds(headers == null ? null : headers.getFirst(HttpHeaders.RETRY_AFTER));
                retryAt.accumulateAndGet(clock.millis() + delay * 1000, Math::max);
                throw new RateLimited(delay);
            }
        } catch (RestClientException failure) {
            // Authentication and upstream failures are returned without upstream headers or request details.
        }
        throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "catalog_unavailable");
    }

    private long retrySeconds(String raw) {
        if (raw == null) return 15;
        if (raw.matches("[0-9]{1,6}")) return Math.max(1, Long.parseLong(raw));
        try {
            long seconds = ZonedDateTime.parse(raw, DateTimeFormatter.RFC_1123_DATE_TIME).toEpochSecond() - clock.instant().getEpochSecond();
            return Math.max(1, Math.min(86_400, seconds));
        } catch (DateTimeParseException ignored) {
            return 15;
        }
    }

    private static class RateLimited extends ResponseStatusException {
        private final HttpHeaders headers = new HttpHeaders();

        RateLimited(long delay) {
            super(HttpStatus.TOO_MANY_REQUESTS, "catalog_rate_limit");
            headers.set(HttpHeaders.RETRY_AFTER, String.valueOf(delay));
        }

        @Override public HttpHeaders getHeaders() { return HttpHeaders.readOnlyHttpHeaders(headers); }
    }
}
