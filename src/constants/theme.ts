export interface AccentPreset {
  id: string
  name: string
  hex: string
  description: string
}

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  {
    id: 'arcane-purple',
    name: 'Roxo Arcano',
    hex: '#8b5cf6',
    description: 'Mistério, magia e alta fantasia',
  },
  {
    id: 'crimson',
    name: 'Carmesim',
    hex: '#e11d48',
    description: 'Sangue, horror e intriga sombria',
  },
  {
    id: 'emerald',
    name: 'Esmeralda',
    hex: '#10b981',
    description: 'Florestas antigas e exploração',
  },
  {
    id: 'gold',
    name: 'Dourado',
    hex: '#f59e0b',
    description: 'Glória heroica e impérios solares',
  },
  {
    id: 'astral-blue',
    name: 'Azul Astral',
    hex: '#3b82f6',
    description: 'Mares, estrelas e arcana fria',
  },
] as const

export const DEFAULT_ACCENT_COLOR = '#8b5cf6'

export const SYSTEM_SUGGESTIONS: readonly string[] = [
  'D&D 5.5',
  'Pathfinder 2e',
  'Tormenta20',
  'Ordem Paranormal',
  'Call of Cthulhu',
  'Vampiro: A Máscara',
  'Sistema Genérico / Homebrew',
] as const
