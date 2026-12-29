package io.dejavu.library;

import io.dejavu.catalog.CatalogModels.Media;
import java.math.BigDecimal;
import java.sql.*;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import static io.dejavu.library.LibraryModels.*;

@Repository
public class LibraryRead {
    private static final String PARENT = """
            SELECT m.*,um.status personal_status,um.rating personal_rating,um.review,um.start_date,um.end_date,um.version,
              um.created_at added_at,um.updated_at changed_at,score.average,score.votes,
              coalesce(t.title,m.title) display_title, :language='fr' AND t.media_id IS NULL translation_pending
            FROM user_media um JOIN media m ON m.id=um.media_id
            LEFT JOIN media_translation t ON t.media_id=m.id AND t.language=:language
            LEFT JOIN LATERAL (SELECT avg(rating) average,count(rating) votes FROM user_media r
                WHERE r.media_id=m.id AND rating IS NOT NULL) score ON true
            WHERE um.user_id=:user
            """;
    private static final String SEASONS = """
            SELECT s.*,us.status personal_status,us.rating personal_rating,us.review,us.start_date,us.end_date,
              us.episodes_watched,us.version,us.created_at personal_created,us.updated_at personal_updated,
              us.reopened_for_episode_count,score.average,score.votes,
              coalesce(t.season_titles ->> CAST(s.season_number AS text),s.title) display_title
            FROM season s LEFT JOIN user_season us ON us.season_id=s.id AND us.user_id=:user
            LEFT JOIN media_translation t ON t.media_id=s.media_id AND t.language=:language
            LEFT JOIN LATERAL (SELECT avg(rating) average,count(rating) votes FROM user_season r
                WHERE r.season_id=s.id AND rating IS NOT NULL) score ON true
            WHERE s.media_id IN (:ids) ORDER BY s.media_id,s.season_number
            """;
    record SeasonRow(long mediaId, SeasonItem item, List<Integer> runtimes) {}
    record LibraryData(List<Entry> entries, Map<Long, List<Integer>> runtimes) {}

    private record Main(long id, Media media, String airingStatus, Integer runtime, Status status, BigDecimal rating,
                        String review, LocalDate start, LocalDate end, long version, Instant created, Instant updated,
                        Score community, boolean translationPending) {}

    private final JdbcClient db;

    public LibraryRead(JdbcClient db) { this.db = db; }

    @Transactional(readOnly = true)
    public List<Entry> all(long user, String language) { return read(user, null, null, language).entries(); }

    @Transactional(readOnly = true)
    public Optional<Entry> one(long user, long media) {
        return read(user, media, null, "en").entries().stream().findFirst();
    }

    @Transactional(readOnly = true)
    public List<Entry> matching(long user, Set<String> keys) {
        return keys.isEmpty() ? List.of() : read(user, null, keys, "en").entries();
    }

    LibraryData data(long user) { return read(user, null, null, "en"); }

    private LibraryData read(long user, Long mediaId, Set<String> keys, String language) {
        var sql = PARENT;
        if (mediaId != null) sql += " AND m.id=:media";
        if (keys != null) sql += " AND (m.tmdb_type || ':' || m.tmdb_id) IN (:keys)";
        var query = db.sql(sql + " ORDER BY um.updated_at DESC,m.id DESC").param("user", user).param("language", language);
        if (mediaId != null) query.param("media", mediaId);
        if (keys != null) query.param("keys", keys);
        var main = query.query(LibraryRead::mapMain).list();
        if (main.isEmpty()) return new LibraryData(List.of(), Map.of());
        var ids = main.stream().filter(item -> !"movie".equals(item.media().mediaType())).map(Main::id).toList();
        var rows = ids.isEmpty() ? List.<SeasonRow>of() : db.sql(SEASONS).param("user", user).param("ids", ids).param("language", language)
                .query(LibraryRead::mapSeasonRow).list();
        var seasons = rows.stream().collect(Collectors.groupingBy(SeasonRow::mediaId,
                Collectors.mapping(SeasonRow::item, Collectors.toList())));
        var runtimes = rows.stream().collect(Collectors.toMap(row -> row.item().id(), SeasonRow::runtimes));
        return new LibraryData(main.stream().map(item -> assemble(item, seasons.getOrDefault(item.id(), List.of()))).toList(), runtimes);
    }

