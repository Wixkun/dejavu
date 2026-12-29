import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Minus, Plus, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../i18n'
import { invalidateTracking, refreshEntry, saveEntry, stepSeason } from '../../services/library'
import type { EditFields, Entry, SeasonItem } from '../../types/library'
import { formatDate, mediaPath } from '../../utils/catalog'
import { Artwork } from '../ui/Artwork'
import { LibraryError, RatingSelect, RemainingEpisodesBadge, ScoreMark, StatusBadge, StatusSelect } from './LibraryUI'
import { TrackButton } from './TrackButton'

function payload(fields: EditFields, version: number, patch: Partial<EditFields>, episodesWatched: number | null) {
  return { status: fields.status, rating: fields.rating, review: fields.review, startDate: fields.startDate,
    endDate: fields.endDate, ...patch, version, episodesWatched }
}

function ViewingDates({ startDate, endDate }: Pick<EditFields, 'startDate' | 'endDate'>) {
  const { language } = useLocale()
  const dates = [...new Set([startDate, endDate])].flatMap(value => {
    const label = formatDate(value, language)
    return value && label ? [{ value, label }] : []
  })
  if (!dates.length) return null
  return <p className="viewing-dates">{dates.map(({ value, label }) =>
    <time dateTime={value} key={value}>{label}</time>)}</p>
}

function EpisodeProgress({ watched, total, summary }: { watched: number; total: number | null; summary: string }) {
  const { t } = useLocale()
  return <div className="episode-progress">
    <p className="muted">{summary}</p>
    {total !== null && total > 0 && <progress aria-label={t('library.episodeProgress')} aria-valuetext={summary}
      max={total} value={Math.min(watched, total)} />}
  </div>
}

export function SeasonLine({ entry, season }: { entry: Entry; season: SeasonItem }) {
  const { t } = useLocale()
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: async (change: number | Partial<EditFields>) => {
      if (season.version === null) return
      return typeof change === 'number' ? stepSeason(season.id, season.version, change)
        : saveEntry(season.id, payload(season, season.version, change, season.episodesWatched), true)
    },
    onSettled: () => invalidateTracking(client),
  })
  const title = season.number === 0 ? (season.title === 'Specials' ? t('details.specials') : t('details.specials') + ' · ' + season.title)
    : season.title === 'Season ' + season.number ? t('details.seasonNumber', { number: season.number }) : season.title
  const path = mediaPath(entry.media) + '/season/' + season.number
  const target = { media: entry.media, season: { ...season, episodeCount: season.episodeCount ?? 0 } }
  return <article className="season-line" data-status={season.status ?? undefined}>
    <Link to={path}><Artwork path={season.posterPath} size="w185" /></Link>
    <div className="tracking-copy">
      <Link to={path}><h3>{title}</h3></Link>
      <Link className="text-link" to={mediaPath(entry.media)}>{entry.media.title}</Link>
      <EpisodeProgress watched={season.episodesWatched} total={season.airedCount ?? season.episodeCount} summary={t('library.episodeSummary', {
        watched: season.episodesWatched, aired: season.airedCount ?? '—', total: season.episodeCount ?? '—',
      })} />
      <div className="tracking-badges">
        <StatusBadge status={season.status} />
        <RemainingEpisodesBadge target={season} />
        {season.rating !== null && <ScoreMark source="myRating" value={season.rating} />}
      </div>
      <ViewingDates startDate={season.startDate} endDate={season.endDate} />
      {season.review && <p className="private-review">{season.review}</p>}
      {season.progressConflict && <p className="library-error">{t('library.progressConflict')}</p>}
      {season.newEpisodes && <p className="tracking-hint">{t('library.newEpisodes')}</p>}
      <LibraryError error={mutation.error} />
    </div>
    <div className="tracking-controls">
      {season.status && <>
        <StatusSelect value={season.status} onChange={status => mutation.mutate({ status })} disabled={mutation.isPending} />
        <RatingSelect value={season.rating} onChange={rating => mutation.mutate({ rating })} disabled={mutation.isPending} />
        <div className="button-group episode-step">
          <button type="button" className="icon-button" disabled={mutation.isPending || season.episodesWatched === 0}
            aria-label={t('library.episodeDecrement')} onClick={() => mutation.mutate(-1)}><Minus size={16} /></button>
          <button type="button" className="icon-button" disabled={mutation.isPending || (season.episodeCount !== null && season.episodesWatched >= season.episodeCount)}
            aria-label={t('library.episodeIncrement')} onClick={() => mutation.mutate(1)}><Plus size={16} /></button>
          {season.airingComplete && season.status !== 'COMPLETED' && <button type="button" className="button button-secondary"
            disabled={mutation.isPending} onClick={() => mutation.mutate({ status: 'COMPLETED' })}>{t('library.complete')}</button>}
        </div>
      </>}
      <TrackButton target={target} tracked={season.status !== null} compact />
    </div>
  </article>
}

