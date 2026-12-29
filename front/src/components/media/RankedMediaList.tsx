import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { useLocale } from '../../i18n'
import type { Media } from '../../types/media'
import { formatNumber, mediaKey, mediaPath } from '../../utils/catalog'
import { Artwork } from '../ui/Artwork'
import { Rating } from '../ui/Rating'

export function RankedMediaList({ medias, start }: { medias: Media[]; start: number | null }) {
  const { t, language } = useLocale()
  return (
    <ol className="ranked-list">
      {medias.map((media, index) => (
        <li key={mediaKey(media)}>
          <Link className="ranked-entry" to={mediaPath(media)}>
            {start !== null && <span className="rank-position"><span className="sr-only">{t('common.rank')} </span>{formatNumber(start + index, language)}</span>}
            <Artwork path={media.posterPath} size="w185" />
            <span className="rank-title">
              <strong>{media.title}</strong>
              {media.originalTitle !== media.title && <span className="muted">{media.originalTitle}</span>}
              <span className="muted">{media.releaseDate?.slice(0, 4) ?? t('common.unknownYear')} · {t('common.' + media.mediaType)}</span>
            </span>
            <Rating value={media.ratingAverage} votes={media.ratingCount} />
            <ArrowUpRight className="rank-arrow" size={18} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ol>
  )
}
