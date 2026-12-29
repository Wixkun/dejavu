import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowUpRight, Play } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { mediaUniverses, tmdbWebsite } from '../config/catalog'
import { Artwork } from '../components/ui/Artwork'
import { CollectionAddButton } from '../components/library/CollectionAddButton'
import { TrackingPanel } from '../components/library/TrackingPanel'
import { WatchPanel } from '../components/media/WatchPanel'
import { ScoreMark, StatusBadge } from '../components/library/LibraryUI'
import { reference, refKey, useRatings } from '../services/library'
import { ErrorState, Skeleton } from '../components/ui/States'
import { MediaRow } from '../components/media/MediaRow'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useLocale } from '../i18n'
import { detailsQuery } from '../services/queries'
import { getCollection } from '../services/tmdb'
import type { MediaDetails as Details, MediaType } from '../types/media'
import { formatDate, localeName, mediaPath, numericId, tmdbKind } from '../utils/catalog'
import { NotFound } from './StaticPages'

function Collection({ id, mediaId, name }: { id: number; mediaId: number; name: string }) {
  const { t, language } = useLocale()
  const query = useQuery({
    queryKey: ['collection', id, language],
    queryFn: ({ signal }) => getCollection(id, { language, signal }),
    staleTime: 20 * 60 * 1000,
  })
  if (query.isPending) return <Skeleton variant="row" />
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  const title = query.data.title || name
  const films = [...query.data.results].sort((a, b) =>
    (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999') || a.id - b.id)
  const items = films.filter(media => media.id !== mediaId)
  return items.length > 0 ? <MediaRow title={t('details.collection', { name: title })} medias={items}
    action={<CollectionAddButton key={id} id={id} title={title} films={films} />} /> : null
}

function SeasonCards({ media }: { media: Details }) {
  const { t } = useLocale()
  const ratings = useRatings(media.seasons.map(season => reference(media, season.number)))
  if (!media.seasons.length) return null
  return (
    <section className="catalog-section">
      <h2>{t('details.seasons')}</h2>
      <div className="season-cards">
        {media.seasons.map(season => {
          const extra = ratings.data?.get(refKey(reference(media, season.number)))
          return (
          <Link className="season-card" key={season.number} to={mediaPath(media) + '/season/' + season.number}>
            <Artwork path={season.posterPath} size="w185" />
            <div>
              <span className="muted">{season.number === 0 ? t('details.specials') : t('details.seasonNumber', { number: season.number })}</span>
              <h3>{season.title}</h3>
              <p className="muted">{season.airDate?.slice(0, 4) ?? t('common.unknownYear')} · {t('details.episodeCount', { count: season.episodeCount })}</p>
              {season.rating !== null && <ScoreMark source="tmdb" value={season.rating} />}
              {!!extra?.community.count && <ScoreMark source="community" value={extra.community.average} />}
              {extra?.personalRating != null && <ScoreMark source="myRating" value={extra.personalRating} />}
              <StatusBadge status={extra?.personalStatus ?? null} />
              {season.overview && <p className="clamp-text">{season.overview}</p>}
            </div>
          </Link>
          )
        })}
      </div>
    </section>
  )
}

function DetailsContent({ media }: { media: Details }) {
  const { t, language } = useLocale()
  const date = formatDate(media.releaseDate, language)
  const info = [
    { label: 'status', value: media.status ? t('details.statuses.' + media.status, { defaultValue: media.status }) : '' },
    { label: media.mediaType === 'movie' ? 'director' : 'creators', value: media.creators.join(', ') },
    { label: 'studios', value: media.studios.join(', ') },
    { label: 'countries', value: media.countries.map(country => localeName(country, 'region', language)).join(', ') },
    { label: 'language', value: media.originalLanguage ? localeName(media.originalLanguage, 'language', language) : '' },
  ].filter(item => item.value)
  return (
    <>
      <Link to={mediaUniverses[media.mediaType]} className="breadcrumb text-link"><ArrowLeft size={16} />{t('nav.' + (media.mediaType === 'movie' ? 'movies' : media.mediaType === 'serie' ? 'series' : 'anime'))}</Link>
      <header className="detail-hero">
        <Artwork path={media.backdropPath} size="w1280" variant="backdrop" priority />
        <div className="detail-inner">
          <Artwork path={media.posterPath} size="w500" alt={media.title} priority />
          <div className="detail-copy">
            <div className="hero-meta"><span className="type-pill">{t('common.' + media.mediaType)}</span>{date && <span>{date}</span>}</div>
            <h1>{media.title}</h1>
            {media.originalTitle && media.originalTitle !== media.title && <p className="original-title">{media.originalTitle}</p>}
            <div className="hero-meta">
              {Boolean(media.runtime) && <span>{t('details.runtime', { minutes: media.runtime })}</span>}
              {Boolean(media.seasonCount) && <span>{t('details.seasonCount', { count: media.seasonCount })}</span>}
              {Boolean(media.episodeCount) && <span>{t('details.episodeCount', { count: media.episodeCount })}</span>}
              {media.status && <span>{t('details.statuses.' + media.status, { defaultValue: media.status })}</span>}
            </div>
            {media.genres.length > 0 && <div className="chips">{media.genres.map(genre => (
              <Link className="chip" key={genre.id} to={'/discover?type=' + media.mediaType + '&genres=' + genre.id}>{genre.name}</Link>
            ))}</div>}
            {media.overview && <div className="synopsis"><h2>{t('details.synopsis')}</h2><p>{media.overview}</p></div>}
            <div className="button-group">
              {media.trailerUrl && <a className="button button-primary" href={media.trailerUrl} target="_blank" rel="noreferrer"><Play size={16} />{t('details.trailer')}</a>}
              <a className="button button-secondary" href={tmdbWebsite + '/' + tmdbKind(media.mediaType) + '/' + media.id} target="_blank" rel="noreferrer">TMDB <ArrowUpRight size={16} /></a>
              {media.homepage && <a className="button button-secondary" href={media.homepage} target="_blank" rel="noreferrer">{t('details.website')}<ArrowUpRight size={16} /></a>}
            </div>
          </div>
        </div>
      </header>
      <TrackingPanel media={media} />
      <WatchPanel media={media} />
      {info.length > 0 && <section className="catalog-section">
        <h2>{t('details.information')}</h2>
        <dl className="facts">{info.map(item => <div key={item.label}><dt>{t('details.' + item.label)}</dt><dd>{item.value}</dd></div>)}</dl>
      </section>}
      {media.cast.length > 0 && <section className="catalog-section">
        <h2>{t('details.cast')}</h2>
        <ul className="cast-row">{media.cast.map(person => <li key={person.id + '-' + person.character}>
          <Artwork path={person.profilePath} size="w185" variant="portrait" />
          <strong>{person.name}</strong>
          {person.character && <span className="muted">{person.character}</span>}
        </li>)}</ul>
      </section>}
      <SeasonCards media={media} />
      {media.collection && <Collection id={media.collection.id} mediaId={media.id} name={media.collection.name} />}
      {media.recommendations.length > 0 && <MediaRow title={t('details.recommendations')} medias={media.recommendations.slice(0, 10)} />}
      {media.similar.length > 0 && <MediaRow title={t('details.similar')} medias={media.similar.slice(0, 10)} />}
    </>
  )
}

function DetailsQuery({ type, id }: { type: MediaType; id: number }) {
  const { t, language } = useLocale()
  const query = useQuery(detailsQuery(type, id, language))
  useDocumentTitle(query.data?.title ?? t('nav.' + (type === 'movie' ? 'movies' : type === 'serie' ? 'series' : 'anime')))
  if (query.isPending) return <Skeleton variant="detail" />
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  if (query.data.mediaType !== type) return <Navigate to={mediaPath(query.data)} replace />
  return <DetailsContent media={query.data} />
}

export default function MediaDetails({ type }: { type: MediaType }) {
  const { id } = useParams()
  const mediaId = numericId(id)
  return mediaId === null ? <NotFound /> : <DetailsQuery type={type} id={mediaId} />
}
