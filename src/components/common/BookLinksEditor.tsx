import { useLiveQuery } from 'dexie-react-hooks'
import { BookMarked, BookOpen, Plus, Trash2 } from 'lucide-react'
import { useId } from 'react'
import { useReader } from '../../context/readerContext'
import { db } from '../../db/database'
import type { BookLink } from '../../types/campaign'

interface BookLinksEditorProps {
  links: BookLink[]
  onChange: (next: BookLink[]) => void
}

/**
 * Editor de atalhos de livros/PDFs (`{ bookId, page, label }`).
 * Permite escolher um livro importado no Grimório, definir página e rótulo,
 * e abrir o leitor em tela dividida direto na página exata.
 */
export function BookLinksEditor({ links, onChange }: BookLinksEditorProps) {
  const baseId = useId()
  const { openBook } = useReader()

  const books = useLiveQuery(() => db.books.orderBy('title').toArray(), [], [])

  function addLink() {
    const defaultBookId = books[0]?.id ?? ''
    onChange([
      ...links,
      {
        id: crypto.randomUUID(),
        bookId: defaultBookId,
        page: 1,
        label: '',
      },
    ])
  }

  function updateLink(id: string, patch: Partial<BookLink>) {
    onChange(
      links.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  function removeLink(id: string) {
    onChange(links.filter((item) => item.id !== id))
  }

  const bookIdSet = new Set(books.map((book) => book.id))

  return (
    <div className="space-y-3 rounded-xl border border-[#2a2438] bg-[#0b0a10] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookMarked
            className="h-4 w-4 shrink-0"
            style={{ color: 'var(--accent)' }}
          />
          <div>
            <h4 className="text-sm font-semibold text-[#f3f1f8]">
              Atalhos de Livros
            </h4>
            <p className="text-[11px] text-[#a199b5]">
              {books.length > 0
                ? 'Vincule uma página específica para abrir em tela dividida durante a sessão.'
                : 'Importe PDFs no Grimório / Biblioteca para vinculá-los aqui.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={addLink}
          className="inline-flex items-center gap-1 rounded-lg border border-[#2a2438] bg-[#14121d] px-2.5 py-1.5 text-xs font-medium text-[#c5bed9] transition-colors hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
        >
          <Plus className="h-3.5 w-3.5" />
          Atalho
        </button>
      </div>

      {links.length === 0 ? (
        <p className="text-xs text-[#6f6785]">
          Nenhum atalho de livro vinculado ainda.
        </p>
      ) : (
        <div className="space-y-2.5">
          {links.map((link, index) => {
            const labelId = `${baseId}-label-${link.id}`
            const bookSelectId = `${baseId}-book-${link.id}`
            const pageId = `${baseId}-page-${link.id}`
            const matchedBookExists = bookIdSet.has(link.bookId)

            return (
              <div
                key={link.id}
                className="grid gap-2 rounded-lg border border-[#2a2438] bg-[#14121d] p-3 sm:grid-cols-[1fr_1fr_80px_auto] sm:items-end"
              >
                <div className="space-y-1">
                  <label
                    htmlFor={labelId}
                    className="block text-[11px] font-medium text-[#a199b5]"
                  >
                    Rótulo #{index + 1}
                  </label>
                  <input
                    id={labelId}
                    type="text"
                    value={link.label}
                    onChange={(event) =>
                      updateLink(link.id, { label: event.target.value })
                    }
                    placeholder="Ex.: Ficha do Monstro - Pág. 142"
                    className="w-full rounded-md border border-[#2a2438] bg-[#0b0a10] px-2.5 py-1.5 text-xs text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor={bookSelectId}
                    className="block text-[11px] font-medium text-[#a199b5]"
                  >
                    Livro (Biblioteca Global)
                  </label>
                  <select
                    id={bookSelectId}
                    value={link.bookId}
                    onChange={(event) =>
                      updateLink(link.id, { bookId: event.target.value })
                    }
                    className="w-full rounded-md border border-[#2a2438] bg-[#0b0a10] px-2.5 py-1.5 text-xs text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none"
                  >
                    <option value="">Selecione um livro...</option>
                    {books.map((book) => (
                      <option key={book.id} value={book.id}>
                        {book.title}
                        {book.pageCount ? ` (${book.pageCount} págs.)` : ''}
                      </option>
                    ))}
                    {link.bookId && !matchedBookExists && (
                      <option value={link.bookId}>
                        {link.bookId} (não importado)
                      </option>
                    )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor={pageId}
                    className="block text-[11px] font-medium text-[#a199b5]"
                  >
                    Página
                  </label>
                  <input
                    id={pageId}
                    type="number"
                    min={1}
                    value={link.page}
                    onChange={(event) => {
                      const nextPage = Number(event.target.value)
                      updateLink(link.id, {
                        page:
                          Number.isFinite(nextPage) && nextPage >= 1
                            ? Math.floor(nextPage)
                            : 1,
                      })
                    }}
                    className="w-full rounded-md border border-[#2a2438] bg-[#0b0a10] px-2.5 py-1.5 text-xs text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!matchedBookExists}
                    onClick={() => openBook(link.bookId, link.page)}
                    title={
                      matchedBookExists
                        ? `Abrir na página ${link.page}`
                        : 'Importe este livro na Biblioteca para abrir'
                    }
                    aria-label={`Abrir atalho ${link.label || index + 1} na página ${link.page}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeLink(link.id)}
                    aria-label={`Remover atalho ${index + 1}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2a2438] bg-[#0b0a10] text-[#a199b5] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
