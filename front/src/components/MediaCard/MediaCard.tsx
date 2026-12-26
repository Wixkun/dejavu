import './MediaCard.css'
import type { Media } from '../../types/media'

interface MediaCardProps {
    media: Media;
}

function MediaCard({ media }: MediaCardProps) {

    const year = media.releaseDate?.slice(0, 4) || "—";

    const mediaTypeLabels = {
        movie: "Film",
        serie: "Série",
        anime: "Anime"
    };

    return (
        <article className="media-card">
            <div className="media-card-poster">
                {media.posterPath ? (
                    <img
                        src={media.posterPath}
                        alt={media.title}
                        loading="lazy"
                    />
                ) : (
                    <div className="media-card-placeholder">
                        Aucune affiche
                    </div>
                )}
            </div>

            <div className="media-card-body">
                <h2 className="media-card-title">
                    {media.title}
                </h2>

                <div className="media-card-meta">
                    {year} · {mediaTypeLabels[media.mediaType]}
                </div>

                <div className="media-card-rating">
                    <span className="media-card-rating-score">
                        ★ {Math.round(media.ratingAverage * 100) / 100}/10
                    </span>

                    <span className="media-card-rating-count">
                        {media.ratingCount.toLocaleString("fr-FR")} avis
                    </span>
                </div>
            </div>

            <div className="media-card-footer">
                <button type="button">+ Add to list</button>
            </div>
        </article>
    )
}

export default MediaCard