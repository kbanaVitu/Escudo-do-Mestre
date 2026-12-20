import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowLeft,
  ExternalLink,
  Plus,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { cleanupMediaId, commitImageDraft, db } from '../../db/database'
import type {
  ImageDraft,
  PlayerCharacter,
  QuickStat,
} from '../../types/campaign'
import { ConfirmModal } from '../common/ConfirmModal'
import { GradientFallback } from '../common/GradientFallback'
import { ImagePicker } from '../common/ImagePicker'
import { MediaImage } from '../common/MediaImage'
import { Modal } from '../common/Modal'

interface CharactersViewProps {
  campaignId: string
  onBack: () => void
}

function defaultQuickStats(): QuickStat[] {
  return [
    { id: crypto.randomUUID(), label: 'CA', value: '' },
    { id: crypto.randomUUID(), label: 'PV', value: '' },
    { id: crypto.randomUUID(), label: 'Percepção Passiva', value: '' },
  ]
}

interface CharacterFormProps {
  campaignId: string
  character?: PlayerCharacter | null
  onClose: () => void
}

function CharacterForm({ campaignId, character, onClose }: CharacterFormProps) {
  const isEditing = Boolean(character)
  const formId = useId()

  const [name, setName] = useState(character?.name ?? '')
  const [playerName, setPlayerName] = useState(character?.playerName ?? '')
  const [ancestry, setAncestry] = useState(character?.ancestry ?? '')
  const [className, setClassName] = useState(character?.className ?? '')
  const [level, setLevel] = useState(
    character?.level !== undefined ? String(character.level) : '',
  )
  const [sheetUrl, setSheetUrl] = useState(character?.sheetUrl ?? '')
  const [summary, setSummary] = useState(character?.summary ?? '')
  const [lore, setLore] = useState(character?.lore ?? '')
  const [dmPlans, setDmPlans] = useState(character?.dmPlans ?? '')
  const [extraBlockTitle, setExtraBlockTitle] = useState(
    character?.extraBlockTitle ?? '',
  )
  const [extraBlockContent, setExtraBlockContent] = useState(
    character?.extraBlockContent ?? '',
  )
  const [quickStats, setQuickStats] = useState<QuickStat[]>(() =>
    character?.quickStats && character.quickStats.length > 0
      ? character.quickStats.map((stat) => ({ ...stat }))
      : defaultQuickStats(),
  )
  const [imageDraft, setImageDraft] = useState<ImageDraft>({
    mediaId: character?.avatarMediaId,
    url: character?.avatarUrl ?? '',
    pendingFile: null,
  })
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  function updateStat(id: string, field: 'label' | 'value', nextValue: string) {
    setQuickStats((prev) =>
      prev.map((stat) =>
        stat.id === id ? { ...stat, [field]: nextValue } : stat,
      ),
    )
  }

  function addStat() {
    setQuickStats((prev) => [
      ...prev,
      { id: crypto.randomUUID(), label: '', value: '' },
    ])
  }

  function removeStat(id: string) {
    setQuickStats((prev) => prev.filter((stat) => stat.id !== id))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Informe o nome do personagem.')
      return
    }

    if (imageDraft.url?.trim().toLowerCase().startsWith('data:')) {
      setError('URLs Base64 (data:) não são permitidas. Use a aba Upload local.')
      return
    }

    const parsedLevel = level.trim() ? Number(level) : undefined
    const cleanedStats = quickStats
      .map((stat) => ({
        ...stat,
        label: stat.label.trim(),
        value: stat.value.trim(),
      }))
      .filter((stat) => stat.label || stat.value)

    setIsSaving(true)
    setError(null)

    try {
      const resolvedImage = await commitImageDraft(
        imageDraft,
        character?.avatarMediaId,
      )
      const now = new Date().toISOString()

      const payload = {
        name: trimmedName,
        playerName: playerName.trim() || undefined,
        ancestry: ancestry.trim() || undefined,
        className: className.trim() || undefined,
        level:
          parsedLevel !== undefined && Number.isFinite(parsedLevel)
            ? parsedLevel
            : undefined,
        summary: summary.trim(),
        avatarMediaId: resolvedImage.mediaId,
        avatarUrl: resolvedImage.url,
        quickStats: cleanedStats,
        sheetUrl: sheetUrl.trim() || undefined,
        lore: lore.trim() || undefined,
        dmPlans: dmPlans.trim() || undefined,
        extraBlockTitle: extraBlockTitle.trim() || undefined,
        extraBlockContent: extraBlockContent.trim() || undefined,
        updatedAt: now,
      }

      if (character) {
        await db.characters.update(character.id, payload)
        await cleanupMediaId(resolvedImage.staleMediaId)
      } else {
        await db.characters.add({
          id: crypto.randomUUID(),
          campaignId,
          ...payload,
          createdAt: now,
        })
      }

      onClose()
    } catch {
      setError('Não foi possível salvar o personagem no IndexedDB.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!character) return
    setIsDeleting(true)
    try {
      await db.characters.delete(character.id)
      await cleanupMediaId(character.avatarMediaId)
      setShowDeleteConfirm(false)
      onClose()
    } catch {
      setError('Erro ao excluir personagem.')
      setShowDeleteConfirm(false)
    } finally {
      setIsDeleting(false)
    }
  }

  const trimmedSheetUrl = sheetUrl.trim()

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
            fallbackIcon={UserRound}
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
                  Nome do PJ *
                </label>
                <input
                  id={`${formId}-name`}
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex.: Kaelen Valen"
                  className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`${formId}-player`}
                  className="text-xs font-medium text-[#c5bed9]"
                >
                  Jogador(a)
                </label>
                <input
                  id={`${formId}-player`}
                  type="text"
                  value={playerName}
                  onChange={(event) => setPlayerName(event.target.value)}
                  placeholder="Ex.: Mariana"
                  className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label
                  htmlFor={`${formId}-ancestry`}
                  className="text-xs font-medium text-[#c5bed9]"
                >
                  Espécie / Origem
                </label>
                <input
                  id={`${formId}-ancestry`}
                  type="text"
                  value={ancestry}
                  onChange={(event) => setAncestry(event.target.value)}
                  placeholder="Ex.: Elfo"
                  className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`${formId}-class`}
                  className="text-xs font-medium text-[#c5bed9]"
                >
                  Classe / Arquétipo
                </label>
                <input
                  id={`${formId}-class`}
                  type="text"
                  value={className}
                  onChange={(event) => setClassName(event.target.value)}
                  placeholder="Ex.: Paladino"
                  className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`${formId}-level`}
                  className="text-xs font-medium text-[#c5bed9]"
                >
                  Nível
                </label>
                <input
                  id={`${formId}-level`}
                  type="number"
                  min={0}
                  value={level}
                  onChange={(event) => setLevel(event.target.value)}
                  placeholder="Ex.: 5"
                  className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`${formId}-summary`}
                className="text-xs font-medium text-[#c5bed9]"
              >
                Resumo rápido (exibido no card)
              </label>
              <input
                id={`${formId}-summary`}
                type="text"
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                placeholder="Uma frase sobre o papel ou conceito do personagem..."
                className="w-full rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`${formId}-sheet-url`}
                className="text-xs font-medium text-[#c5bed9]"
              >
                Link externo da ficha / PDF
              </label>
              <div className="flex gap-2">
                <input
                  id={`${formId}-sheet-url`}
                  type="url"
                  value={sheetUrl}
                  onChange={(event) => setSheetUrl(event.target.value)}
                  placeholder="https://..."
                  className="min-w-0 flex-1 rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
                {trimmedSheetUrl && (
                  <a
                    href={trimmedSheetUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2a2438] bg-[#1c1829] px-3 py-2 text-xs font-medium text-[#f3f1f8] hover:border-[var(--accent-border)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Abrir
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Atributos rápidos livres */}
        <div className="space-y-2.5 rounded-xl border border-[#2a2438] bg-[#0b0a10] p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#f3f1f8]">
                Atributos rápidos
              </h3>
              <p className="text-xs text-[#a199b5]">
                CA, PV, Percepção Passiva ou qualquer campo livre do sistema.
              </p>
            </div>
            <button
              type="button"
              onClick={addStat}
              className="inline-flex items-center gap-1 rounded-lg border border-[#2a2438] bg-[#14121d] px-2.5 py-1.5 text-xs font-medium text-[#c5bed9] hover:border-[var(--accent-border)] hover:text-[#f3f1f8]"
            >
              <Plus className="h-3.5 w-3.5" />
              Campo
            </button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {quickStats.map((stat) => (
              <div
                key={stat.id}
                className="flex items-center gap-1.5 rounded-lg border border-[#2a2438] bg-[#14121d] p-2"
              >
                <label htmlFor={`${formId}-stat-label-${stat.id}`} className="sr-only">
                  Nome do atributo
                </label>
                <input
                  id={`${formId}-stat-label-${stat.id}`}
                  type="text"
                  value={stat.label}
                  onChange={(event) =>
                    updateStat(stat.id, 'label', event.target.value)
                  }
                  placeholder="Rótulo"
                  className="min-w-0 flex-1 bg-transparent text-xs font-medium text-[#a199b5] placeholder:text-[#6f6785] focus:outline-none"
                />
                <label htmlFor={`${formId}-stat-value-${stat.id}`} className="sr-only">
                  Valor de {stat.label || 'atributo'}
                </label>
                <input
                  id={`${formId}-stat-value-${stat.id}`}
                  type="text"
                  value={stat.value}
                  onChange={(event) =>
                    updateStat(stat.id, 'value', event.target.value)
                  }
                  placeholder="Valor"
                  className="w-16 rounded border border-[#2a2438] bg-[#0b0a10] px-2 py-1 text-center text-xs font-semibold text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeStat(stat.id)}
                  aria-label="Remover atributo"
                  className="rounded p-1 text-[#6f6785] hover:bg-rose-500/10 hover:text-rose-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={`${formId}-lore`}
              className="text-xs font-medium text-[#c5bed9]"
            >
              Lore / Histórico
            </label>
            <textarea
              id={`${formId}-lore`}
              rows={4}
              value={lore}
              onChange={(event) => setLore(event.target.value)}
              placeholder="Origem, vínculos, traumas e objetivos públicos..."
              className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${formId}-dm-plans`}
              className="text-xs font-medium text-[#c5bed9]"
            >
              Planos do Mestre (oculto dos jogadores)
            </label>
            <textarea
              id={`${formId}-dm-plans`}
              rows={4}
              value={dmPlans}
              onChange={(event) => setDmPlans(event.target.value)}
              placeholder="Ganchos futuros, reviravoltas, inimigos ligados ao passado..."
              className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#0b0a10] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>
        </div>

        {/* Bloco extra personalizável */}
        <div className="space-y-2.5 rounded-xl border border-[#2a2438] bg-[#0b0a10] p-4">
          <div className="space-y-1">
            <label
              htmlFor={`${formId}-extra-title`}
              className="text-xs font-medium text-[#c5bed9]"
            >
              Título do bloco extra personalizável
            </label>
            <input
              id={`${formId}-extra-title`}
              type="text"
              value={extraBlockTitle}
              onChange={(event) => setExtraBlockTitle(event.target.value)}
              placeholder="Ex.: Bastião, Base, Itens Especiais, Maldições..."
              className="w-full rounded-lg border border-[#2a2438] bg-[#14121d] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>
          <label htmlFor={`${formId}-extra-content`} className="sr-only">
            Conteúdo do bloco extra personalizável
          </label>
          <textarea
            id={`${formId}-extra-content`}
            rows={3}
            value={extraBlockContent}
            onChange={(event) => setExtraBlockContent(event.target.value)}
            placeholder="Anotações livres deste bloco..."
            className="w-full resize-none rounded-lg border border-[#2a2438] bg-[#14121d] px-3 py-2 text-sm text-[#f3f1f8] placeholder:text-[#6f6785] focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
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
              Excluir PJ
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
              {isSaving
                ? 'Salvando...'
                : isEditing
                  ? 'Salvar personagem'
                  : 'Adicionar PJ'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Excluir personagem?"
        description={`O personagem "${character?.name ?? ''}" será removido permanentemente desta campanha.`}
        confirmLabel="Excluir PJ"
        isBusy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}

export function CharactersView({ campaignId, onBack }: CharactersViewProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<PlayerCharacter | null>(null)

  const characters = useLiveQuery(
    () =>
      db.characters
        .where('campaignId')
        .equals(campaignId)
        .sortBy('name'),
    [campaignId],
    [],
  )

  function openCreate() {
    setEditing(null)
    setModalOpen(true)
  }

  function openEdit(character: PlayerCharacter) {
    setEditing(character)
    setModalOpen(true)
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
            Personagens (PJs)
          </h2>
          <p className="text-sm text-[#a199b5]">
            Acompanhe fichas rápidas, lore, atributos, links e planos do mestre.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Plus className="h-4 w-4" />
          Novo PJ
        </button>
      </div>

      {characters.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2438] bg-[#14121d] px-6 py-16 text-center">
          <UserRound className="mb-3 h-9 w-9 text-[#6f6785]" />
          <p className="text-sm font-medium text-[#f3f1f8]">
            Nenhum personagem cadastrado nesta campanha
          </p>
          <p className="mt-1 text-xs text-[#a199b5]">
            Adicione os heróis do grupo com retrato, atributos rápidos e ganchos.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus className="h-4 w-4" />
            Adicionar primeiro PJ
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {characters.map((character) => {
            const filledStats =
              character.quickStats?.filter((s) => s.label && s.value) ?? []
            return (
              <button
                key={character.id}
                type="button"
                onClick={() => openEdit(character)}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#2a2438] bg-[#14121d] text-left transition-all hover:border-[var(--accent-border)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <div className="relative h-52 w-full overflow-hidden border-b border-[#2a2438] bg-[#0b0a10]">
                  <MediaImage
                    mediaId={character.avatarMediaId}
                    fallbackUrl={character.avatarUrl}
                    alt={`Retrato de ${character.name}`}
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    fallback={
                      <GradientFallback
                        icon={UserRound}
                        label={character.playerName || 'Personagem'}
                        iconClassName="h-12 w-12"
                      />
                    }
                  />
                  {character.level !== undefined && (
                    <span className="absolute right-3 top-3 rounded-full border border-[var(--accent-border)] bg-[#0b0a10]/85 px-2.5 py-0.5 text-xs font-semibold text-[var(--accent)] backdrop-blur-sm">
                      Nível {character.level}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-semibold text-[#f3f1f8]">
                      {character.name}
                    </h3>
                    <p className="text-xs text-[#a199b5]">
                      {[character.ancestry, character.className]
                        .filter(Boolean)
                        .join(' · ') || 'Classe/origem não definida'}
                      {character.playerName ? ` • Jogador: ${character.playerName}` : ''}
                    </p>
                    {character.summary && (
                      <p className="line-clamp-2 pt-1 text-sm text-[#c5bed9]">
                        {character.summary}
                      </p>
                    )}
                  </div>

                  {filledStats.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-[#2a2438] pt-3">
                      {filledStats.slice(0, 4).map((stat) => (
                        <span
                          key={stat.id}
                          className="rounded-md border border-[#2a2438] bg-[#0b0a10] px-2 py-1 text-[11px] text-[#c5bed9]"
                        >
                          <span className="text-[#a199b5]">{stat.label}:</span>{' '}
                          <strong className="text-[#f3f1f8]">{stat.value}</strong>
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
        title={editing ? editing.name : 'Novo Personagem (PJ)'}
        subtitle="Salvo exclusivamente na campanha ativa."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        {modalOpen && (
          <CharacterForm
            key={editing?.id ?? 'new-pj'}
            campaignId={campaignId}
            character={editing}
            onClose={() => setModalOpen(false)}
          />
        )}
      </Modal>
    </div>
  )
}
