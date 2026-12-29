package io.dejavu.library;

import io.dejavu.catalog.CatalogModels.Kind;
import io.dejavu.common.ApiErrors;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static io.dejavu.library.LibraryModels.*;

@Service
class LibraryWrite {
    private final JdbcClient db;
    private final CatalogStore store;

    LibraryWrite(JdbcClient db, CatalogStore store) {
        this.db = db;
        this.store = store;
    }

    @Transactional
    long add(long user, NewEntry input, CatalogSync.Prepared prepared) {
        var movie = input.reference().tmdbType() == Kind.MOVIE;
        if (input.reference().seasonNumber() != null || movie != (input.status() != null)
                || (movie && input.selection() != null) || (!movie && (input.startDate() != null || input.endDate() != null))) {
            throw ApiErrors.bad("invalid_entry");
        }
        TrackingRules.validate(input.rating(), input.startDate(), input.endDate(), LocalDate.now());
        var id = store.save(prepared.details(), prepared.metadata());
        insertEntry(user, id, input);
        if (input.selection() != null) attach(user, id, input.selection(), prepared);
        return id;
    }

    @Transactional
    int addCollection(long user, List<CatalogSync.PreparedFilm> films) {
        int added = 0;
        for (var film : films) {
            var id = store.save(film.details(), Map.of());
            added += insertEntry(user, id, film.input());
        }
        return added;
    }

    private int insertEntry(long user, long id, NewEntry input) {
        return db.sql("""
                INSERT INTO user_media (user_id,media_id,tmdb_type,status,rating,review,start_date,end_date)
                VALUES (:user,:media,:kind,:status,:rating,:review,:start,:end)
                ON CONFLICT (user_id,media_id) DO NOTHING
                """).param("user", user).param("media", id).param("kind", input.reference().tmdbType().name())
                .param("status", input.status() == null ? null : input.status().name()).param("rating", input.rating())
                .param("review", TrackingRules.review(input.review())).param("start", input.startDate()).param("end", input.endDate()).update();
    }

    @Transactional
    void attachExisting(long user, long media, Selection selection, CatalogSync.Prepared prepared) {
        if (store.save(prepared.details(), prepared.metadata()) != media) throw ApiErrors.missing();
        attach(user, media, selection, prepared);
    }

    @Transactional
    long createSeason(long user, NewSeasonEntry input, CatalogSync.Prepared prepared) {
        TrackingRules.validate(input.rating(), input.startDate(), input.endDate(), LocalDate.now());
        var media = store.save(prepared.details(), prepared.metadata());
        db.sql("INSERT INTO user_media (user_id,media_id,tmdb_type) VALUES (:user,:media,'TV') ON CONFLICT DO NOTHING")
                .param("user", user).param("media", media).update();
        requireParent(user, media, true);
        var season = findSeason(user, media, input.reference().seasonNumber(), input.status());
        if (season.version() != null) return media;
        var progress = TrackingRules.progress(season.state(), input.status(), input.episodesWatched(), true, LocalDate.now());
        db.sql("""
                INSERT INTO user_season (user_id,season_id,media_id,status,episodes_watched,rating,review,start_date,end_date)
                VALUES (:user,:season,:media,:status,:watched,:rating,:review,:start,:end)
                ON CONFLICT (user_id,season_id) DO NOTHING
                """).param("user", user).param("season", season.id()).param("media", media)
                .param("status", progress.status().name()).param("watched", progress.watched()).param("rating", input.rating())
                .param("review", TrackingRules.review(input.review())).param("start", input.startDate()).param("end", input.endDate()).update();
        touch(user, media);
        return media;
    }

    private void attach(long user, long media, Selection selection, CatalogSync.Prepared prepared) {
        requireParent(user, media, true);
        for (var number : prepared.selection()) {
            var season = findSeason(user, media, number, selection.status());
            if (season.version() != null) continue;
            var progress = TrackingRules.progress(season.state(), selection.status(), 0, true, LocalDate.now());
            db.sql("""
                    INSERT INTO user_season (user_id,season_id,media_id,status,episodes_watched)
                    VALUES (:user,:season,:media,:status,:watched) ON CONFLICT (user_id,season_id) DO NOTHING
                    """).param("user", user).param("season", season.id()).param("media", media)
                    .param("status", progress.status().name()).param("watched", progress.watched()).update();
        }
        touch(user, media);
    }

    private NewSeason findSeason(long user, long media, int number, Status status) {
        return db.sql("""
                SELECT s.id,s.season_number,s.air_date,s.episode_count,s.aired_count,s.airing_complete,us.version
                FROM season s LEFT JOIN user_season us ON us.season_id=s.id AND us.user_id=:user
                WHERE s.media_id=:media AND s.season_number=:number
                """).param("user", user).param("media", media).param("number", number)
                .query((rs, row) -> new NewSeason(rs.getLong("id"), rs.getObject("version", Long.class),
                        new SeasonState(rs.getInt("season_number"), LibraryRead.date(rs, "air_date"),
                        rs.getObject("episode_count", Integer.class), rs.getObject("aired_count", Integer.class),
                        rs.getBoolean("airing_complete"), status, 0, 0))).optional().orElseThrow(ApiErrors::missing);
    }

    private record NewSeason(long id, Long version, SeasonState state) {}
    private record Tracked(long mediaId, SeasonState state) {}

