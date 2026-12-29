import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useLocale } from '../../i18n'
import {
  addMedia, addSeason, deleteEntry, invalidateTracking, reference, saveEntry, useTracking,
} from '../../services/library'
import { detailsQuery } from '../../services/queries'
import type { EditFields, Entry, SeasonItem, Selection, Status } from '../../types/library'
import type { SeasonSummary } from '../../types/media'
import { isoDate } from '../../utils/catalog'
import { Artwork } from '../ui/Artwork'
import { Skeleton } from '../ui/States'
import { LibraryError, RatingSelect, StatusSelect } from './LibraryUI'
import { TrackContext, type TrackTarget } from './TrackContext'

export function TrackProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<TrackTarget | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (target && !dialog.current?.open) dialog.current?.showModal()
  }, [target])
  return <TrackContext.Provider value={setTarget}>
    {children}
    <dialog className="tracking-dialog" ref={dialog} onClose={() => setTarget(null)} aria-labelledby="tracking-title">
      {target && <TrackQuery key={target.media.mediaType + target.media.id + ':' + target.season?.number}
        target={target} close={() => dialog.current?.close()} />}
    </dialog>
  </TrackContext.Provider>
}

function TrackQuery({ target, close }: { target: TrackTarget; close: () => void }) {
  const { t, language } = useLocale()
  const ref = reference(target.media)
  const tracking = useTracking(ref)
  const chooseSeasons = ref.tmdbType === 'TV' && !target.season
  const details = useQuery({ ...detailsQuery(target.media.mediaType, target.media.id, language), enabled: chooseSeasons })
  const entry = tracking.data?.entry ?? null
  const season = target.season ? entry?.seasons.find(item => item.number === target.season?.number && item.status) ?? null : null
  return <>
    <header className="tracking-header">
      <Artwork path={target.season?.posterPath ?? target.media.posterPath} size="w185" />
      <div><h2 id="tracking-title">{target.season?.title ?? target.media.title}</h2>
        {target.season && <p className="muted">{target.media.title}</p>}</div>
      <button type="button" className="icon-button" aria-label={t('common.close')} onClick={close}><X size={20} /></button>
    </header>
    {tracking.isFetching && !tracking.data ? <Skeleton variant="row" /> : tracking.isError
      ? <><LibraryError error={tracking.error} /><button className="button button-secondary" onClick={() => void tracking.refetch()}>{t('common.tryAgain')}</button></>
      : <TrackForm key={season?.version ?? entry?.version ?? 'new'} target={target} entry={entry} season={season}
          choices={details.data?.seasons ?? []} choicesError={chooseSeasons ? details.error : null} close={close} />}
  </>
}

