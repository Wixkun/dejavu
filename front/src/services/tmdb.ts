import type { Media } from "../types/media";
import type {
    TmdbMovie,
    TmdbTv,
    TmdbSearchResponse
} from "../types/tmdb";

import {
    mapTmdbMovie,
    mapTmdbTv,
    mapTmdbSearchResults
} from "../mappers/tmdbMapper";

const TMDB_TOKEN = import.meta.env.VITE_TMDB_TOKEN;
const BASE_URL = "https://api.themoviedb.org/3";

async function fetchTmdb<T>(endpoint: string, params: URLSearchParams): Promise<T> {
    const url = `${BASE_URL}${endpoint}?${params.toString()}`;

    const response = await fetch(url, {
        method: "GET",
        headers: {
            accept: "application/json",
            Authorization: `Bearer ${TMDB_TOKEN}`
        }
    });

    if (!response.ok) {
        throw new Error(`Error while fetching: ${response.status}`);
    }

    return await response.json();
}

export async function getMedia(id: number, mediaType: Media["mediaType"]): Promise<Media> {
    const params = new URLSearchParams({
        language: "fr-FR"
    });

    if (mediaType === "movie") {
        const result = await fetchTmdb<TmdbMovie>(
            `/movie/${id}`,
            params
        );

        return mapTmdbMovie(result);
    }

    const result = await fetchTmdb<TmdbTv>(
        `/tv/${id}`,
        params
    );

    return mapTmdbTv(result);
}

export async function searchMedia(query: string, page: number = 1): Promise<Media[]> {
    const params = new URLSearchParams({
        query: query,
        language: "fr-FR",
        page: page.toString(),
        include_adult: "false"
    });

    const result = await fetchTmdb<TmdbSearchResponse>(
        "/search/multi",
        params
    );

    return mapTmdbSearchResults(result.results);
}