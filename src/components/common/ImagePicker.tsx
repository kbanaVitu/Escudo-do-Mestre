import { ImagePlus, Link2, type LucideIcon, Trash2, Upload } from 'lucide-react'
import { type ChangeEvent, useEffect, useId, useRef, useState } from 'react'
import { useMediaUrl } from '../../hooks/useMediaUrl'
import type { ImageDraft } from '../../types/campaign'
import { GradientFallback } from './GradientFallback'

interface ImagePickerProps {
  label?: string
  value: ImageDraft
  onChange: (next: ImageDraft) => void
  fallbackIcon?: LucideIcon
  fallbackLabel?: string
  accentColor?: string
  aspectClass?: string
}

/**
 * Seletor reutilizável de imagem: permite URL externa OU upload de arquivo local
 * (armazenado como Blob no IndexedDB ao salvar o formulário — nunca Base64/localStorage).
 */
export function ImagePicker({
  label = 'Imagem',
  value,
  onChange,
  fallbackIcon = ImagePlus,
  fallbackLabel = 'Sem imagem',
  accentColor,
  aspectClass = 'h-36',
}: ImagePickerProps) {
  const [mode, setMode] = useState<'upload' | 'url'>(() =>
    !value.pendingFile && !value.mediaId && value.url ? 'url' : 'upload',
  )
  const [error, setError] = useState<string | null>(null)
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewRef = useRef<string | null>(null)
  const fileInputId = useId()
  const urlInputId = useId()

  const storedMediaUrl = useMediaUrl(value.pendingFile ? null : value.mediaId)

  function replacePendingPreview(nextUrl: string | null) {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current)
    }
    previewRef.current = nextUrl
    setPendingPreviewUrl(nextUrl)
  }

  useEffect(() => {
    return () => {
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current)
        previewRef.current = null
      }
    }
  }, [])

  const trimmedExternalUrl = value.url?.trim() || ''
  const isBase64Url = trimmedExternalUrl.toLowerCase().startsWith('data:')

  const resolvedPreview = value.pendingFile
    ? pendingPreviewUrl
    : storedMediaUrl ?? (!isBase64Url && trimmedExternalUrl ? trimmedExternalUrl : null)

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Selecione apenas arquivos de imagem (PNG, JPG, WebP, GIF).')
      event.target.value = ''
      return
    }

    setError(null)
    replacePendingPreview(URL.createObjectURL(file))
    onChange({
      mediaId: undefined,
      url: undefined,
      pendingFile: file,
    })
  }

  function handleUrlChange(nextUrl: string) {
    if (nextUrl.trim().toLowerCase().startsWith('data:')) {
      setError(
        'Base64 (data:) não é permitido. Use a aba Upload para salvar como Blob no IndexedDB.',
      )
    } else {
      setError(null)
    }

    replacePendingPreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    onChange({
      mediaId: undefined,
      url: nextUrl,
      pendingFile: null,
    })
  }

  function handleClear() {
    setError(null)
    replacePendingPreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    onChange({
      mediaId: undefined,
      url: '',
      pendingFile: null,
    })
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-[#f3f1f8]">{label}</span>
        <div className="inline-flex rounded-lg border border-[#2a2438] bg-[#0b0a10] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors ${
              mode === 'upload'
                ? 'bg-[#1c1829] font-medium text-[#f3f1f8]'
                : 'text-[#a199b5] hover:text-[#f3f1f8]'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Upload local
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors ${
              mode === 'url'
                ? 'bg-[#1c1829] font-medium text-[#f3f1f8]'
                : 'text-[#a199b5] hover:text-[#f3f1f8]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            URL externa
          </button>
        </div>
      </div>

      <div
        className={`relative overflow-hidden rounded-xl border border-[#2a2438] bg-[#0b0a10] ${aspectClass}`}
      >
        {resolvedPreview ? (
          <img
            src={resolvedPreview}
            alt="Pré-visualização da imagem"
            className="h-full w-full object-cover"
          />
        ) : (
          <GradientFallback
            icon={fallbackIcon}
            label={fallbackLabel}
            accentColor={accentColor}
          />
        )}

        {(value.pendingFile || value.mediaId || trimmedExternalUrl) && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-[#0b0a10]/85 px-2.5 py-1 text-xs font-medium text-rose-200 backdrop-blur-sm transition-colors hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remover
          </button>
        )}
      </div>

      {mode === 'upload' ? (
        <label
          htmlFor={fileInputId}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-xs text-[#a199b5] transition-colors hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
        >
          <ImagePlus className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {value.pendingFile
              ? value.pendingFile.name
              : value.mediaId
                ? 'Trocar imagem salva no IndexedDB'
                : 'Escolher arquivo local (salvo como Blob no IndexedDB)'}
          </span>
          <input
            id={fileInputId}
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      ) : (
        <div>
          <label htmlFor={urlInputId} className="sr-only">
            URL externa da imagem
          </label>
          <input
            id={urlInputId}
            type="url"
            value={value.url ?? ''}
            onChange={(event) => handleUrlChange(event.target.value)}
            placeholder="https://exemplo.com/imagem.jpg"
            className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-xs text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}
    </div>
  )
}
