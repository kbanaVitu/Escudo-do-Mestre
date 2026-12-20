import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Compass, Pencil, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { TRACKER_ITEM_STATUS_META } from '../../constants/labels'
import { db } from '../../db/database'
import type {
  Tracker,
  TrackerItem,
  TrackerItemStatus,
} from '../../types/campaign'
import { ConfirmModal } from '../common/ConfirmModal'
import { Modal } from '../common/Modal'

interface TrackersViewProps {
  campaignId: string
  onBack: () => void
}

interface TrackerFormProps {
  campaignId: string
  tracker?: Tracker | null
  onClose: () => void
}

function TrackerForm({ campaignId, tracker, onClose }: TrackerFormProps) {
  const isEditing = Boolean(tracker)
  const formId = useId()
  const [title, setTitle] = useState(tracker?.title ?? '')
  const [description, setDescription] = useState(tracker?.description ?? '')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Informe um título para o rastreador.')
      return
    }

    setIsSaving(true)
    setError(null)

    try {
      const now = new Date().toISOString()
      if (tracker) {
        await db.trackers.update(tracker.id, {
          title: trimmedTitle,
          description: description.trim(),
          updatedAt: now,
        })
      } else {
        await db.trackers.add({
          id: crypto.randomUUID(),
          campaignId,
          title: trimmedTitle,
          type: 'custom',
          description: description.trim(),
          items: [],
          status: 'ativo',
          tags: [],
          createdAt: now,
          updatedAt: now,
        })
      }
      onClose()
    } catch {
      setError('Não foi possível salvar o rastreador.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor={`${formId}-title`}
          className="block text-sm font-medium text-[#f3f1f8]"
        >
          Título *
        </label>
        <input
          id={`${formId}-title`}
          type="text"
          autoFocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Ex.: Relíquias da Coroa, Pistas da Conspiração..."
          className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`${formId}-desc`}
          className="block text-sm font-medium text-[#f3f1f8]"
        >
          Descrição
        </label>
        <textarea
          id={`${formId}-desc`}
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Explique o objetivo deste rastreador na campanha..."
          className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
        />
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-[#2a2438] pt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={isSaving}
          className="rounded-lg border border-[#2a2438] px-4 py-2 text-sm font-medium text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8]"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {isSaving
            ? 'Salvando...'
            : isEditing
              ? 'Salvar alterações'
              : 'Criar Rastreador'}
        </button>
      </div>
    </form>
  )
}

interface TrackerItemFormProps {
  item?: TrackerItem | null
  onSave: (item: TrackerItem) => Promise<void>
  onClose: () => void
}

