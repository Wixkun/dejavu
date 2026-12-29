import type { Media } from '../../types/media'
import type { Score } from '../../types/library'
import { mediaKey } from '../../utils/catalog'
import { reference, refKey, useRatings } from '../../services/library'
import MediaCard from '../MediaCard/MediaCard'
import './MediaGrid.css'

export default function MediaGrid({ medias, showDates = false, rankedScores }: {
  medias: Media[]; showDates?: boolean; rankedScores?: Map<string, Score>
}) {
  const ratings = useRatings(medias.map(media => reference(media)))
  return (
    <div className="media-grid">
      {medias.map(media => <MediaCard key={mediaKey(media)} media={media} showDate={showDates}
        tracking={ratings.data?.get(refKey(reference(media)))} rankedScore={rankedScores?.get(mediaKey(media))} />)}
    </div>
  )
}
