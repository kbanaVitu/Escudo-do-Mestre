import type {
  Campaign,
  Chapter,
  Encounter,
  EntityId,
  Location,
  MediaRecord,
  Mission,
  Npc,
  PlayerCharacter,
  QuickNote,
  SessionLog,
  Tracker,
  WorldNote,
} from '../types/campaign'
import { db } from './database'

export const BACKUP_FORMAT = 'escudo-do-mestre-backup'
export const BACKUP_VERSION = 1

export type BackupScope = 'active' | 'all'
export type ImportMode = 'merge' | 'replace'

export interface SerializedMedia {
  id: EntityId
  name: string
  mimeType: string
  sizeBytes: number
  createdAt: string
  /** Data URL Base64 gerada SOMENTE dentro do arquivo JSON exportado. */
  dataUrl: string
}

export interface BackupDataPayload {
  campaigns: Campaign[]
  chapters: Chapter[]
  missions: Mission[]
  locations: Location[]
  encounters: Encounter[]
  sessionLogs: SessionLog[]
  characters: PlayerCharacter[]
  npcs: Npc[]
  trackers: Tracker[]
  worldNotes: WorldNote[]
  quickNotes: QuickNote[]
  media: SerializedMedia[]
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  scope: BackupScope
  exportedAt: string
  /** Confirma explicitamente que PDFs da biblioteca global não são embutidos. */
  includesBooksPdfs: false
  data: BackupDataPayload
}

export interface BackupCounts {
  campaigns: number
  chapters: number
  missions: number
  locations: number
  encounters: number
  sessionLogs: number
  characters: number
  npcs: number
  trackers: number
  worldNotes: number
  quickNotes: number
  media: number
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('Falha ao serializar imagem para Base64.'))
      }
    }
    reader.onerror = () => reject(reader.error ?? new Error('Erro de leitura.'))
    reader.readAsDataURL(blob)
  })
}

function dataUrlToBlob(dataUrl: string, fallbackMime: string): Blob {
  const commaIndex = dataUrl.indexOf(',')
  if (commaIndex === -1) {
    throw new Error('Imagem serializada em formato inválido.')
  }

  const header = dataUrl.slice(0, commaIndex)
  const base64 = dataUrl.slice(commaIndex + 1)
  const mimeMatch = /data:([^;]+);base64/i.exec(header)
  const mimeType = mimeMatch?.[1] || fallbackMime || 'application/octet-stream'

  const binaryString = atob(base64)
  const bytes = new Uint8Array(binaryString.length)
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i)
  }

  return new Blob([bytes], { type: mimeType })
}

function collectReferencedMediaIds(
  data: Omit<BackupDataPayload, 'media'>,
): Set<EntityId> {
  const ids = new Set<EntityId>()
  for (const item of data.campaigns) if (item.coverMediaId) ids.add(item.coverMediaId)
  for (const item of data.chapters) if (item.coverMediaId) ids.add(item.coverMediaId)
  for (const item of data.locations) if (item.mapMediaId) ids.add(item.mapMediaId)
  for (const item of data.characters) if (item.avatarMediaId) ids.add(item.avatarMediaId)
  for (const item of data.npcs) if (item.avatarMediaId) ids.add(item.avatarMediaId)
  for (const item of data.worldNotes) if (item.coverMediaId) ids.add(item.coverMediaId)
  return ids
}

export function getBackupCounts(data: BackupDataPayload): BackupCounts {
  return {
    campaigns: data.campaigns.length,
    chapters: data.chapters.length,
    missions: data.missions.length,
    locations: data.locations.length,
    encounters: data.encounters.length,
    sessionLogs: data.sessionLogs.length,
    characters: data.characters.length,
    npcs: data.npcs.length,
    trackers: data.trackers.length,
    worldNotes: data.worldNotes.length,
    quickNotes: data.quickNotes.length,
    media: data.media.length,
  }
}