export function LibraryEntry({ entry, grid = false }: { entry: Entry; grid?: boolean }) {
  const { t } = useLocale()
  const client = useQueryClient()
  const movie = entry.media.mediaType === 'movie'
  const edit = useMutation({
    mutationFn: (change: Partial<EditFields>) => {
      const fields = payload(entry, entry.version, change, null)
      return saveEntry(entry.id, movie ? fields : { ...fields, status: null, startDate: null, endDate: null })
    },
    onSettled: () => invalidateTracking(client),
  })
  const refresh = useMutation({ mutationFn: () => refreshEntry(entry.id), onSuccess: () => invalidateTracking(client) })
  const tracked = entry.seasons.filter(season => season.status)
  return <article className={'library-entry' + (grid ? ' library-entry-grid' : '')} data-status={entry.status ?? undefined}>
    <div className="library-entry-main">
      <Link className="library-cover" to={mediaPath(entry.media)}><Artwork path={entry.media.posterPath} size="w342" /></Link>
      <div className="tracking-copy">
        <Link to={mediaPath(entry.media)}><h3>{entry.media.title}</h3></Link>
        <p className="muted">{entry.media.releaseDate?.slice(0, 4) ?? t('common.unknownYear')}</p>
        <div className="tracking-badges">
          <StatusBadge status={entry.status} neutral={!movie} />
          {!movie && <RemainingEpisodesBadge target={entry} />}
          {entry.rating !== null && <ScoreMark source="myRating" value={entry.rating} />}
          {entry.community.count > 0 && <ScoreMark source="community" value={entry.community.average} />}
        </div>
        {!movie && <EpisodeProgress watched={entry.episodesWatched} total={entry.episodesAired} summary={
          t('library.trackedSummary', { tracked: entry.trackedSeasons, completed: entry.completedSeasons }) + ' · ' +
          t('library.episodeFraction', { watched: entry.episodesWatched, total: entry.episodesAired || '—' })
        } />}
        {entry.newSeasons > 0 && <p className="tracking-hint">{t('library.newSeasons', { count: entry.newSeasons })}</p>}
        <ViewingDates startDate={entry.startDate} endDate={entry.endDate} />
        {entry.review && <p className="private-review">{entry.review}</p>}
        <LibraryError error={edit.error ?? refresh.error} />
      </div>
      <div className="tracking-controls">
        {movie && entry.status && !grid && <StatusSelect value={entry.status} onChange={status => edit.mutate({ status })} disabled={edit.isPending} />}
        {!grid && <RatingSelect value={entry.rating} onChange={rating => edit.mutate({ rating })} disabled={edit.isPending} />}
        <div className="button-group">
          <TrackButton target={{ media: entry.media }} tracked compact />
          {!movie && <button type="button" className="icon-button" aria-label={t('library.refresh')} title={t('library.refresh')}
            disabled={refresh.isPending} onClick={() => refresh.mutate()}><RefreshCw size={16} /></button>}
        </div>
      </div>
    </div>
    {tracked.length > 0 && <details className="library-seasons"><summary>{t('details.seasons')} · {tracked.length}</summary>
      {tracked.map(season => <SeasonLine key={season.id} entry={entry} season={season} />)}</details>}
  </article>
}
