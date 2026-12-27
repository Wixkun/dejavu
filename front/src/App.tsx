import { useState } from 'react'
import './App.css'
import type { Media } from './types/media'
import MediaGrid from './components/MediaGrid/MediaGrid'
import SearchBar from './components/SearchBar/SearchBar'
import { searchMedia } from './services/tmdb'

function App() {
  const [medias, setMedias] = useState<Media[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSearch(query: string) {
    setIsLoading(true)
    setError(null)

    try {
      const results = await searchMedia(query)
      setMedias(results)
      setHasSearched(true)
    } catch (searchError) {
      setError(
        searchError instanceof Error
          ? searchError.message
          : 'Une erreur est survenue pendant la recherche.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="app">
      <h1>Déjà Vu</h1>
      <SearchBar isLoading={isLoading} onSearch={handleSearch} />

      {error && <p className="app-message app-message-error">{error}</p>}
      {!error && hasSearched && medias.length === 0 && (
        <p className="app-message">Aucun résultat trouvé.</p>
      )}
      {medias.length > 0 && <MediaGrid medias={medias} />}
    </main>
  )
}

export default App
