import { useLiveQuery } from 'dexie-react-hooks'
import {
  BookMarked,
  Gem,
  Plus,
  Swords,
  Trash2,
} from 'lucide-react'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { ENCOUNTER_STATUS_META } from '../../constants/labels'
import { useReader } from '../../context/readerContext'
import { db } from '../../db/database'
import type {
  BookLink,
  Encounter,
  EncounterCreature,
  EncounterStatus,
} from '../../types/campaign'
import { BookLinksEditor } from '../common/BookLinksEditor'
import { ConfirmModal } from '../common/ConfirmModal'
import { Modal } from '../common/Modal'
import { type SaveState, SaveStatusBadge } from '../common/SaveStatusBadge'

interface EncountersTabProps {
  campaignId: string
  chapterId: string
}

interface EncounterFormProps {
  campaignId: string
  chapterId: string
  encounter?: Encounter | null
  onClose: () => void
}

function sanitizeCreatures(list: EncounterCreature[]): EncounterCreature[] {
  return list
    .map((item) => ({
      ...item,
      name: item.name.trim(),
      quantity:
        Number.isFinite(item.quantity) && item.quantity >= 1
          ? Math.floor(item.quantity)
          : 1,
      notes: item.notes?.trim() || undefined,
    }))
    .filter((item) => item.name)
}

function sanitizeBookLinks(links: BookLink[]): BookLink[] {
  return links
    .map((item) => ({
      ...item,
      bookId: item.bookId.trim(),
      label: item.label.trim(),
      page: Number.isFinite(item.page) && item.page >= 1 ? Math.floor(item.page) : 1,
    }))
    .filter((item) => item.label || item.bookId)
}

