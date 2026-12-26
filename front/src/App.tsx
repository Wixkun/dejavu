import { useEffect, useState } from 'react'
import type { Media } from './types/media';
import MediaGrid from './components/MediaGrid/MediaGrid'
import { getMedia } from './services/tmdb'

function App() {
  const [medias, setMedias] = useState<Media[] | null>(null);

  useEffect(() => {
    async function loadMedia() {
      try {
        const results = await Promise.all([
          getMedia(157336, 'movie'),
          getMedia(27205, 'movie'),
          getMedia(155, 'movie'),
          getMedia(603, 'movie'),
          getMedia(550, 'movie'),
          getMedia(680, 'movie'),
          getMedia(238, 'movie'),
          getMedia(13, 'movie'),
        ])
        setMedias(results)
      } catch (error) {
        if (error instanceof Error) {
          console.error(error.message);
        }
      }
    }

    loadMedia();
  }, [])

  if (!medias) {
    return <p>Chargement...</p>;
  }

  return (
    <MediaGrid medias={medias} />
  )
}

export default App
