import {
  ArrowLeft,
  CalendarDays,
  Check,
  Edit3,
  Gamepad2,
  KeyRound,
  ListPlus,
  Plus,
  SlidersHorizontal,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  GameScoringEditor,
  type GameScoringFieldErrors,
  type ScoringDraft,
  scoringToDraft,
  validateGameAndScoringForm,
} from '../components/GameScoringEditor'
import { PlacementBadge } from '../components/PlacementBadge'
import type { Meeting, Placement, Player, ScoringConfig } from '../types'
import {
  compareEstonianBySurname,
  formatEstonianDate,
  getMeetingScoring,
  getPlacementOptions,
  getPointsForPlacement,
  isSameScoring,
  PLACEMENT_ORDER,
} from '../utils/scoring'

interface MeetingDetailViewProps {
  meeting: Meeting
  seasonGameName: string
  seasonScoring: ScoringConfig
  canEdit: boolean
  players: Player[]
  onBack: () => void
  onOpenEditLogin: () => void
  onUpdateMeeting: (
    meetingId: string,
    name: string,
    date: string,
    customGameName?: string,
    customScoring?: ScoringConfig,
  ) => { ok: boolean; error?: string }
  onRequestDeleteMeeting: (meeting: Meeting) => void
  onAddResult: (meetingId: string, playerId: string, placement: Placement) => { ok: boolean; error?: string }
  onAddNewPlayerAndResult: (
    meetingId: string,
    playerName: string,
    placement: Placement,
  ) => { ok: boolean; error?: string }
  onAddBatchResults: (
    meetingId: string,
    entries: Array<{ playerId?: string; playerName?: string; placement: Placement }>,
  ) => { ok: boolean; error?: string; data?: { addedCount: number; createdPlayersCount: number; skippedCount: number } }
  onUpdateResultPlacement: (meetingId: string, playerId: string, placement: Placement) => void
  onRequestRemoveResult: (meeting: Meeting, player: Player) => void
  onRenamePlayer: (playerId: string, newName: string) => { ok: boolean; error?: string }
  onRequestDeletePlayer: (player: Player, participations: number) => void
  onSelectPlayer: (playerId: string) => void
  getPlayerParticipationCount: (playerId: string) => number
}

