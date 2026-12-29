import { useQuery } from '@tanstack/react-query'
import { LayoutGrid, ListOrdered } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { mediaTypes, releasePeriods, type CatalogList } from '../config/catalog'
import { useLocale } from '../i18n'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { catalogQuery } from '../services/queries'
import type { CatalogFilters } from '../services/catalog'
import type { MediaType } from '../types/media'
import { readPage, readType, selectedSeason, updatedParams } from '../utils/catalog'
import { PageHeading, Segmented } from '../components/ui/PageControls'
import { CatalogResults } from '../components/media/CatalogResults'
import { SeasonPicker } from '../components/media/SeasonPicker'
import { CommunityRanking } from '../components/library/CommunityRanking'
import type { Category } from '../types/library'

const labelByType = { movie: 'movies', serie: 'series', anime: 'anime' } as const
const descriptions: Partial<Record<CatalogList, string>> = {
  'top-rated': 'catalog.ratingIntro', releases: 'catalog.releasesIntro',
  upcoming: 'catalog.upcomingIntro', seasonal: 'catalog.animeIntro',
}

export default function Catalog({ list, fixedType }: { list: CatalogList; fixedType?: MediaType }) {
  const { t, language } = useLocale()
  const [params, setParams] = useSearchParams()
  const title = t((fixedType ? 'universe.' : 'nav.') + list)
  useDocumentTitle(title)
  const defaultAll = list === 'trending' && !params.has('type')
  const type = fixedType ?? (list === 'trending' && (defaultAll || params.get('type') === 'all') ? 'all' : readType(params.get('type')))
  const page = readPage(params)
  const window = params.get('window') === 'day' ? 'day' : 'week'
  const days = releasePeriods.find(period => period === Number(params.get('days'))) ?? 30
  const { year, quarter } = selectedSeason(params)
  const filters: CatalogFilters = {}
  if (list === 'trending') filters.window = window
  if (list === 'releases') filters.days = days
  if (list === 'seasonal') Object.assign(filters, { year, quarter })
  const community = list === 'top-rated' && params.get('source') === 'community'
  const minVotes = Math.max(1, Math.min(100, Math.trunc(Number(params.get('minVotes'))) || 1))
  const query = useQuery({ ...catalogQuery(list, type, language, page, filters), enabled: !community })

  const set = (values: Record<string, string>, resetPage = true) => setParams(
    updatedParams(params, values, resetPage), { preventScrollReset: true },
  )
  const rankedList = list === 'top-rated' && params.get('view') === 'list'
  const types = list === 'trending' ? (['all', ...mediaTypes] as const) : mediaTypes
  const descriptionKey = descriptions[list]
  return (
    <>
      <PageHeading title={title} {...(descriptionKey ? { description: t(descriptionKey) } : {})} />
      <div className="catalog-controls">
        {!fixedType && <Segmented label={t('discover.type')}>
          {types.map(item => <button key={item} type="button" aria-pressed={type === item} onClick={() => set({ type: item })}>
            {t(item === 'all' ? 'common.all' : 'nav.' + labelByType[item])}
          </button>)}
        </Segmented>}
        {list === 'trending' && <Segmented label={t('catalog.window')}>
          {(['day', 'week'] as const).map(item => <button type="button" key={item} aria-pressed={item === window} onClick={() => set({ window: item })}>{t('catalog.' + item)}</button>)}
        </Segmented>}
        {list === 'releases' && <label className="inline-field">{t('catalog.period')}
          <select value={days} onChange={event => set({ days: event.target.value })}>
            {releasePeriods.map(period => <option value={period} key={period}>{t('catalog.days', { count: period })}</option>)}
          </select>
        </label>}
        {list === 'seasonal' && <SeasonPicker year={year} quarter={quarter} onChange={(nextYear, nextQuarter) =>
          set({ year: String(nextYear), quarter: String(nextQuarter) })} />}
        {list === 'top-rated' && <Segmented label={t('common.view')}>
          <button type="button" aria-pressed={!rankedList} onClick={() => set({ view: '' }, false)}><LayoutGrid size={16} />{t('common.grid')}</button>
          <button type="button" aria-pressed={rankedList} onClick={() => set({ view: 'list' }, false)}><ListOrdered size={16} />{t('common.list')}</button>
        </Segmented>}
        {list === 'top-rated' && <Segmented label={t('library.source')}>
          <button type="button" aria-pressed={!community} onClick={() => set({ source: '' })}>TMDB</button>
          <button type="button" aria-pressed={community} onClick={() => set({ source: 'community' })}>{t('library.community')}</button>
        </Segmented>}
        {community && <label className="inline-field">{t('library.minVotes')}
          <select value={minVotes} onChange={event => set({ minVotes: event.target.value })}>
            {Array.from({ length: 10 }, (_, index) => index + 1).map(value => <option key={value} value={value}>{value}</option>)}
            {minVotes > 10 && <option value={minVotes}>{minVotes}</option>}
          </select>
        </label>}
      </div>
      {community ? <CommunityRanking list={rankedList} page={page} params={params} minVotes={minVotes} type={type.toUpperCase() as Category} />
        : <CatalogResults query={query} page={page} params={params} ranking={rankedList}
          showDates={list === 'upcoming' || list === 'releases'} />}
    </>
  )
}
