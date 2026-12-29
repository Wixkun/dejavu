import type { ReactNode } from 'react'
import { Star } from 'lucide-react'
import { useLocale } from '../../i18n'
import { ApiError } from '../../services/api'
import type { Entry, Score, SeasonItem, Status } from '../../types/library'
import { statuses } from '../../types/library'
import { formatNumber } from '../../utils/catalog'

export function StatusBadge({ status, neutral = false }: { status: Status | null; neutral?: boolean }) {
  const { t } = useLocale()
  if (!status && !neutral) return null
  return <span className={'status-badge status-' + (status ?? 'neutral')}>{t('library.' + (status ?? 'noSeason'))}</span>
}

export function RemainingEpisodesBadge({ target }: { target: Entry | SeasonItem | null | undefined }) {
  const { t } = useLocale()
  if (target?.status !== 'WATCHING') return null
  const seasons = 'seasons' in target ? target.seasons.filter(season => season.number > 0) : [target]
  const count = seasons.reduce((total, season) => {
    if (season.status !== 'WATCHING' && season.status !== 'PLAN_TO_WATCH') return total
    return total + Math.max(0, (season.airedCount ?? 0) - season.episodesWatched)
  }, 0)
  return count > 0 ? <span className="status-badge status-WATCHING">{t('library.episodesRemaining', { count })}</span> : null
}

export function StatusSelect({ value, onChange, label, disabled }: {
  value: Status; onChange: (value: Status) => void; label?: string; disabled?: boolean
}) {
  const { t } = useLocale()
  return <label>{label ?? t('library.status')}<select aria-label={label ?? t('library.status')} value={value}
    onChange={event => onChange(event.target.value as Status)} disabled={disabled}>
    {statuses.map(status => <option value={status} key={status}>{t('library.' + status)}</option>)}
  </select></label>
}

export function RatingSelect({ value, onChange, disabled, accessibleLabel }: {
  value: number | null; onChange: (rating: number | null) => void; disabled?: boolean; accessibleLabel?: string
}) {
  const { t, language } = useLocale()
  return <label>{t('library.myRating')}<select aria-label={accessibleLabel ?? t('library.myRating')} value={value ?? ''} disabled={disabled}
    onChange={event => onChange(event.target.value ? Number(event.target.value) : null)}>
    <option value="">{t('library.noRating')}</option>
    {Array.from({ length: 19 }, (_, index) => 10 - index / 2).map(rating => (
      <option key={rating} value={rating}>{formatNumber(rating, language, 1)}</option>
    ))}
  </select></label>
}

export function ScoreMark({ source, value, count }: {
  source: 'tmdb' | 'community' | 'myRating'; value: number | null; count?: number
}) {
  const { t, language } = useLocale()
  return <span className={'score-mark score-' + source}>
    <Star size={13} aria-hidden="true" />
    <span>{t('library.' + source)}</span>
    <strong>{value === null ? '—' : formatNumber(value, language, 2)}</strong>
    {count !== undefined && count > 0 && <span className="score-count">{source === 'community'
      ? t('library.member', { count }) : t('common.votes', { count, value: formatNumber(count, language) })}</span>}
  </span>
}

export function ScoreBlocks({ tmdb, votes, community, personal, action }: {
  tmdb: number | null; votes?: number; community: Score | null; personal: number | null; action?: ReactNode
}) {
  return <div className="score-blocks">
    <ScoreMark source="tmdb" value={tmdb} {...(votes === undefined ? {} : { count: votes })} />
    <ScoreMark source="community" value={community?.average ?? null} count={community?.count ?? 0} />
    <div><ScoreMark source="myRating" value={personal} />{action}</div>
  </div>
}

export function LibraryError({ error }: { error: unknown }) {
  const { t } = useLocale()
  if (!error) return null
  const code = error instanceof ApiError ? error.code : 'request_failed'
  return <p className="library-error" role="alert">{t('library.errors.' + code, { defaultValue: t('library.errors.request_failed') })}</p>
}
