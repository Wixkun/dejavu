import type { Media } from "../types/media";
import type {
    TmdbBase,
    TmdbMovie,
    TmdbTv,
    TmdbSearchMovie,
    TmdbSearchTv,
    TmdbSearchResult
} from "../types/tmdb";

const IMAGE_BASE_URL = "https://image.tmdb.org/t/p/w500";

function mapTmdbBase(media: TmdbBase) {
    return {
        id: media.id,
        posterPath: media.poster_path
            ? `${IMAGE_BASE_URL}${media.poster_path}`
            : null,
        ratingAverage: media.vote_average,
        ratingCount: media.vote_count,
        overview: media.overview
    };
}

function getTvMediaType(
    genreIds: number[],
    originCountry: string[]
): "serie" | "anime" {
    return genreIds.includes(16) && originCountry.includes("JP")
        ? "anime"
        : "serie";
}

export function mapTmdbMovie(movie: TmdbMovie): Media {
    return {
        ...mapTmdbBase(movie),
        mediaType: "movie",
        title: movie.title,
        originalTitle: movie.original_title,
        releaseDate: movie.release_date || null,
        genreIds: movie.genres.map(genre => genre.id)
    };
}

export function mapTmdbTv(tv: TmdbTv): Media {
    const genreIds = tv.genres.map(genre => genre.id);

    return {
        ...mapTmdbBase(tv),
        mediaType: getTvMediaType(genreIds, tv.origin_country),
        title: tv.name,
        originalTitle: tv.original_name,
        releaseDate: tv.first_air_date || null,
        genreIds: genreIds
    };
}

export function mapTmdbSearchMovie(movie: TmdbSearchMovie): Media {
    return {
        ...mapTmdbBase(movie),
        mediaType: "movie",
        title: movie.title,
        originalTitle: movie.original_title,
        releaseDate: movie.release_date || null,
        genreIds: movie.genre_ids
    };
}

export function mapTmdbSearchTv(tv: TmdbSearchTv): Media {
    return {
        ...mapTmdbBase(tv),
        mediaType: getTvMediaType(tv.genre_ids, tv.origin_country),
        title: tv.name,
        originalTitle: tv.original_name,
        releaseDate: tv.first_air_date || null,
        genreIds: tv.genre_ids
    };
}

export function mapTmdbSearchResults(
    results: TmdbSearchResult[]
): Media[] {
    return results
        .filter(result => result.media_type !== "person")
        .map(result =>
            result.media_type === "movie"
                ? mapTmdbSearchMovie(result)
                : mapTmdbSearchTv(result)
        );
}