export async function buildBackupPayload(
  scope: BackupScope,
  activeCampaignId?: EntityId | null,
): Promise<BackupFile> {
  if (scope === 'active' && !activeCampaignId) {
    throw new Error('Nenhuma campanha ativa selecionada para exportação.')
  }

  const filterByCampaign = scope === 'active' && activeCampaignId

  const [
    campaigns,
    chapters,
    missions,
    locations,
    encounters,
    sessionLogs,
    characters,
    npcs,
    trackers,
    worldNotes,
    quickNotes,
  ] = filterByCampaign
    ? await Promise.all([
        db.campaigns.where('id').equals(activeCampaignId).toArray(),
        db.chapters.where('campaignId').equals(activeCampaignId).toArray(),
        db.missions.where('campaignId').equals(activeCampaignId).toArray(),
        db.locations.where('campaignId').equals(activeCampaignId).toArray(),
        db.encounters.where('campaignId').equals(activeCampaignId).toArray(),
        db.sessionLogs.where('campaignId').equals(activeCampaignId).toArray(),
        db.characters.where('campaignId').equals(activeCampaignId).toArray(),
        db.npcs.where('campaignId').equals(activeCampaignId).toArray(),
        db.trackers.where('campaignId').equals(activeCampaignId).toArray(),
        db.worldNotes.where('campaignId').equals(activeCampaignId).toArray(),
        db.quickNotes.where('campaignId').equals(activeCampaignId).toArray(),
      ])
    : await Promise.all([
        db.campaigns.toArray(),
        db.chapters.toArray(),
        db.missions.toArray(),
        db.locations.toArray(),
        db.encounters.toArray(),
        db.sessionLogs.toArray(),
        db.characters.toArray(),
        db.npcs.toArray(),
        db.trackers.toArray(),
        db.worldNotes.toArray(),
        db.quickNotes.toArray(),
      ])

  const referencedMediaIds = collectReferencedMediaIds({
    campaigns,
    chapters,
    missions,
    locations,
    encounters,
    sessionLogs,
    characters,
    npcs,
    trackers,
    worldNotes,
    quickNotes,
  })

  const mediaRecords =
    referencedMediaIds.size > 0
      ? (await db.media.bulkGet([...referencedMediaIds])).filter(
          (record): record is MediaRecord => Boolean(record),
        )
      : []

  const serializedMedia: SerializedMedia[] = await Promise.all(
    mediaRecords.map(async (record) => ({
      id: record.id,
      name: record.name,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      createdAt: record.createdAt,
      dataUrl: await blobToDataUrl(record.blob),
    })),
  )

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    scope,
    exportedAt: new Date().toISOString(),
    includesBooksPdfs: false,
    data: {
      campaigns,
      chapters,
      missions,
      locations,
      encounters,
      sessionLogs,
      characters,
      npcs,
      trackers,
      worldNotes,
      quickNotes,
      media: serializedMedia,
    },
  }
}

export function downloadBackupJson(
  backup: BackupFile,
  campaignName?: string,
): string {
  const dateStamp = backup.exportedAt.slice(0, 10)
  const safeSlug = (campaignName ?? 'todas-as-campanhas')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

  const fileName = `escudo-do-mestre-backup-${safeSlug || 'campanha'}-${dateStamp}.json`
  const json = JSON.stringify(backup, null, 2)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)

  return fileName
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isEntityArray(value: unknown): value is Record<string, unknown>[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => isObject(entry) && typeof entry.id === 'string')
  )
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function asNumber(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : fallback
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

function asEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback
}

function normalizeBookLinks(value: unknown) {
  return asArray<Record<string, unknown>>(value).map((link) => ({
    id: asString(link.id, crypto.randomUUID()),
    bookId: asString(link.bookId),
    page: Math.max(1, Math.floor(asNumber(link.page, 1))),
    label: asString(link.label),
  }))
}

