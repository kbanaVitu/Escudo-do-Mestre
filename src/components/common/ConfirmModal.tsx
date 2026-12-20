import { AlertTriangle } from 'lucide-react'
import { Modal } from './Modal'

interface ConfirmModalProps {
  isOpen: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'accent'
  isBusy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  isBusy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      title={title}
      onClose={onCancel}
      maxWidthClass="max-w-md"
      disabled={isBusy}
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              variant === 'danger'
                ? 'border-rose-500/40 bg-rose-500/12 text-rose-300'
                : 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <p className="text-sm leading-relaxed text-[#c5bed9]">{description}</p>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#2a2438] pt-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="rounded-lg border border-[#2a2438] px-4 py-2 text-sm font-medium text-[#a199b5] transition-colors hover:bg-[#1c1829] hover:text-[#f3f1f8] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 ${
              variant === 'danger' ? 'bg-rose-600' : ''
            }`}
            style={
              variant === 'accent' ? { backgroundColor: 'var(--accent)' } : undefined
            }
          >
            {isBusy ? 'Processando...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}
