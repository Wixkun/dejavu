CREATE TABLE media_translation (
    media_id bigint NOT NULL REFERENCES media(id) ON DELETE CASCADE,
    language varchar(2) NOT NULL,
    title text,
    season_titles jsonb NOT NULL,
    fetched_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (media_id, language)
);
