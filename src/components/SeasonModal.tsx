import {
  CalendarDays,
  Check,
  Edit3,
  FolderKanban,
  Loader2,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { SeasonSummary } from '../types'

interface SeasonModalProps {
  isOpen: boolean
  activeSeason: string
  seasons: SeasonSummary[]
  isBusy: boolean
  onClose: () => void
  onSwitchSeason: (season: string) => Promise<void>
  onCreateSeason: (name: string) => Promise<{ ok: boolean; error?: string }>
  onRenameSeason: (
    oldSeason: string,
    newName: string,
  ) => Promise<{ ok: boolean; error?: string }>
  onRequestDeleteSeason: (season: SeasonSummary) => void
}

export function SeasonModal({
  isOpen,
  activeSeason,
  seasons,
  isBusy,
  onClose,
  onSwitchSeason,
  onCreateSeason,
  onRenameSeason,
  onRequestDeleteSeason,
}: SeasonModalProps) {
  const [newSeasonName, setNewSeasonName] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)

  const [editingSeason, setEditingSeason] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [isRenaming, setIsRenaming] = useState(false)

  useEffect(() => {
    if (!isOpen) {
      setNewSeasonName('')
      setCreateError(null)
      setEditingSeason(null)
      setEditDraft('')
      setEditError(null)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSeasonName.trim() || isCreating) return
    setCreateError(null)
    setIsCreating(true)
    const res = await onCreateSeason(newSeasonName)
    setIsCreating(false)
    if (!res.ok) {
      setCreateError(res.error ?? 'Loomine ebaõnnestus.')
      return
    }
    setNewSeasonName('')
    onClose()
  }

  const handleSaveRename = async (oldSeason: string) => {
    if (!editDraft.trim() || isRenaming) return
    setEditError(null)
    setIsRenaming(true)
    const res = await onRenameSeason(oldSeason, editDraft)
    setIsRenaming(false)
    if (!res.ok) {
      setEditError(res.error ?? 'Ümbernimetamine ebaõnnestus.')
      return
    }
    setEditingSeason(null)
    setEditDraft('')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="season-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-[#0b1428] border border-amber-400/25 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Päis */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-[#0e1a33]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div>
              <h2 id="season-modal-title" className="text-lg font-extrabold text-white">
                Hooajad ja üritused
              </h2>
              <p className="text-xs text-slate-400">
                Vali aktiivne punktitabel või loo uus hooaeg / eriüritus.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Sulge"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Olemasolevad hooajad / üritused */}
        <div className="p-5 overflow-y-auto space-y-3">
          {seasons.map((item) => {
            const isActive = item.season === activeSeason
            const isEditing = editingSeason === item.season

            return (
              <div
                key={item.season}
                className={`rounded-xl border transition-all ${
                  isActive
                    ? 'bg-amber-400/10 border-amber-400/50 shadow-[0_0_20px_rgba(245,197,66,0.1)]'
                    : 'bg-[#081021] border-slate-800 hover:border-slate-700'
                }`}
              >
                {isEditing ? (
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleSaveRename(item.season)
                          if (e.key === 'Escape') {
                            setEditingSeason(null)
                            setEditError(null)
                          }
                        }}
                        autoFocus
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#050b16] border border-amber-400/60 text-sm text-white font-semibold focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isRenaming}
                        onClick={() => void handleSaveRename(item.season)}
                        className="p-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 disabled:opacity-50 cursor-pointer"
                        title="Salvesta nimi"
                      >
                        {isRenaming ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSeason(null)
                          setEditError(null)
                        }}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                        title="Tühista"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {editError && (
                      <p className="text-xs font-semibold text-rose-400">{editError}</p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 p-3.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        await onSwitchSeason(item.season)
                        onClose()
                      }}
                      className="flex-1 min-w-0 text-left group cursor-pointer disabled:opacity-60"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-extrabold text-sm sm:text-base truncate ${
                            isActive
                              ? 'text-amber-300'
                              : 'text-white group-hover:text-amber-300 transition-colors'
                          }`}
                        >
                          {item.season}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-bold uppercase tracking-wider shrink-0">
                            <Check className="w-3 h-3" />
                            Aktiivne
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-400 mt-1 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="w-3.5 h-3.5 text-amber-400/80" />
                          {item.meetingsCount} võistlust
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-sky-400/80" />
                          {item.playersCount} mängijat
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSeason(item.season)
                          setEditDraft(item.season)
                          setEditError(null)
                        }}
                        className="p-2 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
                        title="Muuda nime"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={seasons.length <= 1}
                        onClick={() => {
                          onClose()
                          onRequestDeleteSeason(item)
                        }}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title={
                          seasons.length <= 1
                            ? 'Viimast hooaega/üritust ei saa kustutada'
                            : 'Kustuta hooaeg / üritus'
                        }
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Uue hooaja / ürituse lisamine */}
        <form
          onSubmit={handleCreate}
          className="p-5 bg-[#081021] border-t border-slate-800 space-y-2.5"
        >
          <label
            htmlFor="new-season-input"
            className="block text-xs font-bold uppercase tracking-wider text-slate-400"
          >
            Loo uus hooaeg või üritus
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="new-season-input"
              type="text"
              value={newSeasonName}
              onChange={(e) => {
                setNewSeasonName(e.target.value)
                if (createError) setCreateError(null)
              }}
              placeholder="Nt. 2027/2028, Kevadturniir, Suvepäevad..."
              disabled={isCreating}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#050b16] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={!newSeasonName.trim() || isCreating}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm transition-all shrink-0 cursor-pointer"
            >
              {isCreating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>Loo uus</span>
            </button>
          </div>
          {createError && (
            <p className="text-xs font-semibold text-rose-400">{createError}</p>
          )}
        </form>
      </div>
    </div>
  )
}
