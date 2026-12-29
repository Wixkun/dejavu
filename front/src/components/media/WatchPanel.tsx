import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight } from 'lucide-react'
import { useLocale } from '../../i18n'
import { getWatchOffers } from '../../services/tmdb'
import type { Media, WatchProvider } from '../../types/media'
import { imageUrl, tmdbKind } from '../../utils/catalog'

function groupByProvider(sources: [WatchProvider[], string][]) {
  const grouped = new Map<number, { provider: WatchProvider; labels: Set<string> }>()
  for (const [providers, label] of sources) {
    for (const provider of providers) {
      const existing = grouped.get(provider.id)
      if (existing) existing.labels.add(label)
      else grouped.set(provider.id, { provider, labels: new Set([label]) })
    }
  }
  return [...grouped.values()]
}

export function WatchPanel({ media, season = null }: { media: Media; season?: number | null }) {
  const { t } = useLocale()
  const kind = tmdbKind(media.mediaType)
  const { data } = useQuery({
    queryKey: ['watch-offers', kind, media.id, season],
    queryFn: ({ signal }) => getWatchOffers(kind, media.id, season, signal),
    retry: false,
  })
  if (!data) return null

  const included = groupByProvider([
    [data.free, t('details.watchFree')], [data.ads, t('details.watchAds')], [data.subscription, t('details.watchSubscription')],
  ])
  const rentalAndPurchase = groupByProvider([[data.rent, t('details.watchRent')], [data.buy, t('details.watchBuy')]])
  if (!included.length && !rentalAndPurchase.length) return null

  return <section className="catalog-section watch-panel">
    <h2>{t('details.watchTitle')}</h2>
    {[
      { title: t('details.watchIncludedSection'), offers: included },
      { title: t('details.watchPaidSection'), offers: rentalAndPurchase },
    ].filter(group => group.offers.length > 0).map(({ title, offers }) => <section className="watch-group" key={title}>
      <h3>{title}</h3>
      <ul className="watch-list">
        {offers.map(({ provider, labels }) => {
          const logo = imageUrl(provider.logoPath, 'w92')
          return <li key={provider.id}>
            {logo && <img src={logo} alt="" width={40} height={40} loading="lazy" />}
            <div><strong>{provider.name}</strong><span className="muted">{[...labels].join(' · ')}</span></div>
          </li>
        })}
      </ul>
    </section>)}
    <div className="watch-links">
      {data.link && <a className="button button-secondary" href={data.link} target="_blank" rel="noreferrer">
        {t('details.watchOffers')} <ArrowUpRight size={16} aria-hidden="true" />
      </a>}
      <a className="text-link muted" href="https://www.justwatch.com/fr" target="_blank" rel="noreferrer">
        {t('details.watchSource')}
      </a>
    </div>
  </section>
}
