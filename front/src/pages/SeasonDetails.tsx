import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Artwork } from '../components/ui/Artwork'
import { Rating } from '../components/ui/Rating'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useLocale } from '../i18n'
import { detailsQuery } from '../services/queries'
import { getSeason } from '../services/tmdb'
import { formatDate, mediaPath, numericId } from '../utils/catalog'
import { NotFound } from './StaticPages'
import { TrackingPanel } from '../components/library/TrackingPanel'
import { WatchPanel } from '../components/media/WatchPanel'

function SeasonQuery({ type, id, number }: { type: 'serie' | 'anime'; id: number; number: number }) {
  const { t, language } = useLocale()
  const parent = useQuery(detailsQuery(type, id, language))
  const season = useQuery({
    queryKey: ['season', id, number, language],
    queryFn: ({ signal }) => getSeason(id, number, { language, signal }),
    staleTime: 20 * 60 * 1000,
  })
  const seasonLabel = t(number === 0 ? 'details.specials' : 'details.seasonNumber', { number })
  const title = season.data?.title || seasonLabel
  useDocumentTitle(parent.data ? title + ' · ' + parent.data.title : title)
  if (parent.isError) return <ErrorState error={parent.error} retry={() => void parent.refetch()} />
  if (season.isError) return <ErrorState error={season.error} retry={() => void season.refetch()} />
  if (parent.isPending || season.isPending) return <Skeleton variant="detail" />
  const entry = parent.data
  const data = season.data
  const path = mediaPath(entry)
  if (entry.mediaType !== type) return <Navigate to={path + '/season/' + number} replace />
  const numbers = entry.seasons.map(item => item.number).sort((a, b) => a - b)
  const previous = numbers.findLast(value => value < number)
  const next = numbers.find(value => value > number)
  return (
    <>
      <Link className="breadcrumb text-link" to={path}><ArrowLeft size={16} />{entry.title}</Link>
      <header className="season-detail">
        <Artwork path={data.posterPath} size="w342" alt={title} priority />
        <div>
          {title !== seasonLabel && <div className="eyebrow">{seasonLabel}</div>}
          <h1>{title}</h1>
          <div className="hero-meta">
            <span>{formatDate(data.airDate, language) ?? t('common.unknownDate')}</span>
            <span>{t('details.episodeCount', { count: data.episodes.length })}</span>
          </div>
        </div>
        {data.overview && <p className="season-overview">{data.overview}</p>}
      </header>
      <TrackingPanel media={entry} season={{ ...data, episodeCount: data.episodes.length }} seasonRating={data.rating} />
      <WatchPanel media={entry} season={number} />
      <section className="catalog-section">
        <h2>{t('details.episodes')}</h2>
        {data.episodes.length ? <ol className="episode-list">
          {data.episodes.map(episode => <li key={episode.id} className="episode">
            <Artwork path={episode.stillPath} size="w342" variant="still" />
            <div>
              <span className="muted">{t('details.episodeNumber', { number: episode.number })}</span>
              <h3>{episode.title}</h3>
              <div className="hero-meta">
                <span>{formatDate(episode.airDate, language) ?? t('common.unknownDate')}</span>
                {Boolean(episode.runtime) && <span>{t('details.runtime', { minutes: episode.runtime })}</span>}
                {episode.rating !== null && <Rating value={episode.rating} compact />}
              </div>
              {episode.overview && <p>{episode.overview}</p>}
            </div>
          </li>)}
        </ol> : <EmptyState>{t('details.noEpisodes')}</EmptyState>}
      </section>
      <nav className="season-nav" aria-label={t('details.seasons')}>
        {previous !== undefined && <Link className="button button-secondary" to={path + '/season/' + previous}><ChevronLeft size={17} />{t('details.previousSeason')}</Link>}
        <Link className="button button-secondary" to={path}>{t('details.parent')}</Link>
        {next !== undefined && <Link className="button button-secondary" to={path + '/season/' + next}>{t('details.nextSeason')}<ChevronRight size={17} /></Link>}
      </nav>
    </>
  )
}

export default function SeasonDetails({ type }: { type: 'serie' | 'anime' }) {
  const { id, number } = useParams()
  const mediaId = numericId(id)
  const seasonNumber = numericId(number, 0)
  return mediaId === null || seasonNumber === null ? <NotFound /> : <SeasonQuery type={type} id={mediaId} number={seasonNumber} />
}
