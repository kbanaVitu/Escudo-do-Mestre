import * as pdfjsLib from 'pdfjs-dist'

// Worker empacotado localmente pelo Vite (100% offline, sem CDN externo).
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

export { pdfjsLib }

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1).replace('.', ',')} KB`
  const mb = kb / 1024
  return `${mb.toFixed(1).replace('.', ',')} MB`
}

/**
 * Inspeciona um arquivo PDF para obter o número total de páginas e,
 * opcionalmente, gerar uma capa thumbnail (JPEG Blob) da página 1.
 * O PDF é lido como Uint8Array em memória e destruído imediatamente após.
 */
export async function inspectPdfFile(
  file: Blob,
  generateThumbnail: boolean,
): Promise<{ pageCount: number; thumbnailBlob: Blob | null }> {
  const data = new Uint8Array(await file.arrayBuffer())
  const loadingTask = pdfjsLib.getDocument({ data })
  const pdfDoc = await loadingTask.promise

  try {
    const pageCount = pdfDoc.numPages
    let thumbnailBlob: Blob | null = null

    if (generateThumbnail && pageCount >= 1) {
      const page = await pdfDoc.getPage(1)
      const baseViewport = page.getViewport({ scale: 1 })
      const targetWidth = 360
      const scale =
        baseViewport.width > 0 ? targetWidth / baseViewport.width : 0.75
      const viewport = page.getViewport({ scale })

      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.floor(viewport.width))
      canvas.height = Math.max(1, Math.floor(viewport.height))

      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        await page.render({ canvas, canvasContext: ctx, viewport }).promise
        thumbnailBlob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.82)
        })
      }

      page.cleanup()
    }

    return { pageCount, thumbnailBlob }
  } finally {
    await loadingTask.destroy()
  }
}
