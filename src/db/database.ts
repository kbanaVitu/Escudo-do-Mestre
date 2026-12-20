import Dexie, { type Table } from 'dexie'
import type {
  Book,
  Campaign,
  Chapter,
  Encounter,
  EntityId,
  ImageDraft,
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

export class EscudoDoMestreDB extends Dexie {
  campaigns!: Table<Campaign, EntityId>
  chapters!: Table<Chapter, EntityId>
  missions!: Table<Mission, EntityId>
  locations!: Table<Location, EntityId>
  encounters!: Table<Encounter, EntityId>
  sessionLogs!: Table<SessionLog, EntityId>
  characters!: Table<PlayerCharacter, EntityId>
  npcs!: Table<Npc, EntityId>
  trackers!: Table<Tracker, EntityId>
  worldNotes!: Table<WorldNote, EntityId>
  quickNotes!: Table<QuickNote, EntityId>
  books!: Table<Book, EntityId>
  media!: Table<MediaRecord, EntityId>

  constructor() {
    super('EscudoDoMestreDB')

    this.version(1).stores({
      campaigns: 'id, name, system, createdAt',
      chapters: 'id, campaignId, order, status, createdAt',
      missions: 'id, campaignId, chapterId, status, createdAt',
      locations: 'id, campaignId, chapterId, name, createdAt',
      encounters: 'id, campaignId, chapterId, status, createdAt',
      sessionLogs: 'id, campaignId, chapterId, sessionNumber, playedAt, createdAt',
      characters: 'id, campaignId, name, createdAt',
      npcs: 'id, campaignId, name, role, createdAt',
      trackers: 'id, campaignId, type, status, createdAt',
      worldNotes: 'id, campaignId, category, title, createdAt',
      quickNotes: 'id, campaignId, pinned, createdAt',
      books: 'id, title, system, addedAt',
      media: 'id, mimeType, createdAt',
    })
  }
}

export const db = new EscudoDoMestreDB()

/**
 * Persiste uma imagem enviada pelo usuário como Blob no IndexedDB (sem Base64 / localStorage).
 */
export async function saveMediaFile(file: File): Promise<MediaRecord> {
  const record: MediaRecord = {
    id: crypto.randomUUID(),
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    blob: file,
    createdAt: new Date().toISOString(),
  }

  await db.media.add(record)
  return record
}

/**
 * Verifica se um `mediaId` ainda está referenciado por alguma entidade global ou de campanha.
 * Deve ser chamada dentro de uma transação ou após a atualização/exclusão dos registros.
 */
async function deleteOrphanMedia(mediaIds: Iterable<EntityId>): Promise<void> {
  const candidates = new Set([...mediaIds].filter(Boolean))
  if (candidates.size === 0) return

  const [campaigns, chapters, locations, characters, npcs, worldNotes, books] =
    await Promise.all([
      db.campaigns.toArray(),
      db.chapters.toArray(),
      db.locations.toArray(),
      db.characters.toArray(),
      db.npcs.toArray(),
      db.worldNotes.toArray(),
      db.books.toArray(),
    ])

  for (const row of campaigns) if (row.coverMediaId) candidates.delete(row.coverMediaId)
  for (const row of chapters) if (row.coverMediaId) candidates.delete(row.coverMediaId)
  for (const row of locations) if (row.mapMediaId) candidates.delete(row.mapMediaId)
  for (const row of characters) if (row.avatarMediaId) candidates.delete(row.avatarMediaId)
  for (const row of npcs) if (row.avatarMediaId) candidates.delete(row.avatarMediaId)
  for (const row of worldNotes) if (row.coverMediaId) candidates.delete(row.coverMediaId)
  for (const row of books) if (row.coverMediaId) candidates.delete(row.coverMediaId)

  if (candidates.size > 0) {
    await db.media.bulkDelete([...candidates])
  }
}

/**
 * Consolida um `ImageDraft` no IndexedDB ao salvar um formulário:
 * - Se houver `pendingFile`, salva como novo Blob em `media`.
 * - Se houver `mediaId`, mantém a referência existente.
 * - Se houver `url` (e não `pendingFile` nem `mediaId`), salva a URL externa.
 * - Retorna também o `previousMediaId` órfão para limpeza após persistir a entidade.
 */
export async function commitImageDraft(
  draft: ImageDraft,
  previousMediaId?: EntityId,
): Promise<{
  mediaId?: EntityId
  url?: string
  staleMediaId?: EntityId
}> {
  if (draft.pendingFile) {
    const saved = await saveMediaFile(draft.pendingFile)
    return {
      mediaId: saved.id,
      url: undefined,
      staleMediaId:
        previousMediaId && previousMediaId !== saved.id
          ? previousMediaId
          : undefined,
    }
  }

  if (draft.mediaId) {
    return {
      mediaId: draft.mediaId,
      url: undefined,
      staleMediaId:
        previousMediaId && previousMediaId !== draft.mediaId
          ? previousMediaId
          : undefined,
    }
  }

  const trimmedUrl = draft.url?.trim() || undefined
  return {
    mediaId: undefined,
    url: trimmedUrl,
    staleMediaId: previousMediaId || undefined,
  }
}

/** Remove um `mediaId` antigo se nenhuma outra entidade o referenciar. */
export async function cleanupMediaId(mediaId?: EntityId): Promise<void> {
  if (!mediaId) return
  await deleteOrphanMedia([mediaId])
}

/**
 * Exclui uma campanha e TODOS os registros vinculados a ela em cascata,
 * mantendo a tabela global `books` intacta. Remove também os Blobs de `media`
 * que deixarem de ser referenciados.
 */
export async function deleteCampaignCascade(campaignId: EntityId): Promise<void> {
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
      db.books,
      db.media,
    ],
    async () => {
      const [campaign, chapters, locations, characters, npcs, worldNotes] =
        await Promise.all([
          db.campaigns.get(campaignId),
          db.chapters.where('campaignId').equals(campaignId).toArray(),
          db.locations.where('campaignId').equals(campaignId).toArray(),
          db.characters.where('campaignId').equals(campaignId).toArray(),
          db.npcs.where('campaignId').equals(campaignId).toArray(),
          db.worldNotes.where('campaignId').equals(campaignId).toArray(),
        ])

      const mediaToCheck = new Set<EntityId>()
      if (campaign?.coverMediaId) mediaToCheck.add(campaign.coverMediaId)
      for (const item of chapters) if (item.coverMediaId) mediaToCheck.add(item.coverMediaId)
      for (const item of locations) if (item.mapMediaId) mediaToCheck.add(item.mapMediaId)
      for (const item of characters) if (item.avatarMediaId) mediaToCheck.add(item.avatarMediaId)
      for (const item of npcs) if (item.avatarMediaId) mediaToCheck.add(item.avatarMediaId)
      for (const item of worldNotes) if (item.coverMediaId) mediaToCheck.add(item.coverMediaId)

      await Promise.all([
        db.missions.where('campaignId').equals(campaignId).delete(),
        db.locations.where('campaignId').equals(campaignId).delete(),
        db.encounters.where('campaignId').equals(campaignId).delete(),
        db.sessionLogs.where('campaignId').equals(campaignId).delete(),
        db.chapters.where('campaignId').equals(campaignId).delete(),
        db.characters.where('campaignId').equals(campaignId).delete(),
        db.npcs.where('campaignId').equals(campaignId).delete(),
        db.trackers.where('campaignId').equals(campaignId).delete(),
        db.worldNotes.where('campaignId').equals(campaignId).delete(),
        db.quickNotes.where('campaignId').equals(campaignId).delete(),
        db.campaigns.delete(campaignId),
      ])

      await deleteOrphanMedia(mediaToCheck)
    },
  )
}

/**
 * Exclui um capítulo e TODOS os registros vinculados a ele (missões, locais,
 * encontros e resumos de sessão) em cascata, removendo também Blobs órfãos
 * de `media` (capa do capítulo e mapas dos locais).
 */
export async function deleteChapterCascade(chapterId: EntityId): Promise<void> {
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
      db.worldNotes,
      db.books,
      db.media,
    ],
    async () => {
      const [chapter, locations] = await Promise.all([
        db.chapters.get(chapterId),
        db.locations.where('chapterId').equals(chapterId).toArray(),
      ])

      const mediaToCheck = new Set<EntityId>()
      if (chapter?.coverMediaId) mediaToCheck.add(chapter.coverMediaId)
      for (const location of locations) {
        if (location.mapMediaId) mediaToCheck.add(location.mapMediaId)
      }

      await Promise.all([
        db.missions.where('chapterId').equals(chapterId).delete(),
        db.locations.where('chapterId').equals(chapterId).delete(),
        db.encounters.where('chapterId').equals(chapterId).delete(),
        db.sessionLogs.where('chapterId').equals(chapterId).delete(),
        db.chapters.delete(chapterId),
      ])

      await deleteOrphanMedia(mediaToCheck)
    },
  )
}
