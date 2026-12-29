export type MediaType = 'movie' | 'serie' | 'anime'
export type TmdbKind = 'movie' | 'tv'
export type Language = 'fr' | 'en'

export interface Media {
  id: number
  mediaType: MediaType
  title: string
  originalTitle: string
  posterPath: string | null
  backdropPath: string | null
  releaseDate: string | null
  ratingAverage: number
  ratingCount: number
  overview: string
  genreIds: number[]
}

export interface Page<T> {
  results: T[]
  page: number
  totalPages: number
  totalResults: number | null
  locallyFiltered: boolean
}

export interface Genre {
  id: number
  name: string
}

export interface WatchProvider {
  id: number
  name: string
  logoPath: string | null
}

export interface WatchOffers {
  link: string | null
  free: WatchProvider[]
  ads: WatchProvider[]
  subscription: WatchProvider[]
  rent: WatchProvider[]
  buy: WatchProvider[]
}

export interface SeasonSummary {
  number: number
  title: string
  posterPath: string | null
  airDate: string | null
  overview: string
  episodeCount: number
  rating: number | null
}

export interface Episode {
  id: number
  number: number
  title: string
  stillPath: string | null
  airDate: string | null
  runtime: number | null
  overview: string
  rating: number | null
}

export interface Season extends Omit<SeasonSummary, 'episodeCount'> {
  episodes: Episode[]
}

export interface MediaDetails extends Media {
  genres: Genre[]
  status: string
  originalLanguage: string
  runtime: number | null
  episodeCount: number | null
  seasonCount: number | null
  seasons: SeasonSummary[]
  countries: string[]
  studios: string[]
  creators: string[]
  cast: { id: number; name: string; character: string; profilePath: string | null }[]
  trailerUrl: string | null
  homepage: string | null
  similar: Media[]
  recommendations: Media[]
  collection: { id: number; name: string } | null
}
