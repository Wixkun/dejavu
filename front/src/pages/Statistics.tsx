import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from '../i18n'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { statisticsQuery, useSession } from '../services/library'
import { genreQuery } from '../services/queries'
import type { Category, Statistics as StatisticsData } from '../types/library'
import { statuses } from '../types/library'
import { formatNumber } from '../utils/catalog'
import { PageHeading, Segmented } from '../components/ui/PageControls'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'

const categories = ['MOVIE', 'SERIE', 'ANIME'] as const
const labels = { MOVIE: 'nav.movies', SERIE: 'nav.series', ANIME: 'nav.anime', SEASON: 'details.seasons' } as const

function Bars({ title, data }: { title: string; data: { label: string; value: number; status?: string }[] }) {
  const { t, language } = useLocale()
  const max = Math.max(1, ...data.map(item => item.value))
  return <section className="stat-panel">
    <h2>{title}</h2>
    {data.some(item => item.value > 0) ? <ul className="stat-bars">
      {data.map(item => <li key={item.label}>
        <span>{item.label}</span>
        <meter aria-label={item.label} className={item.status ? 'chart-' + item.status : undefined} value={item.value} min={0} max={max} />
        <strong>{formatNumber(item.value, language)}</strong>
      </li>)}
    </ul> : <p className="muted">{t('library.noChartData')}</p>}
  </section>
}

function RatingHistogram({ distribution }: { distribution: Record<string, number> }) {
  const { t, language } = useLocale()
  const max = Math.max(0, ...Object.values(distribution))
  return <section className="stat-panel">
    <h2>{t('library.ratingChart')}</h2>
    {max === 0 ? <p className="muted">{t('library.noChartData')}</p> : <ol className="rating-histogram">
      {Array.from({ length: 19 }, (_, index) => {
        const score = 1 + index / 2
        const value = distribution[String(score)] ?? 0
        const label = formatNumber(score, language, 1)
        const description = t('library.histogramBin', { score: label, count: value })
        return <li key={score} className={index % 2 !== 0 ? 'histogram-half' : undefined} title={description}>
          <span className="sr-only">{description}</span>
          <div className="histogram-track" aria-hidden="true">
            {value > 0 && <span className="histogram-fill" style={{ height: (value / max) * 100 + '%' }} />}
          </div>
          <span className="histogram-label" aria-hidden="true">{label}</span>
        </li>
      })}
    </ol>}
  </section>
}

function StatisticsView({ data }: { data: StatisticsData }) {
  const { t, language } = useLocale()
  const [category, setCategory] = useState<Category>('MOVIE')
  const [rated, setRated] = useState<Category | 'SEASON'>('MOVIE')
  const [year, setYear] = useState('')
  const movieGenres = useQuery({ ...genreQuery('movie', language), enabled: data.genres.some(genre => genre.kind === 'MOVIE') })
  const tvGenres = useQuery({ ...genreQuery('serie', language), enabled: data.genres.some(genre => genre.kind === 'TV') })
  const metrics = [
    ['completedMovies', data.completed.MOVIE ?? 0], ['followedSeries', data.followed.SERIE ?? 0],
    ['completedSeries', data.completed.SERIE ?? 0], ['followedAnime', data.followed.ANIME ?? 0],
    ['completedAnime', data.completed.ANIME ?? 0], ['completedSeasons', data.completedSeasons],
    ['episodeProgress', data.episodesWatched], ['ratedTitles', data.ratedTitles], ['meanRating', data.averageTitleRating],
    ...(['PLAN_TO_WATCH', 'WATCHING', 'DROPPED'] as const).map(status => [status,
      categories.reduce((sum, item) => sum + (data.statuses[item]?.[status] ?? 0), 0)] as const),
  ] as const
  const years = [...new Set(Object.keys(data.activity).map(date => date.slice(0, 4)))].sort().reverse()
  return <>
    <div className="stat-metrics">
      <div className="stat-metric stat-time">
        <span>{t('library.totalTime')}</span><strong>{t('library.hours', { value: formatNumber(data.time.minutes / 60, language, 1) })}</strong>
        {data.time.estimatedEpisodes > 0 && <p>{t('library.estimatedTime', { count: data.time.estimatedEpisodes })}</p>}
        {(data.time.unmeasuredFilms > 0 || data.time.unmeasuredEpisodes > 0) && <p>{
          t('library.unknownTime', { films: data.time.unmeasuredFilms, episodes: data.time.unmeasuredEpisodes })
        }</p>}
      </div>
      {metrics.map(([label, value]) => <div key={label} className="stat-metric">
        <span>{t('library.' + label)}</span><strong>{value === null ? '—' : formatNumber(value, language, 2)}</strong>
      </div>)}
    </div>
    <div className="stat-charts">
      <div><Segmented label={t('library.statusChart')}>
        {categories.map(value => <button type="button" aria-pressed={value === category} key={value} onClick={() => setCategory(value)}>{t(labels[value])}</button>)}
      </Segmented>
      <Bars title={t('library.statusChart')} data={statuses.map(status =>
        ({ label: t('library.' + status), value: data.statuses[category]?.[status] ?? 0, status }))} /></div>
      <div><Segmented label={t('library.ratingChart')}>
        {(['MOVIE', 'SERIE', 'ANIME', 'SEASON'] as const).map(value => <button type="button" aria-pressed={value === rated}
          key={value} onClick={() => setRated(value)}>{t(labels[value])}</button>)}
      </Segmented>
      <RatingHistogram distribution={data.ratings[rated] ?? {}} /></div>
      <div><label className="inline-field">{t('library.year')}
        <select value={year} onChange={event => setYear(event.target.value)}><option value="">{t('library.yearAll')}</option>
          {years.map(value => <option key={value}>{value}</option>)}</select></label>
      <Bars title={t('library.activityChart')} data={Object.entries(data.activity).filter(([date]) => !year || date.startsWith(year))
        .sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) =>
          ({ label: new Intl.DateTimeFormat(language, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(date + '-01T00:00:00Z')), value }))} />
      <p className="muted">{t('library.withoutDate', { count: data.completedWithoutDate })}</p></div>
      <div><Bars title={t('library.genresChart')} data={data.genres.map(genre => ({
        label: ((genre.kind === 'MOVIE' ? movieGenres : tvGenres).data?.find(item => item.id === genre.genreId)?.name
          ?? '#' + genre.genreId) + ' · ' + (genre.kind === 'MOVIE' ? t('nav.movies') : t('nav.series') + ' / ' + t('nav.anime')),
        value: genre.count,
      }))} /><p className="muted">{t('library.genresHint')}</p></div>
    </div>
  </>
}

export default function Statistics() {
  const { t } = useLocale()
  useDocumentTitle(t('library.statistics'))
  const session = useSession()
  const query = useQuery({ ...statisticsQuery(session.data?.id ?? 0), enabled: !!session.data })
  return <><PageHeading title={t('library.statistics')} />
    {query.isPending ? <Skeleton /> : query.isError ? <ErrorState error={query.error} retry={() => void query.refetch()} />
      : Object.values(query.data.followed).some(count => count > 0) ? <StatisticsView data={query.data} />
        : <EmptyState>{t('library.statsEmpty')}</EmptyState>}</>
}
