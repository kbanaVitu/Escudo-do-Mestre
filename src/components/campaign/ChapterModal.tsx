import { Map, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { CHAPTER_STATUS_META } from '../../constants/labels'
import {
  cleanupMediaId,
  commitImageDraft,
  db,
  deleteChapterCascade,
} from '../../db/database'
import type { Chapter, ChapterStatus, ImageDraft } from '../../types/campaign'
import { ConfirmModal } from '../common/ConfirmModal'
import { ImagePicker } from '../common/ImagePicker'
import { Modal } from '../common/Modal'

interface ChapterModalProps {
  isOpen: boolean
  campaignId: string
  chapter?: Chapter | null
  nextOrder: number
  onClose: () => void
  onDeleted?: () => void
}

function ChapterFormContent({
  campaignId,
  chapter,
  nextOrder,
  onClose,
  onDeleted,
}: Omit<ChapterModalProps, 'isOpen'>) {
  const isEditing = Boolean(chapter)

  const [title, setTitle] = useState(chapter?.title ?? '')
  const [region, setRegion] = useState(chapter?.region ?? '')
  const [summary, setSummary] = useState(chapter?.summary ?? '')
  const [status, setStatus] = useState<ChapterStatus>(
    chapter?.status ?? 'planejado',
  )
  const [imageDraft, setImageDraft] = useState<ImageDraft>({
    mediaId: chapter?.coverMediaId,
    url: chapter?.coverUrl ?? '',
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
      setError('Informe um título para o capítulo ou arco.')
      return
    }

    if (imageDraft.url?.trim().toLowerCase().startsWith('data:')) {
      setError(
        'URLs Base64 (data:) não são permitidas. Use Upload local para salvar como Blob.',
      )
      return
    }

    setIsSaving(true)
    setError(null)

    try {
      const resolvedImage = await commitImageDraft(
        imageDraft,
        chapter?.coverMediaId,
      )
      const now = new Date().toISOString()

      if (chapter) {
        await db.chapters.update(chapter.id, {
          title: trimmedTitle,
          region: region.trim() || undefined,
          summary: summary.trim(),
          status,
          coverMediaId: resolvedImage.mediaId,
          coverUrl: resolvedImage.url,
          updatedAt: now,
        })
        await cleanupMediaId(resolvedImage.staleMediaId)
      } else {
        const newChapter: Chapter = {
          id: crypto.randomUUID(),
          campaignId,
          title: trimmedTitle,
          region: region.trim() || undefined,
          summary: summary.trim(),
          status,
          coverMediaId: resolvedImage.mediaId,
          coverUrl: resolvedImage.url,
          order: nextOrder,
          createdAt: now,
          updatedAt: now,
        }
        await db.chapters.add(newChapter)
      }

      onClose()
    } catch {
      setError('Não foi possível salvar o capítulo no IndexedDB.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!chapter) return
    setIsDeleting(true)
    try {
      await deleteChapterCascade(chapter.id)
      setShowDeleteConfirm(false)
      onDeleted?.()
      onClose()
    } catch {
      setError('Erro ao excluir o capítulo.')
      setShowDeleteConfirm(false)
    } finally {
      setIsDeleting(false)
    }
  }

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

        <div className="space-y-1.5">
          <label
            htmlFor="chapter-title"
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Título do Capítulo / Arco *
          </label>
          <input
            id="chapter-title"
            type="text"
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ex.: Capítulo 2 — A Torre Submersa"
            className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="chapter-region"
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Local / Região
            </label>
            <input
              id="chapter-region"
              type="text"
              value={region}
              onChange={(event) => setRegion(event.target.value)}
              placeholder="Ex.: Plano, Reino, Setor..."
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="chapter-status"
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Status
            </label>
            <select
              id="chapter-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as ChapterStatus)}
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            >
              {(Object.keys(CHAPTER_STATUS_META) as ChapterStatus[]).map((key) => (
                <option key={key} value={key}>
                  {CHAPTER_STATUS_META[key].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="chapter-summary"
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Resumo do arco
          </label>
          <textarea
            id="chapter-summary"
            rows={3}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            placeholder="Descreva os acontecimentos principais, ganchos e objetivos deste capítulo..."
            className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <ImagePicker
          label="Imagem de capa (opcional)"
          value={imageDraft}
          onChange={setImageDraft}
          fallbackIcon={Map}
          fallbackLabel="Sem capa do capítulo"
          aspectClass="h-40"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2a2438] pt-4">
          {isEditing ? (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isSaving || isDeleting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              Excluir capítulo
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving || isDeleting}
              className="rounded-lg border border-[#2a2438] px-4 py-2 text-sm font-medium text-[#a199b5] transition-colors hover:bg-[#1c1829] hover:text-[#f3f1f8]"
            >
              Cancelar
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
                  ? 'Salvar alterações'
                  : 'Criar Capítulo'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Excluir capítulo?"
        description={`O capítulo "${chapter?.title ?? ''}" e eventuais missões, locais, encontros e diários vinculados a ele serão removidos permanentemente.`}
        confirmLabel="Excluir capítulo"
        isBusy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function ChapterModal({
  isOpen,
  campaignId,
  chapter,
  nextOrder,
  onClose,
  onDeleted,
}: ChapterModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      title={chapter ? 'Editar Capítulo' : 'Novo Capítulo / Arco'}
      subtitle="Organize os grandes arcos narrativos da campanha ativa."
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      {isOpen && (
        <ChapterFormContent
          key={chapter?.id ?? 'new-chapter'}
          campaignId={campaignId}
          chapter={chapter}
          nextOrder={nextOrder}
          onClose={onClose}
          onDeleted={onDeleted}
        />
      )}
    </Modal>
  )
}
