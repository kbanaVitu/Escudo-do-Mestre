import type {
  ChapterStatus,
  EncounterStatus,
  NpcCategory,
  TrackerItemStatus,
  WorldNoteCategory,
} from '../types/campaign'

export const ENCOUNTER_STATUS_META: Record<
  EncounterStatus,
  { label: string; className: string }
> = {
  preparado: {
    label: 'Preparado',
    className: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
  },
  em_combate: {
    label: 'Em combate',
    className: 'border-rose-500/35 bg-rose-500/12 text-rose-300',
  },
  concluido: {
    label: 'Concluído',
    className: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
  },
}

export const CHAPTER_STATUS_META: Record<
  ChapterStatus,
  { label: string; className: string }
> = {
  planejado: {
    label: 'Planejando',
    className: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
  },
  em_andamento: {
    label: 'Em andamento',
    className: 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]',
  },
  concluido: {
    label: 'Concluído',
    className: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
  },
}

export const NPC_CATEGORY_META: Record<
  NpcCategory,
  { label: string; className: string }
> = {
  aliado: {
    label: 'Aliado',
    className: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
  },
  vilao: {
    label: 'Vilão',
    className: 'border-rose-500/35 bg-rose-500/12 text-rose-300',
  },
  neutro: {
    label: 'Neutro',
    className: 'border-sky-500/35 bg-sky-500/12 text-sky-300',
  },
  outro: {
    label: 'Outro',
    className: 'border-[#3d3552] bg-[#1c1829] text-[#c5bed9]',
  },
}

export const TRACKER_ITEM_STATUS_META: Record<
  TrackerItemStatus,
  { label: string; className: string }
> = {
  pendente: {
    label: 'Pendente',
    className: 'border-[#3d3552] bg-[#1c1829] text-[#c5bed9]',
  },
  em_progresso: {
    label: 'Em progresso',
    className: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
  },
  concluido: {
    label: 'Concluído / Encontrado',
    className: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
  },
}

export const WORLD_NOTE_CATEGORY_META: Record<
  WorldNoteCategory,
  { label: string; className: string }
> = {
  base: {
    label: 'Base do Grupo',
    className: 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]',
  },
  faction: {
    label: 'Facção',
    className: 'border-amber-500/35 bg-amber-500/12 text-amber-300',
  },
  city: {
    label: 'Local Recorrente',
    className: 'border-sky-500/35 bg-sky-500/12 text-sky-300',
  },
  lore: {
    label: 'Lore Global',
    className: 'border-indigo-400/35 bg-indigo-500/12 text-indigo-300',
  },
  religion: {
    label: 'Religião / Ordem',
    className: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
  },
  other: {
    label: 'Ganchos / Outro',
    className: 'border-[#3d3552] bg-[#1c1829] text-[#c5bed9]',
  },
}
