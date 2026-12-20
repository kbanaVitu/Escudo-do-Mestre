import { useLiveQuery } from 'dexie-react-hooks'
import { MapPin, Maximize2, Pencil, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { cleanupMediaId, commitImageDraft, db } from '../../db/database'
import type { ImageDraft, Location } from '../../types/campaign'
import { ConfirmModal } from '../common/ConfirmModal'
import { GradientFallback } from '../common/GradientFallback'
import { ImagePicker } from '../common/ImagePicker'
import { MapLightboxModal } from '../common/MapLightboxModal'
import { MediaImage } from '../common/MediaImage'
import { Modal } from '../common/Modal'

interface LocationsTabProps {
  campaignId: string
  chapterId: string
}

interface LocationFormProps {
  campaignId: string
  chapterId: string
  location?: Location | null
  onClose: () => void
  onSaved: () => void
}

function LocationForm({
  campaignId,
  chapterId,
  location,
  onClose,
  onSaved,
}: LocationFormProps) {
  const isEditing = Boolean(location)
  const formId = useId()

  const [name, setName] = useState(location?.name ?? '')
  const [region, setRegion] = useState(location?.region ?? '')
  const [description, setDescription] = useState(location?.description ?? '')
  const [notes, setNotes] = useState(location?.notes ?? '')
  const [imageDraft, setImageDraft] = useState<ImageDraft>({
    mediaId: location?.mapMediaId,
    url: location?.mapUrl ?? '',
    pendingFile: null,
  })
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Informe o nome do local ou mapa.')
      return
    }

    if (imageDraft.url?.trim().toLowerCase().startsWith('data:')) {
      setError('URLs Base64 (data:) não são permitidas. Use a aba Upload local.')
      return
    }

    setIsSaving(true)
    setError(null)

    try {
      const resolvedImage = await commitImageDraft(
        imageDraft,
        location?.mapMediaId,
      )
      const now = new Date().toISOString()

      const payload = {
        name: trimmedName,
        region: region.trim() || undefined,
        description: description.trim(),
        notes: notes.trim() || undefined,
        mapMediaId: resolvedImage.mediaId,
        mapUrl: resolvedImage.url,
        updatedAt: now,
      }

      if (location) {
        await db.locations.update(location.id, payload)
        await cleanupMediaId(resolvedImage.staleMediaId)
      } else {
        await db.locations.add({
          id: crypto.randomUUID(),
          campaignId,
          chapterId,
          ...payload,
          createdAt: now,
        })
      }

      onSaved()
      onClose()
    } catch {
      setError('Não foi possível salvar o local/mapa no IndexedDB.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!location) return
    setIsDeleting(true)
    try {
      await db.locations.delete(location.id)
      await cleanupMediaId(location.mapMediaId)
      setShowDeleteConfirm(false)
      onClose()
    } catch {
      setError('Erro ao excluir o local.')
      setShowDeleteConfirm(false)
    } finally {
      setIsDeleting(false)
    }
  }

  const nameId = `${formId}-name`
  const regionId = `${formId}-region`
  const descId = `${formId}-desc`
  const notesId = `${formId}-notes`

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

        <ImagePicker
          label="Imagem / Mapa (salvo como Blob no IndexedDB)"
          value={imageDraft}
          onChange={setImageDraft}
          fallbackIcon={MapPin}
          fallbackLabel="Sem imagem ou mapa"
          aspectClass="h-48"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={nameId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Título / Nome do Local *
            </label>
            <input
              id={nameId}
              type="text"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Cripta dos Ecos"
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={regionId}
              className="block text-sm font-medium text-[#f3f1f8]"
            >
              Sub-região / Andar (opcional)
            </label>
            <input
              id={regionId}
              type="text"
              value={region}
              onChange={(event) => setRegion(event.target.value)}
              placeholder="Ex.: Subsolo, Ala Leste..."
              className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={descId}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Descrição rápida
          </label>
          <textarea
            id={descId}
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Ambiente, iluminação, sons e cheiros do lugar..."
            className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={notesId}
            className="block text-sm font-medium text-[#f3f1f8]"
          >
            Anotações rápidas do mestre
          </label>
          <textarea
            id={notesId}
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Armadilhas, portas secretas, pontos de interesse no mapa..."
            className="w-full resize-y rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3.5 py-2.5 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2a2438] pt-4">
          {isEditing ? (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isSaving || isDeleting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-4 w-4" />
              Excluir local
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
              {isSaving ? 'Salvando...' : isEditing ? 'Salvar local' : 'Adicionar local'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Excluir local / mapa?"
        description={`"${location?.name ?? ''}" e a imagem exclusiva vinculada a ele serão removidos.`}
        confirmLabel="Excluir local"
        isBusy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function LocationsTab({ campaignId, chapterId }: LocationsTabProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Location | null>(null)
  const [lightboxLocation, setLightboxLocation] = useState<Location | null>(null)
  const [savedNotice, setSavedNotice] = useState(false)

  const locations = useLiveQuery(
    () =>
      db.locations
        .where('chapterId')
        .equals(chapterId)
        .sortBy('name'),
    [chapterId],
    [],
  )

  function showSaved() {
    setSavedNotice(true)
    window.setTimeout(() => setSavedNotice(false), 1800)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#f3f1f8]">
              Locais e Mapas
            </h3>
            <p className="text-xs text-[#a199b5]">
              Clique na imagem de qualquer mapa para abrir em tela cheia com zoom.
            </p>
          </div>
          {savedNotice && (
            <span
              role="status"
              className="rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300"
            >
              Salvo
            </span>
          )}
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
          Novo Local / Mapa
        </button>
      </div>

      {locations.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-14 text-center">
          <MapPin className="mb-3 h-8 w-8 text-[#6f6785]" />
          <p className="text-sm font-medium text-[#f3f1f8]">
            Nenhum local ou mapa adicionado ainda
          </p>
          <p className="mt-1 text-xs text-[#a199b5]">
            Envie mapas de batalha, plantas ou ilustrações com visualização em zoom.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {locations.map((location) => {
            const hasImage = Boolean(location.mapMediaId || location.mapUrl)
            return (
              <article
                key={location.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d] transition-colors hover:border-[var(--accent-border)]"
              >
                <div className="relative h-52 w-full overflow-hidden border-b border-[#2a2438] bg-[#0b0a10]">
                  {hasImage ? (
                    <button
                      type="button"
                      onClick={() => setLightboxLocation(location)}
                      aria-label={`Ampliar mapa ${location.name}`}
                      className="relative h-full w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <MediaImage
                        mediaId={location.mapMediaId}
                        fallbackUrl={location.mapUrl}
                        alt={`Mapa de ${location.name}`}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0b0a10]/85 px-2.5 py-1 text-[11px] font-medium text-[#f3f1f8] backdrop-blur-sm">
                        <Maximize2 className="h-3 w-3" />
                        Zoom
                      </span>
                    </button>
                  ) : (
                    <GradientFallback
                      icon={MapPin}
                      label="Sem mapa"
                      iconClassName="h-10 w-10"
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setEditing(location)
                      setModalOpen(true)
                    }}
                    aria-label={`Editar ${location.name}`}
                    className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2a2438] bg-[#0b0a10]/85 text-[#c5bed9] backdrop-blur-sm hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditing(location)
                    setModalOpen(true)
                  }}
                  className="flex flex-1 flex-col gap-2 p-5 text-left focus:outline-none"
                >
                  <div>
                    <h4 className="font-display text-lg font-semibold text-[#f3f1f8]">
                      {location.name}
                    </h4>
                    {location.region && (
                      <p className="text-xs text-[var(--accent)]">
                        {location.region}
                      </p>
                    )}
                  </div>
                  <p className="line-clamp-3 text-sm text-[#a199b5]">
                    {location.notes || location.description || 'Sem anotações rápidas.'}
                  </p>
                </button>
              </article>
            )
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title={editing ? editing.name : 'Novo Local / Mapa'}
        subtitle="Imagens locais são salvas como Blob no IndexedDB."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-xl"
      >
        {modalOpen && (
          <LocationForm
            key={editing?.id ?? 'new-location'}
            campaignId={campaignId}
            chapterId={chapterId}
            location={editing}
            onClose={() => setModalOpen(false)}
            onSaved={showSaved}
          />
        )}
      </Modal>

      <MapLightboxModal
        isOpen={Boolean(lightboxLocation)}
        title={lightboxLocation?.name ?? ''}
        subtitle={lightboxLocation?.region}
        mediaId={lightboxLocation?.mapMediaId}
        fallbackUrl={lightboxLocation?.mapUrl}
        onClose={() => setLightboxLocation(null)}
      />
    </div>
  )
}
