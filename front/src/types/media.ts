export interface Media{
    id: number,
    mediaType: "movie" | "serie" | "anime",
    title: string,
    originalTitle: string,
    posterPath: string | null,
    releaseDate: string | null,
    ratingAverage: number,
    ratingCount: number,
    overview: string,
    genreIds: number[]
}