import { createContext, useContext } from 'react'
import type { Media, SeasonSummary } from '../../types/media'

export interface TrackTarget {
  media: Media
  season?: Pick<SeasonSummary, 'number' | 'title' | 'posterPath' | 'episodeCount'>
}

export const TrackContext = createContext<((target: TrackTarget) => void) | null>(null)
export function useTrack() { return useContext(TrackContext) }
