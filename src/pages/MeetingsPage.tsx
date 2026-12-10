import {
  CalendarDays,
  Check,
  ChevronRight,
  Edit3,
  Gamepad2,
  KeyRound,
  Plus,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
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
  getTodayIsoDate,
  isSameScoring,
  PLACEMENT_ORDER,
} from '../utils/scoring'
import { MeetingDetailView } from './MeetingDetailView'

interface MeetingsPageProps {
  seasonGameName: string
  seasonScoring: ScoringConfig
  canEdit: boolean
  meetings: Meeting[]
  players: Player[]
  selectedMeetingId: string | null
  onSelectMeeting: (meetingId: string | null) => void
  onOpenEditLogin: () => void
  onAddMeeting: (
    name: string,
    date: string,
    customGameName?: string,
    customScoring?: ScoringConfig,
  ) => { ok: boolean; error?: string; data?: Meeting }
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

export function MeetingsPage({
  seasonGameName,
  seasonScoring,
  canEdit,
  meetings,
  players,
  selectedMeetingId,
  onSelectMeeting,
  onOpenEditLogin,
  onAddMeeting,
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
}: MeetingsPageProps) {
  const [name, setName] = useState('')
  const [date, setDate] = useState(getTodayIsoDate())
  const [useCustomGame, setUseCustomGame] = useState(false)
  const [customGameName, setCustomGameName] = useState(seasonGameName)
  const [customScoringDraft, setCustomScoringDraft] = useState<ScoringDraft>(() =>
    scoringToDraft(seasonScoring),
  )
  const [customFieldErrors, setCustomFieldErrors] = useState<GameScoringFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)

