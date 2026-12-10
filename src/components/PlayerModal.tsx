import {
  Award,
  CalendarDays,
  Check,
  Edit3,
  ExternalLink,
  Medal,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { LeaderboardEntry, Meeting, Player, ScoringConfig } from '../types'
import { formatEstonianDate, getPlayerMeetingHistory } from '../utils/scoring'
import { PlacementBadge, RankBadge } from './PlacementBadge'

interface PlayerModalProps {
  season: string
  seasonScoring: ScoringConfig
  canEdit: boolean
  player: Player | null
  stats: LeaderboardEntry | null
  meetings: Meeting[]
  onClose: () => void
  onRenamePlayer: (playerId: string, newName: string) => { ok: boolean; error?: string }
  onRequestDeletePlayer: (player: Player, participations: number) => void
  onOpenMeeting: (meetingId: string) => void
}

export function PlayerModal({
  season,
  seasonScoring,
  canEdit,
  player,
  stats,
  meetings,
  onClose,
  onRenamePlayer,
  onRequestDeletePlayer,
  onOpenMeeting,
}: PlayerModalProps) {
  const [isEditingName, setIsEditingName] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  useEffect(() => {
    if (player) {
      setDraftName(player.name)
      setIsEditingName(false)
      setEditError(null)
    }
  }, [player])

  useEffect(() => {
    if (!player) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [player, onClose])

  if (!player || !stats) return null

  const history = getPlayerMeetingHistory(player.id, meetings, seasonScoring)
  const podiumCount = stats.firstPlaces + stats.secondPlaces + stats.thirdPlaces
  const podiumRate =
    stats.participations > 0
      ? Math.round((podiumCount / stats.participations) * 100)
      : 0

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault()
    const res = onRenamePlayer(player.id, draftName)
    if (!res.ok) {
      setEditError(res.error ?? 'Nime muutmine ebaõnnestus.')
      return
    }
    setEditError(null)
    setIsEditingName(false)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0b1428] border border-amber-400/20 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Päis */}
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-slate-800/80 bg-gradient-to-r from-[#0e1b36] to-[#0a1326]">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <RankBadge rank={stats.rank} hasPoints={stats.totalPoints > 0} />
            <div className="min-w-0 flex-1">
              {isEditingName ? (
                <form onSubmit={handleSaveName} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      autoFocus
                      className="w-full px-3 py-1.5 rounded-lg bg-[#060c18] border border-amber-400/50 text-white text-base font-bold focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                    />
                    <button
                      type="submit"
                      className="p-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
                      title="Salvesta nimi"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingName(false)
                        setDraftName(player.name)
                        setEditError(null)
                      }}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                      title="Tühista"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {editError && (
                    <p className="text-xs text-rose-400 font-medium">{editError}</p>
                  )}
                </form>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <h2
                      id="player-modal-title"
                      className="text-xl sm:text-2xl font-extrabold text-white truncate"
                    >
                      {player.name}
                    </h2>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setIsEditingName(true)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
                        title="Muuda mängija nime"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                    {season} •{' '}
                    {stats.totalPoints > 0
                      ? `Üldedetabeli ${stats.rank}. koht`
                      : 'Veel punktideta'}
                  </p>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
            aria-label="Sulge aken"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sisu */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {/* Põhistatistika ruudud */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-gradient-to-b from-amber-400/12 to-amber-500/5 border border-amber-400/30">
              <p className="text-xs font-semibold text-amber-300/90 uppercase tracking-wider">
                Punkte kokku
              </p>
              <p className="text-3xl font-black text-amber-300 tabular-nums mt-1">
                {stats.totalPoints}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#0e1a33] border border-slate-700/50">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Osalemisi
              </p>
              <p className="text-3xl font-extrabold text-white tabular-nums mt-1">
                {stats.participations}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#0e1a33] border border-slate-700/50">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
                Keskmine
              </p>
              <p className="text-3xl font-extrabold text-sky-300 tabular-nums mt-1">
                {stats.averagePoints}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#0e1a33] border border-slate-700/50">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Poodiumil
              </p>
              <p className="text-3xl font-extrabold text-emerald-300 tabular-nums mt-1">
                {podiumRate}%
              </p>
            </div>
          </div>

          {/* Kohajaotus */}
          <div className="grid grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-amber-400/8 border border-amber-400/25 text-center">
              <Trophy className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <div className="text-xl font-extrabold text-amber-300 tabular-nums">
                {stats.firstPlaces}
              </div>
              <div className="text-[11px] font-medium text-slate-400">1. kohti</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-300/8 border border-slate-300/20 text-center">
              <Medal className="w-4 h-4 text-slate-300 mx-auto mb-1" />
              <div className="text-xl font-extrabold text-slate-200 tabular-nums">
                {stats.secondPlaces}
              </div>
              <div className="text-[11px] font-medium text-slate-400">2. kohti</div>
            </div>
            <div className="p-3 rounded-xl bg-orange-500/8 border border-orange-400/25 text-center">
              <Award className="w-4 h-4 text-orange-400 mx-auto mb-1" />
              <div className="text-xl font-extrabold text-orange-300 tabular-nums">
                {stats.thirdPlaces}
              </div>
              <div className="text-[11px] font-medium text-slate-400">3. kohti</div>
            </div>
            <div className="p-3 rounded-xl bg-sky-500/8 border border-sky-400/20 text-center">
              <CalendarDays className="w-4 h-4 text-sky-400 mx-auto mb-1" />
              <div className="text-xl font-extrabold text-sky-300 tabular-nums">
                {stats.otherParticipations}
              </div>
              <div className="text-[11px] font-medium text-slate-400">Osales</div>
            </div>
          </div>

          {/* Üldkoosolekute tulemused */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-3">
              Üldkoosolekute tulemused ({history.length})
            </h3>

            {history.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#091122] border border-slate-800 text-center text-sm text-slate-400">
                Sellel mängijal pole veel ühtegi üldkoosoleku tulemust sisestatud.
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 overflow-hidden divide-y divide-slate-800/80 bg-[#091122]">
                {history.map((item) => (
                  <div
                    key={item.meetingId}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#0e1a33]/80 transition-colors"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          onClose()
                          onOpenMeeting(item.meetingId)
                        }}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:text-amber-300 transition-colors cursor-pointer text-left"
                      >
                        <span className="truncate">{item.meetingName}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      </button>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {formatEstonianDate(item.meetingDate)}
                        {item.gameName ? ` • ${item.gameName}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <PlacementBadge placement={item.placement} size="sm" />
                      <span className="text-base font-extrabold text-amber-300 tabular-nums w-12 text-right">
                        +{item.points} p
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Jalus */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-[#080f1f] border-t border-slate-800/80">
          {canEdit ? (
            <button
              type="button"
              onClick={() => onRequestDeletePlayer(player, stats.participations)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Kustuta mängija</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors cursor-pointer"
          >
            Sulge
          </button>
        </div>
      </div>
    </div>
  )
}