function normalizeBackupData(rawData: Record<string, unknown>): BackupDataPayload {
  const now = new Date().toISOString()

  const campaigns: Campaign[] = asArray<Record<string, unknown>>(rawData.campaigns).map(
    (item) => ({
      id: asString(item.id),
      name: asString(item.name, 'Campanha sem nome'),
      system: asString(item.system, 'Sistema Genérico / Homebrew'),
      description: asString(item.description),
      coverMediaId: asOptionalString(item.coverMediaId),
      coverUrl: asOptionalString(item.coverUrl),
      accentColor: asString(item.accentColor, '#8b5cf6'),
      createdAt: asString(item.createdAt, now),
      updatedAt: asOptionalString(item.updatedAt),
    }),
  )

  const chapters: Chapter[] = asArray<Record<string, unknown>>(rawData.chapters).map(
    (item, idx) => ({
      id: asString(item.id),
      campaignId: asString(item.campaignId),
      title: asString(item.title, 'Capítulo sem título'),
      summary: asString(item.summary),
      region: asOptionalString(item.region),
      coverMediaId: asOptionalString(item.coverMediaId),
      coverUrl: asOptionalString(item.coverUrl),
      order: Math.max(1, Math.floor(asNumber(item.order, idx + 1))),
      status: asEnum(
        item.status,
        ['planejado', 'em_andamento', 'concluido'] as const,
        'planejado',
      ),
      createdAt: asString(item.createdAt, now),
      updatedAt: asString(item.updatedAt, asString(item.createdAt, now)),
    }),
  )

  const missions: Mission[] = asArray<Record<string, unknown>>(rawData.missions).map(
    (item) => ({
      id: asString(item.id),
      campaignId: asString(item.campaignId),
      chapterId: asString(item.chapterId),
      order:
        item.order !== undefined ? Math.max(1, Math.floor(asNumber(item.order, 1))) : undefined,
      title: asString(item.title, 'Missão sem título'),
      description: asString(item.description),
      clues: asOptionalString(item.clues),
      readAloud: asOptionalString(item.readAloud),
      outcomes: asOptionalString(item.outcomes),
      bookLinks: normalizeBookLinks(item.bookLinks),
      objectives: asArray<Record<string, unknown>>(item.objectives).map((obj) => ({
        id: asString(obj.id, crypto.randomUUID()),
        text: asString(obj.text),
        completed: Boolean(obj.completed),
      })),
      status: asEnum(
        item.status,
        ['ativa', 'concluida', 'falha', 'em_espera'] as const,
        'ativa',
      ),
      priority: asOptionalString(item.priority) as Mission['priority'],
      createdAt: asString(item.createdAt, now),
      updatedAt: asString(item.updatedAt, asString(item.createdAt, now)),
    }),
  )

  const locations: Location[] = asArray<Record<string, unknown>>(rawData.locations).map(
    (item) => ({
      id: asString(item.id),
      campaignId: asString(item.campaignId),
      chapterId: asString(item.chapterId),
      name: asString(item.name, 'Local sem nome'),
      region: asOptionalString(item.region),
      description: asString(item.description),
      mapMediaId: asOptionalString(item.mapMediaId),
      mapUrl: asOptionalString(item.mapUrl),
      notes: asOptionalString(item.notes),
      createdAt: asString(item.createdAt, now),
      updatedAt: asString(item.updatedAt, asString(item.createdAt, now)),
    }),
  )

  const encounters: Encounter[] = asArray<Record<string, unknown>>(rawData.encounters).map(
    (item) => ({
      id: asString(item.id),
      campaignId: asString(item.campaignId),
      chapterId: asString(item.chapterId),
      title: asString(item.title, 'Encontro sem título'),
      difficulty: asOptionalString(item.difficulty),
      description: asString(item.description),
      creatures: asArray<Record<string, unknown>>(item.creatures).map((creature) => ({
        id: asString(creature.id, crypto.randomUUID()),
        name: asString(creature.name, 'Criatura'),
        quantity: Math.max(1, Math.floor(asNumber(creature.quantity, 1))),
        notes: asOptionalString(creature.notes),
      })),
      rulesNotes: asOptionalString(item.rulesNotes),
      importantDcs: asOptionalString(item.importantDcs),
      treasures: asOptionalString(item.treasures),
      bookLinks: normalizeBookLinks(item.bookLinks),
      status: asEnum(
        item.status,
        ['preparado', 'em_combate', 'concluido'] as const,
        'preparado',
      ),
      createdAt: asString(item.createdAt, now),
      updatedAt: asString(item.updatedAt, asString(item.createdAt, now)),
    }),
  )

  const sessionLogs: SessionLog[] = asArray<Record<string, unknown>>(rawData.sessionLogs).map(
    (item, idx) => ({
      id: asString(item.id),
      campaignId: asString(item.campaignId),
      chapterId: asString(item.chapterId),
      sessionNumber: Math.max(1, Math.floor(asNumber(item.sessionNumber, idx + 1))),
      title: asString(item.title, `Sessão ${idx + 1}`),
      summary: asString(item.summary),
      consequences: asOptionalString(item.consequences),
      playedAt: asOptionalString(item.playedAt),
      createdAt: asString(item.createdAt, now),
      updatedAt: asString(item.updatedAt, asString(item.createdAt, now)),
    }),
  )

  const characters: PlayerCharacter[] = asArray<Record<string, unknown>>(rawData.characters).map(
    (item) => ({
      id: asString(item.id),
      campaignId: asString(item.campaignId),
      name: asString(item.name, 'Personagem sem nome'),
      playerName: asOptionalString(item.playerName),
      ancestry: asOptionalString(item.ancestry),
      className: asOptionalString(item.className),
      level: item.level !== undefined ? Math.max(0, Math.floor(asNumber(item.level, 1))) : undefined,
      summary: asString(item.summary),
      avatarMediaId: asOptionalString(item.avatarMediaId),
      avatarUrl: asOptionalString(item.avatarUrl),
      quickStats: asArray<Record<string, unknown>>(item.quickStats).map((stat) => ({
        id: asString(stat.id, crypto.randomUUID()),
        label: asString(stat.label),
        value: asString(stat.value),
      })),
      sheetUrl: asOptionalString(item.sheetUrl),
      lore: asOptionalString(item.lore),
      dmPlans: asOptionalString(item.dmPlans),
      extraBlockTitle: asOptionalString(item.extraBlockTitle),
      extraBlockContent: asOptionalString(item.extraBlockContent),
      createdAt: asString(item.createdAt, now),
      updatedAt: asString(item.updatedAt, asString(item.createdAt, now)),
    }),
  )

  const npcs: Npc[] = asArray<Record<string, unknown>>(rawData.npcs).map((item) => ({
    id: asString(item.id),
    campaignId: asString(item.campaignId),
    name: asString(item.name, 'NPC sem nome'),
    role: asString(item.role, 'Figura local'),
    category: asOptionalString(item.category) as Npc['category'],
    faction: asOptionalString(item.faction),
    disposition: asOptionalString(item.disposition) as Npc['disposition'],
    description: asString(item.description),
    motivation: asOptionalString(item.motivation),
    mannerisms: asOptionalString(item.mannerisms),
    relationship: asOptionalString(item.relationship),
    secrets: asOptionalString(item.secrets),
    avatarMediaId: asOptionalString(item.avatarMediaId),
    avatarUrl: asOptionalString(item.avatarUrl),
    createdAt: asString(item.createdAt, now),
    updatedAt: asString(item.updatedAt, asString(item.createdAt, now)),
  }))

  const trackers: Tracker[] = asArray<Record<string, unknown>>(rawData.trackers).map(
    (item) => {
      const items = asArray<Record<string, unknown>>(item.items).map((entry) => ({
        id: asString(entry.id, crypto.randomUUID()),
        name: asString(entry.name),
        note: asOptionalString(entry.note),
        owner: asOptionalString(entry.owner),
        status: asEnum(
          entry.status,
          ['pendente', 'em_progresso', 'concluido'] as const,
          'pendente',
        ),
      }))
      const completed = items.filter((entry) => entry.status === 'concluido').length
      return {
        id: asString(item.id),
        campaignId: asString(item.campaignId),
        title: asString(item.title, 'Rastreador sem título'),
        type: asEnum(
          item.type,
          ['item', 'secret', 'faction', 'quest', 'custom'] as const,
          'custom',
        ),
        description: asString(item.description),
        items,
        currentValue:
          item.currentValue !== undefined ? asNumber(item.currentValue, completed) : completed,
        maxValue:
          item.maxValue !== undefined ? asNumber(item.maxValue, items.length) : items.length,
        status: asEnum(
          item.status,
          ['ativo', 'concluido', 'oculto', 'arquivado'] as const,
          'ativo',
        ),
        tags: asArray<unknown>(item.tags)
          .filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0),
        createdAt: asString(item.createdAt, now),
        updatedAt: asString(item.updatedAt, asString(item.createdAt, now)),
      }
    },
  )

  const worldNotes: WorldNote[] = asArray<Record<string, unknown>>(rawData.worldNotes).map(
    (item) => ({
      id: asString(item.id),
      campaignId: asString(item.campaignId),
      title: asString(item.title, 'Nota sem título'),
      category: asEnum(
        item.category,
        ['base', 'faction', 'city', 'lore', 'religion', 'other'] as const,
        'other',
      ),
      content: asString(item.content),
      coverMediaId: asOptionalString(item.coverMediaId),
      coverUrl: asOptionalString(item.coverUrl),
      pinned: Boolean(item.pinned),
      tags: asArray<unknown>(item.tags)
        .filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0),
      createdAt: asString(item.createdAt, now),
      updatedAt: asString(item.updatedAt, asString(item.createdAt, now)),
    }),
  )

  const quickNotes: QuickNote[] = asArray<Record<string, unknown>>(rawData.quickNotes).map(
    (item) => ({
      id: asString(item.id),
      campaignId: asString(item.campaignId),
      content: asString(item.content),
      pinned: Boolean(item.pinned),
      color: asOptionalString(item.color),
      createdAt: asString(item.createdAt, now),
      updatedAt: asString(item.updatedAt, asString(item.createdAt, now)),
    }),
  )

  const media: SerializedMedia[] = asArray<Record<string, unknown>>(rawData.media).map(
    (item) => ({
      id: asString(item.id),
      name: asString(item.name, 'imagem'),
      mimeType: asString(item.mimeType, 'application/octet-stream'),
      sizeBytes: Math.max(0, Math.floor(asNumber(item.sizeBytes, 0))),
      createdAt: asString(item.createdAt, now),
      dataUrl: asString(item.dataUrl),
    }),
  )

  return {
    campaigns,
    chapters,
    missions,
    locations,
    encounters,
    sessionLogs,
    characters,
    npcs,
    trackers,
    worldNotes,
    quickNotes,
    media,
  }
}

