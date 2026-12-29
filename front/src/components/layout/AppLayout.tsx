import { useEffect, useRef, useState } from 'react'
import {
  CalendarClock, CalendarDays, Compass, Film, Flame, Globe2, House, Info,
  LibraryBig, BarChart3, UserRound, Menu, Search, Sparkles, Trophy, Tv, X, type LucideIcon,
} from 'lucide-react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router-dom'
import { tmdbLogo, tmdbNotice, tmdbWebsite } from '../../config/catalog'
import { setLanguage, useLocale } from '../../i18n'
import SearchBar from '../SearchBar/SearchBar'
import { useSession } from '../../services/library'
import { TrackProvider } from '../library/TrackProvider'
import { Brand, ProgramMark } from '../ui/Brand'
import type { MediaType } from '../../types/media'

type Item = { to: string; label: string } & ({ icon: LucideIcon } | { type: MediaType })
const home = { to: '/', label: 'home', icon: House }
const search = { to: '/search', label: 'search', icon: Search }
const discover = { to: '/discover', label: 'discover', icon: Compass }
const topRated = { to: '/top-rated', label: 'top-rated', icon: Trophy }
const library = { to: '/library', label: 'library.navLibrary', icon: LibraryBig }
const groups: { label: string; items: Item[] }[] = [
  { label: 'main', items: [home, search, discover] },
  { label: 'library.navLibrary', items: [
    library, { to: '/library/movies', label: 'movies', icon: Film }, { to: '/library/series', label: 'series', icon: Tv },
    { to: '/library/anime', label: 'anime', icon: Sparkles }, { to: '/statistics', label: 'library.statistics', icon: BarChart3 },
  ] },
  { label: 'universes', items: [
    { to: '/movies', label: 'movies', type: 'movie' },
    { to: '/series', label: 'series', type: 'serie' },
    { to: '/anime', label: 'anime', type: 'anime' },
  ] },
  { label: 'discovery', items: [
    { to: '/trending', label: 'trending', icon: Flame },
    { to: '/popular', label: 'popular', icon: Sparkles },
    topRated,
    { to: '/releases', label: 'releases', icon: CalendarDays },
    { to: '/upcoming', label: 'upcoming', icon: CalendarClock },
  ] },
  { label: 'information', items: [{ to: '/about', label: 'about', icon: Info }] },
]

function navKey(value: string) { return value.includes('.') ? value : 'nav.' + value }

function NavItem({ item, onClick }: { item: Item; onClick?: () => void }) {
  const { t } = useLocale()
  const { pathname } = useLocation()
  const descendant = (item.to === '/movies' && pathname.startsWith('/movie/'))
    || (item.to === '/series' && pathname.startsWith('/serie/'))
  return <NavLink end={item.to === '/library'} to={item.to} onClick={onClick}
    className={({ isActive }) => isActive || descendant ? 'active' : undefined}>
    {'type' in item ? <ProgramMark type={item.type} /> : <item.icon size={18} aria-hidden="true" />}
    <span>{t(navKey(item.label))}</span>
  </NavLink>
}

function GroupLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useLocale()
  return groups.map(group => (
    <nav key={group.label} className="nav-group" aria-label={t(navKey(group.label))}>
      <p>{t(navKey(group.label))}</p>
      {group.items.map(item => <NavItem key={item.to} item={item} {...(onNavigate ? { onClick: onNavigate } : {})} />)}
    </nav>
  ))
}

function GlobalSearch() {
  const [value, setValue] = useState('')
  const navigate = useNavigate()
  return <SearchBar compact value={value} onChange={setValue} onSearch={query => {
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    void navigate({ pathname: '/search', search: params.toString() })
  }} />
}

function attributionLogo() {
  return <a className="tmdb-logo" href={tmdbWebsite}><img src={tmdbLogo} alt="TMDB" width="72" /></a>
}

export default function AppLayout() {
  const { t, language } = useLocale()
  const session = useSession()
  const { pathname, search: locationSearch } = useLocation()
  const menu = useRef<HTMLDialogElement>(null)
  const main = useRef<HTMLElement>(null)
  const lastPath = useRef(pathname)
  const match = groups.flatMap(group => group.items).find(item => item.to === pathname)
  const detail = pathname.split('/')[1]
  const detailLabel = detail === 'movie' ? 'movies' : detail === 'serie' ? 'series' : detail === 'anime' ? 'anime' : null

  useEffect(() => {
    if (pathname !== lastPath.current) {
      main.current?.focus({ preventScroll: true })
      lastPath.current = pathname
    }
  }, [pathname])

  return <TrackProvider>
    <div className="app-shell">
      <a className="skip-link" href="#main-content">{t('common.skip')}</a>
      <aside className="sidebar">
        <Brand />
        <GroupLinks />
      </aside>

      <div className="app-body">
        <header className="topbar">
          <div className="topbar-inner">
            <div className="desktop-crumb">
              {detailLabel && !match
                ? <Link to={'/' + detailLabel}>{t('nav.' + detailLabel)}</Link>
                : <span>{t(match ? navKey(match.label) : pathname === '/login' ? 'library.login'
                  : pathname === '/account' ? 'library.account' : pathname === '/admin' ? 'library.admin' : 'errors.pageTitle')}</span>}
            </div>
            <div className="mobile-brand"><Brand /></div>
            <div className="topbar-controls">
              <div className="global-search"><GlobalSearch key={pathname + locationSearch} /></div>
              <label className="language-select">
                <Globe2 size={17} aria-hidden="true" />
                <span className="sr-only">{t('nav.language')}</span>
                <select value={language} onChange={event => setLanguage(event.target.value === 'en' ? 'en' : 'fr')}>
                  <option value="fr">FR</option><option value="en">EN</option>
                </select>
              </label>
              <Link className="icon-button" to={session.data ? '/account' : '/login'}
                aria-label={t(session.data ? 'library.account' : 'library.login')}
                title={session.data?.displayName ?? t('library.login')}><UserRound size={18} /></Link>
            </div>
          </div>
        </header>

        <main className="main-content" id="main-content" tabIndex={-1} ref={main}><Outlet /></main>

        <footer>
          <div className="footer-brand"><Brand /></div>
          <div className="footer">
            {attributionLogo()}
            <div><p>{t('about.footer')}</p><p lang="en">{tmdbNotice}</p></div>
            <Link className="text-link" to="/about">{t('nav.about')}</Link>
          </div>
        </footer>
      </div>

      <nav className="mobile-nav" aria-label={t('nav.mobile')}>
        {[home, search, discover, library].map(item => <NavItem key={item.to} item={item} />)}
        <button type="button" aria-haspopup="dialog" aria-controls="mobile-menu" onClick={() => menu.current?.showModal()}>
          <Menu size={19} aria-hidden="true" /><span>{t('nav.menu')}</span>
        </button>
      </nav>
      <dialog id="mobile-menu" className="mobile-menu" ref={menu} aria-labelledby="mobile-menu-title"
        onClick={event => { if (event.target === event.currentTarget) menu.current?.close() }}>
        <div className="mobile-menu-panel">
          <header><h2 id="mobile-menu-title">{t('nav.menu')}</h2>
            <button type="button" className="icon-button" autoFocus aria-label={t('common.close')} onClick={() => menu.current?.close()}><X size={20} /></button>
          </header>
          <GroupLinks onNavigate={() => menu.current?.close()} />
        </div>
      </dialog>
      <ScrollRestoration />
    </div>
  </TrackProvider>
}
