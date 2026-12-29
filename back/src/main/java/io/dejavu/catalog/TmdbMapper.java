package io.dejavu.catalog;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.net.URI;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;
import static io.dejavu.catalog.CatalogModels.*;

final class TmdbMapper {
    private static final Set<Integer> FRENCH_WATCH_PROVIDERS = Set.of(
            8, 1796,                  // Netflix
            10, 119, 2100,            // Amazon Video and Prime Video
            337,                      // Disney+
            58, 345, 381,             // CANAL VOD, CANAL+ Séries, CANAL+
            1899,                     // HBO Max
            2, 350,                   // Apple TV Store and Apple TV
            531, 2303, 2304, 2616,    // Paramount+
            11, 389, 283, 1967,       // MUBI, Sooner, Crunchyroll, Molotov TV
            35, 344, 2601,            // Rakuten TV, Rakuten Viki, Pathé Home
            1754, 147,                // TF1+, M6+
            234, 2671,                // Arte and ARTE VOD
            188, 192, 235             // YouTube Premium, YouTube, YouTube Free
    );
    // The French provider directory currently lists only the marketplace channels for these brands.
    private static final Set<String> DIRECT_PROVIDER_NAMES = Set.of(
            "france.tv", "france tv", "francetv", "ocs", "ocs go", "ciné+ ocs", "cine+ ocs"
    );
    private static final Map<Integer, Integer> SUBSCRIPTION_BASE_PROVIDERS = Map.of(
            1796, 8,                       // Netflix Standard with Ads
            2100, 119,                     // Amazon Prime Video with Ads
            2303, 531, 2304, 531, 2616, 531 // Paramount+ Premium, Basic with Ads, Essential
    );

    private TmdbMapper() {}

    static <T> List<T> array(JsonNode node, Function<JsonNode, T> map) {
        if (!node.isArray()) return List.of();
        return StreamSupport.stream(node.spliterator(), false).map(map).filter(Objects::nonNull).toList();
    }

    private static String text(JsonNode node, String key) {
        return node.path(key).asText("");
    }

    private static String nullableText(JsonNode node, String key) {
        var value = text(node, key);
        return value.isBlank() ? null : value;
    }

    private static Integer number(JsonNode node, String key) {
        var value = node.path(key);
        return value.isIntegralNumber() && value.canConvertToInt() ? value.intValue() : null;
    }

    private static Integer positive(JsonNode node, String key) {
        var value = number(node, key);
        return value != null && value > 0 ? value : null;
    }

    private static LocalDate date(JsonNode node, String key) {
        try {
            var raw = nullableText(node, key);
            return raw == null ? null : LocalDate.parse(raw);
        } catch (DateTimeParseException error) {
            return null;
        }
    }

    private static BigDecimal rating(JsonNode node) {
        var value = node.path("vote_average");
        return value.isNumber() && value.decimalValue().signum() > 0 ? value.decimalValue() : null;
    }

    static Media media(JsonNode node, Kind kind) {
        if (!node.hasNonNull("id") || node.path("adult").asBoolean()) return null;
        boolean movie = kind == Kind.MOVIE;
        var genreIds = node.has("genre_ids") ? array(node.path("genre_ids"), JsonNode::asInt)
                : array(node.path("genres"), item -> item.path("id").asInt());
        var countries = array(node.path("origin_country"), JsonNode::asText);
        var type = movie ? "movie" : genreIds.contains(16) && countries.contains("JP") ? "anime" : "serie";
        var average = rating(node);
        return new Media(node.path("id").asInt(), type, text(node, movie ? "title" : "name"),
                text(node, movie ? "original_title" : "original_name"), nullableText(node, "poster_path"),
                nullableText(node, "backdrop_path"), date(node, movie ? "release_date" : "first_air_date"),
                average == null ? BigDecimal.ZERO : average, node.path("vote_count").asInt(), text(node, "overview"), genreIds);
    }

    static Media mixed(JsonNode node) {
        return switch (text(node, "media_type")) {
            case "movie" -> media(node, Kind.MOVIE);
            case "tv" -> media(node, Kind.TV);
            default -> null;
        };
    }

    static Genre genre(JsonNode node) {
        return new Genre(node.path("id").asInt(), text(node, "name"));
    }

    static Titles titles(JsonNode node, Kind kind) {
        var seasons = new HashMap<Integer, String>();
        for (var season : node.path("seasons")) {
            var number = number(season, "season_number");
            var title = nullableText(season, "name");
            if (number != null && title != null) seasons.put(number, title);
        }
        return new Titles(nullableText(node, kind == Kind.MOVIE ? "title" : "name"), seasons);
    }