export function parseAndValidateBackup(rawText: string): BackupFile {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    throw new Error('O arquivo selecionado não é um JSON válido.')
  }

  if (!isObject(parsed)) {
    throw new Error('Estrutura de backup inválida.')
  }

  if (parsed.format !== BACKUP_FORMAT) {
    throw new Error(
      'Arquivo não reconhecido como backup do Escudo do Mestre.',
    )
  }

  if (typeof parsed.version !== 'number' || parsed.version > BACKUP_VERSION) {
    throw new Error('Versão do arquivo de backup não suportada.')
  }

  if (!isObject(parsed.data)) {
    throw new Error('O arquivo de backup não contém o bloco "data".')
  }

  const rawData = parsed.data
  const arrayKeys = [
    'campaigns',
    'chapters',
    'missions',
    'locations',
    'encounters',
    'sessionLogs',
    'characters',
    'npcs',
    'trackers',
    'worldNotes',
    'quickNotes',
    'media',
  ] as const

  for (const key of arrayKeys) {
    const value = rawData[key]
    // Seções ausentes (undefined) são normalizadas para []; se presentes mas inválidas, recusa.
    if (value !== undefined && !isEntityArray(value)) {
      throw new Error(`Seção "${key}" inválida no arquivo de backup.`)
    }
  }

  const normalizedData = normalizeBackupData(rawData)

  if (
    normalizedData.campaigns.some(
      (c) => typeof c.name !== 'string' || typeof c.accentColor !== 'string',
    )
  ) {
    throw new Error('Existem campanhas com campos obrigatórios inválidos.')
  }

  if (
    normalizedData.media.some(
      (m) =>
        typeof m.dataUrl !== 'string' || !m.dataUrl.toLowerCase().startsWith('data:'),
    )
  ) {
    throw new Error('Existem imagens com formato Base64 inválido no backup.')
  }

  return {
    format: BACKUP_FORMAT,
    version: parsed.version,
    scope: parsed.scope === 'active' ? 'active' : 'all',
    exportedAt: asString(parsed.exportedAt, new Date().toISOString()),
    includesBooksPdfs: false,
    data: normalizedData,
  }
}