  // Kiirmuutmine kaardil
  const [editingMeetingId, setEditingMeetingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editUseCustom, setEditUseCustom] = useState(false)
  const [editGameName, setEditGameName] = useState(seasonGameName)
  const [editScoringDraft, setEditScoringDraft] = useState<ScoringDraft>(() =>
    scoringToDraft(seasonScoring),
  )
  const [editFieldErrors, setEditFieldErrors] = useState<GameScoringFieldErrors>({})
  const [editError, setEditError] = useState<string | null>(null)

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players])

  const selectedMeeting = useMemo(
    () => (selectedMeetingId ? meetings.find((m) => m.id === selectedMeetingId) ?? null : null),
    [meetings, selectedMeetingId],
  )

  if (selectedMeeting) {
    return (
      <MeetingDetailView
        meeting={selectedMeeting}
        seasonGameName={seasonGameName}
        seasonScoring={seasonScoring}
        canEdit={canEdit}
        players={players}
        onBack={() => onSelectMeeting(null)}
        onOpenEditLogin={onOpenEditLogin}
        onUpdateMeeting={onUpdateMeeting}
        onRequestDeleteMeeting={onRequestDeleteMeeting}
        onAddResult={onAddResult}
        onAddNewPlayerAndResult={onAddNewPlayerAndResult}
        onAddBatchResults={onAddBatchResults}
        onUpdateResultPlacement={onUpdateResultPlacement}
        onRequestRemoveResult={onRequestRemoveResult}
        onRenamePlayer={onRenamePlayer}
        onRequestDeletePlayer={onRequestDeletePlayer}
        onSelectPlayer={onSelectPlayer}
        getPlayerParticipationCount={getPlayerParticipationCount}
      />
    )
  }

  const suggestedPlaceholder = `Nt. Üldkoosolek #${meetings.length + 1}`

  const handleCreateMeeting = (e: React.FormEvent) => {
    e.preventDefault()
    const missingBase: string[] = []
    if (!name.trim()) missingBase.push('Üldkoosoleku nimi või number')
    if (!date) missingBase.push('Kuupäev')

    let validatedScoring: ScoringConfig | undefined
    let nextErrors: GameScoringFieldErrors = {}
    if (useCustomGame) {
      const validation = validateGameAndScoringForm({
        gameName: customGameName,
        scoringDraft: customScoringDraft,
      })
      nextErrors = validation.fieldErrors
      if (!validation.ok) {
        missingBase.push(...validation.missingLabels)
      } else {
        validatedScoring = validation.scoring
      }
    }

    if (missingBase.length > 0) {
      setCustomFieldErrors(nextErrors)
      const prefix =
        missingBase.length === 1
          ? 'Palun täida puuduv lahter: '
          : 'Palun täida puuduvad lahtrid: '
      setFormError(`${prefix}${missingBase.join(', ')}.`)
      return
    }

    const res = onAddMeeting(
      name,
      date,
      useCustomGame ? customGameName : undefined,
      useCustomGame ? validatedScoring : undefined,
    )
    if (!res.ok) {
      setFormError(res.error ?? 'Üldkoosoleku loomine ebaõnnestus.')
      return
    }
    setName('')
    setUseCustomGame(false)
    setCustomGameName(seasonGameName)
    setCustomScoringDraft(scoringToDraft(seasonScoring))
    setCustomFieldErrors({})
    setFormError(null)
    // Avab kohe loodud koosoleku, et saaks mugavalt tulemusi sisestada
    if (res.data) {
      onSelectMeeting(res.data.id)
    }
  }

  const handleSaveCardEdit = (meetingId: string) => {
    const missingBase: string[] = []
    if (!editName.trim()) missingBase.push('Üldkoosoleku nimi või number')
    if (!editDate) missingBase.push('Kuupäev')

    let validatedScoring: ScoringConfig | undefined
    let nextErrors: GameScoringFieldErrors = {}
    if (editUseCustom) {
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
      setEditError(`${prefix}${missingBase.join(', ')}.`)
      return
    }

    const res = onUpdateMeeting(
      meetingId,
      editName,
      editDate,
      editUseCustom ? editGameName : undefined,
      editUseCustom ? validatedScoring : undefined,
    )
    if (!res.ok) {
      setEditError(res.error ?? 'Muutmine ebaõnnestus.')
      return
    }
    setEditingMeetingId(null)
    setEditFieldErrors({})
    setEditError(null)
  }

  return (
    <div className="space-y-6">
      {/* Uue üldkoosoleku loomine */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0e1b36] to-[#091224] border border-amber-400/20 p-5 sm:p-6 shadow-xl space-y-5">
        <div>
          <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-black text-white">
            Üldkoosolekud
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Iga üldkoosolek on eraldi võistlus (vaikimisi <strong className="text-amber-200">{seasonGameName}</strong>,{' '}
            {seasonScoring.first}/{seasonScoring.second}/{seasonScoring.third}/
            {seasonScoring.participated} p). Soovi korral saad võistlusele määrata ka muu mängu ja punktid.
          </p>
        </div>

        {canEdit ? (
          <form onSubmit={handleCreateMeeting} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Üldkoosoleku nimi või number
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (formError) setFormError(null)
                  }}
                  placeholder={suggestedPlaceholder}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#060c18] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Kuupäev
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value)
                    if (formError) setFormError(null)
                  }}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#060c18] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="md:col-span-3">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Lisa üldkoosolek</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  setUseCustomGame((prev) => {
                    const next = !prev
                    if (next) {
                      setCustomGameName(seasonGameName)
                      setCustomScoringDraft(scoringToDraft(seasonScoring))
                      setCustomFieldErrors({})
                    }
                    return next
                  })
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300/90 hover:text-amber-200 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>
                  {useCustomGame
                    ? 'Kasuta hooaja vaikimisi mängu ja punkte'
                    : 'Vali sellele võistlusele muu mäng / eraldi punktid'}
                </span>
              </button>

              {useCustomGame && (
                <div className="p-4 rounded-xl bg-[#070e1d] border border-amber-400/25">
                  <GameScoringEditor
                    gameName={customGameName}
                    scoringDraft={customScoringDraft}
                    fieldErrors={customFieldErrors}
                    onChangeGameName={(v) => {
                      setCustomGameName(v)
                      if (customFieldErrors.gameName) {
                        setCustomFieldErrors((prev) => ({ ...prev, gameName: false }))
                      }
                      if (formError) setFormError(null)
                    }}
                    onChangeScoringDraft={(next) => {
                      setCustomScoringDraft(next)
                      setCustomFieldErrors((prev) => ({
                        ...prev,
                        first: false,
                        second: false,
                        third: false,
                        participated: false,
                      }))
                      if (formError) setFormError(null)
                    }}
                    compact
                  />
                </div>
              )}
            </div>
          </form>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#070e1d]/90 border border-slate-800">
            <p className="text-xs sm:text-sm text-slate-300">
              Vaatamisrežiimis saad sirvida kõiki üldkoosolekuid ja tulemusi. Uue koosoleku
              lisamiseks või tulemuste muutmiseks sisene koodiga.
            </p>
            <button
              type="button"
              onClick={onOpenEditLogin}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs sm:text-sm shrink-0 transition-colors cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>Sisene muutmisrežiimi</span>
            </button>
          </div>
        )}

        {formError && <p className="text-xs font-semibold text-rose-400">{formError}</p>}
      </section>

      {/* Üldkoosolekute nimekiri */}
      {meetings.length === 0 ? (
        <section className="rounded-2xl bg-[#0a1326]/95 border border-slate-800/90 p-12 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center text-amber-400">
            <CalendarDays className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-white">Üldkoosolekuid pole veel lisatud</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Sisesta ülalolevasse vormi üldkoosoleku nimi ja kuupäev, et alustada tulemuste
            märkimisega.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4">
          {meetings.map((meeting) => {
            const isEditing = editingMeetingId === meeting.id

            const orderedParticipants = meeting.results
              .map((r) => ({
                ...r,
                player: playerMap.get(r.playerId),
              }))
              .filter((r): r is typeof r & { player: Player } => Boolean(r.player))
              .sort((a, b) => {
                const diff = PLACEMENT_ORDER[a.placement] - PLACEMENT_ORDER[b.placement]
                if (diff !== 0) return diff
                return compareEstonianBySurname(a.player.name, b.player.name)
              })

            const winners = orderedParticipants.filter((p) => p.placement === 'first')
            const meetingScoring = getMeetingScoring(meeting, seasonScoring)
            const meetingGameName = meeting.gameName || seasonGameName
            const hasCustomMeta = Boolean(
              (meeting.gameName && meeting.gameName !== seasonGameName) ||
                (meeting.scoring && !isSameScoring(meeting.scoring, seasonScoring)),
            )

            return (
              <div
                key={meeting.id}
                className="rounded-2xl bg-[#0a1326]/95 border border-slate-800/90 hover:border-amber-400/35 transition-all shadow-lg overflow-hidden"
              >
                {isEditing ? (
                  <div className="p-5 space-y-3 bg-[#0e1a33]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="px-3.5 py-2 rounded-xl bg-[#060c18] border border-amber-400/60 text-sm text-white font-semibold focus:outline-none"
                      />
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="px-3.5 py-2 rounded-xl bg-[#060c18] border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={editUseCustom}
                        onChange={(e) => setEditUseCustom(e.target.checked)}
                        className="w-4 h-4 rounded accent-amber-400 cursor-pointer"
                      />
                      <span>Eraldi mäng / punktisüsteem sellele võistlusele</span>
                    </label>
                    {editUseCustom && (
                      <div className="p-3.5 rounded-xl bg-[#070e1d] border border-amber-400/25">
                        <GameScoringEditor
                          gameName={editGameName}
                          scoringDraft={editScoringDraft}
                          fieldErrors={editFieldErrors}
                          onChangeGameName={(v) => {
                            setEditGameName(v)
                            if (editFieldErrors.gameName) {
                              setEditFieldErrors((prev) => ({ ...prev, gameName: false }))
                            }
                            if (editError) setEditError(null)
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
                            if (editError) setEditError(null)
                          }}
                          compact
                        />
                      </div>
                    )}
                    {editError && (
                      <p className="text-xs font-semibold text-rose-400">{editError}</p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveCardEdit(meeting.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Salvesta</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMeetingId(null)
                          setEditError(null)
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 font-semibold text-xs cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Tühista</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => onSelectMeeting(meeting.id)}
                        className="text-left group flex-1 min-w-0 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300/90">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="w-3.5 h-3.5" />
                            <span className="tabular-nums">{formatEstonianDate(meeting.date)}</span>
                          </span>
                          {hasCustomMeta && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/12 border border-amber-400/30 text-[11px] font-bold text-amber-200">
                              <Gamepad2 className="w-3 h-3 text-amber-400" />
                              <span>{meetingGameName}</span>
                              <span className="opacity-80 tabular-nums">
                                ({meetingScoring.first}/{meetingScoring.second}/
                                {meetingScoring.third}/{meetingScoring.participated} p)
                              </span>
                            </span>
                          )}
                        </div>
                        <h2 className="text-lg sm:text-xl font-extrabold text-white group-hover:text-amber-300 transition-colors mt-0.5 truncate">
                          {meeting.name}
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 mt-1.5">
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-sky-400" />
                            <strong className="text-slate-200 tabular-nums">
                              {orderedParticipants.length}
                            </strong>{' '}
                            osalejat
                          </span>
                          {winners.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                              <Trophy className="w-3.5 h-3.5" />
                              Võitja: {winners.map((w) => w.player.name).join(', ')}
                            </span>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectMeeting(meeting.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/35 font-bold text-xs sm:text-sm transition-colors cursor-pointer"
                        >
                          <span>{canEdit ? 'Ava tulemused' : 'Vaata tulemusi'}</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMeetingId(meeting.id)
                                setEditName(meeting.name)
                                setEditDate(meeting.date)
                                setEditUseCustom(hasCustomMeta)
                                setEditGameName(meetingGameName)
                                setEditScoringDraft(scoringToDraft(meetingScoring))
                                setEditFieldErrors({})
                                setEditError(null)
                              }}
                              className="p-2 rounded-xl text-slate-400 hover:text-sky-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
                              title="Muuda üldkoosolekut"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteMeeting(meeting)}
                              className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Kustuta üldkoosolek"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Osalejate ja tulemuste ülevaade */}
                    {orderedParticipants.length > 0 ? (
                      <div className="pt-3 border-t border-slate-800/80 flex flex-wrap gap-2">
                        {orderedParticipants.map((item) => (
                          <button
                            key={item.playerId}
                            type="button"
                            onClick={() => onSelectPlayer(item.playerId)}
                            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#070e1d] hover:bg-[#0f1c36] border border-slate-800 text-xs transition-colors cursor-pointer"
                          >
                            <span className="font-semibold text-slate-100">
                              {item.player.name}
                            </span>
                            <PlacementBadge placement={item.placement} size="sm" />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="pt-3 border-t border-slate-800/80 text-xs text-slate-500">
                        Tulemused puuduvad — vajuta „Ava tulemused“, et lisada osalejad.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}
    </div>
  )
}
