import type { Language, MediaType } from '../types/media'

export const projectName = 'Déjà Vu'
export const tmdbNotice = 'This product uses the TMDB API but is not endorsed or certified by TMDB.'
export const tmdbLogo = '/tmdb-logo.svg'
export const tmdbWebsite = 'https://www.themoviedb.org'
export const maxTmdbPage = 500
export const tmdbPageSize = 20
export const tmdbLanguage = { fr: 'fr-FR', en: 'en-US' } satisfies Record<Language, string>
export const mediaTypes = ['movie', 'serie', 'anime'] as const
export const mediaUniverses = { movie: '/movies', serie: '/series', anime: '/anime' } satisfies Record<MediaType, string>
export const seasonNames = ['winter', 'spring', 'summer', 'autumn'] as const
export const releasePeriods = [7, 30, 90, 365] as const

export const catalogLists = [
  'trending', 'popular', 'top-rated', 'releases', 'upcoming', 'now-playing',
  'on-air', 'airing-today', 'seasonal', 'anime-airing',
] as const
export type CatalogList = typeof catalogLists[number]