export function MeetingDetailView({
  meeting,
  seasonGameName,
  seasonScoring,
  canEdit,
  players,
  onBack,
  onOpenEditLogin,
  onUpdateMeeting,
  onRequestDeleteMeeting,
  onAddResult,
  onAddNewPlayerAndResult,
  onAddBatchResults,
  onUpdateResultPlacement,
  onRequestRemoveResult,
  onRenamePlayer,
  onRequestDeletePlayer,
  onSelectPlayer,
  getPlayerParticipationCount,
}: MeetingDetailViewProps) {
  const effectiveScoring = useMemo(
    () => getMeetingScoring(meeting, seasonScoring),
    [meeting, seasonScoring],
  )
  const effectiveGameName = meeting.gameName || seasonGameName
  const placementOptions = useMemo(
    () => getPlacementOptions(effectiveScoring),
    [effectiveScoring],
  )
  const hasCustomSettings = Boolean(
    (meeting.gameName && meeting.gameName !== seasonGameName) ||
      (meeting.scoring && !isSameScoring(meeting.scoring, seasonScoring)),
  )

  // Koosoleku muutmine
  const [isEditingMeeting, setIsEditingMeeting] = useState(false)
  const [editMeetingName, setEditMeetingName] = useState(meeting.name)
  const [editMeetingDate, setEditMeetingDate] = useState(meeting.date)
  const [editUseCustomGame, setEditUseCustomGame] = useState(hasCustomSettings)
  const [editGameName, setEditGameName] = useState(effectiveGameName)
  const [editScoringDraft, setEditScoringDraft] = useState<ScoringDraft>(() =>
    scoringToDraft(effectiveScoring),
  )
  const [editFieldErrors, setEditFieldErrors] = useState<GameScoringFieldErrors>({})
  const [meetingEditError, setMeetingEditError] = useState<string | null>(null)

  // Tulemuste lisamise režiim
  const [entryMode, setEntryMode] = useState<'existing' | 'new' | 'batch'>('existing')
  const [selectedPlayerId, setSelectedPlayerId] = useState('')
  const [newPlayerName, setNewPlayerName] = useState('')
  const [placement, setPlacement] = useState<Placement>('participated')
  const [entryError, setEntryError] = useState<string | null>(null)

  // Mitme mängija korraga lisamine
  const [batchSelectedMap, setBatchSelectedMap] = useState<Record<string, Placement>>({})
  const [batchNewNamesText, setBatchNewNamesText] = useState('')
  const [batchNewDefaultPlacement, setBatchNewDefaultPlacement] =
    useState<Placement>('participated')

  // Mängija nime muutmine otse tulemuste tabelist
  const [renamingPlayerId, setRenamingPlayerId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [renameError, setRenameError] = useState<string | null>(null)

  const newPlayerInputRef = useRef<HTMLInputElement>(null)

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players])
  const addedPlayerIds = useMemo(
    () => new Set(meeting.results.map((r) => r.playerId)),
    [meeting.results],
  )

  const availablePlayers = useMemo(
    () =>
      players
        .filter((p) => !addedPlayerIds.has(p.id))
        .sort((a, b) => compareEstonianBySurname(a.name, b.name)),
    [players, addedPlayerIds],
  )

  const sortedResults = useMemo(() => {
    return meeting.results
      .map((r) => ({
        ...r,
        player: playerMap.get(r.playerId),
        points: getPointsForPlacement(r.placement, effectiveScoring),
      }))
      .filter((r): r is typeof r & { player: Player } => Boolean(r.player))
      .sort((a, b) => {
        const orderDiff = PLACEMENT_ORDER[a.placement] - PLACEMENT_ORDER[b.placement]
        if (orderDiff !== 0) return orderDiff
        return compareEstonianBySurname(a.player.name, b.player.name)
      })
  }, [meeting.results, playerMap, effectiveScoring])

  const totalMeetingPoints = useMemo(
    () => sortedResults.reduce((sum, r) => sum + r.points, 0),
    [sortedResults],
  )

  const handleSaveMeetingEdit = (e: React.FormEvent) => {
    e.preventDefault()
    const missingBase: string[] = []
    if (!editMeetingName.trim()) missingBase.push('Üldkoosoleku nimi või number')
    if (!editMeetingDate) missingBase.push('Kuupäev')

    let validatedScoring: ScoringConfig | undefined
    let nextErrors: GameScoringFieldErrors = {}
    if (editUseCustomGame) {
      const validation = validateGameAndScoringForm({
        gameName: editGameName,
        scoringDraft: editScoringDraft,
      })
      nextErrors = validation.fieldErrors
      if (!validation.ok) {
        missingBase.push(...validation.missingLabels)
      } else {
        validatedScoring = validation.scoring
      }
    }

    if (missingBase.length > 0) {
      setEditFieldErrors(nextErrors)
      const prefix =
        missingBase.length === 1
          ? 'Palun täida puuduv lahter: '
          : 'Palun täida puuduvad lahtrid: '
      setMeetingEditError(`${prefix}${missingBase.join(', ')}.`)
      return
    }

    const res = onUpdateMeeting(
      meeting.id,
      editMeetingName,
      editMeetingDate,
      editUseCustomGame ? editGameName : undefined,
      editUseCustomGame ? validatedScoring : undefined,
    )
    if (!res.ok) {
      setMeetingEditError(res.error ?? 'Muutmine ebaõnnestus.')
      return
    }
    setEditFieldErrors({})
    setMeetingEditError(null)
    setIsEditingMeeting(false)
  }

  const handleAddExisting = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPlayerId) {
      setEntryError('Vali nimekirjast mängija.')
      return
    }
    const res = onAddResult(meeting.id, selectedPlayerId, placement)
    if (!res.ok) {
      setEntryError(res.error ?? 'Tulemuse lisamine ebaõnnestus.')
      return
    }
    setSelectedPlayerId('')
    setEntryError(null)
  }

  const handleAddNewPlayer = (e: React.FormEvent) => {
    e.preventDefault()
    const res = onAddNewPlayerAndResult(meeting.id, newPlayerName, placement)
    if (!res.ok) {
      setEntryError(res.error ?? 'Mängija lisamine ebaõnnestus.')
      return
    }
    setNewPlayerName('')
    setEntryError(null)
    // Jätab fookuse sisendisse, et saaks mugavalt mitu uut mängijat järjest lisada
    newPlayerInputRef.current?.focus()
  }

  const toggleBatchPlayer = (playerId: string) => {
    setBatchSelectedMap((prev) => {
      const next = { ...prev }
      if (next[playerId]) {
        delete next[playerId]
      } else {
        next[playerId] = 'participated'
      }
      return next
    })
  }

  const handleBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const entries: Array<{ playerId?: string; playerName?: string; placement: Placement }> = []

    for (const [playerId, pl] of Object.entries(batchSelectedMap)) {
      if (!addedPlayerIds.has(playerId)) {
        entries.push({ playerId, placement: pl })
      }
    }

    const lines = batchNewNamesText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean)

    for (const name of lines) {
      entries.push({ playerName: name, placement: batchNewDefaultPlacement })
    }

    if (entries.length === 0) {
      setEntryError('Vali vähemalt üks olemasolev mängija või sisesta uute mängijate nimed.')
      return
    }

    const res = onAddBatchResults(meeting.id, entries)
    if (!res.ok) {
      setEntryError(res.error ?? 'Mängijate lisamine ebaõnnestus.')
      return
    }

    setBatchSelectedMap({})
    setBatchNewNamesText('')
    setEntryError(null)
  }

  const handleSaveRename = (playerId: string) => {
    const res = onRenamePlayer(playerId, renameDraft)
    if (!res.ok) {
      setRenameError(res.error ?? 'Nime muutmine ebaõnnestus.')
      return
    }
    setRenamingPlayerId(null)
    setRenameDraft('')
    setRenameError(null)
  }

  const batchSelectedCount = Object.keys(batchSelectedMap).filter(
    (id) => !addedPlayerIds.has(id),
  ).length
  const batchNewNamesCount = batchNewNamesText
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean).length

  return (
    <div className="space-y-6">
      {/* Tagasi nupp */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Tagasi üldkoosolekute nimekirja</span>
      </button>

      {/* Üldkoosoleku päis */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0e1b36] to-[#091224] border border-amber-400/25 p-5 sm:p-6 shadow-xl">
        {isEditingMeeting ? (
          <form onSubmit={handleSaveMeetingEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Üldkoosoleku nimi või number
                </label>
                <input
                  type="text"
                  value={editMeetingName}
                  onChange={(e) => setEditMeetingName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#060c18] border border-amber-400/50 text-white text-sm font-semibold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Kuupäev
                </label>
                <input
                  type="date"
                  value={editMeetingDate}
                  onChange={(e) => setEditMeetingDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-white text-sm font-semibold focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
            <div className="pt-1 space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={editUseCustomGame}
                  onChange={(e) => setEditUseCustomGame(e.target.checked)}
                  className="w-4 h-4 rounded accent-amber-400 cursor-pointer"
                />
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                <span>Kasuta sellel võistlusel eraldi mängu / punktisüsteemi</span>
              </label>

              {editUseCustomGame && (
                <div className="p-4 rounded-xl bg-[#070e1d] border border-amber-400/25">
                  <GameScoringEditor
                    gameName={editGameName}
                    scoringDraft={editScoringDraft}
                    fieldErrors={editFieldErrors}
                    onChangeGameName={(v) => {
                      setEditGameName(v)
                      if (editFieldErrors.gameName) {
                        setEditFieldErrors((prev) => ({ ...prev, gameName: false }))
                      }
                      if (meetingEditError) setMeetingEditError(null)
                    }}
                    onChangeScoringDraft={(next) => {
                      setEditScoringDraft(next)
                      setEditFieldErrors((prev) => ({
                        ...prev,
                        first: false,
                        second: false,
                        third: false,
                        participated: false,
                      }))
                      if (meetingEditError) setMeetingEditError(null)
                    }}
                    compact
                  />
                </div>
              )}
            </div>

            {meetingEditError && (
              <p className="text-xs font-semibold text-rose-400">{meetingEditError}</p>
            )}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Salvesta muudatused</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditingMeeting(false)
                  setEditMeetingName(meeting.name)
                  setEditMeetingDate(meeting.date)
                  setEditUseCustomGame(hasCustomSettings)
                  setEditGameName(effectiveGameName)
                  setEditScoringDraft(scoringToDraft(effectiveScoring))
                  setEditFieldErrors({})
                  setMeetingEditError(null)
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-sm cursor-pointer"
              >
                Tühista
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300 uppercase tracking-wider">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4" />
                  <span className="tabular-nums">{formatEstonianDate(meeting.date)}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/12 border border-amber-400/30 text-[11px] font-bold text-amber-200 normal-case tracking-normal">
                  <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>{effectiveGameName}</span>
                  <span className="text-amber-300/80 tabular-nums">
                    ({effectiveScoring.first}/{effectiveScoring.second}/{effectiveScoring.third}/
                    {effectiveScoring.participated} p)
                  </span>
                </span>
              </div>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-black text-white">
                {meeting.name}
              </h1>
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-300 pt-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-sky-400" />
                  <strong className="text-white tabular-nums">{sortedResults.length}</strong>{' '}
                  osalejat
                </span>
                <span>
                  Jagatud punkte:{' '}
                  <strong className="text-amber-300 tabular-nums">{totalMeetingPoints}</strong>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              {canEdit ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditMeetingName(meeting.name)
                      setEditMeetingDate(meeting.date)
                      setEditUseCustomGame(hasCustomSettings)
                      setEditGameName(effectiveGameName)
                      setEditScoringDraft(scoringToDraft(effectiveScoring))
                      setEditFieldErrors({})
                      setIsEditingMeeting(true)
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#132242] hover:bg-[#1a2f59] text-slate-200 border border-slate-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Muuda</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDeleteMeeting(meeting)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Kustuta</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenEditLogin}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/35 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Muutmiseks sisene koodiga</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Tulemuste lisamise paneel (ainult muutmisrežiimis) */}
      {canEdit && (
      <section className="rounded-2xl bg-[#0a1326]/95 border border-slate-800/90 p-5 sm:p-6 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">Lisa tulemusi</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Iga mängija saab sellel üldkoosolekul osaleda ainult ühe korra. Punktid arvutatakse
              automaatselt.
            </p>
          </div>

          {/* Režiimi valik */}
          <div className="inline-flex rounded-xl bg-[#060c18] p-1 border border-slate-800 self-start">
            <button
              type="button"
              onClick={() => {
                setEntryMode('existing')
                setEntryError(null)
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                entryMode === 'existing'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Olemasolev mängija
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMode('new')
                setEntryError(null)
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                entryMode === 'new'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Uus mängija
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMode('batch')
                setEntryError(null)
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                entryMode === 'batch'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ListPlus className="w-3.5 h-3.5" />
              <span>Lisa mitu järjest</span>
            </button>
          </div>
        </div>

        {/* 1) Olemasoleva mängija lisamine */}
        {entryMode === 'existing' && (
          <form onSubmit={handleAddExisting} className="space-y-4">
            {availablePlayers.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#070e1d] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-slate-300">
                  {players.length === 0
                    ? 'Hooajal pole veel ühtegi mängijat lisatud. Lisa esimene mängija vahekaardil „Uus mängija“.'
                    : 'Kõik olemasolevad mängijad on sellele üldkoosolekule juba lisatud!'}
                </p>
                <button
                  type="button"
                  onClick={() => setEntryMode('new')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Lisa uus mängija</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-5">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Vali mängija
                  </label>
                  <select
                    value={selectedPlayerId}
                    onChange={(e) => {
                      setSelectedPlayerId(e.target.value)
                      if (entryError) setEntryError(null)
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="">— Vali mängija ({availablePlayers.length} saadaval) —</option>
                    {availablePlayers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-5">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Tulemus (punktid arvutatakse automaatselt)
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {placementOptions.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPlacement(opt.value)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          placement === opt.value
                            ? 'bg-amber-400/20 border-amber-400 text-amber-200 shadow-inner'
                            : 'bg-[#060c18] border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div>{opt.label}</div>
                        <div className="text-[10px] opacity-80 tabular-nums">{opt.points} p</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 h-[46px] rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Lisa</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        )}

        {/* 2) Täiesti uue mängija lisamine otse võistlusele */}
        {entryMode === 'new' && (
          <form onSubmit={handleAddNewPlayer} className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-5">
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Uue mängija nimi
                </label>
                <input
                  ref={newPlayerInputRef}
                  type="text"
                  value={newPlayerName}
                  onChange={(e) => {
                    setNewPlayerName(e.target.value)
                    if (entryError) setEntryError(null)
                  }}
                  placeholder="Nt. Kati Karu"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="lg:col-span-5">
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Tulemus
                </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {placementOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPlacement(opt.value)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        placement === opt.value
                          ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                          : 'bg-[#060c18] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div>{opt.label}</div>
                      <div className="text-[10px] opacity-80 tabular-nums">{opt.points} p</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 h-[46px] rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Lisa</span>
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-400">
              Vihje: vajuta Enter, et lisada mängija ja liikuda kohe järgmise juurde. Kui sellise
              nimega mängija on juba hooajal olemas (kuid veel mitte sellel koosolekul), seotakse
              tulemus automaatselt olemasoleva mängijaga.
            </p>
          </form>
        )}

        {/* 3) Mitme mängija korraga lisamine */}
        {entryMode === 'batch' && (
          <form onSubmit={handleBatchSubmit} className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Olemasolevate mängijate kiirvalik */}
              <div className="p-4 rounded-xl bg-[#070e1d] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    Vali olemasolevaid mängijaid ({batchSelectedCount})
                  </h3>
                  {availablePlayers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (batchSelectedCount === availablePlayers.length) {
                          setBatchSelectedMap({})
                        } else {
                          const all: Record<string, Placement> = {}
                          for (const p of availablePlayers) {
                            all[p.id] = batchSelectedMap[p.id] ?? 'participated'
                          }
                          setBatchSelectedMap(all)
                        }
                      }}
                      className="text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      {batchSelectedCount === availablePlayers.length
                        ? 'Tühista kõik'
                        : 'Vali kõik'}
                    </button>
                  )}
                </div>

                {availablePlayers.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    Kõik olemasolevad mängijad on juba lisatud.
                  </p>
                ) : (
                  <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                    {availablePlayers.map((p) => {
                      const isChecked = Boolean(batchSelectedMap[p.id])
                      return (
                        <div
                          key={p.id}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-colors ${
                            isChecked
                              ? 'bg-amber-400/10 border-amber-400/40'
                              : 'bg-[#0b1529] border-slate-800/80'
                          }`}
                        >
                          <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleBatchPlayer(p.id)}
                              className="w-4 h-4 rounded accent-amber-400 cursor-pointer"
                            />
                            <span className="text-sm font-medium text-white truncate">
                              {p.name}
                            </span>
                          </label>
                          {isChecked && (
                            <select
                              value={batchSelectedMap[p.id]}
                              onChange={(e) =>
                                setBatchSelectedMap((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value as Placement,
                                }))
                              }
                              className="px-2 py-1 rounded-lg bg-[#060c18] border border-slate-700 text-xs font-semibold text-amber-200 focus:outline-none focus:border-amber-400"
                            >
                              {placementOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label} ({opt.points} p)
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Mitu uut mängijat tekstikastist */}
              <div className="p-4 rounded-xl bg-[#070e1d] border border-slate-800 space-y-3 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    Sisesta mitu nime korraga ({batchNewNamesCount})
                  </h3>
                  <select
                    value={batchNewDefaultPlacement}
                    onChange={(e) =>
                      setBatchNewDefaultPlacement(e.target.value as Placement)
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#0b1529] border border-slate-700 text-xs font-semibold text-amber-200 focus:outline-none"
                  >
                    {placementOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        Vaiketulemus: {opt.label} ({opt.points} p)
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  value={batchNewNamesText}
                  onChange={(e) => setBatchNewNamesText(e.target.value)}
                  rows={6}
                  placeholder={'Sisesta iga nimi uuele reale (või komaga eraldatult):\nMari Maasikas\nJaan Tamm\nKertu Kask'}
                  className="w-full flex-1 px-3.5 py-2.5 rounded-xl bg-[#0b1529] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
                />
                <p className="text-[11px] text-slate-400">
                  Pärast lisamist saad iga mängija täpse koha mugavalt allolevas tabelis muuta.
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
              >
                <ListPlus className="w-4 h-4" />
                <span>
                  Lisa valitud mängijad ({batchSelectedCount + batchNewNamesCount})
                </span>
              </button>
            </div>
          </form>
        )}

        {entryError && (
          <p className="text-xs sm:text-sm font-semibold text-rose-400">{entryError}</p>
        )}
      </section>
      )}

      {/* Salvestatud tulemuste tabel */}
      <section className="rounded-2xl bg-[#0a1326]/95 border border-slate-800/90 shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between gap-3">
          <h2 className="text-base sm:text-lg font-bold text-white">
            Üldkoosoleku tulemused ({sortedResults.length})
          </h2>
          {canEdit && (
            <span className="text-xs text-slate-400 hidden sm:inline">
              Tulemuse muutmisel uuenevad punktid ja üldedetabel koheselt.
            </span>
          )}
        </div>

        {sortedResults.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-base font-bold text-slate-200">
              Sellele üldkoosolekule pole veel tulemusi sisestatud
            </p>
            <p className="text-sm text-slate-400">
              {canEdit
                ? 'Kasuta ülalolevat vormi mängijate ja nende tulemuste lisamiseks.'
                : 'Tulemuste lisamiseks sisene muutmisrežiimi.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#081021] border-b border-slate-800 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 pl-4 sm:pl-6 pr-3">Mängija</th>
                  <th className="py-3.5 px-3">{canEdit ? 'Tulemus (muudetav)' : 'Tulemus'}</th>
                  <th
                    className={`py-3.5 px-3 text-right ${!canEdit ? 'pr-4 sm:pr-6' : ''}`}
                  >
                    Punktid
                  </th>
                  {canEdit && (
                    <th className="py-3.5 pl-3 pr-4 sm:pr-6 text-right">Tegevused</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {sortedResults.map(({ player, placement: currentPlacement, points }) => {
                  const isRenaming = renamingPlayerId === player.id
                  return (
                    <tr
                      key={player.id}
                      className="hover:bg-[#0f1c36]/75 transition-colors"
                    >
                      <td className="py-3.5 pl-4 sm:pl-6 pr-3">
                        {isRenaming ? (
                          <div className="space-y-1 max-w-xs">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveRename(player.id)
                                  if (e.key === 'Escape') {
                                    setRenamingPlayerId(null)
                                    setRenameError(null)
                                  }
                                }}
                                autoFocus
                                className="w-full px-2.5 py-1.5 rounded-lg bg-[#060c18] border border-amber-400/60 text-sm text-white font-semibold focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveRename(player.id)}
                                className="p-1.5 rounded-lg bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer"
                                title="Salvesta nimi"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingPlayerId(null)
                                  setRenameError(null)
                                }}
                                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                                title="Tühista"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                            {renameError && (
                              <p className="text-xs text-rose-400 font-medium">{renameError}</p>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectPlayer(player.id)}
                              className="font-bold text-white hover:text-amber-300 transition-colors text-sm sm:text-base text-left cursor-pointer"
                            >
                              {player.name}
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3">
                        {canEdit ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Tulemus mängijale ${player.name}`}
                              value={currentPlacement}
                              onChange={(e) =>
                                onUpdateResultPlacement(
                                  meeting.id,
                                  player.id,
                                  e.target.value as Placement,
                                )
                              }
                              className="px-3 py-1.5 rounded-xl bg-[#060c18] border border-slate-700 hover:border-amber-400/60 text-xs sm:text-sm font-semibold text-white focus:outline-none focus:border-amber-400 cursor-pointer"
                            >
                              {placementOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label} ({opt.points} p)
                                </option>
                              ))}
                            </select>
                            <div className="hidden sm:block">
                              <PlacementBadge placement={currentPlacement} size="sm" />
                            </div>
                          </div>
                        ) : (
                          <PlacementBadge placement={currentPlacement} size="sm" />
                        )}
                      </td>

                      <td
                        className={`py-3.5 px-3 text-right ${!canEdit ? 'pr-4 sm:pr-6' : ''}`}
                      >
                        <span className="text-xl font-black text-amber-300 tabular-nums">
                          +{points}
                        </span>
                      </td>

                      {canEdit && (
                        <td className="py-3.5 pl-3 pr-4 sm:pr-6">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingPlayerId(player.id)
                                setRenameDraft(player.name)
                                setRenameError(null)
                              }}
                              className="p-2 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
                              title="Muuda mängija nime"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestRemoveResult(meeting, player)}
                              className="p-2 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-amber-400/10 transition-colors cursor-pointer"
                              title="Eemalda tulemus sellelt üldkoosolekult"
                            >
                              <UserMinus className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onRequestDeletePlayer(
                                  player,
                                  getPlayerParticipationCount(player.id),
                                )
                              }
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Kustuta mängija kogu hooajast"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
