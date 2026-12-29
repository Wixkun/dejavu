package io.dejavu.library;

import io.dejavu.catalog.CatalogModels.*;
import io.dejavu.common.ApiErrors;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.SqlArrayValue;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import static io.dejavu.library.LibraryModels.*;

@Repository
class CatalogStore {
    private final JdbcClient db;

    CatalogStore(JdbcClient db) { this.db = db; }

    @Transactional
    long save(Details details, Map<Integer, Season> loaded) {
        var media = details.media();
        var id = db.sql("""
                INSERT INTO media (tmdb_type,tmdb_id,media_type,title,original_title,poster_path,backdrop_path,
                  release_date,runtime,airing_status,season_count,episode_count,rating_average,rating_count,overview,genre_ids,reference_locale)
                VALUES (:kind,:remote,:category,:title,:original,:poster,:backdrop,:released,:runtime,:airing,:seasons,:episodes,
                  :average,:votes,:overview,:genres,'en')
                ON CONFLICT (tmdb_type,tmdb_id) DO UPDATE SET media_type=excluded.media_type,
                  title=excluded.title,original_title=excluded.original_title,poster_path=excluded.poster_path,backdrop_path=excluded.backdrop_path,
                  release_date=excluded.release_date,runtime=excluded.runtime,airing_status=excluded.airing_status,
                  season_count=excluded.season_count,episode_count=excluded.episode_count,rating_average=excluded.rating_average,
                  rating_count=excluded.rating_count,overview=excluded.overview,genre_ids=excluded.genre_ids,synced_at=now(),updated_at=now()
                RETURNING id
                """).param("kind", media.kind().name()).param("remote", media.id()).param("category", media.category().name())
                .param("title", media.title()).param("original", media.originalTitle()).param("poster", media.posterPath())
                .param("backdrop", media.backdropPath()).param("released", media.releaseDate()).param("runtime", details.runtime())
                .param("airing", details.status()).param("seasons", details.seasonCount()).param("episodes", details.episodeCount())
                .param("average", media.ratingAverage()).param("votes", media.ratingCount()).param("overview", media.overview())
                .param("genres", new SqlArrayValue("integer", media.genreIds().toArray())).query(Long.class).single();

        for (var season : details.seasons()) saveSeason(id, details, season, loaded.get(season.number()));
        return id;
    }

