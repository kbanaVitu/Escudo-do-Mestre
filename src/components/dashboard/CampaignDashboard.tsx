import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Compass,
  Map,
  MapPin,
  Pencil,
  Plus,
  Shield,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'
import { CHAPTER_STATUS_META } from '../../constants/labels'
import { db } from '../../db/database'
import type { Campaign, Chapter } from '../../types/campaign'
import { GradientFallback } from '../common/GradientFallback'
import { MediaImage } from '../common/MediaImage'

export type DashboardSection =
  | 'characters'
  | 'npcs'
  | 'trackers'
  | 'world'
  | 'library'

interface CampaignDashboardProps {
  campaign: Campaign
  onOpenSection: (section: DashboardSection) => void
  onOpenChapter: (chapter: Chapter) => void
  onCreateChapter: () => void
  onEditChapter: (chapter: Chapter) => void
  onEditCampaign: () => void
}

export function CampaignDashboard({
  campaign,
  onOpenSection,
  onOpenChapter,
  onCreateChapter,
  onEditChapter,
  onEditCampaign,
}: CampaignDashboardProps) {
  const charactersCount = useLiveQuery(
    () => db.characters.where('campaignId').equals(campaign.id).count(),
    [campaign.id],
    0,
  )

  const npcsCount = useLiveQuery(
    () => db.npcs.where('campaignId').equals(campaign.id).count(),
    [campaign.id],
    0,
  )

  const trackers = useLiveQuery(
    () => db.trackers.where('campaignId').equals(campaign.id).toArray(),
    [campaign.id],
    [],
  )

  const worldNotesCount = useLiveQuery(
    () => db.worldNotes.where('campaignId').equals(campaign.id).count(),
    [campaign.id],
    0,
  )

  const booksCount = useLiveQuery(() => db.books.count(), [], 0)

  const chapters = useLiveQuery(
    () =>
      db.chapters
        .where('campaignId')
        .equals(campaign.id)
        .sortBy('order'),
    [campaign.id],
    [],
  )

  const safeTrackers = Array.isArray(trackers) ? trackers : []
  const activeTrackersCount = safeTrackers.filter(
    (tracker) => tracker.status !== 'arquivado' && tracker.status !== 'concluido',
  ).length

  const totalTrackerItems = safeTrackers.reduce(
    (acc, tracker) =>
      acc + (Array.isArray(tracker.items) ? tracker.items.length : 0),
    0,
  )
  const completedTrackerItems = safeTrackers.reduce(
    (acc, tracker) =>
      acc +
      (Array.isArray(tracker.items)
        ? tracker.items.filter((item) => item.status === 'concluido').length
        : 0),
    0,
  )

  const generalCards = [
    {
      id: 'characters' as const,
      title: 'Personagens (PJs)',
      description: 'Fichas rápidas, lore, atributos, links e planos do mestre.',
      badge: `${charactersCount} ${charactersCount === 1 ? 'PJ' : 'PJs'}`,
      icon: UserRound,
      muted: false,
    },
    {
      id: 'npcs' as const,
      title: 'NPCs & Vilões',
      description: 'Aliados, antagonistas, trejeitos, relações e segredos ocultos.',
      badge: `${npcsCount} ${npcsCount === 1 ? 'registro' : 'registros'}`,
      icon: Users,
      muted: false,
    },
    {
      id: 'trackers' as const,
      title: 'Rastreadores da Campanha',
      description:
        totalTrackerItems > 0
          ? `Progresso geral: ${completedTrackerItems}/${totalTrackerItems} itens concluídos.`
          : 'Acompanhe itens coletáveis, pistas, segredos e objetivos.',
      badge: `${activeTrackersCount} ${activeTrackersCount === 1 ? 'ativo' : 'ativos'}`,
      icon: Compass,
      muted: false,
    },
    {
      id: 'world' as const,
      title: 'Mundo & Base',
      description: 'Base do grupo, facções, locais recorrentes e ganchos globais.',
      badge: `${worldNotesCount} ${worldNotesCount === 1 ? 'nota' : 'notas'}`,
      icon: BookOpen,
      muted: false,
    },
    {
      id: 'library' as const,
      title: 'Grimório / Biblioteca',
      description: 'PDFs e manuais globais compartilhados entre campanhas.',
      badge: `${booksCount} ${booksCount === 1 ? 'livro' : 'livros'}`,
      icon: BookMarked,
      muted: false,
    },
  ]

  return (
    <div className="space-y-10">
      {/* Cabeçalho visual da campanha ativa */}
      <section
        aria-label="Resumo da campanha ativa"
        className="overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d]"
        style={{
          boxShadow:
            '0 0 0 1px var(--accent-soft), 0 24px 60px -32px var(--accent-glow)',
        }}
      >
        <div className="grid gap-0 md:grid-cols-[240px_1fr]">
          <div className="relative h-44 overflow-hidden border-b border-[#2a2438] bg-[#0b0a10] md:h-auto md:min-h-[180px] md:border-b-0 md:border-r">
            <MediaImage
              mediaId={campaign.coverMediaId}
              fallbackUrl={campaign.coverUrl}
              alt={`Capa da campanha ${campaign.name}`}
              className="h-full w-full object-cover"
              fallback={
                <GradientFallback
                  icon={Shield}
                  label="Sem capa definida"
                  accentColor={campaign.accentColor}
                  iconClassName="h-10 w-10"
                />
              }
            />
          </div>

          <div className="flex flex-col justify-between gap-4 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-border)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Sparkles className="h-3 w-3" />
                    Campanha Ativa
                  </span>
                  <span className="rounded-full border border-[#2a2438] bg-[#0b0a10] px-2.5 py-0.5 text-xs text-[#a199b5]">
                    {campaign.system}
                  </span>
                </div>

                <h2 className="font-display text-2xl font-semibold tracking-tight text-[#f3f1f8] sm:text-3xl">
                  {campaign.name}
                </h2>
                <p className="max-w-2xl text-sm leading-relaxed text-[#a199b5]">
                  {campaign.description ||
                    'Nenhuma descrição cadastrada para esta campanha ainda.'}
                </p>
              </div>

              <button
                type="button"
                onClick={onEditCampaign}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-1.5 text-xs font-medium text-[#c5bed9] transition-colors hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Configurar
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Seção 1 — Cards Gerais (Fixos) */}
      <section aria-label="Cards Gerais" className="space-y-4">
        <div>
          <h3 className="font-display text-xl font-semibold text-[#f3f1f8]">
            Cards Gerais
          </h3>
          <p className="text-sm text-[#a199b5]">
            Acesso rápido aos pilares da campanha ativa.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {generalCards.map((card) => {
            const Icon = card.icon
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onOpenSection(card.id)}
                className={`group flex flex-col justify-between gap-4 rounded-2xl border p-5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  card.muted
                    ? 'border-dashed border-[#2a2438] bg-[#14121d]/70 hover:border-[var(--accent-border)] hover:bg-[#14121d]'
                    : 'border-[#2a2438] bg-[#14121d] hover:border-[var(--accent-border)] hover:bg-[#1a1626]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-transform group-hover:scale-105"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        card.muted
                          ? 'border-[#3d3552] bg-[#0b0a10] text-[#a199b5]'
                          : 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      }`}
                    >
                      {card.badge}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-display text-lg font-semibold text-[#f3f1f8]">
                      {card.title}
                    </h4>
                    <p className="mt-1 text-sm leading-relaxed text-[#a199b5]">
                      {card.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-medium text-[#a199b5] transition-colors group-hover:text-[var(--accent)]">
                  <span>{card.muted ? 'Ver detalhes' : 'Abrir seção'}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Seção 2 — Capítulos / Arcos */}
      <section aria-label="Capítulos e Arcos" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[#f3f1f8]">
              Capítulos / Arcos
            </h3>
            <p className="text-sm text-[#a199b5]">
              Estruture a progressão narrativa desta campanha por capítulos.
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateChapter}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="h-4 w-4" />
            Novo Capítulo
          </button>
        </div>

        {chapters.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-14 text-center">
            <Map className="mb-3 h-8 w-8 text-[#6f6785]" />
            <p className="text-sm font-medium text-[#f3f1f8]">
              Nenhum capítulo criado nesta campanha ainda
            </p>
            <p className="mt-1 text-xs text-[#a199b5]">
              Comece criando o primeiro arco narrativo para organizar sua aventura.
            </p>
            <button
              type="button"
              onClick={onCreateChapter}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-4 w-4" />
              Novo Capítulo
            </button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {chapters.map((chapter) => {
              const statusMeta =
                CHAPTER_STATUS_META[chapter.status] ??
                CHAPTER_STATUS_META.planejado
              return (
                <article
                  key={chapter.id}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d] transition-all hover:border-[var(--accent-border)]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenChapter(chapter)}
                    className="flex flex-1 flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <div className="relative h-44 w-full overflow-hidden border-b border-[#2a2438] bg-[#0b0a10]">
                      <MediaImage
                        mediaId={chapter.coverMediaId}
                        fallbackUrl={chapter.coverUrl}
                        alt={`Capa de ${chapter.title}`}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        fallback={
                          <GradientFallback
                            icon={Map}
                            label={chapter.region || 'Arco narrativo'}
                            iconClassName="h-10 w-10"
                          />
                        }
                      />
                      <div className="absolute left-3 top-3">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                      <div className="space-y-2">
                        {chapter.region && (
                          <p className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
                            <MapPin className="h-3.5 w-3.5" />
                            {chapter.region}
                          </p>
                        )}
                        <h4 className="font-display text-lg font-semibold leading-snug text-[#f3f1f8]">
                          {chapter.title}
                        </h4>
                        <p className="line-clamp-2 text-sm text-[#a199b5]">
                          {chapter.summary || 'Sem resumo cadastrado.'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 pt-2 text-xs font-medium text-[#a199b5] transition-colors group-hover:text-[var(--accent)]">
                        <span>Abrir capítulo</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation()
                      onEditChapter(chapter)
                    }}
                    title="Editar capítulo"
                    aria-label={`Editar ${chapter.title}`}
                    className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10]/80 text-[#c5bed9] backdrop-blur-sm transition-colors hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
