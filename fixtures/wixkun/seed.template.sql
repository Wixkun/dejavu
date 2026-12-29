\set ON_ERROR_STOP on
\getenv wixkun_password_hash WIXKUN_PASSWORD_HASH
\encoding UTF8

BEGIN;

CREATE TEMP TABLE fixture (data jsonb NOT NULL, password_hash text NOT NULL) ON COMMIT DROP;
INSERT INTO fixture VALUES (__FIXTURE_JSON__::jsonb, :'wixkun_password_hash');

DO $check$
BEGIN
    IF EXISTS (SELECT 1 FROM fixture WHERE password_hash !~ '^\$2[aby]\$12\$[./A-Za-z0-9]{53}$') THEN
        RAISE EXCEPTION 'Un hash BCrypt de coût 12 est nécessaire.';
    END IF;
END
$check$;

__CLEAR_DATABASE__

INSERT INTO app_user (username, display_name, password_hash, role)
SELECT data -> 'account' ->> 'username', data -> 'account' ->> 'displayName', password_hash, 'ADMIN'
FROM fixture;

INSERT INTO media (
    tmdb_type, tmdb_id, media_type, title, original_title, poster_path, backdrop_path, release_date,
    runtime, airing_status, season_count, episode_count, rating_average, rating_count, overview, genre_ids, reference_locale
)
SELECT item.*, 'en'
FROM fixture CROSS JOIN LATERAL jsonb_to_recordset(data -> 'media') AS item (
    tmdb_type text, tmdb_id integer, media_type text, title text, original_title text,
    poster_path text, backdrop_path text, release_date date, runtime integer, airing_status text,
    season_count integer, episode_count integer, rating_average numeric, rating_count integer,
    overview text, genre_ids integer[]
);

INSERT INTO season (
    media_id, tmdb_season_id, season_number, title, poster_path, air_date, episode_count, aired_count,
    airing_complete, rating_average, overview, episode_runtimes, synced_at
)
SELECT media.id, item.tmdb_season_id, item.season_number, item.title, item.poster_path, item.air_date,
       item.episode_count, item.aired_count, item.airing_complete, item.rating_average, item.overview,
       item.episode_runtimes, CASE WHEN item.loaded THEN now() END
FROM fixture CROSS JOIN LATERAL jsonb_to_recordset(data -> 'seasons') AS item (
    tmdb_id integer, tmdb_season_id integer, season_number integer, title text, poster_path text,
    air_date date, episode_count integer, aired_count integer, airing_complete boolean,
    rating_average numeric, overview text, episode_runtimes integer[], loaded boolean
)
JOIN media ON media.tmdb_type = 'TV' AND media.tmdb_id = item.tmdb_id;

INSERT INTO user_media (user_id, media_id, tmdb_type, status, rating, review)
SELECT account.id, media.id, media.tmdb_type, item.status, item.rating, item.review
FROM fixture CROSS JOIN LATERAL jsonb_to_recordset(data -> 'entries') AS item (
    tmdb_type text, tmdb_id integer, status text, rating numeric, review text
)
JOIN app_user account ON account.username = fixture.data -> 'account' ->> 'username'
JOIN media ON media.tmdb_type = item.tmdb_type AND media.tmdb_id = item.tmdb_id;

INSERT INTO user_season (user_id, season_id, media_id, status, rating, review, episodes_watched)
SELECT account.id, season.id, media.id, item.status, item.rating, item.review, item.episodes_watched
FROM fixture CROSS JOIN LATERAL jsonb_to_recordset(data -> 'tracking') AS item (
    tmdb_id integer, season_number integer, status text, rating numeric, review text, episodes_watched integer
)
JOIN app_user account ON account.username = fixture.data -> 'account' ->> 'username'
JOIN media ON media.tmdb_type = 'TV' AND media.tmdb_id = item.tmdb_id
JOIN season ON season.media_id = media.id AND season.season_number = item.season_number;

DO $verify$
DECLARE
    expected jsonb := (SELECT data FROM fixture);
BEGIN
    IF (SELECT count(*) FROM app_user) <> 1
        OR (SELECT count(*) FROM media) <> jsonb_array_length(expected -> 'media')
        OR (SELECT count(*) FROM season) <> jsonb_array_length(expected -> 'seasons')
        OR (SELECT count(*) FROM user_media) <> jsonb_array_length(expected -> 'entries')
        OR (SELECT count(*) FROM user_season) <> jsonb_array_length(expected -> 'tracking') THEN
        RAISE EXCEPTION 'Import Wixkun incomplet. Transaction annulée.';
    END IF;
END
$verify$;

COMMIT;
