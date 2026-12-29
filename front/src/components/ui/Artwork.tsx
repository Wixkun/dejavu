import { useState } from 'react'
import { Film, ImageOff } from 'lucide-react'
import { imageUrl } from '../../utils/catalog'
import { useLocale } from '../../i18n'

interface ArtworkProps {
  path: string | null
  size: Parameters<typeof imageUrl>[1]
  alt?: string
  variant?: 'poster' | 'backdrop' | 'portrait' | 'still'
  priority?: boolean
}

export function Artwork({ path, size, alt = '', variant = 'poster', priority = false }: ArtworkProps) {
  const { t } = useLocale()
  const src = imageUrl(path, size)
  const [failedSrc, setFailedSrc] = useState<string>()
  const fallback = !src || src === failedSrc

  return (
    <div className={'artwork artwork-' + variant}>
      {fallback ? (
        <span className="artwork-fallback" role={alt ? 'img' : undefined} aria-label={alt ? t('common.noImage') : undefined}>
          {variant === 'poster' ? <Film aria-hidden="true" /> : <ImageOff aria-hidden="true" />}
        </span>
      ) : (
        <img src={src} alt={alt} loading={priority ? 'eager' : 'lazy'}
          srcSet={variant === 'backdrop' ? imageUrl(path, 'w780') + ' 780w, ' + src + ' 1280w' : undefined}
          sizes={variant === 'backdrop' ? '(min-width: 1000px) calc(100vw - 228px), 100vw' : undefined}
          fetchPriority={priority ? 'high' : 'auto'} onError={() => setFailedSrc(src)} />
      )}
    </div>
  )
}
