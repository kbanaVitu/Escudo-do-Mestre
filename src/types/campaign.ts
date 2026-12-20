/**
 * Tipos centrais do domínio multi-campanha do Escudo do Mestre.
 * Todas as datas são armazenadas em ISO 8601 e todos os IDs são UUIDs em string.
 * Arquivos binários (imagens e PDFs) são armazenados como Blob no IndexedDB — nunca em Base64 ou localStorage.
 */

export type EntityId = string
export type ISODateString = string

export type ChapterStatus = 'planejado' | 'em_andamento' | 'concluido'
export type MissionStatus = 'ativa' | 'concluida' | 'falha' | 'em_espera'
export type MissionPriority = 'baixa' | 'media' | 'alta' | 'principal'
export type EncounterStatus = 'preparado' | 'em_combate' | 'concluido'
export type TrackerType = 'item' | 'secret' | 'faction' | 'quest' | 'custom'
export type TrackerStatus = 'ativo' | 'concluido' | 'oculto' | 'arquivado'
export type TrackerItemStatus = 'pendente' | 'em_progresso' | 'concluido'
export type WorldNoteCategory =
  | 'base'
  | 'faction'
  | 'city'
  | 'lore'
  | 'religion'
  | 'other'
export type NpcDisposition = 'aliado' | 'neutro' | 'hostil' | 'desconhecido'
export type NpcCategory = 'aliado' | 'vilao' | 'neutro' | 'outro'

/** Rascunho de imagem usado pelo componente reutilizável ImagePicker. */
export interface ImageDraft {
  mediaId?: EntityId
  url?: string
  pendingFile?: File | null
}

export interface QuickStat {
  id: EntityId
  label: string
  value: string
}

/** Atalho preparado para abrir uma página específica de um livro global (Etapa 4). */
export interface BookLink {
  id: EntityId
  bookId: EntityId
  page: number
  label: string
}

export interface Campaign {
  id: EntityId
  name: string
  system: string
  description: string
  /** Referência opcional para um Blob salvo na tabela `media`. */
  coverMediaId?: EntityId
  /** URL externa/estática opcional (nunca usar Base64). */
  coverUrl?: string
  /** Cor hexadecimal de destaque aplicada dinamicamente ao tema. */
  accentColor: string
  createdAt: ISODateString
  updatedAt?: ISODateString
}

export interface Chapter {
  id: EntityId
  campaignId: EntityId
  title: string
  summary: string
  /** Local ou região livre (ex.: "Plano", "Reino", "Setor"). */
  region?: string
  coverMediaId?: EntityId
  coverUrl?: string
  order: number
  status: ChapterStatus
  createdAt: ISODateString
  updatedAt: ISODateString
}

export interface MissionObjective {
  id: EntityId
  text: string
  completed: boolean
}

export interface Mission {
  id: EntityId
  campaignId: EntityId
  chapterId: EntityId
  order?: number
  title: string
  description: string
  clues?: string
  readAloud?: string
  outcomes?: string
  bookLinks?: BookLink[]
  objectives: MissionObjective[]
  status: MissionStatus
  priority?: MissionPriority
  createdAt: ISODateString
  updatedAt: ISODateString
}

export interface Location {
  id: EntityId
  campaignId: EntityId
  chapterId: EntityId
  name: string
  region?: string
  description: string
  mapMediaId?: EntityId
  mapUrl?: string
  notes?: string
  createdAt: ISODateString
  updatedAt: ISODateString
}

export interface EncounterCreature {
  id: EntityId
  name: string
  quantity: number
  notes?: string
}

export interface Encounter {
  id: EntityId
  campaignId: EntityId
  chapterId: EntityId
  title: string
  difficulty?: string
  description: string
  creatures: EncounterCreature[]
  rulesNotes?: string
  importantDcs?: string
  treasures?: string
  bookLinks?: BookLink[]
  status: EncounterStatus
  createdAt: ISODateString
  updatedAt: ISODateString
}

export interface SessionLog {
  id: EntityId
  campaignId: EntityId
  chapterId: EntityId
  sessionNumber: number
  title: string
  summary: string
  consequences?: string
  playedAt?: ISODateString
  createdAt: ISODateString
  updatedAt: ISODateString
}

export interface PlayerCharacter {
  id: EntityId
  campaignId: EntityId
  name: string
  playerName?: string
  ancestry?: string
  className?: string
  level?: number
  summary: string
  avatarMediaId?: EntityId
  avatarUrl?: string
  /** Atributos rápidos livres (ex.: CA, PV, Percepção Passiva). */
  quickStats?: QuickStat[]
  /** Link externo para ficha ou PDF. */
  sheetUrl?: string
  lore?: string
  dmPlans?: string
  /** Bloco extra personalizável (ex.: Bastião, Base, Itens Especiais). */
  extraBlockTitle?: string
  extraBlockContent?: string
  createdAt: ISODateString
  updatedAt: ISODateString
}

export interface Npc {
  id: EntityId
  campaignId: EntityId
  name: string
  role: string
  category?: NpcCategory
  faction?: string
  disposition?: NpcDisposition
  description: string
  motivation?: string
  mannerisms?: string
  relationship?: string
  secrets?: string
  avatarMediaId?: EntityId
  avatarUrl?: string
  createdAt: ISODateString
  updatedAt: ISODateString
}

export interface TrackerItem {
  id: EntityId
  name: string
  note?: string
  owner?: string
  status: TrackerItemStatus
}

export interface Tracker {
  id: EntityId
  campaignId: EntityId
  title: string
  type: TrackerType
  description: string
  items?: TrackerItem[]
  currentValue?: number
  maxValue?: number
  status: TrackerStatus
  tags: string[]
  createdAt: ISODateString
  updatedAt: ISODateString
}

export interface WorldNote {
  id: EntityId
  campaignId: EntityId
  title: string
  category: WorldNoteCategory
  content: string
  coverMediaId?: EntityId
  coverUrl?: string
  pinned?: boolean
  tags: string[]
  createdAt: ISODateString
  updatedAt: ISODateString
}

export interface QuickNote {
  id: EntityId
  campaignId: EntityId
  content: string
  pinned: boolean
  color?: string
  createdAt: ISODateString
  updatedAt: ISODateString
}

/** Tabela global compartilhada entre todas as campanhas. */
export interface Book {
  id: EntityId
  title: string
  system?: string
  category?: string
  fileName: string
  mimeType: string
  sizeBytes: number
  pdfBlob: Blob
  coverMediaId?: EntityId
  pageCount?: number
  addedAt: ISODateString
}

/** Armazenamento binário de imagens enviadas pelo usuário. */
export interface MediaRecord {
  id: EntityId
  name: string
  mimeType: string
  sizeBytes: number
  blob: Blob
  createdAt: ISODateString
}
