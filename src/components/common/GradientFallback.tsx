import { type LucideIcon, Sparkles } from 'lucide-react'

interface GradientFallbackProps {
  icon?: LucideIcon
  label?: string
  accentColor?: string
  className?: string
  iconClassName?: string
}

/**
 * Placeholder visual elegante usando a cor de destaque da campanha ativa.
 */
export function GradientFallback({
  icon: Icon = Sparkles,
  label,
  accentColor,
  className = '',
  iconClassName = 'h-9 w-9',
}: GradientFallbackProps) {
  const color = accentColor ?? 'var(--accent)'

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center ${className}`}
      style={{
        background: `radial-gradient(circle at 30% 20%, color-mix(in srgb, ${color} 28%, transparent), #0e0c16 72%), linear-gradient(145deg, color-mix(in srgb, ${color} 12%, #14121d), #0b0a10)`,
      }}
    >
      <Icon className={`${iconClassName} opacity-80`} style={{ color }} />
      {label && (
        <span className="text-[11px] font-medium text-[#a199b5]">{label}</span>
      )}
    </div>
  )
}
