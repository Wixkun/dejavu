import { lazy, Suspense } from 'react'
import { createBrowserRouter, RouterProvider, Outlet } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import AppLayout from './components/layout/AppLayout'
import { Skeleton } from './components/ui/States'
import { queryClient } from './services/queries'
import Home from './pages/Home'
import { About, NotFound } from './pages/StaticPages'
import { AccountPage, AdminPage, LoginPage, PrivateRoutes } from './pages/Account'

const Search = lazy(() => import('./pages/Search'))
const Universe = lazy(() => import('./pages/Universe'))
const Discover = lazy(() => import('./pages/Discover'))
const Catalog = lazy(() => import('./pages/Catalog'))
const MediaDetails = lazy(() => import('./pages/MediaDetails'))
const SeasonDetails = lazy(() => import('./pages/SeasonDetails'))
const Library = lazy(() => import('./pages/Library'))
const Statistics = lazy(() => import('./pages/Statistics'))

const router = createBrowserRouter([{
  element: <AppLayout />,
  children: [{
    element: <Suspense fallback={<Skeleton variant="detail" />}><Outlet /></Suspense>,
    children: [
      { index: true, element: <Home /> },
      { path: 'search', element: <Search /> },
      { path: 'movies', element: <Universe type="movie" /> },
      { path: 'series', element: <Universe type="serie" /> },
      { path: 'anime', element: <Universe type="anime" /> },
      { path: 'trending', element: <Catalog key="trending" list="trending" /> },
      { path: 'popular', element: <Catalog key="popular" list="popular" /> },
      { path: 'top-rated', element: <Catalog key="top-rated" list="top-rated" /> },
      { path: 'releases', element: <Catalog key="releases" list="releases" /> },
      { path: 'upcoming', element: <Catalog key="upcoming" list="upcoming" /> },
      { path: 'discover', element: <Discover /> },
      { path: 'movie/:id', element: <MediaDetails type="movie" /> },
      { path: 'serie/:id', element: <MediaDetails type="serie" /> },
      { path: 'anime/:id', element: <MediaDetails type="anime" /> },
      { path: 'serie/:id/season/:number', element: <SeasonDetails type="serie" /> },
      { path: 'anime/:id/season/:number', element: <SeasonDetails type="anime" /> },
      { path: 'about', element: <About /> },
      { path: 'login', element: <LoginPage /> },
      { element: <PrivateRoutes />, children: [
        { path: 'library', element: <Library /> },
        { path: 'library/movies', element: <Library key="movies" type="movie" /> },
        { path: 'library/series', element: <Library key="series" type="serie" /> },
        { path: 'library/anime', element: <Library key="anime" type="anime" /> },
        { path: 'statistics', element: <Statistics /> },
        { path: 'account', element: <AccountPage /> },
        { path: 'admin', element: <AdminPage /> },
      ] },
      { path: '*', element: <NotFound /> },
    ],
  }],
}])

export default function App() {
  return <QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>
}
