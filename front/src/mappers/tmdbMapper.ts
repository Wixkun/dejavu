import type { Media } from "../types/media";
import type { TmdbMovie } from "../types/tmdb";

const IMAGE_BASE_URL = "https://image.tmdb.org/t/p/w500";

export function mapTmdbMovie(movie: TmdbMovie): Media {
    const media: Media = {
        "id": movie.id,
        "mediaType": "movie",
        "title": movie.title,
        "originalTitle": movie.original_title,
        "posterPath": movie.poster_path !== null ? `${IMAGE_BASE_URL}${movie.poster_path}` : null,
        "releaseDate": movie.release_date,
        "ratingAverage": movie.vote_average,
        "ratingCount": movie.vote_count,
        "overview": movie.overview,
        "genreIds": movie.genres.map(genre => genre.id)
    }
    return media;
}