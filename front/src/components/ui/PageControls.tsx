import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../i18n'
import { updatedParams } from '../../utils/catalog'

export function PageHeading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <header className="page-heading"><h1>{title}</h1>{description && <p>{description}</p>}{children}</header>
}

export function Segmented({ label, children }: { label: string; children: ReactNode }) {
  return <div className="segmented" role="group" aria-label={label}>{children}</div>
}

export function Pagination({ page, total, params, busy }: {
  page: number; total: number; params: URLSearchParams; busy: boolean
}) {
  const { t, language } = useLocale()
  if (total <= 1 && page <= 1) return null
  const to = (next: number) => '?' + updatedParams(params, { page: String(next) }, false).toString()
  const format = new Intl.NumberFormat(language)
  return (
    <nav className="pagination" aria-label={t('common.pagination')}>
      {page > 1 ? <Link className="button button-secondary" to={to(page - 1)}><ChevronLeft size={16} />{t('common.previous')}</Link> : <span />}
      <span role="status">{t('common.page', { page: format.format(page), total: format.format(Math.max(total, page)) })}</span>
      {page < total && !busy ? <Link className="button button-secondary" to={to(page + 1)}>{t('common.next')}<ChevronRight size={16} /></Link> : <span />}
    </nav>
  )
}
