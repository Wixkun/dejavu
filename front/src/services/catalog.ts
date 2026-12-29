import type { CatalogList } from '../config/catalog'
import type { MediaType } from '../types/media'
import { currentSeason, isoDate, offsetDate, seasonDates } from '../utils/catalog'
import { discoverMedia, getCatalogList, getReleases, getTrending, type RequestOptions } from './tmdb'

export interface CatalogFilters {
  window?: 'day' | 'week'
  days?: number
  year?: number
  quarter?: number
}

export function fetchCatalog(
  list: CatalogList, type: MediaType | 'all', page: number, options: RequestOptions, filters: CatalogFilters,
) {
  if (list === 'trending') return getTrending(type, filters.window ?? 'week', page, options)
  const category = type === 'all' ? 'movie' : type
  if (list === 'popular') return getCatalogList('popular', category, page, options)
  if (list === 'top-rated') return getCatalogList('top_rated', category, page, options)
  if (list === 'now-playing') return getCatalogList('now_playing', 'movie', page, options)
  if (list === 'on-air') return getCatalogList('on_the_air', 'serie', page, options)
  if (list === 'airing-today') return getCatalogList('airing_today', 'serie', page, options)
  if (list === 'releases' || list === 'upcoming') {
    return getReleases(category, filters.days ?? 30, page, options, list === 'upcoming')
  }
  if (list === 'anime-airing') {
    return discoverMedia('anime', {
      'air_date.gte': offsetDate(-7), 'air_date.lte': offsetDate(7),
      'first_air_date.lte': isoDate(), with_status: '0',
    }, page, options)
  }
  const season = currentSeason()
  const [from, to] = seasonDates(filters.year ?? season.year, filters.quarter ?? season.quarter)
  return discoverMedia('anime', { 'first_air_date.gte': from, 'first_air_date.lte': to }, page, options)
}
