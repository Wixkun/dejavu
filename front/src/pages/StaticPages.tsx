import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { tmdbLogo, tmdbNotice, tmdbWebsite } from '../config/catalog'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useLocale } from '../i18n'
import { PageHeading } from '../components/ui/PageControls'

export function About() {
  const { t } = useLocale()
  useDocumentTitle(t('nav.about'))
  return (
    <div className="about-page">
      <PageHeading title={t('nav.about')} description={t('about.intro')} />
      <p>{t('about.classification')}</p>
      <section className="about-credits">
        <h2>{t('about.credits')}</h2>
        <a className="tmdb-logo" href={tmdbWebsite}><img src={tmdbLogo} width="100" alt="TMDB" /></a>
        <p>{t('about.source')}</p>
        <p>{t('about.independent')}</p>
        <p lang="en">{tmdbNotice}</p>
        <a className="text-link" href={tmdbWebsite}>The Movie Database<ArrowUpRight size={16} /></a>
      </section>
    </div>
  )
}

export function NotFound() {
  const { t } = useLocale()
  useDocumentTitle(t('errors.pageTitle'))
  return (
    <div className="not-found">
      <span className="error-number">404</span>
      <PageHeading title={t('errors.pageTitle')} description={t('errors.pageText')} />
      <Link className="button button-primary" to="/"><ArrowLeft size={17} />{t('errors.backHome')}</Link>
    </div>
  )
}
