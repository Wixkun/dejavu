export interface TmdbGenre {
    id: number;
    name: string;
}

export interface TmdbBase {
    id: number;
    adult: boolean;
    overview: string;
    poster_path: string | null;
    backdrop_path: string | null;
    original_language: string;
    vote_average: number;
    vote_count: number;
    popularity: number;
}

export interface TmdbMediaBase extends TmdbBase {
    genres: TmdbGenre[];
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
    origin_country: string[];
    first_air_date: string;
    last_air_date: string;
    number_of_seasons: number;
    number_of_episodes: number;
    episode_run_time: number[];
    in_production: boolean;
}

export type TmdbMedia = TmdbMovie | TmdbTv;

// Search results

export interface TmdbSearchBase extends TmdbBase {
    genre_ids: number[];
}

export interface TmdbSearchMovie extends TmdbSearchBase {
    media_type: "movie";
    title: string;
    original_title: string;
    release_date: string;
}

export interface TmdbSearchTv extends TmdbSearchBase {
    media_type: "tv";
    name: string;
    original_name: string;
    first_air_date: string;
    origin_country: string[];
}

export interface TmdbSearchPerson {
    media_type: "person";
    id: number;
    name: string;
}

export type TmdbSearchResult =
    | TmdbSearchMovie
    | TmdbSearchTv
    | TmdbSearchPerson;

export interface TmdbSearchResponse {
    page: number;
    results: TmdbSearchResult[];
    total_pages: number;
    total_results: number;
}