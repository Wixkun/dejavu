import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BookmarkPlus, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useLocale } from '../../i18n'
import { addCollection, invalidateTracking, reference, refKey, useRatings, useSession } from '../../services/library'
import type { Status } from '../../types/library'
import type { Media } from '../../types/media'
import { Artwork } from '../ui/Artwork'
import { Skeleton } from '../ui/States'
import { LibraryError, RatingSelect, StatusSelect } from './LibraryUI'

export function CollectionAddButton({ id, title, films }: { id: number; title: string; films: Media[] }) {
  const { t } = useLocale()
  const session = useSession()
  const location = useLocation()
  const client = useQueryClient()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [open, setOpen] = useState(false)
  const [added, setAdded] = useState<number | null>(null)
  const action = useMutation({
    mutationFn: ({ status, selection }: { status: Status; selection: { tmdbId: number; rating: number | null }[] }) =>
      addCollection(id, status, selection),
    onSuccess: result => {
      setAdded(result.added)
      dialog.current?.close()
      void invalidateTracking(client)
    },
  })

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal()
  }, [open])

  if (session.isPending) return null
  const label = t('library.addCollection')
  if (!session.data) {
    const login = '/login?' + new URLSearchParams({ next: location.pathname + location.search })
    return <div className="collection-actions">
      <Link to={login} className="button button-secondary"><BookmarkPlus size={16} aria-hidden="true" />{label}</Link>
    </div>
  }

  const close = () => dialog.current?.close()
  return <div className="collection-actions">
    <button className="button button-secondary" type="button" onClick={() => {
      action.reset()
      setAdded(null)
      setOpen(true)
    }}><BookmarkPlus size={16} aria-hidden="true" />{label}</button>
    <p className="tracking-hint collection-result" role="status">{added === null ? null : added === 0
      ? t('library.collectionAlreadyAdded') : t('library.collectionAdded', { count: added })}</p>
    <dialog ref={dialog} className="tracking-dialog collection-dialog" aria-labelledby={titleId}
      onClose={() => setOpen(false)} onCancel={event => { if (action.isPending) event.preventDefault() }}>
      <header className="tracking-header collection-header">
        <div><h2 id={titleId}>{label}</h2><p className="muted">{title}</p></div>
        <button type="button" className="icon-button" aria-label={t('common.close')} onClick={close} disabled={action.isPending}>
          <X size={20} />
        </button>
      </header>
      {open && <CollectionForm films={films} pending={action.isPending} error={action.error} close={close}
        save={(status, selection) => action.mutate({ status, selection })} />}
    </dialog>
  </div>
}

function CollectionForm({ films, pending, error, close, save }: {
  films: Media[]; pending: boolean; error: unknown; close: () => void
  save: (status: Status, selection: { tmdbId: number; rating: number | null }[]) => void
}) {
  const { t } = useLocale()
  const tracking = useRatings(films.map(film => reference(film)))
  const [status, setStatus] = useState<Status>('PLAN_TO_WATCH')
  const [ratings, setRatings] = useState<Record<number, number | null>>({})
  const entries = tracking.data

  if (tracking.isPending) return <Skeleton variant="row" />
  if (!entries) return <>
    <LibraryError error={tracking.error} />
    <button type="button" className="button button-secondary" onClick={() => void tracking.refetch()}>{t('common.tryAgain')}</button>
  </>

  const rows = films.map(film => ({ film, tracked: entries.get(refKey(reference(film)))?.mediaId != null }))
  const newFilms = rows.filter(row => !row.tracked)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!pending && newFilms.length) {
      save(status, newFilms.map(({ film }) => ({ tmdbId: film.id, rating: ratings[film.id] ?? null })))
    }
  }

  return <form className="tracking-form" onSubmit={submit}>
    <fieldset disabled={pending}>
      {newFilms.length > 0 ? <StatusSelect value={status} onChange={setStatus} label={t('library.collectionStatus')} />
        : <p>{t('library.collectionAlreadyAdded')}</p>}
      <ul className="collection-films">
        {rows.map(({ film, tracked }) => <li key={film.id}>
          <Artwork path={film.posterPath} size="w92" />
          <div className="collection-film-name"><strong>{film.title}</strong>
            {film.releaseDate && <span className="muted">{film.releaseDate.slice(0, 4)}</span>}
          </div>
          {tracked ? <span className="status-badge status-neutral">{t('library.collectionFilmTracked')}</span>
            : <RatingSelect value={ratings[film.id] ?? null} accessibleLabel={t('library.collectionFilmRating', { title: film.title })}
                onChange={rating => setRatings(current => ({ ...current, [film.id]: rating }))} />}
        </li>)}
      </ul>
    </fieldset>
    <LibraryError error={error} />
    <div className="button-group">
      {newFilms.length > 0 && <button type="submit" className="button button-primary" disabled={pending}>
        {t(pending ? 'library.collectionSaving' : 'library.collectionSubmit', { count: newFilms.length })}
      </button>}
      <button type="button" className="button button-secondary" onClick={close} disabled={pending}>
        {t(newFilms.length ? 'library.cancel' : 'common.close')}
      </button>
    </div>
  </form>
}
