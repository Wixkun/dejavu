import { Star } from 'lucide-react'
import { useLocale } from '../../i18n'
import { formatNumber } from '../../utils/catalog'

export function Rating({ value, votes, compact = false }: { value: number | null; votes?: number; compact?: boolean }) {
  const { t, language } = useLocale()
  if (value === null || votes === 0) {
    return compact ? null : <span className="muted">{t('common.unrated')}</span>
  }
  const score = formatNumber(value, language, 1)
  return (
    <span className={compact ? 'rating rating-compact' : 'rating'}>
      <Star aria-hidden="true" size={14} fill="currentColor" />
      <span>{score}<span className="rating-denominator">/10</span></span>
      <span className="rating-source">TMDB</span>
      {votes !== undefined && !compact && (
        <span className="muted">{t('common.votes', { count: votes, value: formatNumber(votes, language) })}</span>
      )}
    </span>
  )
}
