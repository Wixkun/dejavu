import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LayoutGrid, List, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLocale } from '../i18n'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { libraryQuery, useSession } from '../services/library'
import { genreQuery } from '../services/queries'
import type { Entry, SeasonItem, Status } from '../types/library'
import { statuses } from '../types/library'
import type { MediaType } from '../types/media'
import { updatedParams } from '../utils/catalog'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import { PageHeading, Segmented } from '../components/ui/PageControls'
import { LibraryEntry, SeasonLine } from '../components/library/LibraryEntries'
import { ProgramMark } from '../components/ui/Brand'

const universes = { movie: 'movies', serie: 'series', anime: 'anime' } as const
const types = Object.keys(universes) as MediaType[]
const sorts = ['Title', 'Released', 'Added', 'Changed', 'Watched', 'Personal', 'Community', 'Tmdb', 'Progress'] as const
type Sort = typeof sorts[number]
const statusOrder: Record<Status, number> = { WATCHING: 0, COMPLETED: 1, PLAN_TO_WATCH: 2, DROPPED: 3 }

function LibraryOverview({ entries }: { entries: Entry[] }) {
  const { t, language } = useLocale()
  const scores = entries.flatMap(entry => entry.rating === null ? [] : [entry.rating])
  const episodes = entries.reduce((sum, entry) => sum + entry.seasons.reduce((total, season) => total + season.episodesWatched, 0), 0)
  return <>
    <PageHeading title={t('library.navLibrary')} />
    <div className="library-overview">
      {types.map(type => {
        const group = entries.filter(entry => entry.media.mediaType === type)
        return <Link key={type} className="library-overview-card" to={'/library/' + universes[type]}>
          <h2>{t('nav.' + universes[type])}</h2><ProgramMark type={type} />
          <strong>{group.length.toLocaleString(language)}</strong>
          <span>{t('library.COMPLETED')} · {group.filter(entry => entry.status === 'COMPLETED').length}</span>
        </Link>
      })}
    </div>
    <div className="button-group library-overview-actions"><Link className="button button-secondary" to="/statistics">{t('library.statistics')}</Link>
      <Link className="button button-secondary" to="/discover">{t('library.browse')}</Link></div>
    {entries.length > 0 && <p className="result-caption library-overview-actions">{t('library.episodeProgress')} · {episodes.toLocaleString(language)}
      {scores.length > 0 && <> · {t('library.meanRating')} · {(scores.reduce((sum, score) => sum + score, 0) / scores.length).toLocaleString(language, { maximumFractionDigits: 2 })}</>}
    </p>}
    {!entries.length ? <EmptyState>{t('library.emptyLibrary')}</EmptyState> : <>
      {entries.some(entry => entry.status === 'WATCHING') && <section className="catalog-section">
        <h2>{t('library.WATCHING')}</h2><div className="library-list">
          {entries.filter(entry => entry.status === 'WATCHING').slice(0, 5).map(entry => <LibraryEntry entry={entry} key={entry.id} />)}
        </div></section>}
      <section className="catalog-section"><h2>{t('library.recent')}</h2><div className="library-list">
        {entries.slice(0, 5).map(entry => <LibraryEntry entry={entry} key={entry.id} />)}
      </div></section>
    </>}
  </>
}

interface Row { entry: Entry; season?: SeasonItem }
function rowDate(row: Row, field: 'released' | 'watched') {
  if (field === 'watched') return row.season ? row.season.endDate : row.entry.endDate
  return row.season ? row.season.airDate : row.entry.media.releaseDate
}
function rowTitle(row: Row) { return row.season ? row.entry.media.title + ' ' + row.season.title : row.entry.media.title }
function rowRating(row: Row) { return row.season ? row.season.rating : row.entry.rating }
function rowStatus(row: Row) { return row.season ? row.season.status : row.entry.status }
function statusRank(row: Row) {
  const status = rowStatus(row)
  return status === null ? 4 : statusOrder[status]
}
function sortValue(row: Row, sort: Exclude<Sort, 'Title'>): string | number | null {
  switch (sort) {
    case 'Released': return rowDate(row, 'released')
    case 'Watched': return rowDate(row, 'watched')
    case 'Changed': return row.season?.updatedAt ?? row.entry.updatedAt
    case 'Added': return row.season?.createdAt ?? row.entry.createdAt
    case 'Personal': return rowRating(row)
    case 'Community': return (row.season ?? row.entry).community.average
    case 'Tmdb': return row.season ? row.season.tmdbRating : row.entry.media.ratingCount > 0 ? row.entry.media.ratingAverage : null
    case 'Progress': {
      const known = row.season ? row.season.airedCount ?? row.season.episodeCount : row.entry.episodesAired
      return known ? (row.season ?? row.entry).episodesWatched / known : null
    }
  }
}

