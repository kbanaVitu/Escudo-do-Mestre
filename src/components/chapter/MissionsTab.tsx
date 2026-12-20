import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDown,
  ArrowUp,
  BookMarked,
  Check,
  Flag,
  Plus,
  Quote,
  Trash2,
} from 'lucide-react'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { useReader } from '../../context/readerContext'
import { db } from '../../db/database'
import type { BookLink, Mission } from '../../types/campaign'
import { BookLinksEditor } from '../common/BookLinksEditor'
import { ConfirmModal } from '../common/ConfirmModal'
import { Modal } from '../common/Modal'
import { type SaveState, SaveStatusBadge } from '../common/SaveStatusBadge'

interface MissionsTabProps {
  campaignId: string
  chapterId: string
}

interface MissionFormProps {
  campaignId: string
  chapterId: string
  mission?: Mission | null
  nextOrder: number
  onClose: () => void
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

function MissionForm({
  campaignId,
  chapterId,
  mission,
  nextOrder,
  onClose,
}: MissionFormProps) {
  const isEditing = Boolean(mission)
  const formId = useId()

  const [title, setTitle] = useState(mission?.title ?? '')
  const [completed, setCompleted] = useState(mission?.status === 'concluida')
  const [description, setDescription] = useState(mission?.description ?? '')
  const [clues, setClues] = useState(mission?.clues ?? '')
  const [readAloud, setReadAloud] = useState(mission?.readAloud ?? '')
  const [outcomes, setOutcomes] = useState(mission?.outcomes ?? '')
  const [bookLinks, setBookLinks] = useState<BookLink[]>(
    Array.isArray(mission?.bookLinks)
      ? mission.bookLinks.map((item) => ({ ...item }))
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
      if (savedTimerRef.current) {
        window.clearTimeout(savedTimerRef.current)
      }
    }
  }, [])

  function markSaved() {
    setSaveState('saved')
    if (savedTimerRef.current) {
      window.clearTimeout(savedTimerRef.current)
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSaveState('idle')
    }, 2200)
  }

  // Salvamento automático com debounce ao editar uma missão existente.
  useEffect(() => {
    if (!mission) return
    if (!didMountRef.current) {
      didMountRef.current = true
      return
    }
    if (!title.trim()) return

    const timer = window.setTimeout(() => {
      setSaveState('saving')
      void db.missions
        .update(mission.id, {
          title: title.trim(),
          status: completed ? 'concluida' : 'ativa',
          description: description.trim(),
          clues: clues.trim() || undefined,
          readAloud: readAloud.trim() || undefined,
          outcomes: outcomes.trim() || undefined,
          bookLinks: sanitizeBookLinks(bookLinks),
          updatedAt: new Date().toISOString(),
        })
        .then(() => markSaved())
        .catch(() => setSaveState('error'))
    }, 550)

    return () => window.clearTimeout(timer)
  }, [mission, title, completed, description, clues, readAloud, outcomes, bookLinks])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Informe o título da missão ou cena.')
      return
    }

    setIsSaving(true)
    setSaveState('saving')
    setError(null)

    try {
      const now = new Date().toISOString()
      const payload = {
        title: trimmedTitle,
        status: completed ? ('concluida' as const) : ('ativa' as const),
        description: description.trim(),
        clues: clues.trim() || undefined,
        readAloud: readAloud.trim() || undefined,
        outcomes: outcomes.trim() || undefined,
        bookLinks: sanitizeBookLinks(bookLinks),
        updatedAt: now,
      }

      if (mission) {
        await db.missions.update(mission.id, payload)
        markSaved()
      } else {
        await db.missions.add({
          id: crypto.randomUUID(),
          campaignId,
          chapterId,
          order: nextOrder,
          objectives: [],
          ...payload,
          createdAt: now,
        })
        onClose()
      }
    } catch {
      setSaveState('error')
      setError('Não foi possível salvar a missão no IndexedDB.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!mission) return
    setIsDeleting(true)
    try {
      await db.missions.delete(mission.id)
      setShowDeleteConfirm(false)
      onClose()
    } catch {
      setError('Erro ao excluir a missão.')
      setShowDeleteConfirm(false)
    } finally {
      setIsDeleting(false)
    }
  }

  const titleId = `${formId}-title`
  const doneId = `${formId}-done`
  const descId = `${formId}-description`
  const cluesId = `${formId}-clues`
  const readAloudId = `${formId}-read-aloud`
  const outcomesId = `${formId}-outcomes`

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

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <label
              htmlFor={titleId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Título da Missão / Cena *
            </label>
            <input
              id={titleId}
              type="text"
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex.: A Emboscada na Ponte Velha"
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <label
            htmlFor={doneId}
            className="inline-flex h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 text-xs font-medium text-[#f3f1f8]"
          >
            <input
              id={doneId}
              type="checkbox"
              checked={completed}
              onChange={(event) => setCompleted(event.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            Concluída
          </label>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={descId}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Resumo
          </label>
          <textarea
            id={descId}
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Contexto geral, objetivo da cena e o que está em jogo..."
            className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        {/* Caixa de citação para falas / descrições prontas */}
        <div className="space-y-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4">
          <label
            htmlFor={readAloudId}
            className="flex items-center gap-2 text-sm font-semibold text-[#f3f1f8]"
          >
            <Quote className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            Falas / Descrições prontas (ler em voz alta)
          </label>
          <textarea
            id={readAloudId}
            rows={3}
            value={readAloud}
            onChange={(event) => setReadAloud(event.target.value)}
            placeholder="“O sino da capela bate três vezes enquanto a névoa envolve os túmulos...”"
            className="w-full resize-y rounded-lg border border-[var(--accent-border)] bg-[#0b0a10]/85 px-3.5 py-2.5 font-display text-sm italic leading-relaxed text-[#f3f1f8] placeholder:text-[#6f6785] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={cluesId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Pistas
            </label>
            <textarea
              id={cluesId}
              rows={4}
              value={clues}
              onChange={(event) => setClues(event.target.value)}
              placeholder="Informações, objetos ou segredos que o grupo pode descobrir..."
              className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={outcomesId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Desfechos possíveis
            </label>
            <textarea
              id={outcomesId}
              rows={4}
              value={outcomes}
              onChange={(event) => setOutcomes(event.target.value)}
              placeholder="Consequências caso os jogadores tenham sucesso, falhem ou negociem..."
              className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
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
              {isSaving ? 'Salvando...' : isEditing ? 'Salvar agora' : 'Criar Missão'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Excluir missão / cena?"
        description={`"${mission?.title ?? ''}" será removida permanentemente deste capítulo.`}
        confirmLabel="Excluir missão"
        isBusy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function MissionsTab({ campaignId, chapterId }: MissionsTabProps) {
  const { openBook } = useReader()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Mission | null>(null)
  const [listSaveState, setListSaveState] = useState<SaveState>('idle')

  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  function pulseSaved() {
    setListSaveState('saved')
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setListSaveState('idle'), 1800)
  }

  const rawMissions = useLiveQuery(
    () => db.missions.where('chapterId').equals(chapterId).toArray(),
    [chapterId],
    [],
  )

  const books = useLiveQuery(() => db.books.toArray(), [], [])
  const bookTitleMap = new Map(books.map((book) => [book.id, book.title]))

  const missions = [...rawMissions].sort((a, b) => {
    const orderA = a.order ?? Number.MAX_SAFE_INTEGER
    const orderB = b.order ?? Number.MAX_SAFE_INTEGER
    if (orderA !== orderB) return orderA - orderB
    return (a.createdAt ?? '').localeCompare(b.createdAt ?? '')
  })

  async function toggleCompleted(mission: Mission) {
    setListSaveState('saving')
    try {
      await db.missions.update(mission.id, {
        status: mission.status === 'concluida' ? 'ativa' : 'concluida',
        updatedAt: new Date().toISOString(),
      })
      pulseSaved()
    } catch {
      setListSaveState('error')
    }
  }

  async function moveMission(index: number, direction: -1 | 1) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= missions.length) return

    const reordered = [...missions]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(targetIndex, 0, moved)

    setListSaveState('saving')
    try {
      const now = new Date().toISOString()
      await db.transaction('rw', db.missions, async () => {
        await Promise.all(
          reordered.map((item, idx) =>
            db.missions.update(item.id, { order: idx + 1, updatedAt: now }),
          ),
        )
      })
      pulseSaved()
    } catch {
      setListSaveState('error')
    }
  }

  const completedCount = missions.filter((m) => m.status === 'concluida').length
  const nextOrder =
    missions.length > 0
      ? Math.max(...missions.map((m, idx) => m.order ?? idx + 1)) + 1
      : 1

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#f3f1f8]">
              Missões e Cenas
            </h3>
            <p className="text-xs text-[#a199b5]">
              {completedCount}/{missions.length} concluídas neste capítulo
            </p>
          </div>
          <SaveStatusBadge state={listSaveState} />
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
          Nova Missão / Cena
        </button>
      </div>

      {missions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-14 text-center">
          <Flag className="mb-3 h-8 w-8 text-[#6f6785]" />
          <p className="text-sm font-medium text-[#f3f1f8]">
            Nenhuma missão ou cena adicionada ainda
          </p>
          <p className="mt-1 text-xs text-[#a199b5]">
            Organize cenas numeradas com pistas, falas prontas e desfechos.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {missions.map((mission, index) => {
            const isDone = mission.status === 'concluida'
            const safeBookLinks = Array.isArray(mission.bookLinks)
              ? mission.bookLinks
              : []
            const linksCount = safeBookLinks.length
            return (
              <article
                key={mission.id}
                className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 transition-colors ${
                  isDone
                    ? 'border-emerald-500/25 bg-[#14121d]/70'
                    : 'border-[#2a2438] bg-[#14121d] hover:border-[var(--accent-border)]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void toggleCompleted(mission)}
                        aria-label={
                          isDone
                            ? `Marcar "${mission.title}" como pendente`
                            : `Marcar "${mission.title}" como concluída`
                        }
                        aria-pressed={isDone}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          isDone
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                            : 'border-[#3d3552] bg-[#0b0a10] text-transparent hover:border-[var(--accent-border)]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <span
                        className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                        }}
                      >
                        #{String(index + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => void moveMission(index, -1)}
                        aria-label={`Mover "${mission.title}" para cima`}
                        className="rounded p-1 text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === missions.length - 1}
                        onClick={() => void moveMission(index, 1)}
                        aria-label={`Mover "${mission.title}" para baixo`}
                        className="rounded p-1 text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditing(mission)
                      setModalOpen(true)
                    }}
                    className="block w-full space-y-2 text-left focus:outline-none"
                  >
                    <h4
                      className={`font-display text-lg font-semibold ${
                        isDone
                          ? 'text-[#a199b5] line-through'
                          : 'text-[#f3f1f8]'
                      }`}
                    >
                      {mission.title}
                    </h4>
                    <p className="line-clamp-2 text-sm text-[#a199b5]">
                      {mission.description || 'Clique para adicionar resumo, pistas e falas prontas.'}
                    </p>
                    {mission.readAloud && (
                      <blockquote
                        className="line-clamp-2 rounded-r-lg border-l-2 bg-[#0b0a10]/70 px-3 py-2 font-display text-xs italic text-[#c5bed9]"
                        style={{ borderColor: 'var(--accent)' }}
                      >
                        {mission.readAloud}
                      </blockquote>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2a2438] pt-3 text-[11px] text-[#a199b5]">
                  <div className="flex flex-wrap items-center gap-2">
                    {mission.clues && (
                      <span className="rounded bg-[#0b0a10] px-2 py-0.5">
                        Com pistas
                      </span>
                    )}
                    {mission.outcomes && (
                      <span className="rounded bg-[#0b0a10] px-2 py-0.5">
                        Com desfechos
                      </span>
                    )}
                    {linksCount > 0 &&
                      safeBookLinks.map((link) => {
                        const available = bookTitleMap.has(link.bookId)
                        const text =
                          link.label ||
                          `${bookTitleMap.get(link.bookId) ?? link.bookId} · Pág. ${link.page}`
                        return (
                          <button
                            key={link.id}
                            type="button"
                            disabled={!available}
                            onClick={(event) => {
                              event.stopPropagation()
                              openBook(link.bookId, link.page)
                            }}
                            title={
                              available
                                ? `Abrir leitor na página ${link.page}`
                                : 'Livro não importado na Biblioteca Global'
                            }
                            className="inline-flex items-center gap-1 rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:border-[#2a2438] disabled:bg-[#0b0a10] disabled:text-[#a199b5]"
                          >
                            <BookMarked className="h-3 w-3" />
                            <span className="max-w-[180px] truncate">{text}</span>
                          </button>
                        )
                      })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(mission)
                      setModalOpen(true)
                    }}
                    className="font-medium text-[var(--accent)] hover:underline"
                  >
                    Abrir cena
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title={editing ? editing.title : 'Nova Missão / Cena'}
        subtitle={
          editing
            ? 'Alterações são salvas automaticamente após parar de digitar.'
            : 'Vinculada a este capítulo no IndexedDB.'
        }
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        {modalOpen && (
          <MissionForm
            key={editing?.id ?? 'new-mission'}
            campaignId={campaignId}
            chapterId={chapterId}
            mission={editing}
            nextOrder={nextOrder}
            onClose={() => setModalOpen(false)}
          />
        )}
      </Modal>
    </div>
  )
}
