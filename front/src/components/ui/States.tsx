import type { ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'
import { useLocale } from '../../i18n'
import { TmdbError } from '../../services/tmdb'
import { ProgramStrip } from './Brand'

export function Skeleton({ variant = 'grid', waiting = false }: {
  variant?: 'grid' | 'row' | 'hero' | 'detail'; waiting?: boolean
}) {
  const { t } = useLocale()
  return (
    <div className={'loading loading-' + variant} role={waiting ? undefined : 'status'}
      aria-hidden={waiting || undefined} aria-label={waiting ? undefined : t('common.loading')}>
      {variant === 'detail' ? <div className="skeleton-detail-layout">
        <div className="skeleton skeleton-poster" />
        <div><div className="skeleton skeleton-title" /><div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line" /><div className="skeleton skeleton-line" /></div>
      </div> : variant === 'hero' ? <div className="skeleton skeleton-feature" /> : (
        <div className={variant === 'grid' ? 'media-grid' : 'skeleton-row'}>
          {Array.from({ length: 6 }, (_, index) => (
            <div className="skeleton-card" key={index}>
              <div className="skeleton skeleton-poster" />
              <div className="skeleton skeleton-line" />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t } = useLocale()
  let key = 'generic'
  if (error instanceof TmdbError) {
    if (error.code === 'catalog_unconfigured') key = 'token'
    if (error.status === 401 || error.status === 403) key = 'auth'
    if (error.status === 404) key = 'notFound'
    if (error.status === 429) key = 'rate'
  }
  return (
    <div className="state state-error" role="alert">
      <AlertCircle aria-hidden="true" size={23} />
      <p>{t('errors.' + key)}</p>
      {retry && <button className="button button-secondary" type="button" onClick={retry}>{t('common.tryAgain')}</button>}
    </div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="state state-empty"><ProgramStrip /><div>{children}</div></div>
}
