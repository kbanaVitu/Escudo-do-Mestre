import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useMediaUrl } from '../../hooks/useMediaUrl'

interface MapLightboxModalProps {
  isOpen: boolean
  title: string
  subtitle?: string
  mediaId?: string | null
  fallbackUrl?: string | null
  onClose: () => void
}

const MIN_ZOOM = 0.5
const MAX_ZOOM = 3
const ZOOM_STEP = 0.25

/**
 * Lightbox em tela cheia com zoom simples para o mestre inspecionar mapas e locais.
 */
export function MapLightboxModal({
  isOpen,
  title,
  subtitle,
  mediaId,
  fallbackUrl,
  onClose,
}: MapLightboxModalProps) {
  const [zoom, setZoom] = useState(1)
  const blobUrl = useMediaUrl(isOpen ? mediaId : null)
  const resolvedSrc = blobUrl ?? (fallbackUrl?.trim() ? fallbackUrl.trim() : null)

  useEffect(() => {
    if (!isOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
      if (event.key === '+' || event.key === '=') {
        setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))
      }
      if (event.key === '-') {
        setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))
      }
      if (event.key === '0') {
        setZoom(1)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen || !resolvedSrc) return null

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/92 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Visualização de mapa: ${title}`}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#2a2438] bg-[#14121d]/95 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h3 className="font-display truncate text-base font-semibold text-[#f3f1f8] sm:text-lg">
            {title}
          </h3>
          {subtitle && (
            <p className="truncate text-xs text-[#a199b5]">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-[#2a2438] bg-[#0b0a10] p-1">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))
              }
              aria-label="Reduzir zoom"
              disabled={zoom <= MIN_ZOOM}
              className="rounded p-1.5 text-[#c5bed9] hover:bg-[#1c1829] hover:text-[#f3f1f8] disabled:opacity-40"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[52px] text-center text-xs font-semibold text-[#f3f1f8]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))
              }
              aria-label="Aumentar zoom"
              disabled={zoom >= MAX_ZOOM}
              className="rounded p-1.5 text-[#c5bed9] hover:bg-[#1c1829] hover:text-[#f3f1f8] disabled:opacity-40"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Resetar zoom para 100%"
              className="rounded p-1.5 text-[#c5bed9] hover:bg-[#1c1829] hover:text-[#f3f1f8]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setZoom(1)
              onClose()
            }}
            aria-label="Fechar visualização do mapa"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-[#c5bed9] hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div
        className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
        onWheel={(event) => {
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault()
            const delta = event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP
            setZoom((z) =>
              Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((z + delta).toFixed(2)))),
            )
          }
        }}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            setZoom(1)
            onClose()
          }
        }}
      >
        <img
          src={resolvedSrc}
          alt={title}
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          className="max-h-[82vh] max-w-full rounded-lg shadow-2xl transition-transform duration-150"
        />
      </div>
    </div>
  )
}