function TrackerItemForm({ item, onSave, onClose }: TrackerItemFormProps) {
  const formId = useId()
  const [name, setName] = useState(item?.name ?? '')
  const [note, setNote] = useState(item?.note ?? '')
  const [owner, setOwner] = useState(item?.owner ?? '')
  const [status, setStatus] = useState<TrackerItemStatus>(
    item?.status ?? 'pendente',
  )
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Informe o nome do item.')
      return
    }

    setIsSaving(true)
    setError(null)
    try {
      await onSave({
        id: item?.id ?? crypto.randomUUID(),
        name: trimmedName,
        note: note.trim() || undefined,
        owner: owner.trim() || undefined,
        status,
      })
      onClose()
    } catch {
      setError('Erro ao salvar item.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor={`${formId}-item-name`}
          className="block text-sm font-medium text-[#f3f1f8]"
        >
          Nome *
        </label>
        <input
          id={`${formId}-item-name`}
          type="text"
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ex.: Selo de Esmeralda, Carta Cifrada..."
          className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`${formId}-item-note`}
          className="block text-sm font-medium text-[#f3f1f8]"
        >
          Nota / Local
        </label>
        <input
          id={`${formId}-item-note`}
          type="text"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Ex.: Catacumbas abaixo da Catedral"
          className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor={`${formId}-item-owner`}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Responsável (opcional)
          </label>
          <input
            id={`${formId}-item-owner`}
            type="text"
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
            placeholder="Ex.: Lyra, Grupo, Vilão..."
            className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${formId}-item-status`}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Status
          </label>
          <select
            id={`${formId}-item-status`}
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as TrackerItemStatus)
            }
            className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-sm text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          >
            {(Object.keys(TRACKER_ITEM_STATUS_META) as TrackerItemStatus[]).map(
              (key) => (
                <option key={key} value={key}>
                  {TRACKER_ITEM_STATUS_META[key].label}
                </option>
              ),
            )}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-[#2a2438] pt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={isSaving}
          className="rounded-lg border border-[#2a2438] px-4 py-2 text-sm font-medium text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8]"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {isSaving ? 'Salvando...' : item ? 'Salvar item' : 'Adicionar item'}
        </button>
      </div>
    </form>
  )
}

export function TrackersView({ campaignId, onBack }: TrackersViewProps) {
  const [trackerModalOpen, setTrackerModalOpen] = useState(false)
  const [editingTracker, setEditingTracker] = useState<Tracker | null>(null)
  const [trackerToDelete, setTrackerToDelete] = useState<Tracker | null>(null)
  const [isDeletingTracker, setIsDeletingTracker] = useState(false)

  const [itemModalState, setItemModalState] = useState<{
    tracker: Tracker
    item: TrackerItem | null
  } | null>(null)

  const trackers = useLiveQuery(
    () =>
      db.trackers
        .where('campaignId')
        .equals(campaignId)
        .reverse()
        .sortBy('createdAt'),
    [campaignId],
    [],
  )

  async function updateTrackerItems(tracker: Tracker, nextItems: TrackerItem[]) {
    const total = nextItems.length
    const completed = nextItems.filter((i) => i.status === 'concluido').length
    const nextStatus = total > 0 && completed === total ? 'concluido' : 'ativo'

    await db.trackers.update(tracker.id, {
      items: nextItems,
      currentValue: completed,
      maxValue: total,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    })
  }

  async function handleSaveItem(tracker: Tracker, nextItem: TrackerItem) {
    const currentItems = Array.isArray(tracker.items) ? tracker.items : []
    const exists = currentItems.some((item) => item.id === nextItem.id)
    const nextItems = exists
      ? currentItems.map((item) => (item.id === nextItem.id ? nextItem : item))
      : [...currentItems, nextItem]

    await updateTrackerItems(tracker, nextItems)
  }

  async function handleDeleteItem(tracker: Tracker, itemId: string) {
    const nextItems = (Array.isArray(tracker.items) ? tracker.items : []).filter(
      (item) => item.id !== itemId,
    )
    await updateTrackerItems(tracker, nextItems)
  }

  async function handleChangeItemStatus(
    tracker: Tracker,
    itemId: string,
    status: TrackerItemStatus,
  ) {
    const nextItems = (Array.isArray(tracker.items) ? tracker.items : []).map(
      (item) => (item.id === itemId ? { ...item, status } : item),
    )
    await updateTrackerItems(tracker, nextItems)
  }

  async function handleConfirmDeleteTracker() {
    if (!trackerToDelete) return
    setIsDeletingTracker(true)
    try {
      await db.trackers.delete(trackerToDelete.id)
      setTrackerToDelete(null)
    } finally {
      setIsDeletingTracker(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#a199b5] transition-colors hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Dashboard
          </button>
          <h2 className="font-display text-2xl font-semibold text-[#f3f1f8]">
            Rastreadores da Campanha
          </h2>
          <p className="text-sm text-[#a199b5]">
            Controle itens coletáveis, pistas, facções e metas com progresso automático.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTracker(null)
            setTrackerModalOpen(true)
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Plus className="h-4 w-4" />
          Novo Rastreador
        </button>
      </div>

      {trackers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-16 text-center">
          <Compass className="mb-3 h-9 w-9 text-[#6f6785]" />
          <p className="text-sm font-medium text-[#f3f1f8]">
            Nenhum rastreador criado nesta campanha
          </p>
          <p className="mt-1 text-xs text-[#a199b5]">
            Crie listas de artefatos, pistas ou objetivos e acompanhe o progresso (ex.: 3/7).
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingTracker(null)
              setTrackerModalOpen(true)
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="h-4 w-4" />
            Criar primeiro rastreador
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {trackers.map((tracker) => {
            const items = Array.isArray(tracker.items) ? tracker.items : []
            const completedCount = items.filter(
              (item) => item.status === 'concluido',
            ).length
            const totalCount = items.length
            const percent =
              totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

            return (
              <section
                key={tracker.id}
                className="overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d]"
              >
                <div className="space-y-4 border-b border-[#2a2438] p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="font-display text-xl font-semibold text-[#f3f1f8]">
                        {tracker.title}
                      </h3>
                      {tracker.description && (
                        <p className="max-w-3xl text-sm text-[#a199b5]">
                          {tracker.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTracker(tracker)
                          setTrackerModalOpen(true)
                        }}
                        title="Editar rastreador"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-[#c5bed9] hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTrackerToDelete(tracker)}
                        title="Excluir rastreador"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-rose-300 hover:border-rose-500/40 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setItemModalState({ tracker, item: null })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Item
                      </button>
                    </div>
                  </div>

                  {/* Barra de progresso automática */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#a199b5]">Progresso automático</span>
                      <span className="font-semibold text-[#f3f1f8]">
                        {completedCount}/{totalCount} ({percent}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0b0a10]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${percent}%`,
                          backgroundColor:
                            totalCount > 0 && completedCount === totalCount
                              ? '#10b981'
                              : 'var(--accent)',
                        }}
                      />
                    </div>
                  </div>
                </div>

                {items.length === 0 ? (
                  <div className="px-6 py-8 text-center text-xs text-[#a199b5]">
                    Nenhum item neste rastreador ainda. Clique em{' '}
                    <strong className="text-[#f3f1f8]">+ Item</strong> para começar.
                  </div>
                ) : (
                  <ul className="divide-y divide-[#2a2438]">
                    {items.map((item) => {
                      const statusMeta =
                        TRACKER_ITEM_STATUS_META[item.status] ??
                        TRACKER_ITEM_STATUS_META.pendente
                      return (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-6"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p
                              className={`text-sm font-medium ${
                                item.status === 'concluido'
                                  ? 'text-[#a199b5] line-through'
                                  : 'text-[#f3f1f8]'
                              }`}
                            >
                              {item.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#a199b5]">
                              {item.note && <span>{item.note}</span>}
                              {item.owner && (
                                <span className="text-[#c5bed9]">
                                  Responsável: {item.owner}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Status de ${item.name}`}
                              value={item.status}
                              onChange={(event) =>
                                void handleChangeItemStatus(
                                  tracker,
                                  item.id,
                                  event.target.value as TrackerItemStatus,
                                )
                              }
                              className={`rounded-full border px-2.5 py-1 text-xs font-medium focus:outline-none ${statusMeta.className}`}
                            >
                              {(
                                Object.keys(
                                  TRACKER_ITEM_STATUS_META,
                                ) as TrackerItemStatus[]
                              ).map((key) => (
                                <option
                                  key={key}
                                  value={key}
                                  className="bg-[#14121d] text-[#f3f1f8]"
                                >
                                  {TRACKER_ITEM_STATUS_META[key].label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                setItemModalState({ tracker, item })
                              }
                              aria-label={`Editar ${item.name}`}
                              className="rounded-lg p-1.5 text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleDeleteItem(tracker, item.id)
                              }
                              aria-label={`Remover ${item.name}`}
                              className="rounded-lg p-1.5 text-[#a199b5] hover:bg-rose-500/10 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      <Modal
        isOpen={trackerModalOpen}
        title={editingTracker ? 'Editar Rastreador' : 'Novo Rastreador'}
        subtitle="Crie listas de itens, segredos ou metas da campanha ativa."
        onClose={() => setTrackerModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        {trackerModalOpen && (
          <TrackerForm
            key={editingTracker?.id ?? 'new-tracker'}
            campaignId={campaignId}
            tracker={editingTracker}
            onClose={() => setTrackerModalOpen(false)}
          />
        )}
      </Modal>

      <Modal
        isOpen={Boolean(itemModalState)}
        title={
          itemModalState?.item
            ? 'Editar item do rastreador'
            : `Novo item — ${itemModalState?.tracker.title ?? ''}`
        }
        onClose={() => setItemModalState(null)}
        maxWidthClass="max-w-lg"
      >
        {itemModalState && (
          <TrackerItemForm
            key={itemModalState.item?.id ?? 'new-tracker-item'}
            item={itemModalState.item}
            onSave={(nextItem) =>
              handleSaveItem(itemModalState.tracker, nextItem)
            }
            onClose={() => setItemModalState(null)}
          />
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(trackerToDelete)}
        title="Excluir rastreador?"
        description={`O rastreador "${trackerToDelete?.title ?? ''}" e todos os seus itens serão removidos permanentemente.`}
        confirmLabel="Excluir rastreador"
        isBusy={isDeletingTracker}
        onConfirm={() => void handleConfirmDeleteTracker()}
        onCancel={() => setTrackerToDelete(null)}
      />
    </div>
  )
}