    static WatchOffers watchOffers(JsonNode region) {
        var free = array(region.path("free"), TmdbMapper::watchProvider);
        var freeIds = free.stream().map(WatchProvider::id).collect(Collectors.toSet());
        var ads = array(region.path("ads"), TmdbMapper::watchProvider).stream()
                .filter(provider -> !freeIds.contains(provider.id())).toList();
        var link = webUrl(region, "link");
        if (link != null) {
            var uri = URI.create(link);
            if (!"https".equals(uri.getScheme()) || !"www.themoviedb.org".equalsIgnoreCase(uri.getHost())) link = null;
        }
        return new WatchOffers(link, free, ads, subscriptionProviders(region.path("flatrate")),
                array(region.path("rent"), TmdbMapper::watchProvider), array(region.path("buy"), TmdbMapper::watchProvider));
    }

    private static List<WatchProvider> subscriptionProviders(JsonNode subscriptions) {
        var preferred = new LinkedHashMap<Integer, WatchProvider>();
        for (var provider : array(subscriptions, TmdbMapper::watchProvider)) {
            var baseId = SUBSCRIPTION_BASE_PROVIDERS.getOrDefault(provider.id(), provider.id());
            preferred.merge(baseId, provider, (existing, candidate) -> candidate.id() == baseId ? candidate : existing);
        }
        return List.copyOf(preferred.values());
    }

    private static WatchProvider watchProvider(JsonNode node) {
        var id = positive(node, "provider_id");
        var name = nullableText(node, "provider_name");
        if (id == null || name == null) return null;
        if (!FRENCH_WATCH_PROVIDERS.contains(id) && !DIRECT_PROVIDER_NAMES.contains(name.strip().toLowerCase(Locale.ROOT))) return null;
        return new WatchProvider(id, name, nullableText(node, "logo_path"));
    }

    private static SeasonSummary seasonSummary(JsonNode node) {
        return new SeasonSummary(positive(node, "id"), node.path("season_number").asInt(), text(node, "name"),
                nullableText(node, "poster_path"), date(node, "air_date"), text(node, "overview"),
                number(node, "episode_count"), rating(node));
    }

    private static Broadcast broadcast(JsonNode node) {
        return node.hasNonNull("season_number") ? new Broadcast(node.path("season_number").asInt(),
                node.path("episode_number").asInt(), text(node, "episode_type"), date(node, "air_date")) : null;
    }

    static Season season(JsonNode node) {
        var summary = seasonSummary(node);
        var episodes = array(node.path("episodes"), item -> new Episode(item.path("id").asInt(),
                item.path("episode_number").asInt(), text(item, "name"), nullableText(item, "still_path"),
                date(item, "air_date"), positive(item, "runtime"), text(item, "overview"),
                item.path("vote_count").asInt() > 0 ? rating(item) : null));
        return new Season(summary.tmdbSeasonId(), summary.number(), summary.title(), summary.posterPath(),
                summary.airDate(), summary.overview(), summary.rating(), episodes);
    }

    static Details details(JsonNode node, Kind kind) {
        var media = media(node, kind);
        if (media == null) return null;
        var credits = node.path("credits");
        var collection = node.path("belongs_to_collection");
        var collectionId = positive(collection, "id");
        var creators = kind == Kind.MOVIE
                ? array(credits.path("crew"), item -> "Director".equals(text(item, "job")) ? text(item, "name") : null)
                : array(node.path("created_by"), item -> text(item, "name"));
        var cast = array(credits.path("cast"), item -> new Person(item.path("id").asInt(),
                text(item, "name"), text(item, "character"), nullableText(item, "profile_path")));
        return new Details(media, array(node.path("genres"), TmdbMapper::genre), text(node, "status"),
                text(node, "original_language"), positive(node, "runtime"), number(node, "number_of_episodes"),
                number(node, "number_of_seasons"), array(node.path("seasons"), TmdbMapper::seasonSummary),
                array(node.path("production_countries"), item -> text(item, "iso_3166_1")),
                array(node.path("production_companies"), item -> text(item, "name")), creators.stream().distinct().toList(),
                cast.stream().limit(12).toList(), trailer(node), webUrl(node, "homepage"),
                array(node.path("similar").path("results"), item -> media(item, kind)),
                array(node.path("recommendations").path("results"), item -> media(item, kind)),
                collectionId == null ? null : new CollectionRef(collectionId, text(collection, "name")),
                broadcast(node.path("last_episode_to_air")), broadcast(node.path("next_episode_to_air")));
    }

    private static String trailer(JsonNode node) {
        var videos = array(node.path("videos").path("results"), video ->
                "YouTube".equals(text(video, "site")) && "Trailer".equals(text(video, "type"))
                        && text(video, "key").matches("[A-Za-z0-9_-]{11}") ? video : null);
        return videos.stream().filter(video -> video.path("official").asBoolean()).findFirst()
                .or(() -> videos.stream().findFirst())
                .map(video -> "https://www.youtube.com/watch?v=" + text(video, "key")).orElse(null);
    }

    private static String webUrl(JsonNode node, String field) {
        try {
            var uri = URI.create(text(node, field));
            if (uri.getHost() != null && uri.getUserInfo() == null
                    && ("http".equals(uri.getScheme()) || "https".equals(uri.getScheme()))) return uri.toString();
        } catch (IllegalArgumentException ignored) {
            // Ignore malformed URLs.
        }
        return null;
    }
}
