import type { Media, MediaType } from './media'

export const statuses = ['PLAN_TO_WATCH', 'WATCHING', 'COMPLETED', 'DROPPED'] as const
export type Status = typeof statuses[number]
export type Kind = 'MOVIE' | 'TV'
export type Category = Uppercase<MediaType>
export interface Ref { tmdbType: Kind; tmdbId: number; seasonNumber: number | null }
export interface Score { average: number | null; count: number }
export interface RatingInfo {
  reference: Ref
  community: Score
  personalRating: number | null
  personalStatus: Status | null
  mediaId: number | null
}
export interface Profile { id: number; username: string; displayName: string; role: 'USER' | 'ADMIN'; enabled: boolean }

export interface EditFields {
  status: Status | null
  rating: number | null
  review: string | null
  startDate: string | null
  endDate: string | null
}
export interface Edition extends EditFields { version: number; episodesWatched: number | null; selection?: Selection }

export interface SeasonItem extends EditFields {
  id: number
  number: number
  title: string
  posterPath: string | null
  airDate: string | null
  episodeCount: number | null
  airedCount: number | null
  airingComplete: boolean
  tmdbRating: number | null
  episodesWatched: number
  version: number | null
  upToDate: boolean
  progressConflict: boolean
  newEpisodes: boolean
  community: Score
  createdAt: string | null
  updatedAt: string | null
}

export interface Entry extends EditFields {
  id: number
  media: Media
  airingStatus: string | null
  runtime: number | null
  createdAt: string
  updatedAt: string
  version: number
  seasons: SeasonItem[]
  trackedSeasons: number
  completedSeasons: number
  episodesWatched: number
  episodesAired: number
  upToDate: boolean
  newSeasons: number
  community: Score
  translationPending: boolean
}

export interface Selection { status: Status; numbers: number[]; all: boolean; includeSpecials: boolean }
export interface Ranking {
  results: { id: number; media: Media; community: Score }[]
  page: number
  totalResults: number
  totalPages: number
}
export interface Statistics {
  followed: Partial<Record<Category, number>>
  completed: Partial<Record<Category, number>>
  statuses: Partial<Record<Category, Partial<Record<Status, number>>>>
  completedSeasons: number
  episodesWatched: number
  ratedTitles: number
  averageTitleRating: number | null
  completedWithoutDate: number
  ratings: Record<string, Record<string, number>>
  activity: Record<string, number>
  genres: { kind: Kind; genreId: number; count: number }[]
  time: { minutes: number; estimatedEpisodes: number; unmeasuredEpisodes: number; unmeasuredFilms: number }
}
