import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Upload,
} from 'lucide-react'
import { type ChangeEvent, useId, useRef, useState } from 'react'
import {
  type BackupCounts,
  type BackupFile,
  type BackupScope,
  buildBackupPayload,
  downloadBackupJson,
  getBackupCounts,
  type ImportMode,
  parseAndValidateBackup,
  restoreBackupToDb,
} from '../../db/backup'
import type { Campaign } from '../../types/campaign'
import { Modal } from '../common/Modal'

interface BackupModalProps {
  isOpen: boolean
  activeCampaign: Campaign | null
  onClose: () => void
  onRestored: (firstCampaignId?: string) => void
}

function summarizeCounts(counts: BackupCounts): string {
  const parts = [
    `${counts.campaigns} ${counts.campaigns === 1 ? 'campanha' : 'campanhas'}`,
    `${counts.chapters} ${counts.chapters === 1 ? 'capítulo' : 'capítulos'}`,
    `${counts.missions} ${counts.missions === 1 ? 'missão' : 'missões'}`,
    `${counts.locations} ${counts.locations === 1 ? 'local' : 'locais'}`,
    `${counts.encounters} ${counts.encounters === 1 ? 'encontro' : 'encontros'}`,
    `${counts.sessionLogs} ${counts.sessionLogs === 1 ? 'sessão' : 'sessões'}`,
    `${counts.characters} ${counts.characters === 1 ? 'PJ' : 'PJs'}`,
    `${counts.npcs} ${counts.npcs === 1 ? 'NPC' : 'NPCs'}`,
    `${counts.trackers} ${counts.trackers === 1 ? 'rastreador' : 'rastreadores'}`,
    `${counts.worldNotes} ${counts.worldNotes === 1 ? 'nota de mundo' : 'notas de mundo'}`,
    `${counts.quickNotes} ${counts.quickNotes === 1 ? 'nota rápida' : 'notas rápidas'}`,
    `${counts.media} ${counts.media === 1 ? 'imagem' : 'imagens'}`,
  ]
  return parts.join(' • ')
}

