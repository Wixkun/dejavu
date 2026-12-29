import { Link } from 'react-router-dom'
import { projectName } from '../../config/catalog'
import type { MediaType } from '../../types/media'

export function Brand() {
  return <Link className="brand" to="/" aria-label={projectName}>
    <span className="brand-mark" aria-hidden="true" />
    <span className="brand-wordmark" aria-hidden="true" />
  </Link>
}

export function ProgramMark({ type }: { type: MediaType }) {
  return <svg className={'program-mark program-' + type} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {type === 'movie' && <path fillRule="evenodd" d="M2 2h10a10 10 0 0 1 0 20H2V2Zm5 5v10h5a5 5 0 0 0 0-10H7Z" />}
    {type === 'serie' && <path d="M2 2h10v10H2zM12 12h10v10H12zM16 2h6v6h-6zM2 16h6v6H2z" />}
    {type === 'anime' && <path d="M12 0l2.9 8.3 8.8-2.4-5.8 6.4 5.2 6.7-8.3-2.7L12 24l-2.8-7.7L.9 19l5.2-6.7L.3 5.9l8.8 2.4L12 0Z" />}
  </svg>
}

export function ProgramStrip() {
  return <span className="program-strip" aria-hidden="true">
    <ProgramMark type="movie" />
    <ProgramMark type="serie" />
    <ProgramMark type="anime" />
  </span>
}
