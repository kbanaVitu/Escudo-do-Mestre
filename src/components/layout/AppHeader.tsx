import {
  Download,
  HardDriveDownload,
  Pencil,
  Plus,
  Search,
  Shield,
} from 'lucide-react'
import { useInstallPrompt } from '../../hooks/useInstallPrompt'
import type { Campaign } from '../../types/campaign'
import { CampaignSelector } from '../campaign/CampaignSelector'

interface AppHeaderProps {
  campaigns: Campaign[]
  activeCampaign: Campaign | null
  onSelectCampaign: (campaignId: string) => void
  onOpenCreateModal: () => void
  onOpenEditModal: () => void
  onOpenSearch: () => void
  onOpenBackup: () => void
  onGoHome: () => void
}

export function AppHeader({
  campaigns,
  activeCampaign,
  onSelectCampaign,
  onOpenCreateModal,
  onOpenEditModal,
  onOpenSearch,
  onOpenBackup,
  onGoHome,
}: AppHeaderProps) {
  const { canInstall, promptInstall } = useInstallPrompt()

  return (
    <header className="sticky top-0 z-30 border-b border-[#2a2438] bg-[#14121d]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onGoHome}
          className="flex min-w-0 items-center gap-2.5 rounded-lg text-left transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:gap-3"
          title="Voltar ao início da campanha"
        >
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent)',
            }}
          >
            <Shield className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display truncate text-base font-semibold tracking-wide text-[#f3f1f8] sm:text-lg">
              Escudo do Mestre
            </h1>
            <p className="hidden text-[11px] text-[#a199b5] lg:block">
              Organizador local-first de campanhas de RPG
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {activeCampaign && (
            <button
              type="button"
              onClick={onOpenSearch}
              title="Buscar na campanha ativa (Ctrl+K)"
              aria-label="Buscar na campanha ativa"
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-[#2a2438] bg-[#0b0a10] px-2.5 text-xs text-[#a199b5] transition-colors hover:border-[var(--accent-border)] hover:text-[#f3f1f8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] md:px-3"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="hidden md:inline">Buscar...</span>
              <kbd className="hidden rounded border border-[#2a2438] bg-[#14121d] px-1.5 py-0.5 text-[10px] font-medium text-[#a199b5] lg:inline">
                Ctrl+K
              </kbd>
            </button>
          )}

          <CampaignSelector
            campaigns={campaigns}
            activeCampaign={activeCampaign}
            onSelect={onSelectCampaign}
          />

          {activeCampaign && (
            <button
              type="button"
              onClick={onOpenEditModal}
              title="Editar campanha ativa"
              aria-label="Editar campanha ativa"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#2a2438] bg-[#14121d] text-[#a199b5] transition-colors hover:border-[var(--accent-border)] hover:bg-[#1c1829] hover:text-[#f3f1f8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}

          {canInstall && (
            <button
              type="button"
              onClick={() => void promptInstall()}
              title="Instalar Escudo do Mestre no dispositivo"
              aria-label="Instalar App"
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 text-xs font-medium text-[var(--accent)] transition-opacity hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span className="hidden lg:inline">Instalar App</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenBackup}
            title="Exportar / Importar Backup (.json)"
            aria-label="Abrir backup e restauração"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#2a2438] bg-[#14121d] px-2.5 text-xs font-medium text-[#c5bed9] transition-colors hover:border-[var(--accent-border)] hover:bg-[#1c1829] hover:text-[#f3f1f8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <HardDriveDownload className="h-4 w-4 shrink-0" />
            <span className="hidden xl:inline">Backup</span>
          </button>

          <button
            type="button"
            onClick={onOpenCreateModal}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:px-3"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden md:inline">Nova Campanha</span>
          </button>
        </div>
      </div>
    </header>
  )
}
