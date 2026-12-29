import type { UseQueryResult } from '@tanstack/react-query'
import { Navigate } from 'react-router-dom'
import { tmdbPageSize } from '../../config/catalog'
import type { Media, Page } from '../../types/media'
import { useLocale } from '../../i18n'
import { updatedParams } from '../../utils/catalog'
import MediaGrid from '../MediaGrid/MediaGrid'
import { EmptyState, ErrorState, Skeleton } from '../ui/States'
import { Pagination } from '../ui/PageControls'
import { RankedMediaList } from './RankedMediaList'

export function CatalogResults({
  query, page, params, empty, ranking = false, showTotal = false, showDates = false,
}: {
  query: UseQueryResult<Page<Media>>; page: number; params: URLSearchParams; empty?: string
  ranking?: boolean; showTotal?: boolean; showDates?: boolean
}) {
  const { t, language } = useLocale()
  if (query.isPending) return <Skeleton />
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  const { results, totalPages, totalResults, locallyFiltered } = query.data
  const lastPage = Math.max(1, totalPages)
  if (!query.isPlaceholderData && page > lastPage) {
    return <Navigate to={'?' + updatedParams(params, { page: String(lastPage) }, false).toString()} replace />
  }
  const rank = locallyFiltered ? null : (query.data.page - 1) * tmdbPageSize + 1
  const formattedCount = totalResults === null ? null : new Intl.NumberFormat(language).format(totalResults)

  return (
    <div className="catalog-results" aria-busy={query.isFetching}>
      {showTotal && formattedCount !== null && <p className="result-caption" role="status">{t('common.results', { count: totalResults, value: formattedCount })}</p>}
      {locallyFiltered && totalPages > 1 && <p className="result-caption">{t('common.filtered')}</p>}
      {ranking && rank === null && <p className="result-caption">{t('catalog.rankUnavailable')}</p>}
      {results.length > 0
        ? ranking ? <RankedMediaList medias={results} start={rank} /> : <MediaGrid medias={results} showDates={showDates} />
        : <EmptyState>{locallyFiltered && totalPages > 1 ? t('common.filteredEmpty') : empty ?? t('common.empty')}</EmptyState>}
      <Pagination page={page} total={totalPages} params={params} busy={query.isPlaceholderData} />
    </div>
  )
}
