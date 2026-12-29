import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { CatalogList } from '../../config/catalog'
import { useLocale } from '../../i18n'
import { catalogQuery } from '../../services/queries'
import type { CatalogFilters } from '../../services/catalog'
import type { MediaType } from '../../types/media'
import { EmptyState, ErrorState, Skeleton } from '../ui/States'
import { MediaRow } from './MediaRow'

export interface CatalogSectionProps {
  list: CatalogList
  type: MediaType | 'all'
  title: string
  to: string
  subtitle?: string
  filters?: CatalogFilters
  defer?: boolean
}

export function CatalogSection({ list, type, title, to, subtitle, filters, defer = false }: CatalogSectionProps) {
  const { language, t } = useLocale()
  const [visible, setVisible] = useState(!defer)
  const section = useRef<HTMLElement>(null)
  const query = useQuery({ ...catalogQuery(list, type, language, 1, filters), enabled: visible })

  useEffect(() => {
    if (visible || !section.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        observer.disconnect()
        setVisible(true)
      }
    }, { rootMargin: '550px' })
    observer.observe(section.current)
    return () => observer.disconnect()
  }, [visible])

  if (visible && query.data?.results.length) {
    return <MediaRow title={title} medias={query.data.results.slice(0, 7)} to={to}
      {...(subtitle ? { subtitle } : {})} showDates={list === 'upcoming' || list === 'releases'} />
  }
  return (
    <section className="catalog-section" ref={section}>
      <div className="section-heading"><h2>{title}</h2><Link className="text-link" to={to}>{t('common.seeAll')}<ArrowRight size={15} /></Link></div>
      {query.isPending ? <Skeleton variant="row" waiting={!visible} /> : query.isError
        ? <ErrorState error={query.error} retry={() => void query.refetch()} />
        : <EmptyState>{t(query.data?.locallyFiltered ? 'common.filteredEmpty' : 'common.empty')}</EmptyState>}
    </section>
  )
}