    @Transactional
    void editMedia(long user, long media, Edit edit, CatalogSync.Prepared prepared) {
        // Keep the same lock order as attachExisting when adding seasons.
        if (prepared != null && store.save(prepared.details(), prepared.metadata()) != media) throw ApiErrors.missing();
        var kind = requireParent(user, media, false);
        var movie = kind == Kind.MOVIE;
        if (movie != (edit.status() != null) || edit.episodesWatched() != null || (!movie && (edit.startDate() != null || edit.endDate() != null))) {
            throw ApiErrors.bad("invalid_entry");
        }
        TrackingRules.validate(edit.rating(), edit.startDate(), edit.endDate(), LocalDate.now());
        checkVersion(db.sql("""
                UPDATE user_media SET status=:status,rating=:rating,review=:review,start_date=:start,end_date=:end,
                    version=version+1,updated_at=now() WHERE user_id=:user AND media_id=:media AND version=:version
                """).param("status", movie ? edit.status().name() : null).param("rating", edit.rating())
                .param("review", TrackingRules.review(edit.review())).param("start", edit.startDate()).param("end", edit.endDate())
                .param("user", user).param("media", media).param("version", edit.version()).update());
        if (prepared != null) attach(user, media, edit.selection(), prepared);
    }

    @Transactional
    long editSeason(long user, long id, Edit edit) {
        var tracked = tracked(user, id);
        var state = tracked.state();
        if (state.version() != edit.version()) throw ApiErrors.conflict();
        TrackingRules.validate(edit.rating(), edit.startDate(), edit.endDate(), LocalDate.now());
        var watched = edit.episodesWatched() == null ? state.watched() : edit.episodesWatched();
        var manual = state.status() != Status.COMPLETED && edit.status() == Status.COMPLETED;
        var progress = TrackingRules.progress(state, edit.status(), watched, manual, LocalDate.now());
        checkVersion(db.sql("""
                UPDATE user_season SET status=:status,episodes_watched=:watched,rating=:rating,review=:review,start_date=:start,end_date=:end,
                  version=version+1,updated_at=now() WHERE user_id=:user AND season_id=:season AND version=:version
                """).param("status", progress.status().name()).param("watched", progress.watched()).param("rating", edit.rating())
                .param("review", TrackingRules.review(edit.review())).param("start", edit.startDate()).param("end", edit.endDate())
                .param("user", user).param("season", id).param("version", edit.version()).update());
        touch(user, tracked.mediaId());
        return tracked.mediaId();
    }

    @Transactional
    long step(long user, long id, Step edit) {
        var tracked = tracked(user, id);
        var state = tracked.state();
        if (state.version() != edit.version()) throw ApiErrors.conflict();
        if (edit.delta() == 0) throw ApiErrors.bad("invalid_progress");
        var progress = TrackingRules.progress(state, state.status(), state.watched() + edit.delta(), false, LocalDate.now());
        checkVersion(db.sql("""
                UPDATE user_season SET status=:status, episodes_watched=:watched, version=version+1,updated_at=now()
                WHERE user_id=:user AND season_id=:season AND version=:version
                """).param("status", progress.status().name()).param("watched", progress.watched())
                .param("user", user).param("season", id).param("version", edit.version()).update());
        touch(user, tracked.mediaId());
        return tracked.mediaId();
    }

    @Transactional
    void deleteMedia(long user, long id, long version) {
        requireParent(user, id, false);
        checkVersion(db.sql("DELETE FROM user_media WHERE user_id=:user AND media_id=:id AND version=:version")
                .param("user", user).param("id", id).param("version", version).update());
    }

    @Transactional
    long deleteSeason(long user, long id, long version) {
        var tracked = tracked(user, id);
        checkVersion(db.sql("DELETE FROM user_season WHERE user_id=:user AND season_id=:id AND version=:version")
                .param("user", user).param("id", id).param("version", version).update());
        touch(user, tracked.mediaId());
        return tracked.mediaId();
    }

    private Kind requireParent(long user, long media, boolean tvOnly) {
        var kind = db.sql("SELECT tmdb_type FROM user_media WHERE user_id=:user AND media_id=:media FOR UPDATE")
                .param("user", user).param("media", media).query(String.class).optional().map(Kind::valueOf).orElseThrow(ApiErrors::missing);
        if (tvOnly && kind != Kind.TV) throw ApiErrors.bad("invalid_category");
        return kind;
    }

    private Tracked tracked(long user, long id) {
        var media = db.sql("SELECT media_id FROM user_season WHERE user_id=:user AND season_id=:season")
                .param("user", user).param("season", id).query(Long.class).optional().orElseThrow(ApiErrors::missing);
        requireParent(user, media, true);
        var state = db.sql("""
                SELECT s.season_number,s.air_date,s.episode_count,s.aired_count,s.airing_complete,us.status,us.episodes_watched,us.version
                FROM user_season us JOIN season s ON s.id=us.season_id WHERE us.user_id=:user AND us.season_id=:season FOR UPDATE OF us
                """).param("user", user).param("season", id)
                .query((rs, row) -> new SeasonState(rs.getInt(1), rs.getObject(2, LocalDate.class),
                        rs.getObject(3, Integer.class), rs.getObject(4, Integer.class), rs.getBoolean(5),
                        Status.valueOf(rs.getString(6)), rs.getInt(7), rs.getLong(8))).optional().orElseThrow(ApiErrors::missing);
        return new Tracked(media, state);
    }

    private void touch(long user, long media) {
        db.sql("UPDATE user_media SET updated_at=now() WHERE user_id=:user AND media_id=:media")
                .param("user", user).param("media", media).update();
    }

    private void checkVersion(int updated) { if (updated != 1) throw ApiErrors.conflict(); }
}
