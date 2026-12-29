package io.dejavu.catalog;

import io.dejavu.common.ApiErrors;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.List;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import static io.dejavu.catalog.CatalogModels.*;

@Validated
@RestController
@RequestMapping("/api/v1/catalog")
class CatalogController {
    private static final String LANG = "fr|en";
    private static final String TYPE = "movie|serie|anime";
    private static final String ALL = TYPE + "|all";
    private static final Set<String> SORTS = Set.of("popularity.desc", "vote_average.desc", "vote_count.desc",
            "primary_release_date.desc", "primary_release_date.asc", "first_air_date.desc", "first_air_date.asc");
    private final CatalogService catalog;

    CatalogController(CatalogService catalog) { this.catalog = catalog; }

    @GetMapping("/search")
    Page<Media> search(@RequestParam @NotBlank @Size(max = 200) String q,
            @RequestParam(defaultValue = "all") @Pattern(regexp = ALL) String type,
            @RequestParam(defaultValue = "1") @Min(1) @Max(500) int page,
            @RequestParam(defaultValue = "fr") @Pattern(regexp = LANG) String language) {
        return catalog.search(q.strip(), type, page, language);
    }

    @GetMapping("/trending")
    Page<Media> trending(@RequestParam(defaultValue = "all") @Pattern(regexp = ALL) String type,
            @RequestParam(defaultValue = "week") @Pattern(regexp = "day|week") String window,
            @RequestParam(defaultValue = "1") @Min(1) @Max(500) int page,
            @RequestParam(defaultValue = "fr") @Pattern(regexp = LANG) String language) {
        return catalog.trending(type, window, page, language);
    }

    @GetMapping("/{list:popular|top-rated|now-playing|on-air|airing-today}")
    Page<Media> curated(@PathVariable String list, @RequestParam @Pattern(regexp = TYPE) String type,
            @RequestParam(defaultValue = "1") @Min(1) @Max(500) int page,
            @RequestParam(defaultValue = "fr") @Pattern(regexp = LANG) String language) {
        return catalog.curated("on-air".equals(list) ? "on_the_air" : list.replace('-', '_'), type, page, language);
    }

    @GetMapping("/{list:releases|upcoming}")
    Page<Media> releases(@PathVariable String list, @RequestParam @Pattern(regexp = TYPE) String type,
            @RequestParam(defaultValue = "30") @Min(1) @Max(365) int days,
            @RequestParam(defaultValue = "1") @Min(1) @Max(500) int page,
            @RequestParam(defaultValue = "fr") @Pattern(regexp = LANG) String language) {
        return catalog.releases(type, days, page, language, "upcoming".equals(list));
    }

    @GetMapping("/discover")
    Page<Media> discover(@RequestParam @Pattern(regexp = TYPE) String type,
            @RequestParam(defaultValue = "1") @Min(1) @Max(500) int page,
            @RequestParam(defaultValue = "fr") @Pattern(regexp = LANG) String language,
            @RequestParam Map<String, String> fields) {
        var filters = new TreeMap<String, String>();
        fields.forEach((key, value) -> {
            if (Set.of("type", "page", "language").contains(key)) return;
            var valid = switch (key) {
                case "sort_by" -> SORTS.contains(value) && ("movie".equals(type)
                        ? !value.startsWith("first_air_date") : !value.startsWith("primary_release_date"));
                case "with_origin_country" -> value.matches("[A-Z]{2}");
                case "with_original_language" -> value.matches("[a-z]{2}");
                case "with_genres" -> value.matches("[0-9]{1,6}(,[0-9]{1,6}){0,30}");
                case "vote_average.gte" -> value.matches("(?:[0-9](?:\\.[0-9])?|10(?:\\.0)?)");
                case "vote_count.gte" -> value.matches("[0-9]{1,8}");
                case "with_status" -> !"movie".equals(type) && value.matches("[0-5]");
                case "primary_release_date.gte", "primary_release_date.lte" -> "movie".equals(type) && validDate(value);
                case "first_air_date.gte", "first_air_date.lte", "air_date.gte", "air_date.lte" ->
                        !"movie".equals(type) && validDate(value);
                default -> false;
            };
            if (!valid) throw ApiErrors.bad("invalid_filter");
            filters.put(key, value);
        });
        return catalog.discover(type, page, language, filters);
    }

    private boolean validDate(String date) {
        if (!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) return false;
        try {
            LocalDate.parse(date);
            return true;
        } catch (DateTimeParseException error) {
            return false;
        }
    }

    @GetMapping("/genres")
    List<Genre> genres(@RequestParam @Pattern(regexp = TYPE) String type,
                       @RequestParam(defaultValue = "fr") @Pattern(regexp = LANG) String language) {
        return catalog.genres(type, language);
    }

    @GetMapping("/options")
    Options options(@RequestParam(defaultValue = "fr") @Pattern(regexp = LANG) String language) {
        return catalog.options(language);
    }

    @GetMapping("/{kind:movie|tv}/{id}")
    Details details(@PathVariable String kind, @PathVariable @Positive int id,
                    @RequestParam(defaultValue = "fr") @Pattern(regexp = LANG) String language) {
        return catalog.details("movie".equals(kind) ? Kind.MOVIE : Kind.TV, id, language);
    }

    @GetMapping("/{kind:movie|tv}/{id}/free-watch-offers")
    FreeWatchOffers freeWatchOffers(@PathVariable String kind, @PathVariable @Positive int id) {
        return catalog.freeWatchOffers("movie".equals(kind) ? Kind.MOVIE : Kind.TV, id, null);
    }

    @GetMapping("/{kind:movie|tv}/{id}/watch-offers")
    WatchOffers watchOffers(@PathVariable String kind, @PathVariable @Positive int id) {
        return catalog.watchOffers("movie".equals(kind) ? Kind.MOVIE : Kind.TV, id, null);
    }

    @GetMapping("/tv/{id}/seasons/{season}")
    Season season(@PathVariable @Positive int id, @PathVariable @Min(0) @Max(10000) int season,
                  @RequestParam(defaultValue = "fr") @Pattern(regexp = LANG) String language) {
        return catalog.season(id, season, language);
    }

    @GetMapping("/tv/{id}/seasons/{season}/free-watch-offers")
    FreeWatchOffers freeSeasonWatchOffers(@PathVariable @Positive int id, @PathVariable @Min(0) @Max(10000) int season) {
        return catalog.freeWatchOffers(Kind.TV, id, season);
    }

    @GetMapping("/tv/{id}/seasons/{season}/watch-offers")
    WatchOffers seasonWatchOffers(@PathVariable @Positive int id, @PathVariable @Min(0) @Max(10000) int season) {
        return catalog.watchOffers(Kind.TV, id, season);
    }

    @GetMapping("/collections/{id}")
    CollectionResult collection(@PathVariable @Positive int id,
                                @RequestParam(defaultValue = "fr") @Pattern(regexp = LANG) String language) {
        return catalog.collection(id, language);
    }
}
