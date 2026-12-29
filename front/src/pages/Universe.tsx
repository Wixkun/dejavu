import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { mediaUniverses, seasonNames, type CatalogList } from '../config/catalog'
import { useLocale } from '../i18n'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { genreQuery } from '../services/queries'
import type { MediaType } from '../types/media'
import { selectedSeason, updatedParams } from '../utils/catalog'
import { CatalogSection } from '../components/media/CatalogSection'
import { SeasonPicker } from '../components/media/SeasonPicker'
import { ErrorState, Skeleton } from '../components/ui/States'
import { ProgramMark } from '../components/ui/Brand'
import Catalog from './Catalog'

const spec = {
  movie: { name: 'movies', lists: ['popular', 'now-playing', 'top-rated', 'upcoming'] },
  serie: { name: 'series', lists: ['popular', 'on-air', 'airing-today', 'top-rated', 'releases'] },
  anime: { name: 'anime', lists: ['seasonal', 'popular', 'top-rated', 'anime-airing', 'upcoming'] },
} as const

const fullPages = new Set<CatalogList>(['popular', 'top-rated', 'upcoming', 'releases'])

function UniverseLanding({ type }: { type: MediaType }) {
  const { t, language } = useLocale()
  const [params, setParams] = useSearchParams()
  const universe = spec[type]
  const title = t('nav.' + universe.name)
  const { year, quarter } = selectedSeason(params)
  const genres = useQuery({ ...genreQuery(type, language), enabled: type !== 'anime' })
  useDocumentTitle(title)
  return (
    <>
      <header className="universe-intro">
        <div><h1>{title}</h1><p>{t('universe.' + universe.name)}</p></div>
        <ProgramMark type={type} />
      </header>
      {type === 'anime'
        ? <SeasonPicker year={year} quarter={quarter} onChange={(nextYear, nextQuarter) =>
            setParams(updatedParams(params, { year: String(nextYear), quarter: String(nextQuarter) }), { preventScrollReset: true })} />
        : <section className="genre-section" aria-label={t('universe.genres')}>
          <h2>{t('universe.genres')}</h2>
          {genres.isPending && <Skeleton variant="row" />}
          {genres.isError && <ErrorState error={genres.error} retry={() => void genres.refetch()} />}
          <div className="chips">{genres.data?.map(genre => <Link className="chip" key={genre.id}
            to={'/discover?type=' + type + '&genres=' + genre.id}>{genre.name}</Link>)}</div>
        </section>}
      {universe.lists.map(list => {
        const listParams = new URLSearchParams({ list })
        if (list === 'seasonal') {
          listParams.set('year', String(year))
          listParams.set('quarter', String(quarter))
        }
        const to = fullPages.has(list) ? '/' + list + '?type=' + type : mediaUniverses[type] + '?' + listParams.toString()
        const label = list === 'seasonal'
          ? t('universe.seasonLabel', { season: t('universe.' + seasonNames[quarter]), year })
          : t((fullPages.has(list) ? 'nav.' : 'universe.') + list)
        return <CatalogSection key={list} list={list} type={type} title={label} to={to}
          {...(list === 'seasonal' ? { filters: { year, quarter } } : {})} />
      })}
      {type === 'anime' && <Link className="button button-secondary" to="/discover?type=anime">{t('home.explore')}</Link>}
    </>
  )
}

export default function Universe({ type }: { type: MediaType }) {
  const [params] = useSearchParams()
  const list = spec[type].lists.find(item => item === params.get('list') && !fullPages.has(item))
  return list ? <Catalog key={list} list={list} fixedType={type} /> : <UniverseLanding type={type} />
}
