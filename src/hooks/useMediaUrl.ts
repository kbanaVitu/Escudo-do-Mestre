import { useEffect, useState } from 'react'
import { db } from '../db/database'

/**
 * Resolve um `mediaId` armazenado como Blob na tabela `media` do IndexedDB
 * para uma Object URL temporária, revogando-a automaticamente ao trocar
 * o ID ou desmontar o componente para evitar vazamento de memória.
 */
export function useMediaUrl(mediaId?: string | null): string | null {
  const [entry, setEntry] = useState<{ mediaId: string; url: string } | null>(
    null,
  )

  useEffect(() => {
    if (!mediaId) return

    let isCancelled = false
    let objectUrl: string | null = null

    void db.media
      .get(mediaId)
      .then((record) => {
        if (isCancelled) return

        if (!record) {
          setEntry(null)
          return
        }

        objectUrl = URL.createObjectURL(record.blob)
        setEntry({ mediaId, url: objectUrl })
      })
      .catch(() => {
        if (!isCancelled) {
          setEntry(null)
        }
      })

    return () => {
      isCancelled = true
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [mediaId])

  if (!mediaId || entry?.mediaId !== mediaId) {
    return null
  }

  return entry.url
}
