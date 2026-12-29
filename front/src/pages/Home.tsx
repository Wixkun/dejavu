import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../i18n'
import { catalogQuery } from '../services/queries'
import { TmdbError } from '../services/tmdb'
import { Artwork } from '../components/ui/Artwork'
import { Rating } from '../components/ui/Rating'
import { ProgramStrip } from '../components/ui/Brand'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import { MediaRow } from '../components/media/MediaRow'
import { CatalogSection, type CatalogSectionProps } from '../components/media/CatalogSection'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import type { Media } from '../types/media'
import { mediaKey, mediaPath } from '../utils/catalog'

const rows: CatalogSectionProps[] = [
  { title: 'popularMovies', list: 'popular', type: 'movie', to: '/popular?type=movie' },
  { title: 'popularSeries', list: 'popular', type: 'serie', to: '/popular?type=serie' },
  { title: 'popularAnime', list: 'popular', type: 'anime', to: '/popular?type=anime' },
  { title: 'topMovies', list: 'top-rated', type: 'movie', to: '/top-rated?type=movie' },
  { title: 'topAnime', list: 'top-rated', type: 'anime', to: '/top-rated?type=anime' },
  { title: 'upcomingMovies', list: 'upcoming', type: 'movie', to: '/upcoming?type=movie' },
]

function Spotlight({ medias }: { medias: Media[] }) {
  const { t } = useLocale()
  const [index, setIndex] = useState(0)
  const current = index % medias.length
  const media = medias[current]
  if (!media) return null
  const change = (offset: number) => setIndex((current + offset + medias.length) % medias.length)
  return (
    <section className="spotlight" aria-labelledby="spotlight-title">
      <div className="spotlight-frame">
        <Artwork path={media.backdropPath} size="w1280" variant="backdrop" priority />
        <div className="spotlight-content" key={mediaKey(media)}>
          <span className="eyebrow spotlight-label"><span className="brand-mark" aria-hidden="true" />{t('home.spotlight')}</span>
          <h1 id="spotlight-title">{media.title}</h1>
          {media.originalTitle && media.originalTitle !== media.title && <p className="original-title">{media.originalTitle}</p>}
          <div className="hero-meta">
            <span className="type-pill">{t('common.' + media.mediaType)}</span>
            {media.releaseDate && <span>{media.releaseDate.slice(0, 4)}</span>}
            <Rating value={media.ratingAverage} votes={media.ratingCount} compact />
          </div>
          {media.overview && <p className="spotlight-description">{media.overview}</p>}
          <div className="button-group">
            <Link className="button button-primary" to={mediaPath(media)}>{t('home.open')}<ArrowUpRight size={17} /></Link>
            <Link className="button button-secondary" to="/discover">{t('home.explore')}</Link>
          </div>
        </div>
      </div>
      {medias.length > 1 && <div className="spotlight-controls" role="group" aria-label={t('home.spotlightNav')}>
        <div className="spotlight-dots">
          {medias.map((entry, dot) => <button key={mediaKey(entry)} type="button" aria-label={t('home.featured', { index: dot + 1 })}
            aria-pressed={current === dot} onClick={() => setIndex(dot)} />)}
        </div>
        <ProgramStrip />
        <div className="spotlight-arrows">
          <button type="button" className="icon-button" aria-label={t('common.previous')} onClick={() => change(-1)}><ChevronLeft size={20} /></button>
          <span role="status">{t('home.featuredCount', { current: current + 1, total: medias.length })}</span>
          <button type="button" className="icon-button" aria-label={t('common.next')} onClick={() => change(1)}><ChevronRight size={20} /></button>
        </div>
      </div>}
    </section>
  )
}

export default function Home() {
  const { t, language } = useLocale()
  useDocumentTitle()
  const query = useQuery(catalogQuery('trending', 'all', language))
  const trends = query.data?.results ?? []
  const withBackdrop = trends.filter(media => media.backdropPath)
  const hero = (withBackdrop.length ? withBackdrop : trends).slice(0, 5)
  const configurationError = query.error instanceof TmdbError && [0, 401, 403].includes(query.error.status)
  return (
    <div className="home-page">
      {query.isPending ? <Skeleton variant="hero" /> : query.isError ? (
        <section><h1>{t('nav.home')}</h1><ErrorState error={query.error} retry={() => void query.refetch()} /></section>
      ) : hero.length ? <Spotlight medias={hero} /> : <EmptyState>{t('common.empty')}</EmptyState>}
      {trends.length > 0 && <MediaRow title={t('home.heading')} subtitle={t('home.trendingIntro')} medias={trends.slice(0, 7)} to="/trending?type=all" />}
      {!configurationError && rows.map(row => <CatalogSection key={row.title} {...row} title={t('home.' + row.title)} defer />)}
    </div>
  )
}