export function BackupModal({
  isOpen,
  activeCampaign,
  onClose,
  onRestored,
}: BackupModalProps) {
  const baseId = useId()
  const [tab, setTab] = useState<'export' | 'import'>('export')
  const [scope, setScope] = useState<BackupScope>(
    activeCampaign ? 'active' : 'all',
  )
  const [isExporting, setIsExporting] = useState(false)
  const [exportSuccess, setExportSuccess] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const [parsedBackup, setParsedBackup] = useState<BackupFile | null>(null)
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null)
  const [importMode, setImportMode] = useState<ImportMode>('merge')
  const [isImporting, setIsImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [importSuccess, setImportSuccess] = useState<string | null>(null)
  const [confirmingRestore, setConfirmingRestore] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  function resetImportState() {
    setParsedBackup(null)
    setSelectedFileName(null)
    setImportError(null)
    setImportSuccess(null)
    setConfirmingRestore(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleExport() {
    setIsExporting(true)
    setExportError(null)
    setExportSuccess(null)

    try {
      const effectiveScope: BackupScope = activeCampaign ? scope : 'all'
      const backup = await buildBackupPayload(
        effectiveScope,
        activeCampaign?.id,
      )
      const fileName = downloadBackupJson(
        backup,
        effectiveScope === 'active' ? activeCampaign?.name : undefined,
      )
      const counts = getBackupCounts(backup.data)
      setExportSuccess(
        `Backup exportado (${fileName}): ${summarizeCounts(counts)}.`,
      )
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : 'Erro ao gerar o arquivo de backup.',
      )
    } finally {
      setIsExporting(false)
    }
  }

  async function handleFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    setImportError(null)
    setImportSuccess(null)
    setConfirmingRestore(false)

    try {
      const text = await file.text()
      const validated = parseAndValidateBackup(text)
      setParsedBackup(validated)
      setSelectedFileName(file.name)
    } catch (error) {
      setParsedBackup(null)
      setSelectedFileName(null)
      setImportError(
        error instanceof Error
          ? error.message
          : 'Não foi possível ler o arquivo de backup.',
      )
    }
  }

  async function handleConfirmImport() {
    if (!parsedBackup) return
    setIsImporting(true)
    setImportError(null)

    try {
      const restoredCounts = await restoreBackupToDb(parsedBackup, importMode)
      const firstCampaignId = parsedBackup.data.campaigns[0]?.id
      setImportSuccess(
        `Backup restaurado com sucesso! ${summarizeCounts(restoredCounts)}.`,
      )
      setConfirmingRestore(false)
      setParsedBackup(null)
      setSelectedFileName(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      onRestored(firstCampaignId)
    } catch (error) {
      setImportError(
        error instanceof Error
          ? error.message
          : 'Erro ao restaurar os dados no IndexedDB.',
      )
    } finally {
      setIsImporting(false)
    }
  }

  const fileInputId = `${baseId}-backup-file`
  const scopeActiveId = `${baseId}-scope-active`
  const scopeAllId = `${baseId}-scope-all`
  const modeMergeId = `${baseId}-mode-merge`
  const modeReplaceId = `${baseId}-mode-replace`

  const previewCounts = parsedBackup ? getBackupCounts(parsedBackup.data) : null

  return (
    <Modal
      isOpen={isOpen}
      title="Backup & Restauração"
      subtitle="Exporte ou importe campanhas em JSON diretamente no seu dispositivo."
      onClose={onClose}
      maxWidthClass="max-w-xl"
      disabled={isExporting || isImporting}
    >
      <div className="space-y-5">
        {/* Tabs Exportar / Importar */}
        <div
          role="tablist"
          aria-label="Opções de backup"
          className="grid grid-cols-2 gap-1 rounded-xl border border-[#2a2438] bg-[#0b0a10] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'export'}
            onClick={() => {
              setTab('export')
              setExportError(null)
            }}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === 'export'
                ? 'bg-[#1c1829] text-[#f3f1f8]'
                : 'text-[#a199b5] hover:text-[#f3f1f8]'
            }`}
          >
            <Download className="h-4 w-4" />
            Exportar (.json)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'import'}
            onClick={() => {
              setTab('import')
              setImportError(null)
            }}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === 'import'
                ? 'bg-[#1c1829] text-[#f3f1f8]'
                : 'text-[#a199b5] hover:text-[#f3f1f8]'
            }`}
          >
            <Upload className="h-4 w-4" />
            Importar (.json)
          </button>
        </div>

        {/* Aviso fixo sobre PDFs */}
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p>
            <strong>Aviso importante sobre PDFs:</strong> os arquivos PDF da
            Biblioteca global <strong>não são incluídos</strong> no JSON de backup
            para evitar estouro de memória. Ao restaurar em outro PC, reimporte os
            PDFs separadamente. As imagens das campanhas são incluídas em Base64
            apenas dentro do arquivo exportado.
          </p>
        </div>

        {tab === 'export' ? (
          <div className="space-y-4">
            <fieldset className="space-y-2.5">
              <legend className="text-sm font-medium text-[#f3f1f8]">
                O que deseja exportar?
              </legend>

              <label
                htmlFor={scopeActiveId}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  scope === 'active' && activeCampaign
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                    : 'border-[#2a2438] bg-[#0b0a10] hover:border-[#433a59]'
                } ${!activeCampaign ? 'cursor-not-allowed opacity-50' : ''}`}
              >
                <input
                  id={scopeActiveId}
                  type="radio"
                  name="backup-scope"
                  value="active"
                  disabled={!activeCampaign}
                  checked={scope === 'active' && Boolean(activeCampaign)}
                  onChange={() => setScope('active')}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#f3f1f8]">
                    Somente Campanha Ativa
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#a199b5]">
                    {activeCampaign
                      ? `${activeCampaign.name} (${activeCampaign.system})`
                      : 'Nenhuma campanha selecionada'}
                  </p>
                </div>
              </label>

              <label
                htmlFor={scopeAllId}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  scope === 'all' || !activeCampaign
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                    : 'border-[#2a2438] bg-[#0b0a10] hover:border-[#433a59]'
                }`}
              >
                <input
                  id={scopeAllId}
                  type="radio"
                  name="backup-scope"
                  value="all"
                  checked={scope === 'all' || !activeCampaign}
                  onChange={() => setScope('all')}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <div>
                  <p className="text-sm font-medium text-[#f3f1f8]">
                    Todas as Campanhas
                  </p>
                  <p className="mt-0.5 text-xs text-[#a199b5]">
                    Exporta todas as campanhas, capítulos, personagens, NPCs, notas
                    e imagens vinculadas.
                  </p>
                </div>
              </label>
            </fieldset>

            {exportError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
              >
                {exportError}
              </div>
            )}

            {exportSuccess && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span>{exportSuccess}</span>
              </div>
            )}

            <div className="flex justify-end gap-2.5 border-t border-[#2a2438] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#2a2438] px-4 py-2 text-sm font-medium text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8]"
              >
                Fechar
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleExport()}
                className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Download className="h-4 w-4" />
                {isExporting ? 'Gerando JSON...' : 'Baixar Backup JSON'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor={fileInputId}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#2a2438] bg-[#0b0a10] px-4 py-6 text-center transition-colors hover:border-[var(--accent-border)]"
              >
                <FileJson
                  className="h-7 w-7"
                  style={{ color: 'var(--accent)' }}
                />
                <span className="text-sm font-medium text-[#f3f1f8]">
                  {selectedFileName ?? 'Selecionar arquivo de backup (.json)'}
                </span>
                <span className="text-xs text-[#a199b5]">
                  O arquivo é validado localmente antes de qualquer alteração no banco.
                </span>
                <input
                  id={fileInputId}
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(event) => void handleFileSelected(event)}
                  className="sr-only"
                />
              </label>
            </div>

            {importError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
              >
                {importError}
              </div>
            )}

            {importSuccess && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span>{importSuccess}</span>
              </div>
            )}

            {parsedBackup && previewCounts && (
              <div className="space-y-4 rounded-xl border border-[#2a2438] bg-[#0b0a10] p-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#f3f1f8]">
                    Backup válido encontrado
                  </p>
                  <p className="text-xs text-[#a199b5]">
                    Exportado em:{' '}
                    {new Date(parsedBackup.exportedAt).toLocaleString('pt-BR')}
                  </p>
                  <p className="pt-1 text-xs leading-relaxed text-[#c5bed9]">
                    {summarizeCounts(previewCounts)}
                  </p>
                </div>

                <fieldset className="space-y-2 border-t border-[#2a2438] pt-3">
                  <legend className="text-xs font-semibold uppercase tracking-wide text-[#a199b5]">
                    Modo de restauração
                  </legend>

                  <label
                    htmlFor={modeMergeId}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#2a2438] bg-[#14121d] p-2.5 text-xs"
                  >
                    <input
                      id={modeMergeId}
                      type="radio"
                      name="import-mode"
                      value="merge"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                      className="mt-0.5 accent-[var(--accent)]"
                    />
                    <span>
                      <strong className="text-[#f3f1f8]">
                        Mesclar / Atualizar
                      </strong>{' '}
                      <span className="text-[#a199b5]">
                        — restaura e atualiza os registros do arquivo preservando
                        outras campanhas existentes.
                      </span>
                    </span>
                  </label>

                  <label
                    htmlFor={modeReplaceId}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#2a2438] bg-[#14121d] p-2.5 text-xs"
                  >
                    <input
                      id={modeReplaceId}
                      type="radio"
                      name="import-mode"
                      value="replace"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="mt-0.5 accent-rose-500"
                    />
                    <span>
                      <strong className="text-rose-200">
                        Substituir tudo
                      </strong>{' '}
                      <span className="text-[#a199b5]">
                        — apaga todas as campanhas atuais antes de restaurar
                        (livros PDF globais são mantidos).
                      </span>
                    </span>
                  </label>
                </fieldset>

                {confirmingRestore && (
                  <div className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3 text-xs text-[#f3f1f8]">
                    Confirma a restauração no modo{' '}
                    <strong>
                      {importMode === 'replace'
                        ? 'Substituir tudo'
                        : 'Mesclar / Atualizar'}
                    </strong>
                    ? As imagens serão reconvertidas para Blobs no IndexedDB.
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#2a2438] pt-4">
              {parsedBackup ? (
                <button
                  type="button"
                  onClick={resetImportState}
                  disabled={isImporting}
                  className="text-xs font-medium text-[#a199b5] hover:text-[#f3f1f8]"
                >
                  Limpar seleção
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isImporting}
                  className="rounded-lg border border-[#2a2438] px-4 py-2 text-sm font-medium text-[#a199b5] hover:bg-[#1c1829] hover:text-[#f3f1f8]"
                >
                  Fechar
                </button>

                {parsedBackup && !confirmingRestore && (
                  <button
                    type="button"
                    onClick={() => setConfirmingRestore(true)}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Restaurar Backup
                  </button>
                )}

                {parsedBackup && confirmingRestore && (
                  <button
                    type="button"
                    disabled={isImporting}
                    onClick={() => void handleConfirmImport()}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 ${
                      importMode === 'replace' ? 'bg-rose-600' : ''
                    }`}
                    style={
                      importMode === 'merge'
                        ? { backgroundColor: 'var(--accent)' }
                        : undefined
                    }
                  >
                    {isImporting ? 'Restaurando...' : 'Confirmar Restauração'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
