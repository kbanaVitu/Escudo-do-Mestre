import { useLiveQuery } from 'dexie-react-hooks'
import { Calendar, Plus, ScrollText, Trash2 } from 'lucide-react'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { db } from '../../db/database'
import type { SessionLog } from '../../types/campaign'
import { ConfirmModal } from '../common/ConfirmModal'
import { Modal } from '../common/Modal'
import { type SaveState, SaveStatusBadge } from '../common/SaveStatusBadge'

interface SessionLogsTabProps {
  campaignId: string
  chapterId: string
}

interface SessionLogFormProps {
  campaignId: string
  chapterId: string
  log?: SessionLog | null
  nextSessionNumber: number
  onClose: () => void
}

function SessionLogForm({
  campaignId,
  chapterId,
  log,
  nextSessionNumber,
  onClose,
}: SessionLogFormProps) {
  const isEditing = Boolean(log)
  const formId = useId()

  const [sessionNumber, setSessionNumber] = useState(
    String(log?.sessionNumber ?? nextSessionNumber),
  )
  const [title, setTitle] = useState(log?.title ?? '')
  const [playedAt, setPlayedAt] = useState(log?.playedAt ?? '')
  const [summary, setSummary] = useState(log?.summary ?? '')
  const [consequences, setConsequences] = useState(log?.consequences ?? '')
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

  function parseSessionNumber(): number {
    const parsed = Number(sessionNumber)
    return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 1
  }

  // Autosave com debounce ao editar um resumo existente.
  useEffect(() => {
    if (!log) return
    if (!didMountRef.current) {
      didMountRef.current = true
      return
    }
    if (!title.trim()) return

    const timer = window.setTimeout(() => {
      setSaveState('saving')
      const parsed = Number(sessionNumber)
      const safeNum = Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 1
      void db.sessionLogs
        .update(log.id, {
          sessionNumber: safeNum,
          title: title.trim(),
          playedAt: playedAt.trim() || undefined,
          summary: summary.trim(),
          consequences: consequences.trim() || undefined,
          updatedAt: new Date().toISOString(),
        })
        .then(() => markSaved())
        .catch(() => setSaveState('error'))
    }, 550)

    return () => window.clearTimeout(timer)
  }, [log, sessionNumber, title, playedAt, summary, consequences])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Informe um título para a sessão.')
      return
    }

    setIsSaving(true)
    setSaveState('saving')
    setError(null)

    try {
      const now = new Date().toISOString()
      const payload = {
        sessionNumber: parseSessionNumber(),
        title: trimmedTitle,
        playedAt: playedAt.trim() || undefined,
        summary: summary.trim(),
        consequences: consequences.trim() || undefined,
        updatedAt: now,
      }

      if (log) {
        await db.sessionLogs.update(log.id, payload)
        markSaved()
      } else {
        await db.sessionLogs.add({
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
      setError('Não foi possível salvar o resumo da sessão no IndexedDB.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!log) return
    setIsDeleting(true)
    try {
      await db.sessionLogs.delete(log.id)
      setShowDeleteConfirm(false)
      onClose()
    } catch {
      setError('Erro ao excluir o resumo.')
      setShowDeleteConfirm(false)
    } finally {
      setIsDeleting(false)
    }
  }

  const numId = `${formId}-number`
  const titleId = `${formId}-title`
  const dateId = `${formId}-date`
  const summaryId = `${formId}-summary`
  const consequencesId = `${formId}-consequences`

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-[100px_1fr_160px]">
          <div className="space-y-1.5">
            <label
              htmlFor={numId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Sessão #
            </label>
            <input
              id={numId}
              type="number"
              min={1}
              value={sessionNumber}
              onChange={(event) => setSessionNumber(event.target.value)}
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={titleId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Título da Sessão *
            </label>
            <input
              id={titleId}
              type="text"
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex.: O Pacto Sob a Chuva"
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={dateId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Data (opcional)
            </label>
            <input
              id={dateId}
              type="date"
              value={playedAt}
              onChange={(event) => setPlayedAt(event.target.value)}
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={summaryId}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            O que os jogadores realmente fizeram
          </label>
          <textarea
            id={summaryId}
            rows={5}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            placeholder="Registre decisões, cenas marcantes, aliados conquistados, erros e desvios do plano..."
            className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm leading-relaxed text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={consequencesId}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Consequências futuras & ganchos
          </label>
          <textarea
            id={consequencesId}
            rows={3}
            value={consequences}
            onChange={(event) => setConsequences(event.target.value)}
            placeholder="O que vai cobrar seu preço nas próximas sessões..."
            className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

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
                  : 'Registrar Sessão'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Excluir resumo de sessão?"
        description={`A sessão #${log?.sessionNumber ?? ''} ("${log?.title ?? ''}") será removida permanentemente.`}
        confirmLabel="Excluir registro"
        isBusy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

function formatDatePtBr(isoDate?: string): string | null {
  if (!isoDate) return null
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

export function SessionLogsTab({ campaignId, chapterId }: SessionLogsTabProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<SessionLog | null>(null)

  const logs = useLiveQuery(
    () =>
      db.sessionLogs
        .where('chapterId')
        .equals(chapterId)
        .sortBy('sessionNumber'),
    [chapterId],
    [],
  )

  const nextSessionNumber =
    logs.length > 0 ? Math.max(...logs.map((l) => l.sessionNumber)) + 1 : 1

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#f3f1f8]">
            Resumo das Sessões
          </h3>
          <p className="text-xs text-[#a199b5]">
            Diário cronológico do que aconteceu na mesa e suas consequências.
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
          Nova Sessão
        </button>
      </div>

      {logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-14 text-center">
          <ScrollText className="mb-3 h-8 w-8 text-[#6f6785]" />
          <p className="text-sm font-medium text-[#f3f1f8]">
            Nenhuma sessão registrada neste capítulo ainda
          </p>
          <p className="mt-1 text-xs text-[#a199b5]">
            Mantenha a memória da campanha viva anotando escolhas e consequências.
          </p>
        </div>
      ) : (
        <ol className="space-y-4">
          {logs.map((log) => {
            const formattedDate = formatDatePtBr(log.playedAt)
            return (
              <li key={log.id}>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(log)
                    setModalOpen(true)
                  }}
                  className="group w-full rounded-2xl border border-[#2a2438] bg-[#14121d] p-5 text-left transition-colors hover:border-[var(--accent-border)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className="rounded-md px-2.5 py-0.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                        }}
                      >
                        Sessão #{log.sessionNumber}
                      </span>
                      <h4 className="font-display text-lg font-semibold text-[#f3f1f8]">
                        {log.title}
                      </h4>
                    </div>
                    {formattedDate && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#a199b5]">
                        <Calendar className="h-3.5 w-3.5" />
                        {formattedDate}
                      </span>
                    )}
                  </div>

                  <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-[#a199b5]">
                    {log.summary || 'Sem resumo registrado ainda.'}
                  </p>

                  {log.consequences && (
                    <div
                      className="mt-3 rounded-lg border-l-2 bg-[#0b0a10] px-3 py-2 text-xs text-[#c5bed9]"
                      style={{ borderColor: 'var(--accent)' }}
                    >
                      <strong className="font-semibold text-[#f3f1f8]">
                        Consequências:
                      </strong>{' '}
                      <span className="line-clamp-2">{log.consequences}</span>
                    </div>
                  )}
                </button>
              </li>
            )
          })}
        </ol>
      )}

      <Modal
        isOpen={modalOpen}
        title={
          editing
            ? `Sessão #${editing.sessionNumber} — ${editing.title}`
            : 'Nova Sessão'
        }
        subtitle={
          editing
            ? 'Alterações são salvas automaticamente após parar de digitar.'
            : 'Registro cronológico dentro deste capítulo.'
        }
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        {modalOpen && (
          <SessionLogForm
            key={editing?.id ?? 'new-session-log'}
            campaignId={campaignId}
            chapterId={chapterId}
            log={editing}
            nextSessionNumber={nextSessionNumber}
            onClose={() => setModalOpen(false)}
          />
        )}
      </Modal>
    </div>
  )
}
