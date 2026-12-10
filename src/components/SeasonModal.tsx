import {
  AlertCircle,
  CalendarDays,
  Check,
  Edit3,
  FolderKanban,
  Gamepad2,
  KeyRound,
  Loader2,
  Plus,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ScoringConfig, SeasonSummary } from '../types'
import { DEFAULT_GAME_NAME, DEFAULT_SCORING } from '../utils/scoring'
import {
  GameScoringEditor,
  type GameScoringFieldErrors,
  type ScoringDraft,
  scoringToDraft,
  validateGameAndScoringForm,
} from './GameScoringEditor'

interface SeasonModalProps {
  isOpen: boolean
  initialTab?: 'list' | 'settings' | 'create'
  activeSeason: string
  activeGameName: string
  activeScoring: ScoringConfig
  canEdit: boolean
  seasons: SeasonSummary[]
  isBusy: boolean
  onClose: () => void
  onOpenEditLogin: () => void
  onSwitchSeason: (season: string) => Promise<void>
  onCreateSeason: (
    name: string,
    gameName: string,
    scoring: ScoringConfig,
  ) => Promise<{ ok: boolean; error?: string }>
  onRenameSeason: (
    oldSeason: string,
    newName: string,
  ) => Promise<{ ok: boolean; error?: string }>
  onUpdateSeasonSettings: (
    gameName: string,
    scoring: ScoringConfig,
  ) => { ok: boolean; error?: string }
  onRequestDeleteSeason: (season: SeasonSummary) => void
}

