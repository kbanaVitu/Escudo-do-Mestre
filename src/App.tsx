import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Shield } from 'lucide-react'
import { type CSSProperties, useCallback, useEffect, useMemo, useState } from 'react'
import { BackupModal } from './components/backup/BackupModal'
import { CampaignModal } from './components/campaign/CampaignModal'
import { ChapterModal } from './components/campaign/ChapterModal'
import {
  ChapterDetailView,
  type ChapterTabId,
} from './components/chapter/ChapterDetailView'
import { ErrorBoundary } from './components/common/ErrorBoundary'
import {
  CampaignDashboard,
  type DashboardSection,
} from './components/dashboard/CampaignDashboard'
import { AppHeader } from './components/layout/AppHeader'
import { PdfReaderPanel } from './components/pdf/PdfReaderPanel'
import {
  GlobalSearchModal,
  type SearchResultTarget,
} from './components/productivity/GlobalSearchModal'
import { QuickNotesDrawer } from './components/productivity/QuickNotesDrawer'
import { CharactersView } from './components/sections/CharactersView'
import { LibraryView } from './components/sections/LibraryView'
import { NpcsView } from './components/sections/NpcsView'
import { TrackersView } from './components/sections/TrackersView'
import { WorldNotesView } from './components/sections/WorldNotesView'
import { DEFAULT_ACCENT_COLOR } from './constants/theme'
import { ReaderContext } from './context/readerContext'
import { db } from './db/database'
import { seedInitialData } from './db/seed'
import type { Campaign, Chapter } from './types/campaign'

const ACTIVE_CAMPAIGN_STORAGE_KEY = 'escudo-do-mestre:active-campaign-id'

type AppRoute =
  | { view: 'dashboard' }
  | { view: DashboardSection }
  | {
      view: 'chapter'
      chapterId: string
      initialTab?: ChapterTabId
      navKey: number
    }

interface ReaderState {
  bookId: string
  page: number
  jumpNonce: number
  expanded: boolean
}

function readStoredCampaignId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_CAMPAIGN_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredCampaignId(campaignId: string | null) {
  try {
    if (campaignId) {
      window.localStorage.setItem(ACTIVE_CAMPAIGN_STORAGE_KEY, campaignId)
    } else {
      window.localStorage.removeItem(ACTIVE_CAMPAIGN_STORAGE_KEY)
    }
  } catch {
    // Ignora erros de storage em modo privado restritivo.
  }
}

