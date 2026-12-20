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

  const data = parsed.data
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
    if (!isEntityArray(data[key])) {
      throw new Error(`Seção "${key}" ausente ou inválida no arquivo de backup.`)
    }
  }

  const campaigns = data.campaigns as unknown as Campaign[]
  if (
    campaigns.some(
      (c) => typeof c.name !== 'string' || typeof c.accentColor !== 'string',
    )
  ) {
    throw new Error('Existem campanhas com campos obrigatórios inválidos.')
  }

  const media = data.media as unknown as SerializedMedia[]
  if (
    media.some(
      (m) =>
        typeof m.dataUrl !== 'string' || !m.dataUrl.toLowerCase().startsWith('data:'),
    )
  ) {
    throw new Error('Existem imagens com formato Base64 inválido no backup.')
  }

  return parsed as unknown as BackupFile
}

export async function restoreBackupToDb(
  backup: BackupFile,
  mode: ImportMode,
): Promise<BackupCounts> {
  const { data } = backup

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
