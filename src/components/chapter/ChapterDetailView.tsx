import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowLeft,
  Flag,
  Map,
  MapPin,
  Pencil,
  ScrollText,
  Swords,
} from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { CHAPTER_STATUS_META } from '../../constants/labels'
import { db } from '../../db/database'
import type { Chapter, ChapterStatus } from '../../types/campaign'
import { ErrorBoundary } from '../common/ErrorBoundary'
import { GradientFallback } from '../common/GradientFallback'
import { MediaImage } from '../common/MediaImage'
import { type SaveState, SaveStatusBadge } from '../common/SaveStatusBadge'
import { EncountersTab } from './EncountersTab'
import { LocationsTab } from './LocationsTab'
import { MissionsTab } from './MissionsTab'
import { SessionLogsTab } from './SessionLogsTab'

export type ChapterTabId = 'missions' | 'locations' | 'encounters' | 'sessions'

interface ChapterDetailViewProps {
  chapter: Chapter
  initialTab?: ChapterTabId
  onBack: () => void
  onEdit: () => void
}

export function ChapterDetailView({
  chapter,
  initialTab = 'missions',
  onBack,
  onEdit,
}: ChapterDetailViewProps) {
  const [activeTab, setActiveTab] = useState<ChapterTabId>(initialTab)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const statusSelectId = useId()
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  const missionsCount = useLiveQuery(
    () => db.missions.where('chapterId').equals(chapter.id).count(),
    [chapter.id],
    0,
  )
  const locationsCount = useLiveQuery(
    () => db.locations.where('chapterId').equals(chapter.id).count(),
    [chapter.id],
    0,
  )
  const encountersCount = useLiveQuery(
    () => db.encounters.where('chapterId').equals(chapter.id).count(),
    [chapter.id],
    0,
  )
  const sessionsCount = useLiveQuery(
    () => db.sessionLogs.where('chapterId').equals(chapter.id).count(),
    [chapter.id],
    0,
  )

  async function handleStatusChange(nextStatus: ChapterStatus) {
    setSaveState('saving')
    try {
      await db.chapters.update(chapter.id, {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      })
      setSaveState('saved')
      if (timerRef.current) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => setSaveState('idle'), 2000)
    } catch {
      setSaveState('error')
    }
  }

  const tabs: {
    id: ChapterTabId
    label: string
    count: number
    icon: typeof Flag
  }[] = [
    { id: 'missions', label: 'Missões e Cenas', count: missionsCount, icon: Flag },
    { id: 'locations', label: 'Locais e Mapas', count: locationsCount, icon: MapPin },
    {
      id: 'encounters',
      label: 'Encontros & Combates',
      count: encountersCount,
      icon: Swords,
    },
    {
      id: 'sessions',
      label: 'Resumo das Sessões',
      count: sessionsCount,
      icon: ScrollText,
    },
  ]

  const statusMeta =
    CHAPTER_STATUS_META[chapter.status] ?? CHAPTER_STATUS_META.planejado

  return (
    <div className="space-y-6">
      {/* Navegação superior */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-[#2a2438] bg-[#14121d] px-3.5 py-2 text-sm text-[#c5bed9] transition-colors hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Dashboard
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <SaveStatusBadge state={saveState} />

          <div className="flex items-center gap-2 rounded-lg border border-[#2a2438] bg-[#14121d] px-2.5 py-1">
            <label
              htmlFor={statusSelectId}
              className="text-[11px] font-medium uppercase tracking-wide text-[#a199b5]"
            >
              Status
            </label>
            <select
              id={statusSelectId}
              value={chapter.status}
              onChange={(event) =>
                void handleStatusChange(event.target.value as ChapterStatus)
              }
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold focus:outline-none ${statusMeta.className}`}
            >
              {(Object.keys(CHAPTER_STATUS_META) as ChapterStatus[]).map((key) => (
                <option
                  key={key}
                  value={key}
                  className="bg-[#14121d] text-[#f3f1f8]"
                >
                  {CHAPTER_STATUS_META[key].label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2438] bg-[#14121d] px-3.5 py-2 text-sm font-medium text-[#f3f1f8] transition-colors hover:border-[var(--accent-border)] hover:bg-[#1c1829]"
          >
            <Pencil className="h-4 w-4" />
            Editar / Excluir
          </button>
        </div>
      </div>

      {/* Banner do Capítulo */}
      <section className="overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d]">
        <div className="relative h-52 overflow-hidden border-b border-[#2a2438] bg-[#0b0a10] sm:h-64">
          <MediaImage
            mediaId={chapter.coverMediaId}
            fallbackUrl={chapter.coverUrl}
            alt={`Capa do capítulo ${chapter.title}`}
            className="h-full w-full object-cover"
            fallback={
              <GradientFallback
                icon={Map}
                label="Sem capa do capítulo"
                iconClassName="h-12 w-12"
              />
            }
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0b0a10] via-[#0b0a10]/85 to-transparent p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.className}`}
              >
                {statusMeta.label}
              </span>
              {chapter.region && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#2a2438] bg-[#14121d]/90 px-2.5 py-0.5 text-xs text-[#c5bed9]">
                  <MapPin className="h-3 w-3" />
                  {chapter.region}
                </span>
              )}
            </div>
            <h2 className="font-display mt-2 text-2xl font-semibold text-[#f3f1f8] sm:text-3xl">
              {chapter.title}
            </h2>
            {chapter.summary && (
              <p className="mt-1.5 line-clamp-2 max-w-3xl text-sm text-[#c5bed9]">
                {chapter.summary}
              </p>
            )}
          </div>
        </div>

        {/* Navegação das 4 abas */}
        <div
          role="tablist"
          aria-label="Seções do capítulo"
          className="flex gap-1 overflow-x-auto px-4 pt-2 sm:px-6"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors focus:outline-none ${
                  isActive
                    ? 'border-[var(--accent)] text-[#f3f1f8]'
                    : 'border-transparent text-[#a199b5] hover:text-[#f3f1f8]'
                }`}
              >
                <Icon
                  className="h-4 w-4"
                  style={isActive ? { color: 'var(--accent)' } : undefined}
                />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isActive
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'bg-[#0b0a10] text-[#a199b5]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Conteúdo da aba ativa */}
      <section aria-live="polite">
        <ErrorBoundary
          key={`${chapter.id}-${activeTab}`}
          title="Erro ao exibir esta aba do capítulo"
          onBack={onBack}
          backLabel="Voltar ao Dashboard"
        >
          {activeTab === 'missions' && (
            <MissionsTab campaignId={chapter.campaignId} chapterId={chapter.id} />
          )}
          {activeTab === 'locations' && (
            <LocationsTab campaignId={chapter.campaignId} chapterId={chapter.id} />
          )}
          {activeTab === 'encounters' && (
            <EncountersTab
              campaignId={chapter.campaignId}
              chapterId={chapter.id}
            />
          )}
          {activeTab === 'sessions' && (
            <SessionLogsTab
              campaignId={chapter.campaignId}
              chapterId={chapter.id}
            />
          )}
        </ErrorBoundary>
      </section>
    </div>
  )
}
