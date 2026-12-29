import { Link } from 'react-router-dom'
import type { Media } from '../../types/media'
import { formatDate, formatNumber, mediaPath } from '../../utils/catalog'
import { useLocale } from '../../i18n'
import { Artwork } from '../ui/Artwork'
import { Rating } from '../ui/Rating'
import { ProgramMark } from '../ui/Brand'
import { ScoreMark, StatusBadge } from '../library/LibraryUI'
import { TrackButton } from '../library/TrackButton'
import type { RatingInfo } from '../../types/library'
import './MediaCard.css'

export default function MediaCard({ media, showDate = false, tracking, rankedScore }: {
  media: Media; showDate?: boolean; tracking?: RatingInfo | undefined; rankedScore?: RatingInfo['community'] | undefined
}) {
  const { t, language } = useLocale()
  const date = showDate ? formatDate(media.releaseDate, language) : media.releaseDate?.slice(0, 4)
  const score = rankedScore ?? tracking?.community
  return (
    <article className="media-card">
      <Link to={mediaPath(media)} className="media-card-link">
        <div className="media-card-poster">
          <Artwork path={media.posterPath} size="w342" />
          <Rating value={media.ratingAverage} votes={media.ratingCount} compact />
        </div>
        <div className="media-card-body">
          <h3 title={media.title}>{media.title}</h3>
          <div className="media-card-meta">
            <span>{date ?? t(showDate ? 'common.unknownDate' : 'common.unknownYear')}</span>
            <span><ProgramMark type={media.mediaType} />{t('common.' + media.mediaType)}</span>
          </div>
          {media.ratingCount > 0 && <span className="media-card-votes">
            {t('common.votes', { count: media.ratingCount, value: formatNumber(media.ratingCount, language) })}
          </span>}
          {(tracking || score) && <div className="card-scores">
            {!!score?.count && <ScoreMark source="community" value={score.average} {...(rankedScore ? { count: rankedScore.count } : {})} />}
            {tracking?.personalRating != null && <ScoreMark source="myRating" value={tracking.personalRating} />}
            <StatusBadge status={tracking?.personalStatus ?? null} />
          </div>}
        </div>
      </Link>
      <div className="card-track-button"><TrackButton target={{ media }} tracked={tracking?.mediaId != null} compact /></div>
    </article>
  )
}
