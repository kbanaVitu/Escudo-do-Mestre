import { Check, ChevronDown, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Campaign } from '../../types/campaign'

interface CampaignSelectorProps {
  campaigns: Campaign[]
  activeCampaign: Campaign | null
  onSelect: (campaignId: string) => void
}

export function CampaignSelector({
  campaigns,
  activeCampaign,
  onSelect,
}: CampaignSelectorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  if (campaigns.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-[#2a2438] bg-[#14121d] px-3 py-2 text-sm text-[#a199b5]">
        <Sparkles className="h-4 w-4" />
        <span>Nenhuma campanha</span>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Selecionar campanha ativa"
        className="flex max-w-[240px] items-center gap-2.5 rounded-lg border border-[#2a2438] bg-[#14121d] px-3 py-2 text-left text-sm transition-colors hover:border-[var(--accent-border)] hover:bg-[#1c1829] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:max-w-[340px] lg:max-w-[440px]"
      >
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/10"
          style={{ backgroundColor: activeCampaign?.accentColor ?? '#8b5cf6' }}
        />
        <span className="min-w-0 shrink truncate font-medium text-[#f3f1f8]">
          {activeCampaign?.name ?? 'Selecionar campanha'}
        </span>
        {activeCampaign && (
          <span className="hidden max-w-[160px] shrink-0 truncate rounded bg-[#0b0a10] px-1.5 py-0.5 text-[11px] text-[#a199b5] xl:inline-block">
            {activeCampaign.system}
          </span>
        )}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#a199b5] transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Campanhas disponíveis"
          className="absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-xl border border-[#2a2438] bg-[#14121d] shadow-2xl shadow-black/60 sm:w-80"
        >
          <div className="border-b border-[#2a2438] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#a199b5]">
            Suas Campanhas ({campaigns.length})
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {campaigns.map((campaign) => {
              const isSelected = campaign.id === activeCampaign?.id
              return (
                <li key={campaign.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelect(campaign.id)
                      setIsOpen(false)
                    }}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] text-[#f3f1f8]'
                        : 'text-[#f3f1f8] hover:bg-[#1c1829]'
                    }`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/10"
                      style={{ backgroundColor: campaign.accentColor }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {campaign.name}
                      </span>
                      <span className="block truncate text-xs text-[#a199b5]">
                        {campaign.system}
                      </span>
                    </span>
                    {isSelected && (
                      <Check
                        className="h-4 w-4 shrink-0"
                        style={{ color: campaign.accentColor }}
                      />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
