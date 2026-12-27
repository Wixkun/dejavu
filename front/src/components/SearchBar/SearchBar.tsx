import { useState, type FormEvent } from 'react'
import './SearchBar.css'

interface SearchBarProps {
  isLoading?: boolean
  onSearch: (query: string) => void
}

function SearchBar({ isLoading = false, onSearch }: SearchBarProps) {
  const [query, setQuery] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedQuery = query.trim()

    if (trimmedQuery) {
      onSearch(trimmedQuery)
    }
  }

  return (
    <form className="search-bar" role="search" onSubmit={handleSubmit}>
      <label className="search-bar-label" htmlFor="media-search">
        Rechercher un film, une série ou un anime
      </label>

      <div className="search-bar-controls">
        <input
          id="media-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Interstellar, Breaking Bad…"
          autoComplete="off"
        />
        <button type="submit" disabled={isLoading || !query.trim()}>
          {isLoading ? 'Recherche…' : 'Rechercher'}
        </button>
      </div>
    </form>
  )
}

export default SearchBar
