import { Shield, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import {
  ACCENT_PRESETS,
  DEFAULT_ACCENT_COLOR,
  SYSTEM_SUGGESTIONS,
} from '../../constants/theme'
import {
  cleanupMediaId,
  commitImageDraft,
  db,
  deleteCampaignCascade,
} from '../../db/database'
import type { Campaign, ImageDraft } from '../../types/campaign'
import { ConfirmModal } from '../common/ConfirmModal'
import { ImagePicker } from '../common/ImagePicker'
import { Modal } from '../common/Modal'

interface CampaignModalProps {
  isOpen: boolean
  /** Quando fornecido, o modal opera em modo de edição. */
  campaign?: Campaign | null
  onClose: () => void
  onSaved: (campaignId: string) => void
  onDeleted?: (deletedCampaignId: string) => void
}

function CampaignFormContent({
  campaign,
  onClose,
  onSaved,
  onDeleted,
}: Omit<CampaignModalProps, 'isOpen'>) {
  const isEditing = Boolean(campaign)

  const [name, setName] = useState(campaign?.name ?? '')
  const [system, setSystem] = useState(campaign?.system ?? '')
  const [description, setDescription] = useState(campaign?.description ?? '')
  const [accentColor, setAccentColor] = useState(
    campaign?.accentColor ?? DEFAULT_ACCENT_COLOR,
  )
  const [imageDraft, setImageDraft] = useState<ImageDraft>({
    mediaId: campaign?.coverMediaId,
    url: campaign?.coverUrl ?? '',
    pendingFile: null,
  })
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = name.trim()
    const trimmedSystem = system.trim() || 'Sistema Genérico / Homebrew'

    if (!trimmedName) {
      setError('Informe um nome para a campanha.')
      return
    }

    if (imageDraft.url?.trim().toLowerCase().startsWith('data:')) {
      setError(
        'URLs Base64 (data:) não são permitidas. Envie o arquivo na aba Upload local.',
      )
      return
    }

    setIsSaving(true)
    setError(null)

    try {
      const resolvedImage = await commitImageDraft(
        imageDraft,
        campaign?.coverMediaId,
      )
      const now = new Date().toISOString()

      if (campaign) {
        await db.campaigns.update(campaign.id, {
          name: trimmedName,
          system: trimmedSystem,
          description: description.trim(),
          coverMediaId: resolvedImage.mediaId,
          coverUrl: resolvedImage.url,
          accentColor,
          updatedAt: now,
        })
        await cleanupMediaId(resolvedImage.staleMediaId)
        onSaved(campaign.id)
      } else {
        const newCampaign: Campaign = {
          id: crypto.randomUUID(),
          name: trimmedName,
          system: trimmedSystem,
          description: description.trim(),
          coverMediaId: resolvedImage.mediaId,
          coverUrl: resolvedImage.url,
          accentColor,
          createdAt: now,
          updatedAt: now,
        }
        await db.campaigns.add(newCampaign)
        onSaved(newCampaign.id)
      }

      onClose()
    } catch {
      setError('Não foi possível salvar a campanha no IndexedDB.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!campaign) return
    setIsDeleting(true)
    try {
      await deleteCampaignCascade(campaign.id)
      setShowDeleteConfirm(false)
      onDeleted?.(campaign.id)
      onClose()
    } catch {
      setError('Erro ao excluir a campanha do IndexedDB.')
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
            htmlFor="campaign-name"
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Nome da Campanha *
          </label>
          <input
            id="campaign-name"
            type="text"
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex.: A Maldição de Strahd"
            className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="campaign-system"
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Sistema
          </label>
          <input
            id="campaign-system"
            type="text"
            list="rpg-systems-list"
            value={system}
            onChange={(event) => setSystem(event.target.value)}
            placeholder="Ex.: D&D 5.5, Pathfinder 2e, Tormenta20..."
            className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
          <datalist id="rpg-systems-list">
            {SYSTEM_SUGGESTIONS.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="campaign-description"
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Descrição curta
          </label>
          <textarea
            id="campaign-description"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Resumo do tom, premissa ou gancho inicial da aventura..."
            className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-[#f3f1f8]">
            Cor de destaque da campanha
          </legend>
          <div className="grid grid-cols-5 gap-2">
            {ACCENT_PRESETS.map((preset) => {
              const isSelected =
                accentColor.toLowerCase() === preset.hex.toLowerCase()
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setAccentColor(preset.hex)}
                  title={`${preset.name} — ${preset.description}`}
                  aria-pressed={isSelected}
                  className={`flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 transition-colors ${
                    isSelected
                      ? 'border-[#f3f1f8]/60 bg-[#1c1829]'
                      : 'border-[#2a2438] bg-[#0b0a10] hover:border-[#433a59]'
                  }`}
                >
                  <span
                    className="h-5 w-5 rounded-full ring-2 ring-white/10"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span className="truncate text-[11px] text-[#a199b5]">
                    {preset.name.split(' ')[0]}
                  </span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <ImagePicker
          label="Imagem de capa (opcional)"
          value={imageDraft}
          onChange={setImageDraft}
          fallbackIcon={Shield}
          fallbackLabel="Sem capa definida"
          accentColor={accentColor}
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
              Excluir campanha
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
              style={{ backgroundColor: accentColor }}
            >
              {isSaving
                ? 'Salvando...'
                : isEditing
                  ? 'Salvar alterações'
                  : 'Criar Campanha'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Excluir campanha permanentemente?"
        description={`A campanha "${campaign?.name ?? ''}" e todos os seus capítulos, personagens, NPCs, rastreadores, locais, encontros e notas serão removidos. Os livros globais da biblioteca permanecerão intactos.`}
        confirmLabel="Sim, excluir tudo"
        isBusy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function CampaignModal({
  isOpen,
  campaign,
  onClose,
  onSaved,
  onDeleted,
}: CampaignModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      title={campaign ? 'Editar Campanha' : 'Nova Campanha'}
      subtitle="Todos os dados ficam salvos localmente no IndexedDB deste navegador."
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      {isOpen && (
        <CampaignFormContent
          key={campaign?.id ?? 'new'}
          campaign={campaign}
          onClose={onClose}
          onSaved={onSaved}
          onDeleted={onDeleted}
        />
      )}
    </Modal>
  )
}
