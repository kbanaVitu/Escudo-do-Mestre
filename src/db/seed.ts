import { DEFAULT_ACCENT_COLOR } from '../constants/theme'
import type { Campaign, Chapter } from '../types/campaign'
import { db } from './database'

let seedPromise: Promise<boolean> | null = null

/**
 * Inicializa dados de exemplo caso o banco esteja completamente vazio.
 * Protegido por Promise singleton + transação `rw` para ser seguro sob React.StrictMode.
 *
 * @returns `true` se o seed foi inserido nesta execução; `false` se já havia dados.
 */
export function seedInitialData(): Promise<boolean> {
  if (seedPromise) {
    return seedPromise
  }

  seedPromise = db
    .transaction('rw', db.campaigns, db.chapters, async () => {
      const existingCount = await db.campaigns.count()
      if (existingCount > 0) {
        return false
      }

      const now = new Date().toISOString()
      const campaignId = crypto.randomUUID()
      const chapterId = crypto.randomUUID()

      const sampleCampaign: Campaign = {
        id: campaignId,
        name: 'Crônicas de Valdória',
        system: 'Sistema Genérico / Homebrew',
        description:
          'Campanha de exemplo para organizar capítulos, personagens, NPCs, locais, encontros e anotações de mesa em um ambiente 100% local.',
        accentColor: DEFAULT_ACCENT_COLOR,
        createdAt: now,
        updatedAt: now,
      }

      const sampleChapter: Chapter = {
        id: chapterId,
        campaignId,
        title: 'Capítulo 1 — O Despertar na Fronteira',
        summary:
          'Primeiro arco genérico de introdução. Reúna o grupo em um ponto de partida, estabeleça ganchos iniciais e apresente o tom da aventura.',
        order: 1,
        status: 'em_andamento',
        createdAt: now,
        updatedAt: now,
      }

      await db.campaigns.add(sampleCampaign)
      await db.chapters.add(sampleChapter)

      return true
    })
    .catch((error: unknown) => {
      // Permite nova tentativa caso uma execução anterior falhe.
      seedPromise = null
      throw error
    })

  return seedPromise
}
