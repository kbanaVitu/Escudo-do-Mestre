import { useLiveQuery } from 'dexie-react-hooks'
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { db } from '../../db/database'
import { pdfjsLib } from '../../utils/pdf'

interface PdfReaderPanelProps {
  bookId: string
  initialPage: number
  /** Incrementado ao clicar em um atalho para forçar salto mesmo no mesmo livro. */
  jumpNonce: number
  isExpanded: boolean
  onToggleExpand: () => void
  onClose: () => void
}

const MIN_ZOOM = 0.5
const MAX_ZOOM = 2.5
const ZOOM_STEP = 0.25

interface LoadedDocState {
  bookId: string
  doc: PDFDocumentProxy | null
  numPages: number
  error: string | null
}

function PdfReaderInner({
  bookId,
  initialPage,
  jumpNonce,
  isExpanded,
  onToggleExpand,
  onClose,
}: PdfReaderPanelProps) {
  const book = useLiveQuery(() => db.books.get(bookId), [bookId], null)

  const [docState, setDocState] = useState<LoadedDocState>({
    bookId: '',
    doc: null,
    numPages: 0,
    error: null,
  })
  const [prevJumpNonce, setPrevJumpNonce] = useState(jumpNonce)
  const [currentPage, setCurrentPage] = useState(Math.max(1, initialPage))
  const [pageInput, setPageInput] = useState(String(Math.max(1, initialPage)))
  const [zoom, setZoom] = useState(1)
  const [isRenderingPage, setIsRenderingPage] = useState(false)
  const [renderError, setRenderError] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const renderTaskRef = useRef<RenderTask | null>(null)
  const pageInputId = useId()

  // Atualiza página quando um novo atalho é clicado sem setState dentro de useEffect.
  if (prevJumpNonce !== jumpNonce) {
    setPrevJumpNonce(jumpNonce)
    const safe = Math.max(1, Math.floor(initialPage || 1))
    const clamped =
      docState.bookId === bookId && docState.numPages > 0
        ? Math.min(safe, docState.numPages)
        : safe
    setCurrentPage(clamped)
    setPageInput(String(clamped))
  }

  const pdfDoc = docState.bookId === bookId ? docState.doc : null
  const numPages = docState.bookId === bookId ? docState.numPages : 0
  const docError = docState.bookId === bookId ? docState.error : null
  const isLoadingDoc = Boolean(book) && docState.bookId !== bookId
  const error = docError ?? renderError

  // Carrega o documento PDF do Blob armazenado no IndexedDB e libera memória ao sair.
  useEffect(() => {
    if (!book) return

    let isCancelled = false
    let loadingTask: PDFDocumentLoadingTask | null = null

    void book.pdfBlob
      .arrayBuffer()
      .then((buffer) => {
        if (isCancelled) return null
        loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) })
        return loadingTask.promise
      })
      .then((doc) => {
        if (!doc) return
        if (isCancelled) {
          if (loadingTask) void loadingTask.destroy()
          return
        }
        setDocState({
          bookId: book.id,
          doc,
          numPages: doc.numPages,
          error: null,
        })
        const target = Math.min(
          Math.max(1, Math.floor(initialPage || 1)),
          doc.numPages,
        )
        setCurrentPage(target)
        setPageInput(String(target))
      })
      .catch(() => {
        if (!isCancelled) {
          setDocState({
            bookId: book.id,
            doc: null,
            numPages: 0,
            error:
              'Não foi possível carregar este PDF. O arquivo pode estar corrompido.',
          })
        }
      })

    return () => {
      isCancelled = true
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel()
        renderTaskRef.current = null
      }
      if (loadingTask) {
        void loadingTask.destroy()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id])

  // Renderiza apenas 1 página por vez no canvas.
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return

    let isCancelled = false
    const safePage = Math.min(Math.max(1, currentPage), pdfDoc.numPages)

    if (renderTaskRef.current) {
      renderTaskRef.current.cancel()
      renderTaskRef.current = null
    }

    void pdfDoc
      .getPage(safePage)
      .then((page) => {
        if (isCancelled || !canvasRef.current) {
          page.cleanup()
          return
        }

        setIsRenderingPage(true)
        setRenderError(null)

        const baseScale = 1.25
        const viewport = page.getViewport({ scale: baseScale * zoom })
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)

        const canvas = canvasRef.current
        canvas.width = Math.max(1, Math.floor(viewport.width * pixelRatio))
        canvas.height = Math.max(1, Math.floor(viewport.height * pixelRatio))
        canvas.style.width = `${Math.floor(viewport.width)}px`
        canvas.style.height = `${Math.floor(viewport.height)}px`

        const ctx = canvas.getContext('2d')
        if (!ctx) {
          page.cleanup()
          setIsRenderingPage(false)
          return
        }

        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, viewport.width, viewport.height)

        const task = page.render({ canvas, canvasContext: ctx, viewport })
        renderTaskRef.current = task

        return task.promise
          .then(() => {
            if (!isCancelled) {
              setIsRenderingPage(false)
            }
          })
          .catch((err: unknown) => {
            const name = err instanceof Error ? err.name : ''
            if (!isCancelled && name !== 'RenderingCancelledException') {
              setRenderError('Falha ao renderizar esta página do PDF.')
              setIsRenderingPage(false)
            }
          })
          .finally(() => {
            if (renderTaskRef.current === task) {
              renderTaskRef.current = null
            }
            page.cleanup()
          })
      })
      .catch(() => {
        if (!isCancelled) {
          setRenderError('Falha ao acessar a página solicitada.')
          setIsRenderingPage(false)
        }
      })

    return () => {
      isCancelled = true
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel()
        renderTaskRef.current = null
      }
    }
  }, [pdfDoc, currentPage, zoom])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && isExpanded) {
        onToggleExpand()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isExpanded, onToggleExpand])

  function goToPage(page: number) {
    if (numPages <= 0) return
    const clamped = Math.min(Math.max(1, Math.floor(page)), numPages)
    setCurrentPage(clamped)
    setPageInput(String(clamped))
  }

  function handlePageSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = Number(pageInput)
    if (Number.isFinite(parsed)) {
      goToPage(parsed)
    } else {
      setPageInput(String(currentPage))
    }
  }

  const containerClass = isExpanded
    ? 'fixed inset-0 z-50 flex flex-col bg-[#0e0c16]'
    : 'fixed inset-0 z-40 flex flex-col border-l border-[#2a2438] bg-[#0e0c16] lg:static lg:z-auto lg:h-[calc(100vh-4rem)] lg:w-[46%] lg:shrink-0 xl:w-[48%] lg:sticky lg:top-16'

  return (
    <aside
      aria-label={book ? `Leitor de PDF: ${book.title}` : 'Leitor de PDF'}
      className={containerClass}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#2a2438] bg-[#14121d] px-3 py-2.5 sm:px-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-display truncate text-sm font-semibold text-[#f3f1f8]">
            {book?.title ?? 'Carregando livro...'}
          </h2>
          {book?.system && (
            <p className="truncate text-[11px] text-[#a199b5]">{book.system}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={
              isExpanded ? 'Restaurar tela dividida' : 'Expandir leitor para tela cheia'
            }
            title={isExpanded ? 'Voltar ao modo dividido' : 'Expandir tela cheia'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-[#c5bed9] transition-colors hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
          >
            {isExpanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar leitor de PDF"
            title="Fechar leitor"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-[#c5bed9] transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#2a2438] bg-[#14121d]/70 px-3 py-2 sm:px-4">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1 || numPages === 0}
            aria-label="Página anterior"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-[#c5bed9] hover:border-[var(--accent-border)] hover:text-[#f3f1f8] disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <form onSubmit={handlePageSubmit} className="flex items-center gap-1.5">
            <label htmlFor={pageInputId} className="sr-only">
              Ir para a página
            </label>
            <input
              id={pageInputId}
              type="number"
              min={1}
              max={Math.max(1, numPages)}
              value={pageInput}
              onChange={(event) => setPageInput(event.target.value)}
              onBlur={() => {
                const parsed = Number(pageInput)
                if (Number.isFinite(parsed) && numPages > 0) {
                  goToPage(parsed)
                } else {
                  setPageInput(String(currentPage))
                }
              }}
              className="h-8 w-14 rounded-lg border border-[#2a2438] bg-[#0b0a10] px-1.5 text-center text-xs font-semibold text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none"
            />
            <span className="text-xs text-[#a199b5]">
              / {numPages || '—'}
            </span>
          </form>

          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={numPages === 0 || currentPage >= numPages}
            aria-label="Próxima página"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-[#c5bed9] hover:border-[var(--accent-border)] hover:text-[#f3f1f8] disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))
            }
            disabled={zoom <= MIN_ZOOM}
            aria-label="Reduzir zoom do PDF"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-[#c5bed9] hover:border-[var(--accent-border)] hover:text-[#f3f1f8] disabled:opacity-35"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[46px] text-center text-xs font-semibold text-[#f3f1f8]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))
            }
            disabled={zoom >= MAX_ZOOM}
            aria-label="Aumentar zoom do PDF"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-[#c5bed9] hover:border-[var(--accent-border)] hover:text-[#f3f1f8] disabled:opacity-35"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Resetar zoom do PDF"
            title="Resetar zoom (100%)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10] text-[#c5bed9] hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-auto bg-[#09080e] p-4">
        {book === undefined ? (
          <div className="flex h-full items-center justify-center text-sm text-[#a199b5]">
            Livro não encontrado na biblioteca global.
          </div>
        ) : error ? (
          <div className="flex h-full items-center justify-center p-6 text-center">
            <div className="max-w-sm rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          </div>
        ) : isLoadingDoc ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-[#a199b5]">
            <Loader2
              className="h-6 w-6 animate-spin"
              style={{ color: 'var(--accent)' }}
            />
            <span>Abrindo PDF localmente...</span>
          </div>
        ) : (
          <div className="relative mx-auto flex min-h-full w-fit items-start justify-center">
            <canvas
              ref={canvasRef}
              className="block rounded bg-white shadow-2xl shadow-black/70"
            />
            {isRenderingPage && (
              <div className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-full border border-[#2a2438] bg-[#14121d]/90 px-2.5 py-1 text-[11px] text-[#c5bed9] backdrop-blur-sm">
                <Loader2 className="h-3 w-3 animate-spin" />
                Renderizando...
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}

export function PdfReaderPanel(props: PdfReaderPanelProps) {
  return <PdfReaderInner key={props.bookId} {...props} />
}