function TrackForm({ target, entry, season, choices, choicesError, close }: {
  target: TrackTarget; entry: Entry | null; season: SeasonItem | null; choices: SeasonSummary[]; choicesError: unknown; close: () => void
}) {
  const { t } = useLocale()
  const client = useQueryClient()
  const isSeason = !!target.season
  const global = !isSeason && target.media.mediaType !== 'movie'
  const existing = isSeason ? season : entry
  const [status, setStatus] = useState<Status>(existing?.status ?? 'PLAN_TO_WATCH')
  const [rating, setRating] = useState(existing?.rating ?? null)
  const [review, setReview] = useState(existing?.review ?? '')
  const [start, setStart] = useState(existing?.startDate ?? '')
  const [end, setEnd] = useState(existing?.endDate ?? '')
  const [episodes, setEpisodes] = useState(season?.episodesWatched ?? 0)
  const [numbers, setNumbers] = useState<number[]>([])
  const [all, setAll] = useState(false)
  const [specials, setSpecials] = useState(false)
  const [initial, setInitial] = useState<Status>('PLAN_TO_WATCH')
  const today = isoDate()
  const tracked = new Set(entry?.seasons.filter(item => item.status).map(item => item.number))
  const available = choices.filter(item => item.airDate && item.airDate <= today && (item.number > 0 || specials))
  const hasSelection = all ? available.some(item => !tracked.has(item.number)) : numbers.length > 0
  const selection: Selection | null = hasSelection ? { status: initial, numbers: all ? [] : numbers, all, includeSpecials: specials } : null
  const fields: EditFields = { status: global ? null : status, rating, review: review || null,
    startDate: global ? null : start || null, endDate: global ? null : end || null }

  const action = useMutation({
    mutationFn: async (operation: 'save' | 'delete') => {
      if (operation === 'delete' && existing?.version != null) return deleteEntry(existing.id, existing.version, isSeason)
      if (existing?.version != null) {
        return saveEntry(existing.id, { ...fields, version: existing.version, episodesWatched: isSeason ? episodes : null,
          ...(global && selection ? { selection } : {}) }, isSeason)
      }
      if (target.season) return addSeason(reference(target.media, target.season.number), fields, episodes)
      return addMedia(reference(target.media), fields, selection)
    },
    onSuccess: () => {
      void invalidateTracking(client)
      close()
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!action.isPending) action.mutate('save')
  }

  return <form className="tracking-form" onSubmit={submit}>
    <fieldset disabled={action.isPending}>
      {!global && <StatusSelect value={status} onChange={setStatus} />}
      {isSeason && <label>{t('library.episodeProgress')}
        <input type="number" min="0" max={Math.max(season?.episodeCount ?? target.season?.episodeCount ?? 100000, season?.episodesWatched ?? 0)}
          value={episodes} onChange={event => setEpisodes(Number(event.target.value))} />
      </label>}
      <RatingSelect value={rating} onChange={setRating} />
      {!global && <div className="field-pair">
        <label>{t('library.startDate')}<input type="date" value={start} max={today} onChange={event => setStart(event.target.value)} /></label>
        <label>{t('library.endDate')}<input type="date" value={end} max={today} min={start || undefined} onChange={event => setEnd(event.target.value)} /></label>
      </div>}
      <label>{t('library.review')}<textarea value={review} maxLength={10000} rows={4} onChange={event => setReview(event.target.value)} /></label>
    </fieldset>
    {global && choices.length > 0 && <fieldset className="season-select-fields" disabled={action.isPending}>
      <legend>{t('library.seasonSelection')}</legend>
      <label className="check-field"><input type="checkbox" checked={all} onChange={event => setAll(event.target.checked)} />{t('library.allSeasons')}</label>
      {all && choices.some(item => item.number === 0) && <label className="check-field">
        <input type="checkbox" checked={specials} onChange={event => setSpecials(event.target.checked)} />{t('library.includeSpecials')}</label>}
      <div className="season-choice">{(all ? available : choices).map(item => <label key={item.number} className="check-field">
        <input type="checkbox" checked={tracked.has(item.number) || all || numbers.includes(item.number)} disabled={all || tracked.has(item.number)}
          onChange={event => setNumbers(current => event.target.checked ? [...current, item.number] : current.filter(number => number !== item.number))} />
        {item.number === 0 ? t('details.specials') + ' · ' : ''}{item.title}{tracked.has(item.number) ? ' · ' + t('library.tracked') : ''}
      </label>)}</div>
      <StatusSelect value={initial} onChange={setInitial} label={t('library.initialStatus')} />
    </fieldset>}
    <LibraryError error={choicesError} />
    <LibraryError error={action.error} />
    <div className="button-group">
      <button type="submit" className="button button-primary" disabled={action.isPending}>{t('library.save')}</button>
      <button type="button" className="button button-secondary" disabled={action.isPending} onClick={close}>{t('library.cancel')}</button>
      {existing?.version != null && <button type="button" className="button button-danger" disabled={action.isPending}
        onClick={() => { if (window.confirm(t('library.confirmDelete'))) action.mutate('delete') }}>
        {t(isSeason ? 'library.deleteSeason' : 'library.delete')}
      </button>}
    </div>
  </form>
}
