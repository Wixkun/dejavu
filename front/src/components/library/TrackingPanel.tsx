import { useLocale } from '../../i18n'
import { reference, refKey, useRatings, useTracking } from '../../services/library'
import type { Media, SeasonSummary } from '../../types/media'
import { RemainingEpisodesBadge, ScoreBlocks, StatusBadge } from './LibraryUI'
import { TrackButton } from './TrackButton'

export function TrackingPanel({ media, season, seasonRating }: {
  media: Media
  season?: Pick<SeasonSummary, 'number' | 'title' | 'posterPath' | 'episodeCount'>
  seasonRating?: number | null
}) {
  const { t } = useLocale()
  const ref = reference(media, season?.number ?? null)
  const scores = useRatings([ref])
  const tracking = useTracking(ref)
  const info = scores.data?.get(refKey(ref))
  const entry = tracking.data?.entry
  const target = season ? entry?.seasons.find(item => item.number === season.number) : entry
  const tracked = season ? target?.status != null : !!entry || info?.mediaId != null
  return <section className="tracking-panel">
    <ScoreBlocks tmdb={season ? seasonRating ?? null : media.ratingCount > 0 ? media.ratingAverage : null}
      {...(season ? {} : { votes: media.ratingCount })}
      community={target?.community ?? info?.community ?? null} personal={target?.rating ?? info?.personalRating ?? null} />
    <div className="tracking-panel-actions">
      <StatusBadge status={target?.status ?? info?.personalStatus ?? null} neutral={tracked && !season && media.mediaType !== 'movie'} />
      <RemainingEpisodesBadge target={target} />
      <TrackButton target={{ media, ...(season ? { season } : {}) }} tracked={tracked} />
    </div>
    {target?.review && <p className="private-review"><strong>{t('library.review')}</strong><br />{target.review}</p>}
  </section>
}
