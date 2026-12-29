import { maxTmdbPage, tmdbLanguage } from '../config/catalog'
import type { Language, Media, MediaType, TmdbKind } from '../types/media'

export const animeGenre = 16

export function tmdbKind(type: MediaType): TmdbKind {
  return type === 'movie' ? 'movie' : 'tv'
}

export function mediaKey(media: Media) {
  return tmdbKind(media.mediaType) + '-' + media.id
}

export function mediaPath(media: Media) {
  return '/' + media.mediaType + '/' + media.id
}

export function imageUrl(path: string | null, size: 'w92' | 'w185' | 'w342' | 'w500' | 'w780' | 'w1280') {
  return path?.startsWith('/') ? 'https://image.tmdb.org/t/p/' + size + path : undefined
}

export function formatDate(date: string | null, language: Language) {
  if (!date) return null
  const parsed = new Date(date + 'T00:00:00Z')
  return Number.isNaN(parsed.getTime()) ? null : new Intl.DateTimeFormat(tmdbLanguage[language], {
    dateStyle: 'medium', timeZone: 'UTC',
  }).format(parsed)
}

export function formatNumber(value: number, language: Language, digits = 0) {
  return new Intl.NumberFormat(tmdbLanguage[language], { maximumFractionDigits: digits }).format(value)
}

export function localeName(code: string, type: 'language' | 'region', language: Language) {
  try {
    return new Intl.DisplayNames(tmdbLanguage[language], { type }).of(code) ?? code
  } catch {
    return code
  }
}

export function isoDate(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

export function offsetDate(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return isoDate(date)
}

export function currentSeason() {
  const now = new Date()
  return { year: now.getFullYear(), quarter: Math.floor(now.getMonth() / 3) }
}

export function seasonDates(year: number, quarter: number) {
  return [isoDate(new Date(year, quarter * 3, 1)), isoDate(new Date(year, quarter * 3 + 3, 0))] as const
}

export function selectedSeason(params: URLSearchParams) {
  const current = currentSeason()
  const year = Number(params.get('year') || current.year)
  const quarter = Number(params.get('quarter') || current.quarter)
  return {
    year: Number.isInteger(year) && year >= 1960 && year <= current.year + 3 ? year : current.year,
    quarter: Number.isInteger(quarter) && quarter >= 0 && quarter <= 3 ? quarter : current.quarter,
  }
}

export function numericId(raw: string | undefined, min = 1) {
  if (!raw || !/^\d+$/.test(raw)) return null
  const value = Number(raw)
  return Number.isSafeInteger(value) && value >= min && value <= 2147483647 ? value : null
}

export function readPage(params: URLSearchParams) {
  return Math.min(maxTmdbPage, numericId(params.get('page') ?? undefined) ?? 1)
}

export function readType(value: string | null): MediaType {
  return value === 'serie' || value === 'anime' ? value : 'movie'
}

export function updatedParams(params: URLSearchParams, changes: Record<string, string>, resetPage = true) {
  const next = new URLSearchParams(params)
  if (resetPage) next.delete('page')
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value)
    else next.delete(key)
  }
  return next
}
