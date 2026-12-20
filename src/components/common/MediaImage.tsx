import type { ReactNode } from 'react'
import { useMediaUrl } from '../../hooks/useMediaUrl'

interface MediaImageProps {
  mediaId?: string | null
  fallbackUrl?: string | null
  alt: string
  className?: string
  fallback?: ReactNode
}

/**
 * Exibe uma imagem a partir do IndexedDB (`useMediaUrl`) ou de uma URL externa opcional.
 * Nunca utiliza Base64 ou localStorage.
 */
export function MediaImage({
  mediaId,
  fallbackUrl,
  alt,
  className = '',
  fallback = null,
}: MediaImageProps) {
  const blobUrl = useMediaUrl(mediaId)
  const resolvedSrc = blobUrl ?? (fallbackUrl?.trim() ? fallbackUrl.trim() : null)

  if (!resolvedSrc) {
    return <>{fallback}</>
  }

  return <img src={resolvedSrc} alt={alt} className={className} />
}