export function SeasonModal({
  isOpen,
  initialTab = 'list',
  activeSeason,
  activeGameName,
  activeScoring,
  canEdit,
  seasons,
  isBusy,
  onClose,
  onOpenEditLogin,
  onSwitchSeason,
  onCreateSeason,
  onRenameSeason,
  onUpdateSeasonSettings,
  onRequestDeleteSeason,
}: SeasonModalProps) {
  const [tab, setTab] = useState<'list' | 'settings' | 'create'>(initialTab)

  // Aktiivse hooaja mängu ja punktisüsteemi muutmine
  const [settingsGameName, setSettingsGameName] = useState(activeGameName)
  const [settingsScoringDraft, setSettingsScoringDraft] = useState<ScoringDraft>(() =>
    scoringToDraft(activeScoring),
  )
  const [settingsFieldErrors, setSettingsFieldErrors] = useState<GameScoringFieldErrors>({})
  const [settingsError, setSettingsError] = useState<string | null>(null)

  // Uue hooaja / ürituse loomine
  const [newSeasonName, setNewSeasonName] = useState('')
  const [newGameName, setNewGameName] = useState(DEFAULT_GAME_NAME)
  const [newScoringDraft, setNewScoringDraft] = useState<ScoringDraft>(() =>
    scoringToDraft(DEFAULT_SCORING),
  )
  const [createFieldErrors, setCreateFieldErrors] = useState<GameScoringFieldErrors>({})
  const [createError, setCreateError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)

  // Ümbernimetamine
  const [editingSeason, setEditingSeason] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [isRenaming, setIsRenaming] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab)
      setSettingsGameName(activeGameName)
      setSettingsScoringDraft(scoringToDraft(activeScoring))
      setSettingsFieldErrors({})
      setSettingsError(null)
    } else {
      setNewSeasonName('')
      setNewGameName(DEFAULT_GAME_NAME)
      setNewScoringDraft(scoringToDraft(DEFAULT_SCORING))
      setCreateFieldErrors({})
      setCreateError(null)
      setEditingSeason(null)
      setEditDraft('')
      setEditError(null)
    }
  }, [isOpen, initialTab, activeGameName, activeScoring])

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault()
    const validation = validateGameAndScoringForm({
      gameName: settingsGameName,
      scoringDraft: settingsScoringDraft,
    })
    if (!validation.ok || !validation.scoring) {
      setSettingsFieldErrors(validation.fieldErrors)
      setSettingsError(validation.errorMessage)
      return
    }
    const res = onUpdateSeasonSettings(settingsGameName, validation.scoring)
    if (!res.ok) {
      setSettingsError(res.error ?? 'Seadete salvestamine ebaõnnestus.')
      return
    }
    setSettingsFieldErrors({})
    setSettingsError(null)
    onClose()
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isCreating) return
    const validation = validateGameAndScoringForm({
      requireSeasonName: true,
      seasonName: newSeasonName,
      gameName: newGameName,
      scoringDraft: newScoringDraft,
    })
    if (!validation.ok || !validation.scoring) {
      setCreateFieldErrors(validation.fieldErrors)
      setCreateError(validation.errorMessage)
      return
    }
    setCreateFieldErrors({})
    setCreateError(null)
    setIsCreating(true)
    const res = await onCreateSeason(newSeasonName, newGameName, validation.scoring)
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
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0b1428] border border-amber-400/25 shadow-2xl overflow-hidden"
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
                Hooajad, üritused ja mängud
              </h2>
              <p className="text-xs text-slate-400">
                Aktiivne: <strong className="text-amber-300">{activeSeason}</strong> ({activeGameName})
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

        {/* Vahelehed */}
        {canEdit && (
          <div className="grid grid-cols-3 gap-1 p-2 bg-[#081021] border-b border-slate-800/80">
            <button
              type="button"
              onClick={() => setTab('list')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                tab === 'list'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5 shrink-0" />
              <span>Kõik tabelid ({seasons.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                tab === 'settings'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>Mäng ja punktid</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                tab === 'create'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Loo uus</span>
            </button>
          </div>
        )}

        {/* Sisu */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* 1) Kõik hooajad ja üritused */}
          {tab === 'list' && (
            <div className="space-y-3">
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

                        {canEdit && (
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
                        )}
                      </div>
                    )}
                  </div>
                )
              })}

              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setTab('create')}
                  className="w-full py-2.5 px-4 rounded-xl border border-dashed border-amber-400/40 hover:border-amber-400/75 bg-[#081021] hover:bg-[#0d1933] text-amber-300 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Loo uus hooaeg, üritus või muu mäng</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onOpenEditLogin()
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-200 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Uue tabeli loomiseks või mängu muutmiseks sisene koodiga</span>
                </button>
              )}
            </div>
          )}

          {/* 2) Aktiivse hooaja/ürituse mäng ja punktisüsteem */}
          {canEdit && tab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#0e1a33] border border-slate-700/50 text-xs text-slate-300 space-y-1">
                <p className="font-bold text-white flex items-center gap-1.5 text-sm">
                  <Gamepad2 className="w-4 h-4 text-amber-400" />
                  <span>Tabeli „{activeSeason}“ mäng ja vaikimisi punktisüsteem</span>
                </p>
                <p className="text-slate-400">
                  Punktisummade muutmisel arvutatakse üldedetabel automaatselt ümber. Üksikule
                  üldkoosolekule saad soovi korral määrata ka eraldi mängu ja punktid.
                </p>
              </div>

              <GameScoringEditor
                gameName={settingsGameName}
                scoringDraft={settingsScoringDraft}
                fieldErrors={settingsFieldErrors}
                onChangeGameName={(v) => {
                  setSettingsGameName(v)
                  if (settingsFieldErrors.gameName) {
                    setSettingsFieldErrors((prev) => ({ ...prev, gameName: false }))
                  }
                  if (settingsError) setSettingsError(null)
                }}
                onChangeScoringDraft={(next) => {
                  setSettingsScoringDraft(next)
                  setSettingsFieldErrors((prev) => ({
                    ...prev,
                    first: false,
                    second: false,
                    third: false,
                    participated: false,
                  }))
                  if (settingsError) setSettingsError(null)
                }}
              />

              {settingsError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/12 border border-rose-500/40 text-xs font-semibold text-rose-200"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{settingsError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-sm transition-all cursor-pointer"
              >
                Salvesta mäng ja punktisüsteem
              </button>
            </form>
          )}

          {/* 3) Uue hooaja / ürituse / mängu loomine */}
          {canEdit && tab === 'create' && (
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label
                  htmlFor="new-season-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
                >
                  Hooaja või ürituse nimi
                </label>
                <input
                  id="new-season-input"
                  type="text"
                  value={newSeasonName}
                  onChange={(e) => {
                    setNewSeasonName(e.target.value)
                    if (createFieldErrors.seasonName) {
                      setCreateFieldErrors((prev) => ({ ...prev, seasonName: false }))
                    }
                    if (createError) setCreateError(null)
                  }}
                  placeholder="Nt. 2027/2028, Mälumängu sari, Suvepäevad..."
                  disabled={isCreating}
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-[#050b16] border text-sm text-white placeholder:text-slate-500 focus:outline-none ${
                    createFieldErrors.seasonName
                      ? 'border-rose-500 focus:border-rose-400 ring-1 ring-rose-500/40'
                      : 'border-slate-700/80 focus:border-amber-400'
                  }`}
                />
              </div>

              <GameScoringEditor
                gameName={newGameName}
                scoringDraft={newScoringDraft}
                fieldErrors={createFieldErrors}
                onChangeGameName={(v) => {
                  setNewGameName(v)
                  if (createFieldErrors.gameName) {
                    setCreateFieldErrors((prev) => ({ ...prev, gameName: false }))
                  }
                  if (createError) setCreateError(null)
                }}
                onChangeScoringDraft={(next) => {
                  setNewScoringDraft(next)
                  setCreateFieldErrors((prev) => ({
                    ...prev,
                    first: false,
                    second: false,
                    third: false,
                    participated: false,
                  }))
                  if (createError) setCreateError(null)
                }}
                compact
              />

              {createError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/12 border border-rose-500/40 text-xs font-semibold text-rose-200"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{createError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isCreating}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm transition-all cursor-pointer"
              >
                {isCreating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>Loo uus punktitabel</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
