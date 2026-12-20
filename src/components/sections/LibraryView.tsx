import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { type ChangeEvent, type FormEvent, useId, useMemo, useRef, useState } from 'react'
import { SYSTEM_SUGGESTIONS } from '../../constants/theme'
import { cleanupMediaId, commitImageDraft, db, saveMediaFile } from '../../db/database'
import type { Book, ImageDraft } from '../../types/campaign'
import { formatFileSize, inspectPdfFile } from '../../utils/pdf'
import { ConfirmModal } from '../common/ConfirmModal'
import { GradientFallback } from '../common/GradientFallback'
import { ImagePicker } from '../common/ImagePicker'
import { MediaImage } from '../common/MediaImage'
import { Modal } from '../common/Modal'

interface LibraryViewProps {
  onBack: () => void
  onOpenBook: (bookId: string, page?: number) => void
  onBookDeleted: (bookId: string) => void
}

const BOOK_TAG_SUGGESTIONS = [...SYSTEM_SUGGESTIONS, 'Campanha', 'Suplemento', 'Aventura']

interface ImportBookFormProps {
  onClose: () => void
}

function ImportBookForm({ onClose }: ImportBookFormProps) {
  const formId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [system, setSystem] = useState('')
  const [autoThumbnail, setAutoThumbnail] = useState(true)
  const [imageDraft, setImageDraft] = useState<ImageDraft>({
    mediaId: undefined,
    url: '',
    pendingFile: null,
  })
  const [error, setError] = useState<string | null>(null)
  const [isImporting, setIsImporting] = useState(false)

  function handlePdfChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      setError('Selecione apenas arquivos PDF (.pdf).')
      event.target.value = ''
      return
    }

    setError(null)
    setPdfFile(file)
    if (!title.trim()) {
      setTitle(file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim())
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!pdfFile) {
      setError('Selecione um arquivo PDF para importar.')
      return
    }

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Informe um título para o livro.')
      return
    }

    if (imageDraft.url?.trim().toLowerCase().startsWith('data:')) {
      setError('URLs Base64 (data:) não são permitidas. Use Upload local.')
      return
    }

    setIsImporting(true)
    setError(null)

    try {
      const hasCustomCover = Boolean(imageDraft.pendingFile || imageDraft.url?.trim())
      const { pageCount, thumbnailBlob } = await inspectPdfFile(
        pdfFile,
        !hasCustomCover && autoThumbnail,
      )

      let coverMediaId: string | undefined
      if (hasCustomCover) {
        const resolved = await commitImageDraft(imageDraft)
        coverMediaId = resolved.mediaId
      } else if (thumbnailBlob) {
        const thumbFile = new File(
          [thumbnailBlob],
          `${trimmedTitle}-capa.jpg`,
          { type: 'image/jpeg' },
        )
        const savedThumb = await saveMediaFile(thumbFile)
        coverMediaId = savedThumb.id
      }

      const book: Book = {
        id: crypto.randomUUID(),
        title: trimmedTitle,
        system: system.trim() || undefined,
        category: system.trim() || undefined,
        fileName: pdfFile.name,
        mimeType: pdfFile.type || 'application/pdf',
        sizeBytes: pdfFile.size,
        // Armazenado como Blob puro no IndexedDB (NUNCA em Base64).
        pdfBlob: pdfFile,
        coverMediaId,
        pageCount,
        addedAt: new Date().toISOString(),
      }

      await db.books.add(book)
      onClose()
    } catch {
      setError(
        'Não foi possível processar ou salvar o PDF. Verifique se o arquivo é um PDF válido e não está corrompido.',
      )
    } finally {
      setIsImporting(false)
    }
  }

  const pdfInputId = `${formId}-pdf`
  const titleId = `${formId}-title`
  const tagId = `${formId}-tag`
  const autoThumbId = `${formId}-auto-thumb`
  const tagListId = `${formId}-tag-list`

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="space-y-2">
        <label
          htmlFor={pdfInputId}
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#2a2438] bg-[#0b0a10] px-4 py-6 text-center transition-colors hover:border-[var(--accent-border)]"
        >
          <Upload className="h-7 w-7" style={{ color: 'var(--accent)' }} />
          <span className="text-sm font-medium text-[#f3f1f8]">
            {pdfFile ? pdfFile.name : 'Selecionar arquivo PDF (.pdf)'}
          </span>
          <span className="text-xs text-[#a199b5]">
            {pdfFile
              ? `${formatFileSize(pdfFile.size)} · será salvo como Blob puro no IndexedDB`
              : 'Armazenado localmente na tabela global books (sem Base64).'}
          </span>
          <input
            id={pdfInputId}
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handlePdfChange}
            className="sr-only"
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor={titleId}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Título do Livro *
          </label>
          <input
            id={titleId}
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ex.: Livro do Jogador"
            className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={tagId}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Sistema / Tag (opcional)
          </label>
          <input
            id={tagId}
            type="text"
            list={tagListId}
            value={system}
            onChange={(event) => setSystem(event.target.value)}
            placeholder="Ex.: D&D 5.5, Campanha..."
            className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
          <datalist id={tagListId}>
            {BOOK_TAG_SUGGESTIONS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-[#2a2438] bg-[#0b0a10] p-4">
        <label
          htmlFor={autoThumbId}
          className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#f3f1f8]"
        >
          <input
            id={autoThumbId}
            type="checkbox"
            checked={autoThumbnail}
            onChange={(event) => setAutoThumbnail(event.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          Gerar thumbnail automática da página 1 se nenhuma capa for enviada
        </label>

        <ImagePicker
          label="Capa personalizada (opcional)"
          value={imageDraft}
          onChange={setImageDraft}
          fallbackIcon={BookMarked}
          fallbackLabel="Thumbnail da pág. 1"
          aspectClass="h-36"
        />
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-[#2a2438] pt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={isImporting}
          className="rounded-lg border border-[#2a2438] px-4 py-2 text-sm font-medium text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8]"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isImporting}
          className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Upload className="h-4 w-4" />
          {isImporting ? 'Importando PDF...' : 'Salvar Livro'}
        </button>
      </div>
    </form>
  )
}

export function LibraryView({
  onBack,
  onOpenBook,
  onBookDeleted,
}: LibraryViewProps) {
  const [importOpen, setImportOpen] = useState(false)
  const [bookToDelete, setBookToDelete] = useState<Book | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTag, setSelectedTag] = useState<string>('all')
  const searchId = useId()

  const books = useLiveQuery(
    () => db.books.orderBy('addedAt').reverse().toArray(),
    [],
    [],
  )

  const tags = useMemo(() => {
    const set = new Set<string>()
    for (const book of books) {
      if (book.system) set.add(book.system)
    }
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [books])

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return books.filter((book) => {
      if (selectedTag !== 'all' && book.system !== selectedTag) return false
      if (!q) return true
      return (
        book.title.toLowerCase().includes(q) ||
        book.fileName.toLowerCase().includes(q) ||
        (book.system ?? '').toLowerCase().includes(q)
      )
    })
  }, [books, searchQuery, selectedTag])

  async function handleConfirmDelete() {
    if (!bookToDelete) return
    setIsDeleting(true)
    try {
      const deletedId = bookToDelete.id
      const coverId = bookToDelete.coverMediaId
      await db.books.delete(deletedId)
      await cleanupMediaId(coverId)
      onBookDeleted(deletedId)
      setBookToDelete(null)
    } finally {
      setIsDeleting(false)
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
            Grimório / Biblioteca Global
          </h2>
          <p className="text-sm text-[#a199b5]">
            PDFs armazenados localmente como Blob e compartilhados entre todas as campanhas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Plus className="h-4 w-4" />
          Importar Livro (PDF)
        </button>
      </div>

      {/* Busca e filtros por tag */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#2a2438] bg-[#14121d] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <label htmlFor={searchId} className="sr-only">
            Buscar livros na biblioteca
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6785]" />
          <input
            id={searchId}
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Filtrar por título, arquivo ou sistema..."
            className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] py-2 pl-9 pr-3 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedTag('all')}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                selectedTag === 'all'
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[#2a2438] bg-[#0b0a10] text-[#a199b5] hover:text-[#f3f1f8]'
              }`}
            >
              Todos ({books.length})
            </button>
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  selectedTag === tag
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[#2a2438] bg-[#0b0a10] text-[#a199b5] hover:text-[#f3f1f8]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {filteredBooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-16 text-center">
          <BookMarked className="mb-3 h-10 w-10 text-[#6f6785]" />
          <p className="text-sm font-medium text-[#f3f1f8]">
            {books.length === 0
              ? 'Nenhum livro PDF importado ainda'
              : 'Nenhum livro corresponde ao filtro'}
          </p>
          <p className="mt-1 max-w-md text-xs text-[#a199b5]">
            {books.length === 0
              ? 'Importe seus manuais, aventuras ou suplementos em PDF para abri-los em tela dividida enquanto mestra.'
              : 'Ajuste a busca ou selecione outra tag.'}
          </p>
          {books.length === 0 && (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-4 w-4" />
              Importar primeiro PDF
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredBooks.map((book) => (
            <article
              key={book.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d] transition-colors hover:border-[var(--accent-border)]"
            >
              <button
                type="button"
                onClick={() => onOpenBook(book.id, 1)}
                className="relative h-56 w-full overflow-hidden border-b border-[#2a2438] bg-[#0b0a10] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <MediaImage
                  mediaId={book.coverMediaId}
                  alt={`Capa de ${book.title}`}
                  className="h-full w-full object-cover object-top transition-transform duration-300 hover:scale-105"
                  fallback={
                    <GradientFallback
                      icon={BookMarked}
                      label="PDF"
                      iconClassName="h-12 w-12"
                    />
                  }
                />
                {book.system && (
                  <span className="absolute left-3 top-3 rounded-full border border-[var(--accent-border)] bg-[#0b0a10]/85 px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent)] backdrop-blur-sm">
                    {book.system}
                  </span>
                )}
              </button>

              <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                <div className="space-y-1.5">
                  <h3 className="font-display line-clamp-2 text-lg font-semibold leading-snug text-[#f3f1f8]">
                    {book.title}
                  </h3>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#a199b5]">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" />
                      {formatFileSize(book.sizeBytes)}
                    </span>
                    {book.pageCount ? (
                      <span>· {book.pageCount} págs.</span>
                    ) : null}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#2a2438] pt-3">
                  <button
                    type="button"
                    onClick={() => onOpenBook(book.id, 1)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Abrir leitor
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookToDelete(book)}
                    aria-label={`Excluir ${book.title}`}
                    title="Excluir livro"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-rose-300 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={importOpen}
        title="Importar Livro (PDF)"
        subtitle="O arquivo é salvo como Blob puro na tabela global books — compartilhado entre campanhas."
        onClose={() => setImportOpen(false)}
        maxWidthClass="max-w-lg"
      >
        {importOpen && <ImportBookForm onClose={() => setImportOpen(false)} />}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(bookToDelete)}
        title="Excluir livro da biblioteca?"
        description={`"${bookToDelete?.title ?? ''}" será removido globalmente de todas as campanhas. Atalhos que apontam para ele continuarão salvos, mas precisarão de um novo livro.`}
        confirmLabel="Excluir livro"
        isBusy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setBookToDelete(null)}
      />
    </div>
  )
}
