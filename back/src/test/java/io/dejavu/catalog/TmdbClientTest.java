package io.dejavu.catalog;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import static io.dejavu.catalog.CatalogModels.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class TmdbClientTest {
    private static final Clock NOW = Clock.fixed(Instant.parse("2026-09-01T10:00:00Z"), ZoneOffset.UTC);

    @Test void escapedQueriesAndSuccessfulResponsesAreCached() {
        var builder = RestClient.builder();
        var mock = MockRestServiceServer.bindTo(builder).build();
        var client = new TmdbClient(builder, "fixture-token", NOW);
        mock.expect(request -> assertThat(request.getURI().getRawQuery()).contains("query=C%2B%2B%20%26", "language=fr-FR"))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer fixture-token"))
                .andRespond(withSuccess("{\"total_results\":2}", MediaType.APPLICATION_JSON));
        var input = Map.of("query", "C++ &");
        assertThat(client.get("/search/movie", "fr", input).path("total_results").asInt()).isEqualTo(2);
        assertThat(client.get("/search/movie", "fr", input).path("total_results").asInt()).isEqualTo(2);
        mock.verify();
    }

    @Test void rateLimitsPropagateWithoutLeakingOrRetryingUpstream() {
        var builder = RestClient.builder();
        var mock = MockRestServiceServer.bindTo(builder).build();
        var client = new TmdbClient(builder, "fixture-token", NOW);
        mock.expect(requestTo("https://api.themoviedb.org/3/movie/1?language=en-US"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).header(HttpHeaders.RETRY_AFTER, "55"));
        for (String endpoint : new String[]{"/movie/1", "/movie/2"}) {
            assertThatThrownBy(() -> client.get(endpoint, "en", Map.of())).isInstanceOfSatisfying(ResponseStatusException.class, error -> {
                assertThat(error.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
                assertThat(error.getHeaders().getFirst(HttpHeaders.RETRY_AFTER)).isEqualTo("55");
                assertThat(error.getReason()).isEqualTo("catalog_rate_limit");
                assertThat(error.getMessage()).doesNotContain("fixture-token");
            });
        }
        mock.verify();
    }

    @Test void watchOffersKeepSelectedDirectProvidersAcrossAllFrenchOfferTypes() {
        var builder = RestClient.builder();
        var mock = MockRestServiceServer.bindTo(builder).build();
        var catalog = new CatalogService(new TmdbClient(builder, "fixture-token", NOW), 100);
        mock.expect(requestTo("https://api.themoviedb.org/3/tv/42/season/1/watch/providers?language=fr-FR"))
                .andRespond(withSuccess("""
                        {"results":{
                          "US":{"free":[{"provider_id":192,"provider_name":"YouTube"}]},
                          "FR":{"link":"https://www.themoviedb.org/tv/42/watch?locale=FR",
                                "free":[{"provider_id":234,"provider_name":"Arte","logo_path":"/test.png"},
                                        {"provider_id":9001,"provider_name":"france.tv"},
                                        {"provider_id":2285,"provider_name":"JustWatch TV Free"}],
                                "ads":[{"provider_id":234,"provider_name":"Arte"},
                                       {"provider_id":147,"provider_name":"M6+"},
                                       {"provider_id":538,"provider_name":"Plex"}],
                                "flatrate":[{"provider_id":119,"provider_name":"Amazon Prime Video"},
                                            {"provider_id":2100,"provider_name":"Amazon Prime Video with Ads"},
                                            {"provider_id":1899,"provider_name":"HBO Max"},
                                            {"provider_id":9002,"provider_name":"Ciné+ OCS"},
                                            {"provider_id":1825,"provider_name":"HBO Max Amazon Channel"},
                                            {"provider_id":2358,"provider_name":"Lionsgate+ Amazon Channel"},
                                            {"provider_id":685,"provider_name":"Cine+ OCS Amazon Channel"},
                                            {"provider_id":2535,"provider_name":"France TV Amazon Channel"}],
                                "rent":[{"provider_id":2,"provider_name":"Apple TV Store"},
                                        {"provider_id":58,"provider_name":"Canal VOD"},
                                        {"provider_id":2286,"provider_name":"VIVA by videofutur"},
                                        {"provider_id":2307,"provider_name":"Premiere Max"}],
                                "buy":[{"provider_id":10,"provider_name":"Amazon Video"},
                                       {"provider_id":2601,"provider_name":"Pathé Home"},
                                       {"provider_id":61,"provider_name":"Orange VOD"}]}}}
                        """, MediaType.APPLICATION_JSON));
        mock.expect(requestTo("https://api.themoviedb.org/3/movie/42/watch/providers?language=fr-FR"))
                .andRespond(withSuccess("""
                        {"results":{"US":{"free":[{"provider_id":192,"provider_name":"YouTube"}]},
                          "FR":{"flatrate":[{"provider_id":1825,"provider_name":"HBO Max Amazon Channel"}]}}}
                        """, MediaType.APPLICATION_JSON));

        var season = catalog.watchOffers(Kind.TV, 42, 1);
        assertThat(season.link()).isEqualTo("https://www.themoviedb.org/tv/42/watch?locale=FR");
        assertThat(season.free()).containsExactly(new WatchProvider(234, "Arte", "/test.png"), new WatchProvider(9001, "france.tv", null));
        assertThat(season.ads()).extracting(WatchProvider::id).containsExactly(147);
        assertThat(season.subscription()).extracting(WatchProvider::id).containsExactly(119, 1899, 9002);
        assertThat(season.rent()).extracting(WatchProvider::id).containsExactly(2, 58);
        assertThat(season.buy()).extracting(WatchProvider::id).containsExactly(10, 2601);
        assertThat(catalog.freeWatchOffers(Kind.TV, 42, 1)).isEqualTo(new FreeWatchOffers(season.link(), season.free(), season.ads()));
        var missing = catalog.watchOffers(Kind.MOVIE, 42, null);
        assertThat(missing.link()).isNull();
        assertThat(missing.free()).isEmpty();
        assertThat(missing.ads()).isEmpty();
        assertThat(missing.subscription()).isEmpty();
        assertThat(missing.rent()).isEmpty();
        assertThat(missing.buy()).isEmpty();
        mock.verify();
    }

    @Test void subscriptionVariantsUseOneProviderPerService() throws Exception {
        var json = new ObjectMapper();
        var offers = TmdbMapper.watchOffers(json.readTree("""
                {"flatrate":[{"provider_id":1796,"provider_name":"Netflix Standard with Ads"},
                             {"provider_id":2100,"provider_name":"Amazon Prime Video with Ads"},
                             {"provider_id":2303,"provider_name":"Paramount Plus Premium"},
                             {"provider_id":8,"provider_name":"Netflix","logo_path":"/netflix.png"},
                             {"provider_id":531,"provider_name":"Paramount Plus"},
                             {"provider_id":2304,"provider_name":"Paramount Plus Basic with Ads"},
                             {"provider_id":2616,"provider_name":"Paramount Plus Essential"}],
                 "rent":[{"provider_id":10,"provider_name":"Amazon Video"}]}
                """));
        assertThat(offers.subscription()).containsExactly(
                new WatchProvider(8, "Netflix", "/netflix.png"),
                new WatchProvider(2100, "Amazon Prime Video with Ads", null),
                new WatchProvider(531, "Paramount Plus", null));
        assertThat(offers.rent()).extracting(WatchProvider::id).containsExactly(10);

        var variantsOnly = TmdbMapper.watchOffers(json.readTree("""
                {"flatrate":[{"provider_id":2304,"provider_name":"Paramount Plus Basic with Ads"},
                             {"provider_id":2303,"provider_name":"Paramount Plus Premium"}]}
                """));
        assertThat(variantsOnly.subscription()).extracting(WatchProvider::id).containsExactly(2304);
    }
}
