import type { Genre, Language, Media, MediaDetails, MediaType, Page, Season, TmdbKind, WatchOffers } from '../types/media'
import { tmdbKind } from '../utils/catalog'
import { api } from './api'

export { ApiError as TmdbError } from './api'
type Params = Record<string, string>

export interface RequestOptions {
  language: Language
  signal?: AbortSignal
}

const routeByList = {
  popular: 'popular', top_rated: 'top-rated', now_playing: 'now-playing',
  upcoming: 'upcoming', on_the_air: 'on-air', airing_today: 'airing-today',
} as const

function catalog<T>(path: string, params: Params, { language, signal }: RequestOptions) {
  const query = new URLSearchParams({ ...params, language })
  return api<T>('/catalog/' + path + '?' + query, signal ? { signal } : {})
}

export function searchMedia(query: string, type: MediaType | 'all', page: number, options: RequestOptions) {
  return catalog<Page<Media>>('search', { q: query, type, page: String(page) }, options)
}

export function getTrending(type: MediaType | 'all', window: 'day' | 'week', page: number, options: RequestOptions) {
  return catalog<Page<Media>>('trending', { type, window, page: String(page) }, options)
}

export function getCatalogList(list: keyof typeof routeByList, type: MediaType, page: number, options: RequestOptions) {
  return catalog<Page<Media>>(routeByList[list], { type, page: String(page) }, options)
}

export function getReleases(type: MediaType, days: number, page: number, options: RequestOptions, upcoming = false) {
  return catalog<Page<Media>>(upcoming ? 'upcoming' : 'releases', { type, days: String(days), page: String(page) }, options)
}

export function discoverMedia(type: MediaType, params: Params, page: number, options: RequestOptions) {
  return catalog<Page<Media>>('discover', { ...params, type, page: String(page) }, options)
}

export function getGenres(type: MediaType, options: RequestOptions) {
  return catalog<Genre[]>('genres', { type }, options)
}

export function getFilterOptions(options: RequestOptions) {
  type Option = { code: string; name: string }
  return catalog<{ languages: Option[]; countries: Option[] }>('options', {}, options)
}

export function getMedia(id: number, type: MediaType, options: RequestOptions = { language: 'fr' }) {
  return catalog<MediaDetails>(tmdbKind(type) + '/' + id, {}, options)
}

export function getSeason(id: number, number: number, options: RequestOptions) {
  return catalog<Season>('tv/' + id + '/seasons/' + number, {}, options)
}

export function getWatchOffers(kind: TmdbKind, id: number, season: number | null, signal: AbortSignal) {
  const path = '/catalog/' + kind + '/' + id + (season === null ? '' : '/seasons/' + season)
  return api<WatchOffers>(path + '/watch-offers', { signal })
}

export function getCollection(id: number, options: RequestOptions) {
  return catalog<{ title: string; results: Media[] }>('collections/' + id, {}, options)
}
