package io.dejavu.library;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.dejavu.catalog.CatalogModels.Kind;
import io.dejavu.catalog.CatalogModels.Titles;
import io.dejavu.catalog.CatalogService;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
class LibraryTranslations {
    private record MediaRef(long id, Kind kind, int tmdbId) {}

    private final JdbcClient db;
    private final CatalogService catalog;
    private final ObjectMapper json;

    LibraryTranslations(JdbcClient db, CatalogService catalog, ObjectMapper json) {
        this.db = db;
        this.catalog = catalog;
        this.json = json;
    }

    @Scheduled(initialDelayString = "${dejavu.library-translations.initial-delay:PT3S}", fixedDelayString = "PT5S")
    void refresh() {
        var due = db.sql("""
                SELECT m.id, m.tmdb_type, m.tmdb_id FROM media m
                LEFT JOIN media_translation t ON t.media_id=m.id AND t.language='fr'
                WHERE (t.fetched_at IS NULL OR t.fetched_at < greatest(m.updated_at, now() - interval '30 days'))
                  AND EXISTS (SELECT 1 FROM user_media um WHERE um.media_id=m.id)
                ORDER BY t.fetched_at NULLS FIRST, m.id LIMIT 12
                """).query((rs, row) -> new MediaRef(rs.getLong("id"), Kind.valueOf(rs.getString("tmdb_type")),
                rs.getInt("tmdb_id"))).list();
        for (var ref : due) {
            Titles titles;
            try {
                titles = catalog.titles(ref.kind(), ref.tmdbId(), "fr");
            } catch (ResponseStatusException failure) {
                if (failure.getStatusCode().value() != 404) break;
                titles = new Titles(null, Map.of());
            }
            db.sql("""
                    INSERT INTO media_translation (media_id, language, title, season_titles)
                    VALUES (:id, 'fr', :title, CAST(:seasons AS jsonb))
                    ON CONFLICT (media_id, language) DO UPDATE
                    SET title=excluded.title, season_titles=excluded.season_titles, fetched_at=excluded.fetched_at
                    """).param("id", ref.id()).param("title", titles.title())
                    .param("seasons", json.valueToTree(titles.seasons()).toString()).update();
        }
    }
}
