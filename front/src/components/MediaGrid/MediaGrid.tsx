import type { Media } from '../../types/media'
import MediaCard from '../MediaCard/MediaCard'
import './MediaGrid.css'

interface MediaGridProps {
    medias: Media[];
}

function MediaGrid({ medias }: MediaGridProps) {
    return (
        <div className="media-grid">
            {medias.map((media) => (
                <MediaCard
                    key={`${media.mediaType}-${media.id}`}
                    media={media}
                />
            ))}
        </div>
    )
}

export default MediaGrid