export function App() {
  const [isReady, setIsReady] = useState(false)
  const [initError, setInitError] = useState<string | null>(null)
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(() =>
    readStoredCampaignId(),
  )
  const [route, setRoute] = useState<AppRoute>({ view: 'dashboard' })
  const [navCounter, setNavCounter] = useState(0)

  const [campaignModalState, setCampaignModalState] = useState<{
    isOpen: boolean
    campaign: Campaign | null
  }>({ isOpen: false, campaign: null })

  const [chapterModalState, setChapterModalState] = useState<{
    isOpen: boolean
    chapter: Chapter | null
  }>({ isOpen: false, chapter: null })

  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isBackupOpen, setIsBackupOpen] = useState(false)
  const [readerState, setReaderState] = useState<ReaderState | null>(null)

  const openBook = useCallback((bookId: string, page = 1) => {
    setReaderState((prev) => ({
      bookId,
      page: Math.max(1, Math.floor(page || 1)),
      jumpNonce: (prev?.jumpNonce ?? 0) + 1,
      expanded: prev?.bookId === bookId ? prev.expanded : false,
    }))
  }, [])

  const readerContextValue = useMemo(() => ({ openBook }), [openBook])

  useEffect(() => {
    let isCancelled = false

    seedInitialData()
      .then(() => {
        if (!isCancelled) {
          setIsReady(true)
        }
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setInitError(
            error instanceof Error
              ? error.message
              : 'Erro desconhecido ao inicializar o IndexedDB.',
          )
        }
      })

    return () => {
      isCancelled = true
    }
  }, [])

  const campaigns = useLiveQuery(
    () => (isReady ? db.campaigns.orderBy('createdAt').toArray() : []),
    [isReady],
    [],
  )

  const activeCampaign =
    campaigns.find((campaign) => campaign.id === activeCampaignId) ??
    campaigns[0] ??
    null

  // Atalho global Ctrl+K / Cmd+K para abrir a busca na campanha ativa.
  useEffect(() => {
    if (!activeCampaign) return

    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setIsSearchOpen((prev) => !prev)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [activeCampaign])

  const activeChapters = useLiveQuery(
    () =>
      isReady && activeCampaign
        ? db.chapters
            .where('campaignId')
            .equals(activeCampaign.id)
            .sortBy('order')
        : [],
    [isReady, activeCampaign?.id],
    [],
  )

  const activeChapter =
    route.view === 'chapter'
      ? activeChapters.find((chapter) => chapter.id === route.chapterId) ?? null
      : null

  const accentColor = activeCampaign?.accentColor ?? DEFAULT_ACCENT_COLOR

  const themeStyle = {
    '--accent': accentColor,
    '--accent-soft': `color-mix(in srgb, ${accentColor} 16%, transparent)`,
    '--accent-border': `color-mix(in srgb, ${accentColor} 45%, transparent)`,
    '--accent-glow': `color-mix(in srgb, ${accentColor} 24%, transparent)`,
  } as CSSProperties

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--accent', accentColor)
    root.style.setProperty(
      '--accent-soft',
      `color-mix(in srgb, ${accentColor} 16%, transparent)`,
    )
    root.style.setProperty(
      '--accent-border',
      `color-mix(in srgb, ${accentColor} 45%, transparent)`,
    )
    root.style.setProperty(
      '--accent-glow',
      `color-mix(in srgb, ${accentColor} 24%, transparent)`,
    )
  }, [accentColor])

  function selectCampaign(campaignId: string) {
    setActiveCampaignId(campaignId)
    writeStoredCampaignId(campaignId)
    setRoute({ view: 'dashboard' })
  }

  function openChapter(chapterId: string, initialTab: ChapterTabId = 'missions') {
    const nextNavKey = navCounter + 1
    setNavCounter(nextNavKey)
    setRoute({
      view: 'chapter',
      chapterId,
      initialTab,
      navKey: nextNavKey,
    })
  }

  function handleSearchSelect(target: SearchResultTarget) {
    switch (target.type) {
      case 'chapter':
        openChapter(target.chapterId, 'missions')
        break
      case 'mission':
        openChapter(target.chapterId, 'missions')
        break
      case 'location':
        openChapter(target.chapterId, 'locations')
        break
      case 'encounter':
        openChapter(target.chapterId, 'encounters')
        break
      case 'session':
        openChapter(target.chapterId, 'sessions')
        break
      case 'character':
        setRoute({ view: 'characters' })
        break
      case 'npc':
        setRoute({ view: 'npcs' })
        break
      case 'tracker':
        setRoute({ view: 'trackers' })
        break
      case 'world':
        setRoute({ view: 'world' })
        break
    }
  }

  function handleCampaignDeleted(deletedId: string) {
    if (activeCampaignId === deletedId) {
      const remaining = campaigns.find((c) => c.id !== deletedId) ?? null
      const nextId = remaining?.id ?? null
      setActiveCampaignId(nextId)
      writeStoredCampaignId(nextId)
    }
    setRoute({ view: 'dashboard' })
  }

  function handleBackupRestored(firstCampaignId?: string) {
    if (firstCampaignId && !campaigns.some((c) => c.id === activeCampaignId)) {
      selectCampaign(firstCampaignId)
      return
    }
    setRoute({ view: 'dashboard' })
  }

  function handleBookDeleted(deletedBookId: string) {
    setReaderState((prev) =>
      prev?.bookId === deletedBookId ? null : prev,
    )
  }

  if (initError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0a10] p-6 text-[#f3f1f8]">
        <div className="max-w-md rounded-2xl border border-rose-500/40 bg-[#14121d] p-6 text-center">
          <h1 className="font-display text-xl font-semibold text-rose-200">
            Falha ao abrir o banco local
          </h1>
          <p className="mt-2 text-sm text-[#a199b5]">{initError}</p>
        </div>
      </div>
    )
  }

  if (!isReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0b0a10] text-[#a199b5]">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#2a2438] bg-[#14121d] text-[#8b5cf6]">
          <Shield className="h-6 w-6 animate-pulse" />
        </div>
        <p className="text-sm">Inicializando banco local IndexedDB...</p>
      </div>
    )
  }

  const nextChapterOrder =
    activeChapters.length > 0
      ? Math.max(...activeChapters.map((c) => c.order)) + 1
      : 1

  const goHome = () => setRoute({ view: 'dashboard' })
  const isSplitOpen = Boolean(readerState)

  return (
    <ReaderContext.Provider value={readerContextValue}>
      <div
        style={themeStyle}
        className="min-h-screen bg-[#0b0a10] text-[#f3f1f8] transition-colors"
      >
        <AppHeader
          campaigns={campaigns}
          activeCampaign={activeCampaign}
          onSelectCampaign={selectCampaign}
          onOpenCreateModal={() =>
            setCampaignModalState({ isOpen: true, campaign: null })
          }
          onOpenEditModal={() => {
            if (activeCampaign) {
              setCampaignModalState({ isOpen: true, campaign: activeCampaign })
            }
          }}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenBackup={() => setIsBackupOpen(true)}
          onGoHome={goHome}
        />

        {/* Área principal — entra em modo tela dividida quando o leitor de PDF está aberto */}
        <div className={isSplitOpen ? 'flex w-full items-start' : 'w-full'}>
          <main
            className={`min-w-0 flex-1 px-4 py-8 pb-24 sm:px-6 lg:px-8 ${
              isSplitOpen ? '' : 'mx-auto max-w-7xl'
            }`}
          >
            <ErrorBoundary
              key={`${activeCampaign?.id ?? 'none'}-${route.view}`}
              title="Erro ao exibir esta seção"
              onBack={goHome}
              backLabel="Voltar ao Dashboard"
            >
            {!activeCampaign ? (
              <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-20 text-center">
                <div
                  className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent)',
                  }}
                >
                  <Shield className="h-6 w-6" />
                </div>
                <h2 className="font-display text-xl font-semibold text-[#f3f1f8]">
                  Nenhuma campanha encontrada
                </h2>
                <p className="mt-2 max-w-md text-sm text-[#a199b5]">
                  Crie sua primeira campanha ou importe um backup JSON para começar.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setCampaignModalState({ isOpen: true, campaign: null })
                  }
                  className="mt-6 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Plus className="h-4 w-4" />
                  Criar Campanha
                </button>
              </section>
            ) : route.view === 'characters' ? (
              <CharactersView campaignId={activeCampaign.id} onBack={goHome} />
            ) : route.view === 'npcs' ? (
              <NpcsView campaignId={activeCampaign.id} onBack={goHome} />
            ) : route.view === 'trackers' ? (
              <TrackersView campaignId={activeCampaign.id} onBack={goHome} />
            ) : route.view === 'world' ? (
              <WorldNotesView campaignId={activeCampaign.id} onBack={goHome} />
            ) : route.view === 'library' ? (
              <LibraryView
                onBack={goHome}
                onOpenBook={openBook}
                onBookDeleted={handleBookDeleted}
              />
            ) : route.view === 'chapter' && activeChapter ? (
              <ChapterDetailView
                key={`${activeChapter.id}-${route.navKey}`}
                chapter={activeChapter}
                initialTab={route.initialTab}
                onBack={goHome}
                onEdit={() =>
                  setChapterModalState({ isOpen: true, chapter: activeChapter })
                }
              />
            ) : (
              <CampaignDashboard
                campaign={activeCampaign}
                onOpenSection={(section) => setRoute({ view: section })}
                onOpenChapter={(chapter) => openChapter(chapter.id, 'missions')}
                onCreateChapter={() =>
                  setChapterModalState({ isOpen: true, chapter: null })
                }
                onEditChapter={(chapter) =>
                  setChapterModalState({ isOpen: true, chapter })
                }
                onEditCampaign={() =>
                  setCampaignModalState({ isOpen: true, campaign: activeCampaign })
                }
              />
            )}
            </ErrorBoundary>
          </main>

          {readerState && (
            <ErrorBoundary
              key={readerState.bookId}
              title="Erro no leitor de PDF"
              onBack={() => setReaderState(null)}
              backLabel="Fechar leitor"
            >
              <PdfReaderPanel
                bookId={readerState.bookId}
                initialPage={readerState.page}
                jumpNonce={readerState.jumpNonce}
                isExpanded={readerState.expanded}
                onToggleExpand={() =>
                  setReaderState((prev) =>
                    prev ? { ...prev, expanded: !prev.expanded } : null,
                  )
                }
                onClose={() => setReaderState(null)}
              />
            </ErrorBoundary>
          )}
        </div>

        <CampaignModal
          isOpen={campaignModalState.isOpen}
          campaign={campaignModalState.campaign}
          onClose={() => setCampaignModalState({ isOpen: false, campaign: null })}
          onSaved={(campaignId) => selectCampaign(campaignId)}
          onDeleted={handleCampaignDeleted}
        />

        {activeCampaign && (
          <>
            <ChapterModal
              isOpen={chapterModalState.isOpen}
              campaignId={activeCampaign.id}
              chapter={chapterModalState.chapter}
              nextOrder={nextChapterOrder}
              onClose={() => setChapterModalState({ isOpen: false, chapter: null })}
              onDeleted={goHome}
            />

            <GlobalSearchModal
              isOpen={isSearchOpen}
              campaignId={activeCampaign.id}
              campaignName={activeCampaign.name}
              onClose={() => setIsSearchOpen(false)}
              onSelect={handleSearchSelect}
            />

            <QuickNotesDrawer
              key={activeCampaign.id}
              campaignId={activeCampaign.id}
              campaignName={activeCampaign.name}
            />
          </>
        )}

        <BackupModal
          isOpen={isBackupOpen}
          activeCampaign={activeCampaign}
          onClose={() => setIsBackupOpen(false)}
          onRestored={handleBackupRestored}
        />
      </div>
    </ReaderContext.Provider>
  )
}

export default App
