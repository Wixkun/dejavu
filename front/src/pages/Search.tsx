import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { mediaTypes } from '../config/catalog'
import { useLocale } from '../i18n'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { searchMedia } from '../services/tmdb'
import { readPage, readType, updatedParams } from '../utils/catalog'
import SearchBar from '../components/SearchBar/SearchBar'
import { EmptyState } from '../components/ui/States'
import { PageHeading, Segmented } from '../components/ui/PageControls'
import { CatalogResults } from '../components/media/CatalogResults'

export default function Search() {
  const { t, language } = useLocale()
  useDocumentTitle(t('nav.search'))
  const [params, setParams] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
  const type = params.has('type') && params.get('type') !== 'all' ? readType(params.get('type')) : 'all'
  const page = readPage(params)
  const [draft, setDraft] = useState({ value: query, source: query })
  if (draft.source !== query) setDraft({ value: query, source: query })

  useEffect(() => {
    if (draft.source !== query || draft.value.trim() === query) return
    const timeout = window.setTimeout(() => {
      const next = draft.value.trim()
      setDraft({ value: draft.value, source: next })
      setParams(current => updatedParams(current, { q: next }), { replace: true, preventScrollReset: true })
    }, 350)
    return () => window.clearTimeout(timeout)
  }, [draft, query, setParams])

  function submit(value: string) {
    setDraft({ value, source: value })
    setParams(updatedParams(params, { q: value }), { preventScrollReset: true })
  }

  const scope = JSON.stringify([query, type, language])
  const result = useQuery({
    queryKey: ['search', scope, page] as const,
    queryFn: ({ signal }) => searchMedia(query, type, page, { language, signal }),
    enabled: query.length > 0,
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[1] === scope ? previous : undefined,
  })
  return (
    <>
      <PageHeading title={t('nav.search')} />
      <SearchBar value={draft.source === query ? draft.value : query}
        onChange={value => setDraft({ value, source: query })} onSearch={submit} onClear={() => submit('')} />
      <Segmented label={t('discover.type')}>
        {(['all', ...mediaTypes] as const).map(item => (
          <button key={item} type="button" aria-pressed={type === item} onClick={() =>
            setParams(updatedParams(params, { type: item, q: draft.value.trim() }), { preventScrollReset: true })
          }>{t(item === 'all' ? 'common.all' : 'nav.' + (item === 'movie' ? 'movies' : item === 'serie' ? 'series' : 'anime'))}</button>
        ))}
      </Segmented>
      {query ? <CatalogResults query={result} page={page} params={params} showTotal empty={t('search.empty')} />
        : <EmptyState>{t('search.hint')}</EmptyState>}
    </>
  )
}