function EncounterForm({
  campaignId,
  chapterId,
  encounter,
  onClose,
}: EncounterFormProps) {
  const isEditing = Boolean(encounter)
  const formId = useId()

  const [title, setTitle] = useState(encounter?.title ?? '')
  const [difficulty, setDifficulty] = useState(encounter?.difficulty ?? '')
  const [status, setStatus] = useState<EncounterStatus>(
    encounter?.status ?? 'preparado',
  )
  const [description, setDescription] = useState(encounter?.description ?? '')
  const [creatures, setCreatures] = useState<EncounterCreature[]>(
    Array.isArray(encounter?.creatures)
      ? encounter.creatures.map((c) => ({ ...c, quantity: Number(c.quantity) || 1 }))
      : [],
  )
  const [rulesNotes, setRulesNotes] = useState(encounter?.rulesNotes ?? '')
  const [importantDcs, setImportantDcs] = useState(encounter?.importantDcs ?? '')
  const [treasures, setTreasures] = useState(encounter?.treasures ?? '')
  const [bookLinks, setBookLinks] = useState<BookLink[]>(
    Array.isArray(encounter?.bookLinks)
      ? encounter.bookLinks.map((item) => ({ ...item }))
      : [],
  )
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const didMountRef = useRef(false)
  const savedTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current)
    }
  }, [])

  function markSaved() {
    setSaveState('saved')
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current)
    savedTimerRef.current = window.setTimeout(() => setSaveState('idle'), 2200)
  }

  // Autosave com debounce ao editar um encontro existente.
  useEffect(() => {
    if (!encounter) return
    if (!didMountRef.current) {
      didMountRef.current = true
      return
    }
    if (!title.trim()) return

    const timer = window.setTimeout(() => {
      setSaveState('saving')
      void db.encounters
        .update(encounter.id, {
          title: title.trim(),
          difficulty: difficulty.trim() || undefined,
          status,
          description: description.trim(),
          creatures: sanitizeCreatures(creatures),
          rulesNotes: rulesNotes.trim() || undefined,
          importantDcs: importantDcs.trim() || undefined,
          treasures: treasures.trim() || undefined,
          bookLinks: sanitizeBookLinks(bookLinks),
          updatedAt: new Date().toISOString(),
        })
        .then(() => markSaved())
        .catch(() => setSaveState('error'))
    }, 550)

    return () => window.clearTimeout(timer)
  }, [
    encounter,
    title,
    difficulty,
    status,
    description,
    creatures,
    rulesNotes,
    importantDcs,
    treasures,
    bookLinks,
  ])

  function addCreature() {
    setCreatures((prev) => [
      ...prev,
      { id: crypto.randomUUID(), name: '', quantity: 1, notes: '' },
    ])
  }

  function updateCreature(id: string, patch: Partial<EncounterCreature>) {
    setCreatures((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  function removeCreature(id: string) {
    setCreatures((prev) => prev.filter((item) => item.id !== id))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Informe o nome do encontro ou combate.')
      return
    }

    setIsSaving(true)
    setSaveState('saving')
    setError(null)

    try {
      const now = new Date().toISOString()
      const payload = {
        title: trimmedTitle,
        difficulty: difficulty.trim() || undefined,
        status,
        description: description.trim(),
        creatures: sanitizeCreatures(creatures),
        rulesNotes: rulesNotes.trim() || undefined,
        importantDcs: importantDcs.trim() || undefined,
        treasures: treasures.trim() || undefined,
        bookLinks: sanitizeBookLinks(bookLinks),
        updatedAt: now,
      }

      if (encounter) {
        await db.encounters.update(encounter.id, payload)
        markSaved()
      } else {
        await db.encounters.add({
          id: crypto.randomUUID(),
          campaignId,
          chapterId,
          ...payload,
          createdAt: now,
        })
        onClose()
      }
    } catch {
      setSaveState('error')
      setError('Não foi possível salvar o encontro no IndexedDB.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!encounter) return
    setIsDeleting(true)
    try {
      await db.encounters.delete(encounter.id)
      setShowDeleteConfirm(false)
      onClose()
    } catch {
      setError('Erro ao excluir o encontro.')
      setShowDeleteConfirm(false)
    } finally {
      setIsDeleting(false)
    }
  }

  const titleId = `${formId}-title`
  const diffId = `${formId}-difficulty`
  const statusId = `${formId}-status`
  const descId = `${formId}-desc`
  const rulesId = `${formId}-rules`
  const dcsId = `${formId}-dcs`
  const treasuresId = `${formId}-treasures`

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-[1fr_160px_160px]">
          <div className="space-y-1.5">
            <label
              htmlFor={titleId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Nome do Encontro *
            </label>
            <input
              id={titleId}
              type="text"
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex.: Guardiões do Altar"
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={diffId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Dificuldade
            </label>
            <input
              id={diffId}
              type="text"
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value)}
              placeholder="Ex.: Difícil / ND 6"
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={statusId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Status
            </label>
            <select
              id={statusId}
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as EncounterStatus)
              }
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            >
              {(Object.keys(ENCOUNTER_STATUS_META) as EncounterStatus[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {ENCOUNTER_STATUS_META[key].label}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={descId}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Contexto / Tática
          </label>
          <textarea
            id={descId}
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Posicionamento inicial, terreno, objetivo dos inimigos..."
            className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        {/* Lista de inimigos / quantidade */}
        <div className="space-y-3 rounded-xl border border-[#2a2438] bg-[#0b0a10] p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-[#f3f1f8]">
                Inimigos / Criaturas
              </h4>
              <p className="text-xs text-[#a199b5]">
                Adicione nome, quantidade e notas rápidas (PV, iniciativa ou tática).
              </p>
            </div>
            <button
              type="button"
              onClick={addCreature}
              className="inline-flex items-center gap-1 rounded-lg border border-[#2a2438] bg-[#14121d] px-2.5 py-1.5 text-xs font-medium text-[#c5bed9] hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
            >
              <Plus className="h-3.5 w-3.5" />
              Inimigo
            </button>
          </div>

          {creatures.length === 0 ? (
            <p className="text-xs text-[#6f6785]">Nenhum inimigo listado ainda.</p>
          ) : (
            <div className="space-y-2.5">
              {creatures.map((creature, index) => {
                const cNameId = `${formId}-c-name-${creature.id}`
                const cQtyId = `${formId}-c-qty-${creature.id}`
                const cNotesId = `${formId}-c-notes-${creature.id}`
                return (
                  <div
                    key={creature.id}
                    className="grid gap-2 rounded-lg border border-[#2a2438] bg-[#14121d] p-3 sm:grid-cols-[1fr_76px_1fr_auto] sm:items-end"
                  >
                    <div className="space-y-1">
                      <label
                        htmlFor={cNameId}
                        className="block text-[11px] font-medium text-[#a199b5]"
                      >
                        Criatura #{index + 1}
                      </label>
                      <input
                        id={cNameId}
                        type="text"
                        value={creature.name}
                        onChange={(event) =>
                          updateCreature(creature.id, { name: event.target.value })
                        }
                        placeholder="Ex.: Esqueleto Guardião"
                        className="w-full rounded-md border border-[#2a2438] bg-[#0b0a10] px-2.5 py-1.5 text-xs text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={cQtyId}
                        className="block text-[11px] font-medium text-[#a199b5]"
                      >
                        Qtd.
                      </label>
                      <input
                        id={cQtyId}
                        type="number"
                        min={1}
                        value={creature.quantity}
                        onChange={(event) => {
                          const qty = Number(event.target.value)
                          updateCreature(creature.id, {
                            quantity: Number.isFinite(qty) && qty >= 1 ? qty : 1,
                          })
                        }}
                        className="w-full rounded-md border border-[#2a2438] bg-[#0b0a10] px-2.5 py-1.5 text-xs text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={cNotesId}
                        className="block text-[11px] font-medium text-[#a199b5]"
                      >
                        Nota rápida
                      </label>
                      <input
                        id={cNotesId}
                        type="text"
                        value={creature.notes ?? ''}
                        onChange={(event) =>
                          updateCreature(creature.id, { notes: event.target.value })
                        }
                        placeholder="Ex.: PV 32, usa arco longo"
                        className="w-full rounded-md border border-[#2a2438] bg-[#0b0a10] px-2.5 py-1.5 text-xs text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removeCreature(creature.id)}
                      aria-label={`Remover inimigo ${index + 1}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2a2438] bg-[#0b0a10] text-[#a199b5] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor={rulesId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Notas de Regras / Ajustes
            </label>
            <textarea
              id={rulesId}
              rows={3}
              value={rulesNotes}
              onChange={(event) => setRulesNotes(event.target.value)}
              placeholder="Ações de covil, terreno difícil, ajustes do sistema..."
              className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-xs text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={dcsId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              CDs Importantes
            </label>
            <textarea
              id={dcsId}
              rows={3}
              value={importantDcs}
              onChange={(event) => setImportantDcs(event.target.value)}
              placeholder="Ex.: Percepção CD 15, Atletismo CD 14, Salvaguarda Sab CD 13..."
              className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-xs text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={treasuresId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Tesouros / Recompensas
            </label>
            <textarea
              id={treasuresId}
              rows={3}
              value={treasures}
              onChange={(event) => setTreasures(event.target.value)}
              placeholder="Ouro, itens mágicos, documentos ou XP..."
              className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-xs text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>
        </div>

        <BookLinksEditor links={bookLinks} onChange={setBookLinks} />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2a2438] pt-4">
          <div className="flex items-center gap-3">
            {isEditing && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={isSaving || isDeleting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-4 w-4" />
                Excluir
              </button>
            )}
            <SaveStatusBadge state={saveState} />
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving || isDeleting}
              className="rounded-lg border border-[#2a2438] px-4 py-2 text-sm font-medium text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8]"
            >
              {isEditing ? 'Fechar' : 'Cancelar'}
            </button>
            <button
              type="submit"
              disabled={isSaving || isDeleting}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {isSaving
                ? 'Salvando...'
                : isEditing
                  ? 'Salvar agora'
                  : 'Criar Encontro'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Excluir encontro?"
        description={`"${encounter?.title ?? ''}" será removido permanentemente deste capítulo.`}
        confirmLabel="Excluir encontro"
        isBusy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function EncountersTab({ campaignId, chapterId }: EncountersTabProps) {
  const { openBook } = useReader()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Encounter | null>(null)

  const encounters = useLiveQuery(
    () =>
      db.encounters
        .where('chapterId')
        .equals(chapterId)
        .reverse()
        .sortBy('createdAt'),
    [chapterId],
    [],
  )

  const books = useLiveQuery(() => db.books.toArray(), [], [])
  const bookTitleMap = new Map(books.map((book) => [book.id, book.title]))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#f3f1f8]">
            Encontros & Combates
          </h3>
          <p className="text-xs text-[#a199b5]">
            {encounters.length}{' '}
            {encounters.length === 1 ? 'encontro preparado' : 'encontros preparados'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null)
            setModalOpen(true)
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Plus className="h-4 w-4" />
          Novo Encontro
        </button>
      </div>

      {encounters.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-14 text-center">
          <Swords className="mb-3 h-8 w-8 text-[#6f6785]" />
          <p className="text-sm font-medium text-[#f3f1f8]">
            Nenhum encontro cadastrado neste capítulo
          </p>
          <p className="mt-1 text-xs text-[#a199b5]">
            Organize inimigos, dificuldades, CDs importantes, regras e tesouros.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {encounters.map((encounter) => {
            const statusMeta =
              ENCOUNTER_STATUS_META[encounter.status] ??
              ENCOUNTER_STATUS_META.preparado
            const creatures = Array.isArray(encounter.creatures)
              ? encounter.creatures
              : []
            const bookLinks = Array.isArray(encounter.bookLinks)
              ? encounter.bookLinks
              : []
            const totalEnemies = creatures.reduce(
              (sum, c) => sum + (Number(c?.quantity) || 0),
              0,
            )
            const linksCount = bookLinks.length

            return (
              <button
                key={encounter.id}
                type="button"
                onClick={() => {
                  setEditing(encounter)
                  setModalOpen(true)
                }}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#2a2438] bg-[#14121d] p-5 text-left transition-colors hover:border-[var(--accent-border)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                      {encounter.difficulty && (
                        <span className="rounded-full border border-[#2a2438] bg-[#0b0a10] px-2.5 py-0.5 text-[11px] text-[#c5bed9]">
                          {encounter.difficulty}
                        </span>
                      )}
                    </div>
                    {totalEnemies > 0 && (
                      <span className="text-xs font-medium text-[#a199b5]">
                        {totalEnemies}{' '}
                        {totalEnemies === 1 ? 'inimigo' : 'inimigos'}
                      </span>
                    )}
                  </div>

                  <div>
                    <h4 className="font-display text-lg font-semibold text-[#f3f1f8]">
                      {encounter.title}
                    </h4>
                    {encounter.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-[#a199b5]">
                        {encounter.description}
                      </p>
                    )}
                  </div>

                  {creatures.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {creatures.slice(0, 4).map((creature, idx) => (
                        <span
                          key={creature.id ?? `creature-${idx}`}
                          className="rounded-md border border-[#2a2438] bg-[#0b0a10] px-2 py-0.5 text-[11px] text-[#c5bed9]"
                        >
                          <strong className="text-[#f3f1f8]">
                            {Number(creature.quantity) || 1}×
                          </strong>{' '}
                          {creature.name}
                        </span>
                      ))}
                      {creatures.length > 4 && (
                        <span className="rounded-md bg-[#0b0a10] px-2 py-0.5 text-[11px] text-[#a199b5]">
                          +{creatures.length - 4}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[#2a2438] pt-3 text-[11px] text-[#a199b5]">
                  {encounter.importantDcs && (
                    <span className="rounded bg-[#0b0a10] px-2 py-0.5">
                      Com CDs
                    </span>
                  )}
                  {encounter.treasures && (
                    <span className="inline-flex items-center gap-1 rounded bg-[#0b0a10] px-2 py-0.5">
                      <Gem className="h-3 w-3 text-amber-300" />
                      Tesouro
                    </span>
                  )}
                  {linksCount > 0 &&
                    bookLinks.map((link) => {
                      const available = bookTitleMap.has(link.bookId)
                      const text =
                        link.label ||
                        `${bookTitleMap.get(link.bookId) ?? link.bookId} · Pág. ${link.page}`
                      return (
                        <span
                          key={link.id}
                          role="button"
                          tabIndex={available ? 0 : -1}
                          onClick={(event) => {
                            if (!available) return
                            event.stopPropagation()
                            openBook(link.bookId, link.page)
                          }}
                          onKeyDown={(event) => {
                            if (!available) return
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              event.stopPropagation()
                              openBook(link.bookId, link.page)
                            }
                          }}
                          title={
                            available
                              ? `Abrir leitor na página ${link.page}`
                              : 'Livro não importado na Biblioteca Global'
                          }
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium ${
                            available
                              ? 'cursor-pointer border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-85'
                              : 'border-[#2a2438] bg-[#0b0a10] text-[#a199b5]'
                          }`}
                        >
                          <BookMarked className="h-3 w-3" />
                          <span className="max-w-[180px] truncate">{text}</span>
                        </span>
                      )
                    })}
                </div>
              </button>
            )
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title={editing ? editing.title : 'Novo Encontro / Combate'}
        subtitle={
          editing
            ? 'Alterações são salvas automaticamente após parar de digitar.'
            : 'Vinculado a este capítulo no IndexedDB.'
        }
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        {modalOpen && (
          <EncounterForm
            key={editing?.id ?? 'new-encounter'}
            campaignId={campaignId}
            chapterId={chapterId}
            encounter={editing}
            onClose={() => setModalOpen(false)}
          />
        )}
      </Modal>
    </div>
  )
}
