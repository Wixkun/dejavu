import { useEffect } from 'react'
import { projectName } from '../config/catalog'

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? title + ' · ' + projectName : projectName
  }, [title])
}
