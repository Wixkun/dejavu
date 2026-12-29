package io.dejavu.library;

import io.dejavu.auth.AccountService;
import io.dejavu.catalog.CatalogModels.Category;
import io.dejavu.catalog.CatalogModels.Kind;
import io.dejavu.catalog.CatalogModels.Media;
import io.dejavu.common.ApiErrors;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.security.Principal;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import static io.dejavu.library.LibraryModels.*;

@Validated
@RestController
@RequestMapping("/api/v1/community")
class CommunityController {
    record References(@NotEmpty @Size(max = 100) List<@NotNull @Valid Ref> references) {}
    record Ratings(Ref reference, Score community, BigDecimal personalRating, Status personalStatus, Long mediaId) {}
    record Ranked(long id, Media media, Score community) {}
    record Ranking(List<Ranked> results, int page, long totalResults, int totalPages) {}

    private final JdbcClient db;
    private final AccountService accounts;
    private final LibraryRead library;

    CommunityController(JdbcClient db, AccountService accounts, LibraryRead library) {
        this.db = db;
        this.accounts = accounts;
        this.library = library;
    }

    @PostMapping("/ratings/batch")
    List<Ratings> batch(Principal principal, @Valid @RequestBody References request) {
        var refs = request.references().stream().distinct().toList();
        if (refs.stream().anyMatch(ref -> ref.tmdbType() == Kind.MOVIE && ref.seasonNumber() != null)) throw ApiErrors.bad("invalid_category");
        var keys = refs.stream().map(CommunityController::key).collect(Collectors.toSet());
        var scores = db.sql("""
                SELECT (m.tmdb_type || ':' || m.tmdb_id) key, avg(um.rating) average,count(um.rating) votes
                FROM media m JOIN user_media um ON um.media_id=m.id AND um.rating IS NOT NULL
                WHERE (m.tmdb_type || ':' || m.tmdb_id) IN (:keys)
                GROUP BY m.tmdb_type,m.tmdb_id
                UNION ALL
                SELECT (m.tmdb_type || ':' || m.tmdb_id || ':' || s.season_number) key, avg(us.rating),count(us.rating)
                FROM media m JOIN season s ON s.media_id=m.id JOIN user_season us ON us.season_id=s.id AND us.rating IS NOT NULL
                WHERE (m.tmdb_type || ':' || m.tmdb_id || ':' || s.season_number) IN (:keys)
                GROUP BY m.tmdb_type,m.tmdb_id,s.season_number
                """).param("keys", keys).query((rs, row) -> Map.entry(rs.getString("key"), LibraryRead.score(rs)))
                .list().stream().collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
        var entries = principal == null ? Map.<String, Entry>of() : library.matching(accounts.id(principal.getName()),
                refs.stream().map(CommunityController::parentKey).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(entry -> entry.media().kind().name() + ":" + entry.media().id(), entry -> entry));
        return refs.stream().map(ref -> {
            var entry = entries.get(parentKey(ref));
            var community = scores.getOrDefault(key(ref), Score.EMPTY);
            if (entry == null) return new Ratings(ref, community, null, null, null);
            if (ref.seasonNumber() == null) return new Ratings(ref, community, entry.rating(), entry.status(), entry.id());
            var season = entry.seasons().stream().filter(item -> item.number() == ref.seasonNumber()).findFirst().orElse(null);
            return new Ratings(ref, community, season == null ? null : season.rating(), season == null ? null : season.status(), entry.id());
        }).toList();
    }

    @GetMapping("/top-rated")
    Ranking top(@RequestParam(defaultValue = "MOVIE") Category type, @RequestParam(defaultValue = "1") @Min(1) @Max(100) int minVotes,
                @RequestParam(defaultValue = "1") @Min(1) @Max(500) int page) {
        var filters = """
                FROM user_media um JOIN media m ON m.id=um.media_id
                WHERE m.media_type=:type AND um.rating IS NOT NULL GROUP BY m.id HAVING count(um.rating)>=:minimum
                """;
        var total = db.sql("SELECT count(*) FROM (SELECT m.id " + filters + ") ranked")
                .param("type", type.name()).param("minimum", minVotes).query(Long.class).single();
        var rows = db.sql("SELECT m.*,avg(um.rating) average,count(um.rating) votes " + filters
                + " ORDER BY average DESC,votes DESC,m.id ASC LIMIT 20 OFFSET :offset")
                .param("type", type.name()).param("minimum", minVotes).param("offset", (page - 1) * 20)
                .query((rs, row) -> new Ranked(rs.getLong("id"), LibraryRead.mapMedia(rs), LibraryRead.score(rs))).list();
        return new Ranking(rows, page, total, Math.toIntExact((total + 19) / 20));
    }

    private static String parentKey(Ref ref) { return ref.tmdbType().name() + ":" + ref.tmdbId(); }
    private static String key(Ref ref) { return parentKey(ref) + (ref.seasonNumber() == null ? "" : ":" + ref.seasonNumber()); }
}