    private void saveSeason(long id, Details details, SeasonSummary summary, Season loaded) {
        var today = LocalDate.now();
        var last = details.lastBroadcast();
        var next = details.nextBroadcast();
        var episodes = loaded == null ? List.<Episode>of() : loaded.episodes().stream()
                .sorted(Comparator.comparingInt(Episode::number)).toList();
        var dated = episodes.stream().filter(episode -> episode.airDate() != null).toList();
        var airDate = summary.airDate();
        if (airDate == null && loaded != null) airDate = loaded.airDate();
        if (airDate == null) airDate = dated.stream().map(Episode::airDate).min(LocalDate::compareTo).orElse(null);
        var past = airDate != null ? !airDate.isAfter(today) : last != null && last.season() >= summary.number()
                && last.airDate() != null && !last.airDate().isAfter(today);
        var terminal = Set.of("Ended", "Canceled").contains(details.status());
        var finale = last != null && last.season() == summary.number() && "finale".equals(last.episodeType());
        var earlier = summary.number() > 0 && ((last != null && last.season() > summary.number())
                || (next != null && next.season() > summary.number() && last != null && last.season() >= summary.number()));
        var complete = past && (earlier || terminal || finale);
        var total = summary.episodeCount() != null && summary.episodeCount() > 0 ? summary.episodeCount() : null;
        Integer aired = null;
        Integer[] runtimes = new Integer[0];
        if (loaded != null) {
            if (!dated.isEmpty()) {
                aired = (int) dated.stream().filter(episode -> !episode.airDate().isAfter(today)).count();
                if (complete && dated.size() < episodes.size() && dated.stream().noneMatch(episode -> episode.airDate().isAfter(today))) aired = episodes.size();
            }
            if (!episodes.isEmpty() && (total == null || episodes.size() > total)) total = episodes.size();
            if (dated.stream().anyMatch(episode -> episode.airDate().isAfter(today))) complete = false;
            runtimes = episodes.stream().map(episode -> episode.runtime() == null ? 0 : episode.runtime()).toArray(Integer[]::new);
        }
        // TMDB can number episodes across the whole series. Use the broadcast number only within season bounds.
        if (last != null && last.season() == summary.number()
                && last.airDate() != null && !last.airDate().isAfter(today)
                && (total == null ? summary.number() <= 1 : last.episode() <= total
                    && (episodes.isEmpty() || episodes.getLast().number() <= total))) {
            aired = Math.max(aired == null ? 0 : aired, last.episode());
        }
        if (aired != null && total != null) total = Math.max(aired, total);
        if (aired == null && complete) aired = total;

        var seasonId = db.sql("""
                INSERT INTO season (media_id,tmdb_season_id,season_number,title,poster_path,air_date,episode_count,
                  aired_count,airing_complete,rating_average,overview,episode_runtimes,synced_at)
                VALUES (:media,:remote,:number,:title,:poster,:airDate,:total,:aired,:complete,:rating,:overview,:runtimes,
                    CASE WHEN :loaded THEN now() END)
                ON CONFLICT (media_id,season_number) DO UPDATE SET tmdb_season_id=coalesce(excluded.tmdb_season_id,season.tmdb_season_id),
                  title=excluded.title,poster_path=excluded.poster_path,air_date=coalesce(excluded.air_date,season.air_date),
                  episode_count=coalesce(excluded.episode_count,season.episode_count),
                  aired_count=coalesce(excluded.aired_count,season.aired_count),airing_complete=excluded.airing_complete,
                  rating_average=coalesce(excluded.rating_average,season.rating_average),overview=excluded.overview,
                  episode_runtimes=CASE WHEN :loaded THEN excluded.episode_runtimes ELSE season.episode_runtimes END,
                  synced_at=coalesce(excluded.synced_at,season.synced_at),updated_at=now()
                RETURNING id
                """).param("media", id).param("remote", summary.tmdbSeasonId()).param("number", summary.number())
                .param("title", summary.title()).param("poster", summary.posterPath()).param("airDate", airDate)
                .param("total", total).param("aired", aired).param("complete", complete)
                .param("rating", loaded != null && loaded.rating() != null ? loaded.rating() : summary.rating())
                .param("overview", summary.overview()).param("runtimes", new SqlArrayValue("integer", (Object[]) runtimes))
                .param("loaded", loaded != null).query(Long.class).single();

        // A correction never erases a personal counter. A confirmed new episode reopens a completed season.
        if (aired != null) db.sql("""
                UPDATE user_season SET status='WATCHING',reopened_for_episode_count=:aired,version=version+1,updated_at=now()
                WHERE season_id=:season AND status='COMPLETED' AND episodes_watched < :aired
                """).param("season", seasonId).param("aired", aired).update();
    }

    Ref ownedRef(long user, long media) {
        return db.sql("""
                SELECT m.tmdb_type,m.tmdb_id FROM media m JOIN user_media um ON um.media_id=m.id
                WHERE um.user_id=:user AND m.id=:media
                """).param("user", user).param("media", media)
                .query((rs, row) -> new Ref(Kind.valueOf(rs.getString(1)), rs.getInt(2), null)).optional()
                .orElseThrow(ApiErrors::missing);
    }

    List<Ref> stale() {
        return db.sql("""
                SELECT tmdb_type,tmdb_id FROM media m WHERE synced_at < now() - interval '24 hours'
                AND EXISTS (SELECT 1 FROM user_media um WHERE um.media_id=m.id)
                ORDER BY synced_at LIMIT 4
                """).query((rs, row) -> new Ref(Kind.valueOf(rs.getString(1)), rs.getInt(2), null)).list();
    }

    List<Integer> tracked(Ref ref) {
        return db.sql("""
                SELECT DISTINCT s.season_number FROM media m JOIN season s ON s.media_id=m.id
                JOIN user_season us ON us.season_id=s.id WHERE m.tmdb_type=:kind AND m.tmdb_id=:remote
                ORDER BY s.season_number DESC LIMIT 20
                """).param("kind", ref.tmdbType().name()).param("remote", ref.tmdbId()).query(Integer.class).list();
    }
}
