export interface TmdbGenre {
    id: number;
    name: string;
}

export interface TmdbMediaBase {
    id: number;
    adult: boolean;
    overview: string;
    poster_path: string | null;
    backdrop_path: string | null;
    original_language: string;
    origin_country: string[];
    genres: TmdbGenre[];
    vote_average: number;
    vote_count: number;
    popularity: number;
    status: string;
}

export interface TmdbMovie extends TmdbMediaBase {
    title: string;
    original_title: string;
    release_date: string;
    runtime: number | null;
    imdb_id: string | null;
}

export interface TmdbTv extends TmdbMediaBase {
    name: string;
    original_name: string;
    first_air_date: string;
    last_air_date: string;
    number_of_seasons: number;
    number_of_episodes: number;
    episode_run_time: number[];
    in_production: boolean;
}

export type TmdbMedia = TmdbMovie | TmdbTv;