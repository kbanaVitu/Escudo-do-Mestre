import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Plus, Trash2, Users } from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { NPC_CATEGORY_META } from '../../constants/labels'
import { cleanupMediaId, commitImageDraft, db } from '../../db/database'
import type { ImageDraft, Npc, NpcCategory } from '../../types/campaign'
import { ConfirmModal } from '../common/ConfirmModal'
import { GradientFallback } from '../common/GradientFallback'
import { ImagePicker } from '../common/ImagePicker'
import { MediaImage } from '../common/MediaImage'
import { Modal } from '../common/Modal'

interface NpcsViewProps {
  campaignId: string
  onBack: () => void
}

function resolveNpcCategory(npc: Npc): NpcCategory {
  if (npc.category) return npc.category
  if (npc.disposition === 'aliado') return 'aliado'
  if (npc.disposition === 'hostil') return 'vilao'
  if (npc.disposition === 'neutro') return 'neutro'
  return 'outro'
}

interface NpcFormProps {
  campaignId: string
  npc?: Npc | null
  onClose: () => void
}

function NpcForm({ campaignId, npc, onClose }: NpcFormProps) {
  const isEditing = Boolean(npc)
  const formId = useId()

  const [name, setName] = useState(npc?.name ?? '')
  const [role, setRole] = useState(npc?.role ?? '')
  const [category, setCategory] = useState<NpcCategory>(
    npc ? resolveNpcCategory(npc) : 'neutro',
  )
  const [faction, setFaction] = useState(npc?.faction ?? '')
  const [description, setDescription] = useState(npc?.description ?? '')
  const [motivation, setMotivation] = useState(npc?.motivation ?? '')
  const [mannerisms, setMannerisms] = useState(npc?.mannerisms ?? '')
  const [relationship, setRelationship] = useState(npc?.relationship ?? '')
  const [secrets, setSecrets] = useState(npc?.secrets ?? '')
  const [imageDraft, setImageDraft] = useState<ImageDraft>({
    mediaId: npc?.avatarMediaId,
    url: npc?.avatarUrl ?? '',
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
      setError('Informe o nome do NPC ou vilão.')
      return
    }

    if (imageDraft.url?.trim().toLowerCase().startsWith('data:')) {
      setError('URLs Base64 (data:) não são permitidas. Use a aba Upload local.')
      return
    }

    setIsSaving(true)
    setError(null)

    try {
      const resolvedImage = await commitImageDraft(imageDraft, npc?.avatarMediaId)
      const now = new Date().toISOString()

      const payload = {
        name: trimmedName,
        role: role.trim() || 'Figura local',
        category,
        faction: faction.trim() || undefined,
        description: description.trim(),
        motivation: motivation.trim() || undefined,
        mannerisms: mannerisms.trim() || undefined,
        relationship: relationship.trim() || undefined,
        secrets: secrets.trim() || undefined,
        avatarMediaId: resolvedImage.mediaId,
        avatarUrl: resolvedImage.url,
        updatedAt: now,
      }

      if (npc) {
        await db.npcs.update(npc.id, payload)
        await cleanupMediaId(resolvedImage.staleMediaId)
      } else {
        await db.npcs.add({
          id: crypto.randomUUID(),
          campaignId,
          ...payload,
          createdAt: now,
        })
      }

      onClose()
    } catch {
      setError('Não foi possível salvar o NPC no IndexedDB.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!npc) return
    setIsDeleting(true)
    try {
      await db.npcs.delete(npc.id)
      await cleanupMediaId(npc.avatarMediaId)
      setShowDeleteConfirm(false)
      onClose()
    } catch {
      setError('Erro ao excluir NPC.')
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

        <div className="grid gap-5 md:grid-cols-[200px_1fr]">
          <ImagePicker
            label="Foto / Retrato"
            value={imageDraft}
            onChange={setImageDraft}
            fallbackIcon={Users}
            fallbackLabel="Sem retrato"
            aspectClass="h-48"
          />

          <div className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor={`${formId}-name`}
                  className="text-xs font-medium text-[#c5bed9]"
                >
                  Nome *
                </label>
                <input
                  id={`${formId}-name`}
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex.: Lorde Cassian"
                  className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`${formId}-role`}
                  className="text-xs font-medium text-[#c5bed9]"
                >
                  Papel / Ocupação
                </label>
                <input
                  id={`${formId}-role`}
                  type="text"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  placeholder="Ex.: Conselheiro Real, Taverneira..."
                  className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor={`${formId}-category`}
                  className="text-xs font-medium text-[#c5bed9]"
                >
                  Categoria
                </label>
                <select
                  id={`${formId}-category`}
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value as NpcCategory)
                  }
                  className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                >
                  {(Object.keys(NPC_CATEGORY_META) as NpcCategory[]).map((key) => (
                    <option key={key} value={key}>
                      {NPC_CATEGORY_META[key].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`${formId}-faction`}
                  className="text-xs font-medium text-[#c5bed9]"
                >
                  Facção / Grupo (opcional)
                </label>
                <input
                  id={`${formId}-faction`}
                  type="text"
                  value={faction}
                  onChange={(event) => setFaction(event.target.value)}
                  placeholder="Ex.: Ordem do Corvo"
                  className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`${formId}-description`}
                className="text-xs font-medium text-[#c5bed9]"
              >
                Descrição geral
              </label>
              <textarea
                id={`${formId}-description`}
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Aparência marcante, primeira impressão e papel na trama..."
                className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={`${formId}-motivation`}
              className="text-xs font-medium text-[#c5bed9]"
            >
              Motivação
            </label>
            <textarea
              id={`${formId}-motivation`}
              rows={3}
              value={motivation}
              onChange={(event) => setMotivation(event.target.value)}
              placeholder="O que deseja, teme ou protege acima de tudo..."
              className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${formId}-mannerisms`}
              className="text-xs font-medium text-[#c5bed9]"
            >
              Trejeitos / Voz
            </label>
            <textarea
              id={`${formId}-mannerisms`}
              rows={3}
              value={mannerisms}
              onChange={(event) => setMannerisms(event.target.value)}
              placeholder="Sotaque, bordões, postura, tiques ao falar..."
              className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${formId}-relationship`}
              className="text-xs font-medium text-[#c5bed9]"
            >
              Relação com o grupo
            </label>
            <textarea
              id={`${formId}-relationship`}
              rows={3}
              value={relationship}
              onChange={(event) => setRelationship(event.target.value)}
              placeholder="Dívidas, alianças, desconfiança ou histórico com os PJs..."
              className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${formId}-secrets`}
              className="text-xs font-medium text-[#c5bed9]"
            >
              Segredos ocultos (Mestre)
            </label>
            <textarea
              id={`${formId}-secrets`}
              rows={3}
              value={secrets}
              onChange={(event) => setSecrets(event.target.value)}
              placeholder="O que o grupo ainda não descobriu..."
              className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>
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
              Excluir NPC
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
              {isSaving ? 'Salvando...' : isEditing ? 'Salvar NPC' : 'Adicionar NPC'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Excluir NPC?"
        description={`"${npc?.name ?? ''}" será removido permanentemente desta campanha.`}
        confirmLabel="Excluir NPC"
        isBusy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function NpcsView({ campaignId, onBack }: NpcsViewProps) {
  const [filter, setFilter] = useState<'all' | NpcCategory>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Npc | null>(null)

  const npcs = useLiveQuery(
    () =>
      db.npcs
        .where('campaignId')
        .equals(campaignId)
        .sortBy('name'),
    [campaignId],
    [],
  )

  const filteredNpcs =
    filter === 'all'
      ? npcs
      : npcs.filter((npc) => resolveNpcCategory(npc) === filter)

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
            NPCs & Vilões
          </h2>
          <p className="text-sm text-[#a199b5]">
            Catálogo de aliados, antagonistas, figuras neutras e seus segredos.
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
          Novo NPC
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
          Todos ({npcs.length})
        </button>
        {(Object.keys(NPC_CATEGORY_META) as NpcCategory[]).map((key) => {
          const count = npcs.filter((n) => resolveNpcCategory(n) === key).length
          const isActive = filter === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                isActive
                  ? NPC_CATEGORY_META[key].className
                  : 'border-[#2a2438] bg-[#14121d] text-[#a199b5] hover:text-[#f3f1f8]'
              }`}
            >
              {NPC_CATEGORY_META[key].label} ({count})
            </button>
          )
        })}
      </div>

      {filteredNpcs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-16 text-center">
          <Users className="mb-3 h-9 w-9 text-[#6f6785]" />
          <p className="text-sm font-medium text-[#f3f1f8]">
            {npcs.length === 0
              ? 'Nenhum NPC cadastrado nesta campanha'
              : 'Nenhum NPC encontrado nessa categoria'}
          </p>
          <p className="mt-1 text-xs text-[#a199b5]">
            Registre aliados, vilões e contatos importantes com motivação e voz.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNpcs.map((npc) => {
            const cat = resolveNpcCategory(npc)
            const catMeta = NPC_CATEGORY_META[cat]
            return (
              <button
                key={npc.id}
                type="button"
                onClick={() => {
                  setEditing(npc)
                  setModalOpen(true)
                }}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d] text-left transition-all hover:border-[var(--accent-border)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <div className="relative h-48 w-full overflow-hidden border-b border-[#2a2438] bg-[#0b0a10]">
                  <MediaImage
                    mediaId={npc.avatarMediaId}
                    fallbackUrl={npc.avatarUrl}
                    alt={`Retrato de ${npc.name}`}
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    fallback={
                      <GradientFallback
                        icon={Users}
                        label="Sem retrato"
                        iconClassName="h-11 w-11"
                      />
                    }
                  />
                  <span
                    className={`absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm ${catMeta.className}`}
                  >
                    {catMeta.label}
                  </span>
                </div>

                <div className="space-y-2 p-5">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#f3f1f8]">
                      {npc.name}
                    </h3>
                    <p className="text-xs text-[#a199b5]">
                      {npc.role}
                      {npc.faction ? ` · ${npc.faction}` : ''}
                    </p>
                  </div>
                  {(npc.description || npc.motivation) && (
                    <p className="line-clamp-2 text-sm text-[#c5bed9]">
                      {npc.motivation || npc.description}
                    </p>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title={editing ? editing.name : 'Novo NPC / Vilão'}
        subtitle="Salvo exclusivamente na campanha ativa."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        {modalOpen && (
          <NpcForm
            key={editing?.id ?? 'new-npc'}
            campaignId={campaignId}
            npc={editing}
            onClose={() => setModalOpen(false)}
          />
        )}
      </Modal>
    </div>
  )
}
