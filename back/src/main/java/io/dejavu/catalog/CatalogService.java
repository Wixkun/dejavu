package io.dejavu.catalog;

import com.fasterxml.jackson.databind.JsonNode;
import io.dejavu.common.ApiErrors;
import java.time.LocalDate;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import static io.dejavu.catalog.CatalogModels.*;

@Service
public class CatalogService {
    private final TmdbClient tmdb;
    private final int animeMinVotes;

    CatalogService(TmdbClient tmdb, @Value("${TMDB_ANIME_MIN_VOTES:100}") int animeMinVotes) {
        this.tmdb = tmdb;
        this.animeMinVotes = Math.max(1, animeMinVotes);
    }

    public static String path(Kind kind) { return kind == Kind.MOVIE ? "movie" : "tv"; }

    public Details details(Kind kind, int id, String language) {
        return Optional.ofNullable(TmdbMapper.details(tmdb.get("/" + path(kind) + "/" + id, language,
                Map.of("append_to_response", "credits,videos,similar,recommendations")), kind)).orElseThrow(ApiErrors::missing);
    }

    public Season season(int id, int number, String language) {
        return TmdbMapper.season(tmdb.get("/tv/" + id + "/season/" + number, language, Map.of()));
    }

    public Titles titles(Kind kind, int id, String language) {
        return TmdbMapper.titles(tmdb.get("/" + path(kind) + "/" + id, language, Map.of()), kind);
    }

    public FreeWatchOffers freeWatchOffers(Kind kind, int id, Integer season) {
        var offers = watchOffers(kind, id, season);
        return new FreeWatchOffers(offers.link(), offers.free(), offers.ads());
    }

    public WatchOffers watchOffers(Kind kind, int id, Integer season) {
        var base = "/" + path(kind) + "/" + id;
        if (season != null) base += "/season/" + season;
        var data = tmdb.get(base + "/watch/providers", "fr", Map.of());
        return TmdbMapper.watchOffers(data.path("results").path("FR"));
    }

    public List<Genre> genres(String type, String language) {
        return TmdbMapper.array(tmdb.get("/genre/" + path(kind(type)) + "/list", language, Map.of()).path("genres"), TmdbMapper::genre);
    }

    public CollectionResult collection(int id, String language) {
        var data = tmdb.get("/collection/" + id, language, Map.of());
        return new CollectionResult(data.path("name").asText(),
                TmdbMapper.array(data.path("parts"), item -> TmdbMapper.media(item, Kind.MOVIE)));
    }

    public Options options(String language) {
        var languages = tmdb.get("/configuration/languages", language, Map.of());
        var countries = tmdb.get("/configuration/countries", language, Map.of());
        return new Options(TmdbMapper.array(languages, item -> new Option(item.path("iso_639_1").asText(), item.path("english_name").asText()))
                .stream().filter(item -> !"xx".equals(item.code())).toList(),
                TmdbMapper.array(countries, item -> new Option(item.path("iso_3166_1").asText(), item.path("english_name").asText())));
    }

    public Page<Media> search(String query, String type, int page, String language) {
        var endpoint = "all".equals(type) ? "multi" : path(kind(type));
        return listing("/search/" + endpoint, type, page, language, Map.of("query", query, "include_adult", "false"), false, false);
    }

    public Page<Media> trending(String type, String window, int page, String language) {
        var endpoint = "all".equals(type) ? "all" : path(kind(type));
        return listing("/trending/" + endpoint + "/" + window, type, page, language, Map.of(), false, false);
    }

    public Page<Media> curated(String name, String type, int page, String language) {
        if ("popular".equals(name) && "anime".equals(type)) return discover(type, page, language, Map.of("sort_by", "popularity.desc"));
        if ("top_rated".equals(name) && "anime".equals(type)) {
            return discover(type, page, language, Map.of("sort_by", "vote_average.desc", "vote_count.gte", String.valueOf(animeMinVotes)));
        }
        var movie = kind(type) == Kind.MOVIE;
        if ((Set.of("now_playing", "upcoming").contains(name) && !movie)
                || (Set.of("on_the_air", "airing_today").contains(name) && movie)) throw ApiErrors.bad("invalid_category");
        var region = movie ? Map.of("region", "fr".equals(language) ? "FR" : "US") : Map.<String, String>of();
        return listing("/" + path(kind(type)) + "/" + name, type, page, language, region, false, "upcoming".equals(name));
    }

    public Page<Media> discover(String type, int page, String language, Map<String, String> filters) {
        var query = new TreeMap<>(filters);
        query.put("include_adult", "false");
        var anime = "anime".equals(type);
        if (anime) {
            query.put("with_origin_country", "JP");
            var genres = new LinkedHashSet<>(List.of(query.getOrDefault("with_genres", "16").split(",")));
            genres.add("16");
            query.put("with_genres", String.join(",", genres));
        }
        return listing("/discover/" + path(kind(type)), type, page, language, query, anime, false);
    }

    public Page<Media> releases(String type, int days, int page, String language, boolean upcoming) {
        if (upcoming && "movie".equals(type)) return curated("upcoming", type, page, language);
        var start = LocalDate.now().plusDays(upcoming ? 1 : 1 - days);
        var end = LocalDate.now().plusDays(upcoming ? 365 : 0);
        var field = "movie".equals(type) ? "primary_release_date" : "first_air_date";
        return discover(type, page, language, Map.of(field + ".gte", start.toString(), field + ".lte", end.toString(),
                "sort_by", field + (upcoming ? ".asc" : ".desc")));
    }

    private Page<Media> listing(String path, String type, int page, String language, Map<String, String> filters,
                                boolean serverClassified, boolean futureOnly) {
        var params = new TreeMap<>(filters);
        params.put("page", String.valueOf(page));
        var data = tmdb.get(path, language, params);
        var raw = data.path("results");
        var mixed = "all".equals(type);
        List<Media> items = mixed ? TmdbMapper.array(raw, TmdbMapper::mixed)
                : TmdbMapper.array(raw, item -> TmdbMapper.media(item, kind(type))).stream()
                  .filter(item -> type.equals(item.mediaType())).toList();
        if (futureOnly) {
            var today = LocalDate.now();
            items = items.stream().filter(item -> item.releaseDate() == null || !item.releaseDate().isBefore(today)).toList();
        }
        var partial = mixed || futureOnly || (!serverClassified && !"movie".equals(type)) || items.size() != raw.size();
        var count = data.path("total_results");
        return new Page<>(items, data.path("page").asInt(page), Math.min(500, data.path("total_pages").asInt()),
                partial || !count.isNumber() ? null : count.intValue(), partial);
    }

    private Kind kind(String category) { return "movie".equals(category) ? Kind.MOVIE : Kind.TV; }
}
