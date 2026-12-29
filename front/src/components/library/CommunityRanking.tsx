import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useLocale } from '../../i18n'
import { rankingQuery } from '../../services/library'
import type { Category } from '../../types/library'
import { mediaKey, mediaPath } from '../../utils/catalog'
import { Artwork } from '../ui/Artwork'
import { Pagination } from '../ui/PageControls'
import { EmptyState, ErrorState, Skeleton } from '../ui/States'
import { ScoreMark } from './LibraryUI'
import MediaGrid from '../MediaGrid/MediaGrid'

export function CommunityRanking({ type, page, minVotes, params, list }: {
  type: Category; page: number; minVotes: number; params: URLSearchParams; list: boolean
}) {
  const { t } = useLocale()
  const query = useQuery(rankingQuery(type, minVotes, page))
  if (query.isPending) return <Skeleton />
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  const { results, totalPages } = query.data
  return <div className="catalog-results">
    {!results.length ? <EmptyState>{t('library.emptyRanking')}</EmptyState> : list ? <ol className="ranked-list">
      {results.map(({ id, media, community }, index) => <li key={id}><Link className="ranked-entry" to={mediaPath(media)}>
        <span className="rank-position">{(page - 1) * 20 + index + 1}</span><Artwork path={media.posterPath} size="w185" />
        <span className="rank-title"><strong>{media.title}</strong>
          {media.originalTitle !== media.title && <span className="muted">{media.originalTitle}</span>}</span>
        <ScoreMark source="community" value={community.average} count={community.count} />
        {media.ratingCount > 0 && <ScoreMark source="tmdb" value={media.ratingAverage} />}
      </Link></li>)}
    </ol> : <MediaGrid medias={results.map(row => row.media)} rankedScores={new Map(results.map(row => [mediaKey(row.media), row.community]))} />}
    <Pagination page={page} total={totalPages} params={params} busy={false} />
  </div>
}
