import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query'
import type { Category, Edition, EditFields, Entry, Profile, Ranking, RatingInfo, Ref, Selection, Statistics, Status } from '../types/library'
import type { Language, Media } from '../types/media'
import { ApiError, api, resetCsrf } from './api'

export const sessionKey = ['session'] as const
export const sessionQuery = queryOptions({
  queryKey: sessionKey,
  queryFn: async ({ signal }) => {
    try { return await api<Profile>('/auth/me', { signal }) }
    catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
  retry: false,
  refetchOnWindowFocus: true,
})

export function useSession() { return useQuery(sessionQuery) }

export async function login(username: string, password: string) {
  await api<void>('/auth/login', { method: 'POST', data: new URLSearchParams({ username, password }) })
  resetCsrf()
}

export async function logout() {
  await api<void>('/auth/logout', { method: 'POST' })
  resetCsrf()
}

export function clearPrivate(client: QueryClient) {
  for (const key of ['library', 'ratings', 'statistics', 'users']) {
    void client.cancelQueries({ queryKey: [key] })
    client.removeQueries({ queryKey: [key] })
  }
}

export function invalidateTracking(client: QueryClient) {
  return Promise.all(['library', 'ratings', 'statistics', 'community'].map(key =>
    client.invalidateQueries({ queryKey: [key] })))
}

export function reference(media: Pick<Media, 'id' | 'mediaType'>, seasonNumber: number | null = null): Ref {
  return { tmdbType: media.mediaType === 'movie' ? 'MOVIE' : 'TV', tmdbId: media.id, seasonNumber }
}

export function refKey(ref: Ref) { return ref.tmdbType + ':' + ref.tmdbId + ':' + (ref.seasonNumber ?? '') }

export function useRatings(refs: Ref[]) {
  const session = useSession()
  const entries = [...new Map(refs.map(ref => [refKey(ref), ref])).values()]
  return useQuery({
    queryKey: ['ratings', session.data?.id ?? null, entries.map(refKey).sort()] as const,
    queryFn: async ({ signal }) => {
      const groups = Array.from({ length: Math.ceil(entries.length / 100) }, (_, index) => entries.slice(index * 100, index * 100 + 100))
      const results = await Promise.all(groups.map(references =>
        api<RatingInfo[]>('/community/ratings/batch', { method: 'POST', data: { references }, signal })))
      return new Map(results.flat().map(row => [refKey(row.reference), row]))
    },
    enabled: entries.length > 0 && !session.isPending,
    retry: false,
  })
}

export const libraryQuery = (user: number, language: Language) => queryOptions({
  queryKey: ['library', user, language] as const,
  queryFn: ({ signal }) => api<Entry[]>('/library?' + new URLSearchParams({ language }), { signal }),
  refetchInterval: query => query.state.data?.some(entry => entry.translationPending) ? 10_000 : false,
})

export function useTracking(ref: Ref) {
  const session = useSession()
  return useQuery({
    queryKey: ['library', session.data?.id, 'tracking', ref.tmdbType, ref.tmdbId] as const,
    queryFn: ({ signal }) => api<{ entry: Entry | null }>('/library/tracking/' + ref.tmdbType.toLowerCase() + '/' + ref.tmdbId, { signal }),
    enabled: !!session.data, retry: false,
  })
}

export const statisticsQuery = (user: number) => queryOptions({
  queryKey: ['statistics', user], queryFn: ({ signal }) => api<Statistics>('/statistics/me', { signal }),
})

export const rankingQuery = (type: Category, minVotes: number, page: number) => queryOptions({
  queryKey: ['community', type, minVotes, page], queryFn: ({ signal }) =>
    api<Ranking>('/community/top-rated?' + new URLSearchParams({ type, minVotes: String(minVotes), page: String(page) }), { signal }),
})

export function addMedia(ref: Ref, fields: EditFields, selection: Selection | null) {
  return api<Entry>('/library/media', { method: 'POST', data: { ...fields, reference: ref, selection } })
}
export function addCollection(id: number, status: Status, films: { tmdbId: number; rating: number | null }[]) {
  return api<{ added: number }>('/library/collections/' + id + '/films', { method: 'POST', data: { status, films } })
}
export function addSeason(ref: Ref, fields: EditFields, episodesWatched: number) {
  return api<Entry>('/library/seasons', { method: 'POST', data: { ...fields, reference: ref, episodesWatched } })
}
export function saveEntry(id: number, fields: Edition, season = false) {
  return api<Entry>('/library/' + (season ? 'seasons/' : 'media/') + id, { method: 'PATCH', data: fields })
}
export function stepSeason(id: number, version: number, delta: number) {
  return api<Entry>('/library/seasons/' + id + '/progress', { method: 'POST', data: { version, delta } })
}
export function deleteEntry(id: number, version: number, season = false) {
  return api<Entry | void>('/library/' + (season ? 'seasons/' : 'media/') + id + '?version=' + version, { method: 'DELETE' })
}
export function refreshEntry(id: number) {
  return api<Entry>('/library/media/' + id + '/refresh', { method: 'POST' })
}
