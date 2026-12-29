import { useId, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { SlidersHorizontal, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { mediaTypes } from '../config/catalog'
import { useLocale } from '../i18n'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { genreQuery } from '../services/queries'
import { discoverMedia, getFilterOptions } from '../services/tmdb'
import { animeGenre, localeName, readPage, readType, updatedParams } from '../utils/catalog'
import { PageHeading } from '../components/ui/PageControls'
import { ErrorState } from '../components/ui/States'
import { CatalogResults } from '../components/media/CatalogResults'

const sorts = ['popularity', 'score', 'newest', 'oldest', 'voteCount'] as const
const typeLabels = { movie: 'movies', serie: 'series', anime: 'anime' } as const
const years = Array.from({ length: new Date().getFullYear() + 6 - 1880 }, (_, index) => String(1880 + index)).reverse()
const voteOptions = [10, 25, 50, 100, 250, 500, 1000, 5000]

export default function Discover() {
  const { t, language } = useLocale()
  useDocumentTitle(t('nav.discover'))
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState(false)
  const filterId = useId()
  const type = readType(params.get('type'))
  const page = readPage(params)
  const genres = useQuery(genreQuery(type, language))
  const options = useQuery({
    queryKey: ['filter-options', language],
    queryFn: ({ signal }) => getFilterOptions({ language, signal }),
    staleTime: 24 * 60 * 60 * 1000,
  })
  const set = (values: Record<string, string>) => setParams(updatedParams(params, values), { preventScrollReset: true })
  const from = years.find(year => year === params.get('from')) ?? ''
  const to = years.find(year => year === params.get('to')) ?? ''
  const rawRating = params.get('rating') ?? ''
  const rating = /^([1-9]|10)(\.5)?$/.test(rawRating) && Number(rawRating) <= 10 ? rawRating : ''
  const rawVotes = params.get('votes') ?? ''
  const votes = /^\d{1,8}$/.test(rawVotes) && Number(rawVotes) > 0 ? rawVotes : ''
  const languageCode = params.get('language') ?? ''
  const originalLanguage = /^[a-z]{2}$/.test(languageCode) ? languageCode : ''
  const countryCode = params.get('country') ?? ''
  const country = type !== 'anime' && /^[A-Z]{2}$/.test(countryCode) ? countryCode : ''
  const selectedGenres = [...new Set((params.get('genres') ?? '').split(',').filter(value =>
    /^\d{1,6}$/.test(value) && (type !== 'anime' || value !== String(animeGenre)),
  ))]
  const sort = sorts.find(item => item === params.get('sort')) ?? 'popularity'
  const date = type === 'movie' ? 'primary_release_date' : 'first_air_date'
  const sortKeys = { popularity: 'popularity.desc', score: 'vote_average.desc', newest: date + '.desc', oldest: date + '.asc', voteCount: 'vote_count.desc' }
  const filters: Record<string, string> = { sort_by: sortKeys[sort] }
  if (selectedGenres.length) filters.with_genres = selectedGenres.join(',')
  if (from) filters[date + '.gte'] = from + '-01-01'
  if (to) filters[date + '.lte'] = to + '-12-31'
  if (rating) filters['vote_average.gte'] = rating
  if (votes) filters['vote_count.gte'] = votes
  if (originalLanguage) filters.with_original_language = originalLanguage
  if (country) filters.with_origin_country = country
  const invalidYears = Boolean(from && to && from > to)
  const scope = JSON.stringify([type, language, filters])
  const result = useQuery({
    queryKey: ['discover', scope, page] as const,
    queryFn: ({ signal }) => discoverMedia(type, filters, page, { language, signal }),
    enabled: !invalidYears,
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[1] === scope ? previous : undefined,
  })

  function toggleGenre(value: string) {
    set({ genres: (selectedGenres.includes(value) ? selectedGenres.filter(item => item !== value) : [...selectedGenres, value]).join(',') })
  }

  const active = [
    { key: 'from', value: from, label: t('discover.from') + ' ' + from },
    { key: 'to', value: to, label: t('discover.to') + ' ' + to },
    { key: 'rating', value: rating, label: t('discover.rating') + ' ' + rating },
    { key: 'votes', value: votes, label: t('discover.votes') + ' ' + votes },
    { key: 'language', value: originalLanguage, label: originalLanguage && localeName(originalLanguage, 'language', language) },
    { key: 'country', value: country, label: country && localeName(country, 'region', language) },
    { key: 'sort', value: sort === 'popularity' ? '' : sort, label: t('discover.' + sort) },
  ].filter(item => item.value)
  function localOptions(kind: 'language' | 'region') {
    const data = (kind === 'language' ? options.data?.languages : options.data?.countries) ?? []
    const selected = kind === 'language' ? originalLanguage : country
    const entries = data.map(item => ({ code: item.code, label: localeName(item.code, kind, language) }))
    if (selected && !entries.some(item => item.code === selected)) entries.push({ code: selected, label: localeName(selected, kind, language) })
    return entries.sort((a, b) => a.label.localeCompare(b.label, language))
  }
  return (
    <>
      <PageHeading title={t('nav.discover')} description={t('discover.intro')} />
      <div className="discovery-layout">
        <aside className="filters-panel" aria-label={t('common.filters')}>
          <button type="button" className="button button-secondary filters-toggle" aria-expanded={open} aria-controls={filterId} onClick={() => setOpen(!open)}>
            <SlidersHorizontal size={17} />{t('common.filters')}
          </button>
          <div id={filterId} className={'filter-fields' + (open ? ' filters-open' : '')}>
            <div className="filter-heading"><h2><SlidersHorizontal size={18} />{t('common.filters')}</h2>
              <button type="button" className="text-button" onClick={() => setParams({}, { preventScrollReset: true })}>{t('common.reset')}</button></div>
            <label>{t('discover.type')}<select value={type} onChange={event => set({ type: event.target.value, genres: '', country: '' })}>
              {mediaTypes.map(item => <option key={item} value={item}>{t('nav.' + typeLabels[item])}</option>)}
            </select></label>
            <label>{t('discover.sort')}<select value={sort} onChange={event => set({ sort: event.target.value })}>
              {sorts.map(item => <option value={item} key={item}>{t('discover.' + item)}</option>)}
            </select></label>
            <details className="genre-filter" open={selectedGenres.length > 0 ? true : undefined}>
              <summary>{t('discover.genres')}</summary>
              {genres.isPending && <p role="status">{t('common.loading')}</p>}
              {genres.isError && <ErrorState error={genres.error} retry={() => void genres.refetch()} />}
              <div>{genres.data?.filter(genre => type !== 'anime' || genre.id !== animeGenre).map(genre => (
                <label key={genre.id}><input type="checkbox" checked={selectedGenres.includes(String(genre.id))}
                  onChange={() => toggleGenre(String(genre.id))} />{genre.name}</label>
              ))}</div>
            </details>
            <div className="field-pair">
              {(['from', 'to'] as const).map(field => <label key={field}>{t('discover.' + field)}
                <select value={field === 'from' ? from : to} onChange={event => set({ [field]: event.target.value })}>
                  <option value="">{t('common.all')}</option>
                  {years.map(year => <option key={year} value={year}>{year}</option>)}
                </select>
              </label>)}
            </div>
            <div className="field-pair">
              <label>{t('discover.rating')}<select value={rating} onChange={event => set({ rating: event.target.value })}>
                <option value="">{t('common.all')}</option>
                {Array.from({ length: 19 }, (_, index) => 1 + index / 2).map(value => <option key={value} value={value}>{value.toLocaleString(language)}</option>)}
              </select></label>
              <label>{t('discover.votes')}<select value={votes} onChange={event => set({ votes: event.target.value })}>
                <option value="">{t('common.all')}</option>
                {[...new Set([...voteOptions, ...(votes ? [Number(votes)] : [])])].sort((a, b) => a - b).map(value =>
                  <option key={value} value={value}>{value.toLocaleString(language)}</option>)}
              </select></label>
            </div>
            {options.isError && <ErrorState error={options.error} retry={() => void options.refetch()} />}
            <label>{t('discover.language')}<select value={originalLanguage} disabled={options.isPending} onChange={event => set({ language: event.target.value })}>
              <option value="">{t('common.all')}</option>
              {localOptions('language').map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
            </select></label>
            {type !== 'anime' && <label>{t('discover.country')}<select value={country} disabled={options.isPending} onChange={event => set({ country: event.target.value })}>
              <option value="">{t('common.all')}</option>
              {localOptions('region').map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
            </select></label>}
          </div>
        </aside>
        <div className="discovery-results">
          {(active.length > 0 || selectedGenres.length > 0) && <div className="chips active-filters" role="group" aria-label={t('discover.active')}>
            {selectedGenres.map(value => {
              const name = genres.data?.find(genre => String(genre.id) === value)?.name ?? value
              return <button className="chip" type="button" key={value} aria-label={t('discover.remove', { name })}
                onClick={() => toggleGenre(value)}>{name}<X size={14} /></button>
            })}
            {active.map(item => <button className="chip" type="button" key={item.key}
              aria-label={t('discover.remove', { name: item.label })} onClick={() => set({ [item.key]: '' })}>{item.label}<X size={14} /></button>)}
          </div>}
          {invalidYears ? <p className="state state-error" role="alert">{t('discover.invalidYears')}</p>
            : <CatalogResults query={result} page={page} params={params} showTotal />}
        </div>
      </div>
    </>
  )
}