export async function restoreBackupToDb(
  backup: BackupFile,
  mode: ImportMode,
): Promise<BackupCounts> {
  const data = normalizeBackupData(backup.data as unknown as Record<string, unknown>)

  // Reconstrói todos os Blobs fora da transação para mantê-la rápida e atômica.
  const mediaRecords: MediaRecord[] = data.media.map((item) => {
    const blob = dataUrlToBlob(item.dataUrl, item.mimeType)
    return {
      id: item.id,
      name: item.name,
      mimeType: blob.type || item.mimeType,
      sizeBytes: blob.size,
      blob,
      createdAt: item.createdAt,
    }
  })

  await db.transaction(
    'rw',
    [
      db.campaigns,
      db.chapters,
      db.missions,
      db.locations,
      db.encounters,
      db.sessionLogs,
      db.characters,
      db.npcs,
      db.trackers,
      db.worldNotes,
      db.quickNotes,
      db.media,
    ],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.campaigns.clear(),
          db.chapters.clear(),
          db.missions.clear(),
          db.locations.clear(),
          db.encounters.clear(),
          db.sessionLogs.clear(),
          db.characters.clear(),
          db.npcs.clear(),
          db.trackers.clear(),
          db.worldNotes.clear(),
          db.quickNotes.clear(),
          db.media.clear(),
        ])
      }

      await Promise.all([
        data.campaigns.length > 0 ? db.campaigns.bulkPut(data.campaigns) : Promise.resolve(),
        data.chapters.length > 0 ? db.chapters.bulkPut(data.chapters) : Promise.resolve(),
        data.missions.length > 0 ? db.missions.bulkPut(data.missions) : Promise.resolve(),
        data.locations.length > 0 ? db.locations.bulkPut(data.locations) : Promise.resolve(),
        data.encounters.length > 0 ? db.encounters.bulkPut(data.encounters) : Promise.resolve(),
        data.sessionLogs.length > 0 ? db.sessionLogs.bulkPut(data.sessionLogs) : Promise.resolve(),
        data.characters.length > 0 ? db.characters.bulkPut(data.characters) : Promise.resolve(),
        data.npcs.length > 0 ? db.npcs.bulkPut(data.npcs) : Promise.resolve(),
        data.trackers.length > 0 ? db.trackers.bulkPut(data.trackers) : Promise.resolve(),
        data.worldNotes.length > 0 ? db.worldNotes.bulkPut(data.worldNotes) : Promise.resolve(),
        data.quickNotes.length > 0 ? db.quickNotes.bulkPut(data.quickNotes) : Promise.resolve(),
        mediaRecords.length > 0 ? db.media.bulkPut(mediaRecords) : Promise.resolve(),
      ])
    },
  )

  return getBackupCounts(data)
}
