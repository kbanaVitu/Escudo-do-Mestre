import { Check, Loader2 } from 'lucide-react'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

interface SaveStatusBadgeProps {
  state: SaveState
  className?: string
}

export function SaveStatusBadge({ state, className = '' }: SaveStatusBadgeProps) {
  if (state === 'idle') return null

  if (state === 'saving') {
    return (
      <span
        role="status"
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#2a2438] bg-[#0b0a10] px-2.5 py-0.5 text-[11px] font-medium text-[#a199b5] ${className}`}
      >
        <Loader2 className="h-3 w-3 animate-spin" />
        Salvando...
      </span>
    )
  }

  if (state === 'error') {
    return (
      <span
        role="alert"
        className={`inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-medium text-rose-200 ${className}`}
      >
        Erro ao salvar
      </span>
    )
  }

  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 ${className}`}
    >
      <Check className="h-3 w-3" />
      Salvo
    </span>
  )
}
