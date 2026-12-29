import { BookmarkPlus, Pencil } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useLocale } from '../../i18n'
import { useSession } from '../../services/library'
import { useTrack, type TrackTarget } from './TrackContext'

export function TrackButton({ target, tracked = false, compact = false }: {
  target: TrackTarget; tracked?: boolean; compact?: boolean
}) {
  const { t } = useLocale()
  const session = useSession()
  const open = useTrack()
  const location = useLocation()
  const login = '/login?' + new URLSearchParams({ next: location.pathname + location.search })
  const label = t('library.' + (target.season ? tracked ? 'editSeason' : 'trackSeason' : tracked ? 'edit' : 'add'))
  const icon = tracked ? <Pencil size={16} aria-hidden="true" /> : <BookmarkPlus size={16} aria-hidden="true" />
  if (compact && !session.data) return null
  if (session.isPending) return null
  if (!session.data) return <Link className="button button-secondary" to={login}>{icon}{label}</Link>
  return <button type="button" className={compact ? 'icon-button' : 'button button-primary'}
    aria-label={label} title={label} onClick={() => open?.(target)}>{icon}{!compact && label}</button>
}