function LibraryCategory({ entries, type }: { entries: Entry[]; type: MediaType }) {
  const { t, language } = useLocale()
  const [params, setParams] = useSearchParams()
  const genres = useQuery(genreQuery(type, language))
  const [view, setView] = useState(() => {
    try { return localStorage.getItem('dejavu-library-view') === 'grid' ? 'grid' : 'list' }
    catch { return 'list' }
  })
  function chooseView(next: string) {
    setView(next)
    try { localStorage.setItem('dejavu-library-view', next) } catch { /* Storage is optional. */ }
  }

  const seasons = type !== 'movie' && params.get('mode') === 'season'
  const rows: Row[] = entries.filter(entry => entry.media.mediaType === type).flatMap<Row>(entry => seasons
    ? entry.seasons.filter(season => season.status !== null).map(season => ({ entry, season }))
    : [{ entry }])
  const filter = statuses.find(value => value === params.get('status')) ?? ''
  const sort = sorts.find(value => value === params.get('sort') && (value !== 'Progress' || type !== 'movie')) ?? 'Title'
  const title = (params.get('q') ?? '').toLocaleLowerCase(language).trim()
  const genre = Number(params.get('genre') ?? 0)
  const year = params.get('year') ?? ''
  const rating = Number(params.get('rating') ?? 0)
  const noteFilter = params.get('notes') ?? ''
  const reviewFilter = params.get('reviews') ?? ''
  const set = (values: Record<string, string>) => setParams(updatedParams(params, values), { replace: true, preventScrollReset: true })
  const years = [...new Set(rows.map(row => rowDate(row, 'released')?.slice(0, 4)).filter((value): value is string => !!value))].sort().reverse()
  const filtered = rows.filter(row => {
    const score = rowRating(row)
    const review = (row.season ?? row.entry).review
    return (!title || rowTitle(row).toLocaleLowerCase(language).includes(title) || row.entry.media.originalTitle.toLocaleLowerCase(language).includes(title))
      && (!genre || row.entry.media.genreIds.includes(genre)) && (!year || rowDate(row, 'released')?.startsWith(year))
      && (!rating || (score !== null && score >= rating))
      && (!noteFilter || (noteFilter === 'rated' ? score !== null : score === null))
      && (!reviewFilter || (reviewFilter === 'reviewed' ? !!review : !review))
  })
  const collator = new Intl.Collator(language, { numeric: true })
  const ordered = filtered.filter(row => !filter || rowStatus(row) === filter).sort((a, b) => {
    const statusComparison = filter ? 0 : statusRank(a) - statusRank(b)
    if (statusComparison) return statusComparison
    const titleComparison = collator.compare(rowTitle(a), rowTitle(b))
    if (sort === 'Title') return titleComparison
    const x = sortValue(a, sort)
    const y = sortValue(b, sort)
    if (x === null) return y === null ? titleComparison : 1
    if (y === null) return -1
    if (typeof x === 'number' && typeof y === 'number') return y - x || titleComparison
    return collator.compare(String(y), String(x)) || titleComparison
  })
  return <>
    <PageHeading title={t('nav.' + universes[type])} />
    <div className="catalog-controls">
      <Segmented label={t('library.status')}>
        {(['', ...statuses] as const).map(status => <button key={status} type="button" aria-pressed={filter === status}
          onClick={() => set({ status })}>{t(status ? 'library.' + status : 'common.all')} · {
            filtered.filter(row => !status || rowStatus(row) === status).length
          }</button>)}
      </Segmented>
      {type !== 'movie' && <Segmented label={t('details.seasons')}>
        <button type="button" aria-pressed={!seasons} onClick={() => set({ mode: '', status: '' })}>{t('library.grouped')}</button>
        <button type="button" aria-pressed={seasons} onClick={() => set({ mode: 'season', status: '' })}>{t('library.individual')}</button>
      </Segmented>}
      {!seasons && <Segmented label={t('common.view')}>
        <button type="button" aria-pressed={view === 'grid'} onClick={() => chooseView('grid')}><LayoutGrid size={16} />{t('common.grid')}</button>
        <button type="button" aria-pressed={view === 'list'} onClick={() => chooseView('list')}><List size={16} />{t('common.list')}</button>
      </Segmented>}
    </div>
    <details className="library-filters">
      <summary>{t('common.filters')}</summary>
      <div className="library-filter-fields">
        <label><Search size={14} />{t('library.titleSearch')}
          <input type="search" value={params.get('q') ?? ''} onChange={event => set({ q: event.target.value })} /></label>
        <label>{t('library.genre')}<select value={genre || ''} onChange={event => set({ genre: event.target.value })}>
          <option value="">{t('common.all')}</option>
          {genres.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label>{t('library.year')}<select value={year} onChange={event => set({ year: event.target.value })}>
          <option value="">{t('common.all')}</option>{years.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>{t('discover.rating')}<select value={rating || ''} onChange={event => set({ rating: event.target.value })}>
          <option value="">{t('common.all')}</option>
          {Array.from({ length: 19 }, (_, index) => 1 + index / 2).map(value => <option key={value} value={value}>{value.toLocaleString(language)}</option>)}
        </select></label>
        <label>{t('library.myRating')}<select value={noteFilter} onChange={event => set({ notes: event.target.value })}>
          <option value="">{t('common.all')}</option>{['rated', 'notRated'].map(value => <option key={value} value={value}>{t('library.' + value)}</option>)}
        </select></label>
        <label>{t('library.review')}<select value={reviewFilter} onChange={event => set({ reviews: event.target.value })}>
          <option value="">{t('common.all')}</option>{['reviewed', 'notReviewed'].map(value => <option key={value} value={value}>{t('library.' + value)}</option>)}
        </select></label>
      </div>
    </details>
    <div className="library-sort">
      <span>{t('library.checkCount', { count: ordered.length })} · {t(seasons ? 'library.individual' : 'library.grouped')}</span>
      <label>{t(filter ? 'library.sort' : 'library.sortWithinStatus')}<select value={sort} onChange={event => set({ sort: event.target.value })}>
        {sorts.filter(value => type !== 'movie' || value !== 'Progress').map(value => <option key={value} value={value}>{t('library.sort' + value)}</option>)}
      </select></label>
    </div>
    {ordered.length ? <div className={view === 'grid' && !seasons ? 'library-grid' : 'library-list'}>
      {ordered.map(({ entry, season }) => season
        ? <SeasonLine key={season.id} entry={entry} season={season} />
        : <LibraryEntry key={entry.id} entry={entry} grid={view === 'grid'} />)}
    </div> : <EmptyState>
      <p>{t(rows.length ? 'library.emptyFiltered' : 'library.emptyLibrary')}</p>
      {!rows.length && <Link className="button button-secondary" to={'/discover?type=' + type}>{t('library.browse')}</Link>}
    </EmptyState>}
  </>
}

export default function Library({ type }: { type?: MediaType }) {
  const { t, language } = useLocale()
  const session = useSession()
  useDocumentTitle(t(type ? 'nav.' + universes[type] : 'library.navLibrary'))
  const query = useQuery({ ...libraryQuery(session.data?.id ?? 0, language), enabled: !!session.data })
  if (query.isPending) return <Skeleton />
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  return type ? <LibraryCategory type={type} entries={query.data} /> : <LibraryOverview entries={query.data} />
}
