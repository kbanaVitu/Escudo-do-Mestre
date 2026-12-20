import { X } from 'lucide-react'
import { type ReactNode, useEffect } from 'react'

interface ModalProps {
  isOpen: boolean
  title: string
  subtitle?: string
  onClose: () => void
  maxWidthClass?: string
  disabled?: boolean
  children: ReactNode
}

export function Modal({
  isOpen,
  title,
  subtitle,
  onClose,
  maxWidthClass = 'max-w-xl',
  disabled = false,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !disabled) {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, disabled, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !disabled) {
          onClose()
        }
      }}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d] shadow-2xl shadow-black/70 ${maxWidthClass}`}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#2a2438] px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-display truncate text-xl font-semibold text-[#f3f1f8]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#a199b5]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={disabled}
            aria-label="Fechar modal"
            className="rounded-lg p-1.5 text-[#a199b5] transition-colors hover:bg-[#1c1829] hover:text-[#f3f1f8] disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  )
}
