import { QueryClient, keepPreviousData, queryOptions } from '@tanstack/react-query'
import type { Language, MediaType } from '../types/media'
import type { CatalogList } from '../config/catalog'
import { fetchCatalog, type CatalogFilters } from './catalog'
import { getGenres, getMedia, TmdbError } from './tmdb'
import { tmdbKind } from '../utils/catalog'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: (count, error) => count < 1 && (!(error instanceof TmdbError)
        || error.status >= 500 || (error.status === 429 && error.retryAfter <= 30_000)),
      retryDelay: (_, error) => error instanceof TmdbError && error.status === 429
        ? Math.max(2500, error.retryAfter)
        : 900,
    },
  },
})

export function catalogQuery(list: CatalogList, type: MediaType | 'all', language: Language, page = 1, filters: CatalogFilters = {}) {
  const scope = JSON.stringify([list, type, language, filters])
  return queryOptions({
    queryKey: ['catalog', scope, page] as const,
    queryFn: ({ signal }) => fetchCatalog(list, type, page, { language, signal }, filters),
    placeholderData: (previous, query) => query?.queryKey[1] === scope ? keepPreviousData(previous) : undefined,
    staleTime: list === 'trending' ? 5 * 60 * 1000 : 20 * 60 * 1000,
  })
}

export function genreQuery(type: MediaType, language: Language) {
  return queryOptions({
    queryKey: ['genres', tmdbKind(type), language] as const,
    queryFn: ({ signal }) => getGenres(type, { language, signal }),
    staleTime: 24 * 60 * 60 * 1000,
  })
}

export function detailsQuery(type: MediaType, id: number, language: Language) {
  return queryOptions({
    queryKey: ['details', tmdbKind(type), id, language] as const,
    queryFn: ({ signal }) => getMedia(id, type, { language, signal }),
    staleTime: 20 * 60 * 1000,
  })
}