    private static Entry assemble(Main row, List<SeasonItem> seasons) {
        var summary = TrackingRules.summarize(seasons, LocalDate.now());
        var movie = "movie".equals(row.media().mediaType());
        var start = row.start();
        var end = row.end();
        if (!movie) {
            var main = seasons.stream().filter(season -> season.number() > 0 && season.status() != null).toList();
            start = main.stream().map(SeasonItem::startDate).filter(Objects::nonNull).min(LocalDate::compareTo).orElse(null);
            var completed = main.stream().filter(season -> season.status() == Status.COMPLETED).toList();
            if (summary.status() == Status.COMPLETED && completed.stream().allMatch(season -> season.endDate() != null)) {
                end = completed.stream().map(SeasonItem::endDate).max(LocalDate::compareTo).orElse(null);
            }
        }
        return new Entry(row.id(), row.media(), row.airingStatus(), row.runtime(), movie ? row.status() : summary.status(),
                row.rating(), row.review(), start, end, row.version(), row.created(), row.updated(), seasons, summary.tracked(),
                summary.completed(), summary.watched(), summary.aired(), summary.upToDate(), summary.newSeasons(), row.community(),
                row.translationPending());
    }

    private static Main mapMain(ResultSet rs, int row) throws SQLException {
        return new Main(rs.getLong("id"), mapMedia(rs, "display_title"), rs.getString("airing_status"), rs.getObject("runtime", Integer.class),
                status(rs.getString("personal_status")), rs.getBigDecimal("personal_rating"), rs.getString("review"),
                date(rs, "start_date"), date(rs, "end_date"), rs.getLong("version"),
                rs.getObject("added_at", OffsetDateTime.class).toInstant(),
                rs.getObject("changed_at", OffsetDateTime.class).toInstant(), score(rs), rs.getBoolean("translation_pending"));
    }

    private static SeasonRow mapSeasonRow(ResultSet rs, int row) throws SQLException {
        var status = status(rs.getString("personal_status"));
        var total = rs.getObject("episode_count", Integer.class);
        var aired = rs.getObject("aired_count", Integer.class);
        var watched = rs.getInt("episodes_watched");
        var finished = rs.getBoolean("airing_complete");
        var end = date(rs, "end_date");
        return new SeasonRow(rs.getLong("media_id"), new SeasonItem(rs.getLong("id"), rs.getInt("season_number"),
                rs.getString("display_title"), rs.getString("poster_path"), date(rs, "air_date"), total, aired, finished,
                rs.getBigDecimal("rating_average"), status, watched, rs.getBigDecimal("personal_rating"), rs.getString("review"),
                date(rs, "start_date"), end, rs.getObject("version", Long.class),
                status != null && aired != null && aired > 0 && watched >= aired && !finished,
                status != null && total != null && watched > total,
                status == Status.WATCHING && rs.getInt("reopened_for_episode_count") > watched, score(rs),
                instant(rs, "personal_created"), instant(rs, "personal_updated")), integers(rs, "episode_runtimes"));
    }

    static Media mapMedia(ResultSet rs) throws SQLException {
        return mapMedia(rs, "title");
    }

    private static Media mapMedia(ResultSet rs, String titleColumn) throws SQLException {
        var average = rs.getBigDecimal("rating_average");
        return new Media(rs.getInt("tmdb_id"), rs.getString("media_type").toLowerCase(Locale.ROOT), rs.getString(titleColumn),
                rs.getString("original_title"), rs.getString("poster_path"), rs.getString("backdrop_path"),
                date(rs, "release_date"), average == null ? BigDecimal.ZERO : average, rs.getInt("rating_count"),
                rs.getString("overview"), integers(rs, "genre_ids"));
    }

    static Score score(ResultSet rs) throws SQLException { return new Score(rs.getBigDecimal("average"), rs.getLong("votes")); }
    static Status status(String status) { return status == null ? null : Status.valueOf(status); }
    static LocalDate date(ResultSet rs, String column) throws SQLException { return rs.getObject(column, LocalDate.class); }
    private static Instant instant(ResultSet rs, String column) throws SQLException {
        var value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    private static List<Integer> integers(ResultSet rs, String column) throws SQLException {
        var array = rs.getArray(column);
        if (array == null) return List.of();
        try { return Arrays.asList((Integer[]) array.getArray()); } finally { array.free(); }
    }
}
