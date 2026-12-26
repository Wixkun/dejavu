import type { Media } from "../types/media";
import type { TmdbMovie } from "../types/tmdb"
import { mapTmdbMovie } from "../mappers/tmdbMapper";

const TMDB_TOKEN = import.meta.env.VITE_TMDB_TOKEN;
const BASE_URL = "https://api.themoviedb.org/3";

export async function getMedia(id: number, mediaType: Media["mediaType"]): Promise<Media> {
    const endpoint = mediaType === "movie" ? "/movie" : "/tv";
    const url = `${BASE_URL}${endpoint}/${id}?language=fr-FR`;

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

    const result: TmdbMovie = await response.json();
    return mapTmdbMovie(result)
}