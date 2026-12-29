import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Media } from '../../types/media'
import { mediaKey } from '../../utils/catalog'
import { reference, refKey, useRatings } from '../../services/library'
import { useLocale } from '../../i18n'
import MediaCard from '../MediaCard/MediaCard'

export function MediaRow({ title, subtitle, medias, to, showDates = false, action }: {
  title: string; subtitle?: string; medias: Media[]; to?: string; showDates?: boolean; action?: ReactNode
}) {
  const { t } = useLocale()
  const id = useId()
  const row = useRef<HTMLDivElement>(null)
  const ratings = useRatings(medias.map(media => reference(media)))
  const [edges, setEdges] = useState({ start: true, end: true })

  useEffect(() => {
    const element = row.current
    if (!element) return
    const update = () => setEdges({
      start: element.scrollLeft <= 1,
      end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1,
    })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    element.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      element.removeEventListener('scroll', update)
    }
  }, [medias.length])

  function scroll(direction: number) {
    const element = row.current
    if (!element) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: reduced ? 'instant' : 'smooth' })
  }

  return (
    <section className="catalog-section" aria-labelledby={id}>
      <div className="section-heading">
        <div><h2 id={id}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <div className="row-actions">
          {to && <Link className="text-link" to={to}>{t('common.seeAll')}<ArrowRight size={15} /></Link>}
          {(!edges.start || !edges.end) && (
            <div className="row-arrows">
              <button type="button" className="icon-button" disabled={edges.start} aria-label={t('common.previous')} onClick={() => scroll(-1)}><ChevronLeft size={19} /></button>
              <button type="button" className="icon-button" disabled={edges.end} aria-label={t('common.next')} onClick={() => scroll(1)}><ChevronRight size={19} /></button>
            </div>
          )}
        </div>
      </div>
      {action}
      <div className="media-row" ref={row}>
        {medias.map(media => <MediaCard key={mediaKey(media)} media={media} showDate={showDates}
          tracking={ratings.data?.get(refKey(reference(media)))} />)}
      </div>
    </section>
  )
}
