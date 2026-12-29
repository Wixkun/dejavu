import { useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useLocale } from '../i18n'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { api, resetCsrf } from '../services/api'
import { clearPrivate, login, logout, sessionKey, sessionQuery, useSession } from '../services/library'
import type { Profile } from '../types/library'
import { LibraryError } from '../components/library/LibraryUI'
import { PageHeading } from '../components/ui/PageControls'
import { ErrorState, Skeleton } from '../components/ui/States'
import { Brand, ProgramStrip } from '../components/ui/Brand'

export function PrivateRoutes() {
  const session = useSession()
  const location = useLocation()
  if (session.isPending) return <Skeleton variant="detail" />
  if (session.isError) return <ErrorState error={session.error} retry={() => void session.refetch()} />
  if (!session.data) return <Navigate replace to={'/login?' + new URLSearchParams({ next: location.pathname + location.search })} />
  return <Outlet />
}

function SafeForm({ children, submit }: { children: ReactNode; submit: (data: FormData) => void }) {
  function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    submit(new FormData(event.currentTarget))
  }
  return <form className="account-form" onSubmit={handle}>{children}</form>
}

function nextLocation(value: string | null) {
  if (!value?.startsWith('/') || value.startsWith('//') || /[\\\r\n]/.test(value)) return '/library'
  return value
}

export function LoginPage() {
  const { t } = useLocale()
  useDocumentTitle(t('library.login'))
  const [params] = useSearchParams()
  const client = useQueryClient()
  const session = useSession()
  const next = nextLocation(params.get('next'))
  const action = useMutation({
    mutationFn: (data: FormData) => login(String(data.get('username') ?? ''), String(data.get('password') ?? '')),
    onSuccess: async () => {
      clearPrivate(client)
      await client.invalidateQueries({ queryKey: sessionKey })
      await client.fetchQuery(sessionQuery)
    },
  })
  if (session.data) return <Navigate replace to={next} />
  return <div className="account-page login-page">
    <div className="login-brand"><Brand /><ProgramStrip /></div>
    <PageHeading title={t('library.login')} />
    <SafeForm submit={data => { if (!action.isPending) action.mutate(data) }}>
      <label>{t('library.username')}<input name="username" required maxLength={40} autoComplete="username" /></label>
      <label>{t('library.password')}<input name="password" required type="password" autoComplete="current-password" /></label>
      <LibraryError error={action.error} />
      <button type="submit" className="button button-primary" disabled={action.isPending}>{t('library.login')}</button>
    </SafeForm>
  </div>
}

export function AccountPage() {
  const { t } = useLocale()
  const client = useQueryClient()
  const navigate = useNavigate()
  const { data: user } = useSession()
  useDocumentTitle(t('library.account'))
  const leave = () => {
    resetCsrf()
    client.setQueryData(sessionKey, null)
    clearPrivate(client)
    void navigate('/login', { replace: true })
  }
  const action = useMutation({
    mutationFn: (data: FormData) => api<void>('/account/password', { method: 'PUT', data: {
      currentPassword: data.get('currentPassword'), newPassword: data.get('newPassword'),
    }}), onSuccess: leave,
  })
  const signOut = useMutation({ mutationFn: logout, onSuccess: leave })
  return <div className="account-page"><PageHeading title={t('library.account')} {...(user ? { description: user.displayName } : {})} />
    <SafeForm submit={data => { if (!action.isPending) action.mutate(data) }}>
      <h2>{t('library.changePassword')}</h2>
      <label>{t('library.currentPassword')}<input name="currentPassword" required type="password" autoComplete="current-password" /></label>
      <label>{t('library.newPassword')}<input name="newPassword" required minLength={12} maxLength={72} type="password" autoComplete="new-password" /></label>
      <p className="muted">{t('library.passwordHint')}</p>
      <LibraryError error={action.error} />
      <button type="submit" className="button button-primary" disabled={action.isPending}>{t('library.changePassword')}</button>
    </SafeForm>
    <div className="button-group account-actions">
      <button type="button" className="button button-secondary" disabled={signOut.isPending} onClick={() => signOut.mutate()}>{t('library.logout')}</button>
      {user?.role === 'ADMIN' && <Link className="button button-secondary" to="/admin">{t('library.admin')}</Link>}
    </div><LibraryError error={signOut.error} />
  </div>
}

export function AdminPage() {
  const { t } = useLocale()
  useDocumentTitle(t('library.admin'))
  const client = useQueryClient()
  const { data: user } = useSession()
  const [formKey, setFormKey] = useState(0)
  const query = useQuery({
    queryKey: ['users', user?.id], queryFn: ({ signal }) => api<Profile[]>('/admin/users', { signal }),
    enabled: user?.role === 'ADMIN',
  })
  const create = useMutation({
    mutationFn: (form: FormData) => api<Profile>('/admin/users', { method: 'POST', data: Object.fromEntries(form) }),
    onSuccess: () => {
      setFormKey(key => key + 1)
      void client.invalidateQueries({ queryKey: ['users'] })
    },
  })
  if (user?.role !== 'ADMIN') return <Navigate replace to="/account" />
  return <div className="account-page"><PageHeading title={t('library.admin')} />
    <SafeForm key={formKey} submit={data => { if (!create.isPending) create.mutate(data) }}>
      <h2>{t('library.createAccount')}</h2>
      <label>{t('library.username')}<input name="username" required minLength={3} maxLength={40} autoComplete="off" /></label>
      <label>{t('library.displayName')}<input name="displayName" required maxLength={80} /></label>
      <label>{t('library.password')}<input name="password" required minLength={12} maxLength={72} autoComplete="new-password" type="password" /></label>
      <p className="muted">{t('library.passwordHint')}</p>
      <LibraryError error={create.error} />
      <button type="submit" className="button button-primary" disabled={create.isPending}>{t('library.createAccount')}</button>
    </SafeForm>
    <section className="catalog-section"><h2>{t('library.users')}</h2>
      {query.isPending ? <Skeleton variant="row" /> : query.isError ? <LibraryError error={query.error} />
        : <ul className="account-users">{query.data.map(member => <li key={member.id}>
            <strong>{member.displayName}</strong> <span className="muted">@{member.username} · {member.role}</span>
          </li>)}</ul>}
    </section>
  </div>
}
