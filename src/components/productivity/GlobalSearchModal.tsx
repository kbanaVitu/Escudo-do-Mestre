import { useLiveQuery } from 'dexie-react-hooks'
import {
  BookOpen,
  Compass,
  Flag,
  Layers,
  MapPin,
  ScrollText,
  Search,
  Swords,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { db } from '../../db/database'

export type SearchResultTarget =
  | { type: 'chapter'; id: string; chapterId: string }
  | { type: 'mission'; id: string; chapterId: string }
  | { type: 'location'; id: string; chapterId: string }
  | { type: 'encounter'; id: string; chapterId: string }
  | { type: 'session'; id: string; chapterId: string }
  | { type: 'character'; id: string }
  | { type: 'npc'; id: string }
  | { type: 'tracker'; id: string }
  | { type: 'world'; id: string }

interface SearchEntry {
  key: string
  categoryLabel: string
  title: string
  subtitle: string
  searchText: string
  icon: typeof Layers
  target: SearchResultTarget
}

interface GlobalSearchModalProps {
  isOpen: boolean
  campaignId: string
  campaignName: string
  onClose: () => void
  onSelect: (target: SearchResultTarget) => void
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function GlobalSearchModal({
  isOpen,
  campaignId,
  campaignName,
  onClose,
  onSelect,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const searchInputId = useId()

  useEffect(() => {
    if (!isOpen) return
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 20)
    return () => window.clearTimeout(timer)
  }, [isOpen])

  const campaignData = useLiveQuery(
    async () => {
      if (!isOpen) return null
      const [
        chapters,
        missions,
        locations,
        encounters,
        sessionLogs,
        characters,
        npcs,
        trackers,
        worldNotes,
      ] = await Promise.all([
        db.chapters.where('campaignId').equals(campaignId).toArray(),
        db.missions.where('campaignId').equals(campaignId).toArray(),
        db.locations.where('campaignId').equals(campaignId).toArray(),
        db.encounters.where('campaignId').equals(campaignId).toArray(),
        db.sessionLogs.where('campaignId').equals(campaignId).toArray(),
        db.characters.where('campaignId').equals(campaignId).toArray(),
        db.npcs.where('campaignId').equals(campaignId).toArray(),
        db.trackers.where('campaignId').equals(campaignId).toArray(),
        db.worldNotes.where('campaignId').equals(campaignId).toArray(),
      ])
      return {
        chapters,
        missions,
        locations,
        encounters,
        sessionLogs,
        characters,
        npcs,
        trackers,
        worldNotes,
      }
    },
    [isOpen, campaignId],
    null,
  )

  const entries = useMemo<SearchEntry[]>(() => {
    if (!campaignData) return []
    const chapterTitleMap = new Map(
      campaignData.chapters.map((chapter) => [chapter.id, chapter.title]),
    )

    const items: SearchEntry[] = []

    for (const c of campaignData.chapters) {
      items.push({
        key: `chapter-${c.id}`,
        categoryLabel: 'Capítulo',
        title: c.title,
        subtitle: c.region || c.summary || 'Arco narrativo',
        searchText: normalize(`${c.title} ${c.region ?? ''} ${c.summary}`),
        icon: Layers,
        target: { type: 'chapter', id: c.id, chapterId: c.id },
      })
    }

    for (const m of campaignData.missions) {
      items.push({
        key: `mission-${m.id}`,
        categoryLabel: 'Missão / Cena',
        title: m.title,
        subtitle: chapterTitleMap.get(m.chapterId) ?? 'Capítulo',
        searchText: normalize(
          `${m.title} ${m.description} ${m.clues ?? ''} ${m.readAloud ?? ''} ${m.outcomes ?? ''}`,
        ),
        icon: Flag,
        target: { type: 'mission', id: m.id, chapterId: m.chapterId },
      })
    }

    for (const l of campaignData.locations) {
      items.push({
        key: `location-${l.id}`,
        categoryLabel: 'Local / Mapa',
        title: l.name,
        subtitle: chapterTitleMap.get(l.chapterId) ?? l.region ?? 'Mapa',
        searchText: normalize(
          `${l.name} ${l.region ?? ''} ${l.description} ${l.notes ?? ''}`,
        ),
        icon: MapPin,
        target: { type: 'location', id: l.id, chapterId: l.chapterId },
      })
    }

    for (const e of campaignData.encounters) {
      items.push({
        key: `encounter-${e.id}`,
        categoryLabel: 'Encontro',
        title: e.title,
        subtitle: chapterTitleMap.get(e.chapterId) ?? e.difficulty ?? 'Combate',
        searchText: normalize(
          `${e.title ?? ''} ${e.difficulty ?? ''} ${e.description ?? ''} ${(Array.isArray(e.creatures) ? e.creatures : []).map((cr) => cr?.name ?? '').join(' ')}`,
        ),
        icon: Swords,
        target: { type: 'encounter', id: e.id, chapterId: e.chapterId },
      })
    }

    for (const s of campaignData.sessionLogs) {
      items.push({
        key: `session-${s.id}`,
        categoryLabel: `Sessão #${s.sessionNumber}`,
        title: s.title,
        subtitle: chapterTitleMap.get(s.chapterId) ?? 'Diário',
        searchText: normalize(
          `${s.title} ${s.summary} ${s.consequences ?? ''}`,
        ),
        icon: ScrollText,
        target: { type: 'session', id: s.id, chapterId: s.chapterId },
      })
    }

    for (const pj of campaignData.characters) {
      items.push({
        key: `pj-${pj.id}`,
        categoryLabel: 'PJ',
        title: pj.name,
        subtitle:
          [pj.ancestry, pj.className, pj.playerName].filter(Boolean).join(' · ') ||
          'Personagem',
        searchText: normalize(
          `${pj.name} ${pj.playerName ?? ''} ${pj.ancestry ?? ''} ${pj.className ?? ''} ${pj.summary} ${pj.lore ?? ''}`,
        ),
        icon: UserRound,
        target: { type: 'character', id: pj.id },
      })
    }

    for (const npc of campaignData.npcs) {
      items.push({
        key: `npc-${npc.id}`,
        categoryLabel: 'NPC / Vilão',
        title: npc.name,
        subtitle: [npc.role, npc.faction].filter(Boolean).join(' · '),
        searchText: normalize(
          `${npc.name} ${npc.role} ${npc.faction ?? ''} ${npc.description} ${npc.motivation ?? ''} ${npc.secrets ?? ''}`,
        ),
        icon: Users,
        target: { type: 'npc', id: npc.id },
      })
    }

    for (const t of campaignData.trackers) {
      items.push({
        key: `tracker-${t.id}`,
        categoryLabel: 'Rastreador',
        title: t.title,
        subtitle: t.description || 'Rastreador da campanha',
        searchText: normalize(
          `${t.title ?? ''} ${t.description ?? ''} ${(Array.isArray(t.items) ? t.items : []).map((i) => `${i?.name ?? ''} ${i?.note ?? ''}`).join(' ')}`,
        ),
        icon: Compass,
        target: { type: 'tracker', id: t.id },
      })
    }

    for (const w of campaignData.worldNotes) {
      const safeTags = Array.isArray(w.tags) ? w.tags : []
      items.push({
        key: `world-${w.id}`,
        categoryLabel: 'Mundo & Base',
        title: w.title,
        subtitle: safeTags.map((tag) => `#${tag}`).join(' ') || 'Nota de mundo',
        searchText: normalize(`${w.title ?? ''} ${w.content ?? ''} ${safeTags.join(' ')}`),
        icon: BookOpen,
        target: { type: 'world', id: w.id },
      })
    }

    return items
  }, [campaignData])

  const filteredResults = useMemo(() => {
    const normalizedQuery = normalize(query.trim())
    if (!normalizedQuery) return entries.slice(0, 12)
    return entries
      .filter((entry) => entry.searchText.includes(normalizedQuery))
      .slice(0, 20)
  }, [entries, query])

  const safeSelectedIndex =
    filteredResults.length > 0
      ? Math.min(selectedIndex, filteredResults.length - 1)
      : 0

  if (!isOpen) return null

  function chooseEntry(entry: SearchEntry) {
    setQuery('')
    setSelectedIndex(0)
    onSelect(entry.target)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-[12vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Busca global na campanha ativa"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d] shadow-2xl shadow-black/80">
        <div className="flex items-center gap-3 border-b border-[#2a2438] px-4 py-3">
          <Search className="h-5 w-5 shrink-0 text-[#a199b5]" />
          <label htmlFor={searchInputId} className="sr-only">
            Buscar na campanha ativa
          </label>
          <input
            ref={inputRef}
            id={searchInputId}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelectedIndex(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                onClose()
              } else if (event.key === 'ArrowDown') {
                event.preventDefault()
                setSelectedIndex((prev) =>
                  filteredResults.length > 0
                    ? Math.min(prev + 1, filteredResults.length - 1)
                    : 0,
                )
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setSelectedIndex((prev) => Math.max(prev - 1, 0))
              } else if (event.key === 'Enter' && filteredResults[safeSelectedIndex]) {
                event.preventDefault()
                chooseEntry(filteredResults[safeSelectedIndex])
              }
            }}
            placeholder={`Buscar em "${campaignName}" (capítulos, missões, PJs, NPCs, rastreadores, mundo)...`}
            className="min-w-0 flex-1 bg-transparent text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca global"
            className="rounded-lg p-1 text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {filteredResults.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[#a199b5]">
              {query.trim()
                ? `Nenhum resultado encontrado para "${query.trim()}".`
                : 'Nenhum registro cadastrado nesta campanha ainda.'}
            </div>
          ) : (
            <ul role="listbox" aria-label="Resultados da busca" className="space-y-1">
              {filteredResults.map((entry, index) => {
                const Icon = entry.icon
                const isSelected = index === safeSelectedIndex
                return (
                  <li key={entry.key}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setSelectedIndex(index)}
                      onClick={() => chooseEntry(entry)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] text-[#f3f1f8]'
                          : 'text-[#f3f1f8] hover:bg-[#1c1829]'
                      }`}
                    >
                      <div
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10]"
                        style={
                          isSelected ? { color: 'var(--accent)' } : { color: '#a199b5' }
                        }
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {entry.title}
                        </p>
                        <p className="truncate text-xs text-[#a199b5]">
                          {entry.subtitle}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#2a2438] bg-[#0b0a10] px-2 py-0.5 text-[10px] font-medium text-[#c5bed9]">
                        {entry.categoryLabel}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#2a2438] px-4 py-2 text-[11px] text-[#6f6785]">
          <span>↑↓ navegar • Enter abrir • Esc fechar</span>
          <span>Ctrl+K</span>
        </div>
      </div>
    </div>
  )
}
