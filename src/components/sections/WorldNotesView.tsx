import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, BookOpen, Pin, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { WORLD_NOTE_CATEGORY_META } from '../../constants/labels'
import { cleanupMediaId, commitImageDraft, db } from '../../db/database'
import type {
  ImageDraft,
  WorldNote,
  WorldNoteCategory,
} from '../../types/campaign'
import { ConfirmModal } from '../common/ConfirmModal'
import { ImagePicker } from '../common/ImagePicker'
import { MediaImage } from '../common/MediaImage'
import { Modal } from '../common/Modal'

interface WorldNotesViewProps {
  campaignId: string
  onBack: () => void
}

interface WorldNoteFormProps {
  campaignId: string
  note?: WorldNote | null
  onClose: () => void
}

function WorldNoteForm({ campaignId, note, onClose }: WorldNoteFormProps) {
  const isEditing = Boolean(note)
  const formId = useId()
  const [title, setTitle] = useState(note?.title ?? '')
  const [category, setCategory] = useState<WorldNoteCategory>(
    note?.category ?? 'base',
  )
  const [content, setContent] = useState(note?.content ?? '')
  const [tagsText, setTagsText] = useState(
    Array.isArray(note?.tags) ? note.tags.join(', ') : '',
  )
  const [pinned, setPinned] = useState(Boolean(note?.pinned))
  const [imageDraft, setImageDraft] = useState<ImageDraft>({
    mediaId: note?.coverMediaId,
    url: note?.coverUrl ?? '',
    pendingFile: null,
  })
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Informe um título para a nota.')
      return
    }

    if (imageDraft.url?.trim().toLowerCase().startsWith('data:')) {
      setError('URLs Base64 (data:) não são permitidas. Use a aba Upload local.')
      return
    }

    setIsSaving(true)
    setError(null)

    try {
      const resolvedImage = await commitImageDraft(imageDraft, note?.coverMediaId)
      const now = new Date().toISOString()
      const tags = tagsText
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)

      const payload = {
        title: trimmedTitle,
        category,
        content: content.trim(),
        coverMediaId: resolvedImage.mediaId,
        coverUrl: resolvedImage.url,
        pinned,
        tags,
        updatedAt: now,
      }

      if (note) {
        await db.worldNotes.update(note.id, payload)
        await cleanupMediaId(resolvedImage.staleMediaId)
      } else {
        await db.worldNotes.add({
          id: crypto.randomUUID(),
          campaignId,
          ...payload,
          createdAt: now,
        })
      }

      onClose()
    } catch {
      setError('Não foi possível salvar a nota no IndexedDB.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!note) return
    setIsDeleting(true)
    try {
      await db.worldNotes.delete(note.id)
      await cleanupMediaId(note.coverMediaId)
      setShowDeleteConfirm(false)
      onClose()
    } finally {
      setIsDeleting(false)
    }
  }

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

        <div className="grid gap-4 sm:grid-cols-[1fr_190px]">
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
              placeholder="Ex.: Taverna da Lua Velha, Guilda dos Cartógrafos..."
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${formId}-category`}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Categoria
            </label>
            <select
              id={`${formId}-category`}
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as WorldNoteCategory)
              }
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            >
              {(Object.keys(WORLD_NOTE_CATEGORY_META) as WorldNoteCategory[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {WORLD_NOTE_CATEGORY_META[key].label}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${formId}-content`}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Conteúdo
          </label>
          <textarea
            id={`${formId}-content`}
            rows={7}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Escreva notas livres sobre a base do grupo, facções, rumores, história do mundo ou ganchos futuros..."
            className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm leading-relaxed text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <label
              htmlFor={`${formId}-tags`}
              className="block text-xs font-medium text-[#c5bed9]"
            >
              Tags (separadas por vírgula)
            </label>
            <input
              id={`${formId}-tags`}
              type="text"
              value={tagsText}
              onChange={(event) => setTagsText(event.target.value)}
              placeholder="Ex.: capital, comércio, segredo"
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <label
            htmlFor={`${formId}-pinned`}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-xs font-medium text-[#c5bed9]"
          >
            <input
              id={`${formId}-pinned`}
              type="checkbox"
              checked={pinned}
              onChange={(event) => setPinned(event.target.checked)}
              className="accent-[var(--accent)]"
            />
            Fixar no topo
          </label>
        </div>

        <ImagePicker
          label="Imagem / Mapa ilustrativo (opcional)"
          value={imageDraft}
          onChange={setImageDraft}
          fallbackIcon={BookOpen}
          fallbackLabel="Sem imagem"
          aspectClass="h-32"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2a2438] pt-4">
          {isEditing ? (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isSaving || isDeleting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-4 w-4" />
              Excluir nota
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving || isDeleting}
              className="rounded-lg border border-[#2a2438] px-4 py-2 text-sm font-medium text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || isDeleting}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {isSaving ? 'Salvando...' : isEditing ? 'Salvar nota' : 'Criar nota'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Excluir nota de mundo?"
        description={`A nota "${note?.title ?? ''}" será removida permanentemente desta campanha.`}
        confirmLabel="Excluir nota"
        isBusy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function WorldNotesView({ campaignId, onBack }: WorldNotesViewProps) {
  const [filter, setFilter] = useState<'all' | WorldNoteCategory>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<WorldNote | null>(null)

  const notes = useLiveQuery(
    () =>
      db.worldNotes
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

  const filteredNotes =
    filter === 'all'
      ? sortedNotes
      : sortedNotes.filter((note) => note.category === filter)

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
            Mundo & Base
          </h2>
          <p className="text-sm text-[#a199b5]">
            Notas livres da base dos jogadores, facções, locais recorrentes e lore global.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null)
            setModalOpen(true)
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Plus className="h-4 w-4" />
          Nova Nota
        </button>
      </div>

      {/* Filtro por categoria */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            filter === 'all'
              ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[#2a2438] bg-[#14121d] text-[#a199b5] hover:text-[#f3f1f8]'
          }`}
        >
          Todas ({notes.length})
        </button>
        {(Object.keys(WORLD_NOTE_CATEGORY_META) as WorldNoteCategory[]).map(
          (key) => {
            const count = notes.filter((note) => note.category === key).length
            const isActive = filter === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? WORLD_NOTE_CATEGORY_META[key].className
                    : 'border-[#2a2438] bg-[#14121d] text-[#a199b5] hover:text-[#f3f1f8]'
                }`}
              >
                {WORLD_NOTE_CATEGORY_META[key].label} ({count})
              </button>
            )
          },
        )}
      </div>

      {filteredNotes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-16 text-center">
          <BookOpen className="mb-3 h-9 w-9 text-[#6f6785]" />
          <p className="text-sm font-medium text-[#f3f1f8]">
            {notes.length === 0
              ? 'Nenhuma nota de mundo cadastrada ainda'
              : 'Nenhuma nota encontrada nessa categoria'}
          </p>
          <p className="mt-1 text-xs text-[#a199b5]">
            Documente a base dos jogadores, facções importantes ou ganchos globais.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredNotes.map((note) => {
            const catMeta =
              WORLD_NOTE_CATEGORY_META[note.category] ??
              WORLD_NOTE_CATEGORY_META.other
            const safeTags = Array.isArray(note.tags) ? note.tags : []
            const hasImage = Boolean(note.coverMediaId || note.coverUrl)
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => {
                  setEditing(note)
                  setModalOpen(true)
                }}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d] text-left transition-all hover:border-[var(--accent-border)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {hasImage && (
                  <div className="h-36 w-full overflow-hidden border-b border-[#2a2438] bg-[#0b0a10]">
                    <MediaImage
                      mediaId={note.coverMediaId}
                      fallbackUrl={note.coverUrl}
                      alt={note.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                )}

                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${catMeta.className}`}
                    >
                      {catMeta.label}
                    </span>
                    {note.pinned && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)]">
                        <Pin className="h-3 w-3" />
                        Fixada
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-lg font-semibold text-[#f3f1f8]">
                    {note.title}
                  </h3>

                  <p className="line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-[#a199b5]">
                    {note.content || 'Nota vazia.'}
                  </p>

                  {safeTags.length > 0 && (
                    <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
                      {safeTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-[#0b0a10] px-2 py-0.5 text-[11px] text-[#a199b5]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title={editing ? editing.title : 'Nova Nota de Mundo / Base'}
        subtitle="Salva exclusivamente na campanha ativa."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        {modalOpen && (
          <WorldNoteForm
            key={editing?.id ?? 'new-world-note'}
            campaignId={campaignId}
            note={editing}
            onClose={() => setModalOpen(false)}
          />
        )}
      </Modal>
    </div>
  )
}
