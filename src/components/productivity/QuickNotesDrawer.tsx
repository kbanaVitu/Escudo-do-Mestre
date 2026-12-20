import { useLiveQuery } from 'dexie-react-hooks'
import { Pin, Plus, StickyNote, Trash2, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { db } from '../../db/database'
import type { QuickNote } from '../../types/campaign'
import { type SaveState, SaveStatusBadge } from '../common/SaveStatusBadge'

interface QuickNotesDrawerProps {
  campaignId: string
  campaignName: string
}

interface QuickNoteCardProps {
  note: QuickNote
  onChange: (noteId: string, content: string) => void
  onTogglePin: (note: QuickNote) => void
  onDelete: (noteId: string) => void
}

function QuickNoteCard({
  note,
  onChange,
  onTogglePin,
  onDelete,
}: QuickNoteCardProps) {
  const [draft, setDraft] = useState(note.content)
  const textareaId = useId()
  const didMountRef = useRef(false)
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true
      return
    }
    const timer = window.setTimeout(() => {
      onChangeRef.current(note.id, draft)
    }, 450)

    return () => window.clearTimeout(timer)
  }, [draft, note.id])

  return (
    <div
      className={`space-y-2 rounded-xl border p-3 ${
        note.pinned
          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
          : 'border-[#2a2438] bg-[#0b0a10]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={textareaId}
          className="text-[11px] font-medium text-[#a199b5]"
        >
          {note.pinned ? 'Nota fixada' : 'Rascunho'}
        </label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onTogglePin(note)}
            aria-label={note.pinned ? 'Desafixar nota' : 'Fixar nota'}
            aria-pressed={note.pinned}
            className={`rounded p-1 transition-colors ${
              note.pinned
                ? 'text-[var(--accent)] hover:bg-black/20'
                : 'text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8]'
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(note.id)}
            aria-label="Excluir nota rápida"
            className="rounded p-1 text-[#a199b5] transition-colors hover:bg-rose-500/10 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <textarea
        id={textareaId}
        rows={4}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Nomes improvisados, ordem de iniciativa, lembretes..."
        className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#14121d] px-3 py-2 text-sm leading-relaxed text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
      />
    </div>
  )
}

export function QuickNotesDrawer({
  campaignId,
  campaignName,
}: QuickNotesDrawerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [scratchpadText, setScratchpadText] = useState('')
  const savedTimerRef = useRef<number | null>(null)
  const scratchpadId = useId()

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  const notes = useLiveQuery(
    () =>
      db.quickNotes
        .where('campaignId')
        .equals(campaignId)
        .reverse()
        .sortBy('createdAt'),
    [campaignId],
    [],
  )

  const sortedNotes = [...notes].sort(
    (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)),
  )

  function pulseSaved() {
    setSaveState('saved')
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current)
    savedTimerRef.current = window.setTimeout(() => setSaveState('idle'), 2000)
  }

  async function handleUpdateNote(noteId: string, content: string) {
    setSaveState('saving')
    try {
      await db.quickNotes.update(noteId, {
        content,
        updatedAt: new Date().toISOString(),
      })
      pulseSaved()
    } catch {
      setSaveState('error')
    }
  }

  async function handleTogglePin(note: QuickNote) {
    setSaveState('saving')
    try {
      await db.quickNotes.update(note.id, {
        pinned: !note.pinned,
        updatedAt: new Date().toISOString(),
      })
      pulseSaved()
    } catch {
      setSaveState('error')
    }
  }

  async function handleDeleteNote(noteId: string) {
    setSaveState('saving')
    try {
      await db.quickNotes.delete(noteId)
      pulseSaved()
    } catch {
      setSaveState('error')
    }
  }

  async function handleAddNote(initialContent = '') {
    setSaveState('saving')
    try {
      const now = new Date().toISOString()
      await db.quickNotes.add({
        id: crypto.randomUUID(),
        campaignId,
        content: initialContent,
        pinned: false,
        createdAt: now,
        updatedAt: now,
      })
      pulseSaved()
    } catch {
      setSaveState('error')
    }
  }

  // Quando não há nenhuma nota ainda, digitar no rascunho cria automaticamente a primeira nota.
  useEffect(() => {
    if (notes.length > 0) return
    if (!scratchpadText.trim()) return

    const timer = window.setTimeout(() => {
      const textToSave = scratchpadText
      setScratchpadText('')
      void handleAddNote(textToSave)
    }, 450)

    return () => window.clearTimeout(timer)
  })

  return (
    <>
      {/* Botão flutuante discreto */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Abrir notas rápidas da sessão"
        title="Notas rápidas da sessão"
        className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[#14121d]/95 px-4 py-2.5 text-sm font-medium text-[#f3f1f8] shadow-xl shadow-black/60 backdrop-blur-md transition-all hover:bg-[#1c1829] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        style={{
          boxShadow:
            '0 12px 30px -12px rgba(0,0,0,0.8), 0 0 0 1px var(--accent-soft)',
        }}
      >
        <StickyNote
          className="h-4 w-4"
          style={{ color: 'var(--accent)' }}
        />
        <span className="hidden sm:inline">Notas Rápidas</span>
        {notes.length > 0 && (
          <span
            className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {notes.length}
          </span>
        )}
      </button>

      {/* Gaveta lateral */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-start bg-black/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Notas rápidas da sessão"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsOpen(false)
            }
          }}
        >
          <aside className="flex h-full w-full max-w-md flex-col border-r border-[#2a2438] bg-[#14121d] shadow-2xl shadow-black/80">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#2a2438] px-5 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-semibold text-[#f3f1f8]">
                    Notas Rápidas
                  </h2>
                  <SaveStatusBadge state={saveState} />
                </div>
                <p className="mt-0.5 truncate text-xs text-[#a199b5]">
                  Rascunhos de sessão · {campaignName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fechar gaveta de notas rápidas"
                className="rounded-lg p-1.5 text-[#a199b5] transition-colors hover:bg-[#1c1829] hover:text-[#f3f1f8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#a199b5]">
                  Salvamento automático no IndexedDB enquanto você digita.
                </p>
                <button
                  type="button"
                  onClick={() => void handleAddNote('')}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova nota
                </button>
              </div>

              {sortedNotes.length === 0 ? (
                <div className="space-y-2 rounded-xl border border-dashed border-[#2a2438] bg-[#0b0a10] p-4">
                  <label
                    htmlFor={scratchpadId}
                    className="block text-xs font-medium text-[#c5bed9]"
                  >
                    Comece a anotar (a nota será criada automaticamente)
                  </label>
                  <textarea
                    id={scratchpadId}
                    rows={6}
                    autoFocus
                    value={scratchpadText}
                    onChange={(event) => setScratchpadText(event.target.value)}
                    placeholder="Ex.: Taverneiro chamado Breno (voz rouca) · Iniciativa: Lyra 18, Goblins 14..."
                    className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#14121d] px-3 py-2 text-sm leading-relaxed text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  />
                </div>
              ) : (
                sortedNotes.map((note) => (
                  <QuickNoteCard
                    key={note.id}
                    note={note}
                    onChange={(noteId, content) =>
                      void handleUpdateNote(noteId, content)
                    }
                    onTogglePin={(item) => void handleTogglePin(item)}
                    onDelete={(noteId) => void handleDeleteNote(noteId)}
                  />
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
