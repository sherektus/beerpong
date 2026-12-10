import {
  Award,
  CalendarDays,
  Download,
  FileSpreadsheet,
  Gamepad2,
  KeyRound,
  Medal,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Upload,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { RankBadge } from '../components/PlacementBadge'
import type { LeaderboardEntry, Meeting, ScoringConfig } from '../types'
import { downloadLeaderboardCsv, downloadLeaderboardExcel } from '../utils/excel'

interface LeaderboardPageProps {
  season: string
  gameName: string
  scoring: ScoringConfig
  canEdit: boolean
  leaderboard: LeaderboardEntry[]
  meetings: Meeting[]
  onSelectPlayer: (playerId: string) => void
  onOpenSeasonModal: (initialTab?: 'list' | 'settings' | 'create') => void
  onOpenEditLogin: () => void
  onGoToMeetings: () => void
  onGoToPlayers: () => void
  onOpenImportModal: () => void
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void
}

export function LeaderboardPage({
  season,
  gameName,
  scoring,
  canEdit,
  leaderboard,
  meetings,
  onSelectPlayer,
  onOpenSeasonModal,
  onOpenEditLogin,
  onGoToMeetings,
  onGoToPlayers,
  onOpenImportModal,
  onNotify,
}: LeaderboardPageProps) {
  const [searchQuery, setSearchQuery] = useState('')

  const totalPointsAwarded = useMemo(
    () => leaderboard.reduce((sum, e) => sum + e.totalPoints, 0),
    [leaderboard],
  )

  const leaders = useMemo(() => {
    if (leaderboard.length === 0 || leaderboard[0].totalPoints <= 0) return []
    return leaderboard.filter((e) => e.rank === 1 && e.totalPoints > 0)
  }, [leaderboard])

  const podiumTop3 = useMemo(
    () => leaderboard.filter((e) => e.totalPoints > 0).slice(0, 3),
    [leaderboard],
  )

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('et')
    if (!q) return leaderboard
    return leaderboard.filter((e) => e.name.toLocaleLowerCase('et').includes(q))
  }, [leaderboard, searchQuery])

  // Poodiumi järjekord desktopil: 2. koht vasakul, 1. koht keskel, 3. koht paremal
  const podiumDisplay = useMemo(() => {
    if (podiumTop3.length === 3) {
      return [
        { entry: podiumTop3[1], slot: 2 as const },
        { entry: podiumTop3[0], slot: 1 as const },
        { entry: podiumTop3[2], slot: 3 as const },
      ]
    }
    return podiumTop3.map((entry, idx) => ({
      entry,
      slot: (idx + 1) as 1 | 2 | 3,
    }))
  }, [podiumTop3])

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Päise riba ja punktisüsteem */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e1b36] via-[#0a1326] to-[#081020] border border-amber-400/20 p-5 sm:p-7 shadow-xl">
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenSeasonModal('list')}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/12 hover:bg-amber-400/20 border border-amber-400/30 text-amber-300 text-xs font-bold tracking-wider uppercase transition-colors cursor-pointer"
                title="Vaheta hooaega või üritust"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Hooaeg / üritus: {season}</span>
              </button>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => onOpenSeasonModal('settings')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#132242] hover:bg-[#1a2e59] border border-slate-700/80 hover:border-amber-400/40 text-slate-200 hover:text-amber-200 text-xs font-semibold transition-colors cursor-pointer"
                  title="Muuda mängu ja punktisummasid"
                >
                  <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>{gameName}</span>
                  <SlidersHorizontal className="w-3 h-3 opacity-70" />
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#132242] border border-slate-700/80 text-slate-200 text-xs font-semibold">
                  <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>{gameName}</span>
                </span>
              )}
            </div>
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white">
              Üldedetabel
            </h1>
            <p className="text-sm text-slate-300 max-w-xl">
              Ülikooli üldkoosolekute võistluste punktitabel. Punktid ja kohad arvutatakse
              automaatselt kõigi sisestatud võistluste põhjal.
            </p>
          </div>

          {/* Punktisüsteemi kaart (muutmisrežiimis klikitav) */}
          {canEdit ? (
            <button
              type="button"
              onClick={() => onOpenSeasonModal('settings')}
              title="Vajuta mängu ja punktisummade muutmiseks"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0 text-left group cursor-pointer"
            >
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-400/10 group-hover:bg-amber-400/15 border border-amber-400/30 text-center transition-colors">
                <div className="text-[11px] font-semibold text-amber-200/90">1. koht</div>
                <div className="text-lg font-black text-amber-300 tabular-nums">{scoring.first} p</div>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-300/10 group-hover:bg-slate-300/15 border border-slate-300/25 text-center transition-colors">
                <div className="text-[11px] font-semibold text-slate-300">2. koht</div>
                <div className="text-lg font-black text-slate-100 tabular-nums">{scoring.second} p</div>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-orange-500/10 group-hover:bg-orange-500/15 border border-orange-400/30 text-center transition-colors">
                <div className="text-[11px] font-semibold text-orange-200/90">3. koht</div>
                <div className="text-lg font-black text-orange-300 tabular-nums">{scoring.third} p</div>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-sky-500/10 group-hover:bg-sky-500/15 border border-sky-400/25 text-center transition-colors">
                <div className="text-[11px] font-semibold text-sky-200/90">Osales</div>
                <div className="text-lg font-black text-sky-300 tabular-nums">
                  {scoring.participated} p
                </div>
              </div>
            </button>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-400/10 border border-amber-400/30 text-center">
                <div className="text-[11px] font-semibold text-amber-200/90">1. koht</div>
                <div className="text-lg font-black text-amber-300 tabular-nums">{scoring.first} p</div>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-300/10 border border-slate-300/25 text-center">
                <div className="text-[11px] font-semibold text-slate-300">2. koht</div>
                <div className="text-lg font-black text-slate-100 tabular-nums">{scoring.second} p</div>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-orange-500/10 border border-orange-400/30 text-center">
                <div className="text-[11px] font-semibold text-orange-200/90">3. koht</div>
                <div className="text-lg font-black text-orange-300 tabular-nums">{scoring.third} p</div>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-sky-500/10 border border-sky-400/25 text-center">
                <div className="text-[11px] font-semibold text-sky-200/90">Osales</div>
                <div className="text-lg font-black text-sky-300 tabular-nums">
                  {scoring.participated} p
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Kiirstatistika */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0b1529]/90 border border-slate-800/90">
          <div className="flex items-center justify-between gap-2 text-slate-400 text-[11px] sm:text-xs font-semibold uppercase tracking-wider">
            <span className="truncate">Üldkoosolekuid</span>
            <CalendarDays className="w-4 h-4 text-amber-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white tabular-nums mt-2">
            {meetings.length}
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#0b1529]/90 border border-slate-800/90">
          <div className="flex items-center justify-between gap-2 text-slate-400 text-[11px] sm:text-xs font-semibold uppercase tracking-wider">
            <span className="truncate">Mängijaid</span>
            <Users className="w-4 h-4 text-sky-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white tabular-nums mt-2">
            {leaderboard.length}
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#0b1529]/90 border border-slate-800/90">
          <div className="flex items-center justify-between gap-2 text-slate-400 text-[11px] sm:text-xs font-semibold uppercase tracking-wider">
            <span className="truncate">Jagatud punkte</span>
            <Award className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white tabular-nums mt-2">
            {totalPointsAwarded}
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-400/12 to-[#0b1529] border border-amber-400/30">
          <div className="flex items-center justify-between gap-2 text-amber-300/90 text-[11px] sm:text-xs font-semibold uppercase tracking-wider">
            <span className="truncate">
              {leaders.length > 1 ? 'Hooaja liidrid' : 'Hooaja liider'}
            </span>
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
          </div>
          {leaders.length > 0 ? (
            <button
              type="button"
              onClick={() => onSelectPlayer(leaders[0].playerId)}
              className="mt-2 text-left group cursor-pointer w-full"
            >
              <div className="text-base sm:text-xl font-extrabold text-white group-hover:text-amber-300 transition-colors truncate">
                {leaders.map((l) => l.name).join(', ')}
              </div>
              <div className="text-xs font-bold text-amber-300 tabular-nums">
                {leaders[0].totalPoints} punkti
              </div>
            </button>
          ) : (
            <div className="text-base font-semibold text-slate-500 mt-2">Selgumisel</div>
          )}
        </div>
      </section>

      {/* Esikolmik (Poodium) */}
      {podiumTop3.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300/90 flex items-center gap-2">
            <Trophy className="w-4 h-4" />
            <span>Hooaja esikolmik</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            {podiumDisplay.map(({ entry, slot }) => {
              const isGold = entry.rank === 1 || (slot === 1 && entry.rank <= 1)
              const isSilver = !isGold && (entry.rank === 2 || slot === 2)
              const cardStyle = isGold
                ? 'from-amber-400/20 via-[#121e3a] to-[#0b1428] border-amber-400/50 shadow-[0_0_32px_rgba(245,197,66,0.14)] md:py-7'
                : isSilver
                  ? 'from-slate-300/15 via-[#101c35] to-[#0b1428] border-slate-300/40 shadow-[0_0_24px_rgba(203,213,225,0.08)] md:py-5'
                  : 'from-orange-500/18 via-[#101c35] to-[#0b1428] border-orange-400/40 shadow-[0_0_24px_rgba(234,88,12,0.1)] md:py-5'

              const badgeStyle = isGold
                ? 'bg-gradient-to-br from-amber-300 to-yellow-600 text-slate-950'
                : isSilver
                  ? 'bg-gradient-to-br from-slate-100 to-slate-400 text-slate-950'
                  : 'bg-gradient-to-br from-amber-600 to-orange-700 text-amber-50'

              const scoreColor = isGold
                ? 'text-amber-300'
                : isSilver
                  ? 'text-slate-100'
                  : 'text-orange-300'

              return (
                <button
                  key={entry.playerId}
                  type="button"
                  onClick={() => onSelectPlayer(entry.playerId)}
                  className={`w-full text-left p-5 rounded-2xl bg-gradient-to-b border transition-all hover:-translate-y-0.5 cursor-pointer ${cardStyle}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${badgeStyle}`}
                    >
                      {isGold ? (
                        <Trophy className="w-3.5 h-3.5" />
                      ) : isSilver ? (
                        <Medal className="w-3.5 h-3.5" />
                      ) : (
                        <Award className="w-3.5 h-3.5" />
                      )}
                      <span>{entry.rank}. koht</span>
                    </div>
                    <span className="text-xs font-medium text-slate-400 tabular-nums">
                      {entry.participations} osalemist
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="text-lg sm:text-xl font-extrabold text-white truncate">
                      {entry.name}
                    </div>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span
                        className={`text-4xl sm:text-5xl font-black tracking-tight tabular-nums ${scoreColor}`}
                      >
                        {entry.totalPoints}
                      </span>
                      <span className="text-sm font-semibold text-slate-400">punkti</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-700/40 flex items-center gap-3 text-xs font-semibold tabular-nums">
                    <span className="text-amber-300">1. kohti: {entry.firstPlaces}</span>
                    <span className="text-slate-300">2. kohti: {entry.secondPlaces}</span>
                    <span className="text-orange-300">3. kohti: {entry.thirdPlaces}</span>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Põhitabel */}
      <section className="rounded-2xl bg-[#0a1326]/95 border border-slate-800/90 shadow-xl overflow-hidden">
        {/* Tabeli päiseriba */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 border-b border-slate-800/80">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Otsi mängijat edetabelist..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#060c18] border border-slate-700/70 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadLeaderboardExcel(leaderboard, season)
                onNotify('success', 'Üldedetabel eksporditi Exceli (.xlsx) failina.')
              }}
              disabled={leaderboard.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#101e3b] hover:bg-[#162950] disabled:opacity-40 disabled:cursor-not-allowed text-amber-200 border border-amber-400/25 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                downloadLeaderboardCsv(leaderboard, season)
                onNotify('success', 'Üldedetabel eksporditi CSV failina.')
              }}
              disabled={leaderboard.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#101e3b] hover:bg-[#162950] disabled:opacity-40 disabled:cursor-not-allowed text-sky-200 border border-sky-400/25 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={onGoToMeetings}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Lisa üldkoosolek</span>
              </button>
            )}
          </div>
        </div>

        {/* Tühi seisund */}
        {leaderboard.length === 0 ? (
          <div className="p-10 sm:p-14 text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center text-amber-400">
              <Trophy className="w-8 h-8" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-lg sm:text-xl font-bold text-white">
                Punktitabel on veel tühi
              </h3>
              <p className="text-sm text-slate-400">
                {canEdit
                  ? 'Alustamiseks loo esimene üldkoosolek, lisa mängijaid või impordi olemasolevad tulemused otse Exceli (.xlsx) failist.'
                  : 'Selles punktitabelis pole veel tulemusi sisestatud. Tulemuste lisamiseks sisene muutmisrežiimi.'}
              </p>
            </div>
            {canEdit ? (
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onGoToMeetings}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
                >
                  <CalendarDays className="w-4 h-4" />
                  <span>Loo üldkoosolek</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenImportModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#132242] hover:bg-[#1a2e57] text-amber-200 border border-amber-400/30 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Impordi Excelist (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToPlayers}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>Lisa mängija</span>
                </button>
              </div>
            ) : (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onOpenEditLogin}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Sisene muutmisrežiimi</span>
                </button>
              </div>
            )}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Otsingule „{searchQuery}“ vastavaid mängijaid ei leitud.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#081021] border-b border-slate-800 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 pl-4 sm:pl-6 pr-3 w-20">Koht</th>
                  <th className="py-3.5 px-3">Mängija</th>
                  <th className="py-3.5 px-3 text-right">Punkte kokku</th>
                  <th className="py-3.5 px-3 text-center">Osalemisi</th>
                  <th className="py-3.5 px-3 text-center text-amber-300/90">1. kohti</th>
                  <th className="py-3.5 px-3 text-center text-slate-300">2. kohti</th>
                  <th className="py-3.5 pl-3 pr-4 sm:pr-6 text-center text-orange-300/90">
                    3. kohti
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredEntries.map((entry) => {
                  const hasPoints = entry.totalPoints > 0
                  const rowHighlight =
                    hasPoints && entry.rank === 1
                      ? 'bg-amber-400/[0.06] hover:bg-amber-400/[0.11]'
                      : hasPoints && entry.rank === 2
                        ? 'bg-slate-300/[0.045] hover:bg-slate-300/[0.08]'
                        : hasPoints && entry.rank === 3
                          ? 'bg-orange-500/[0.05] hover:bg-orange-500/[0.09]'
                          : 'hover:bg-[#0f1c36]/75'

                  return (
                    <tr
                      key={entry.playerId}
                      onClick={() => onSelectPlayer(entry.playerId)}
                      className={`transition-colors cursor-pointer ${rowHighlight}`}
                    >
                      <td className="py-3.5 pl-4 sm:pl-6 pr-3">
                        <RankBadge rank={entry.rank} hasPoints={hasPoints} />
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-white text-sm sm:text-base hover:text-amber-300 transition-colors">
                          {entry.name}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <span
                          className={`text-xl sm:text-2xl font-black tabular-nums ${
                            hasPoints && entry.rank === 1
                              ? 'text-amber-300'
                              : hasPoints && entry.rank === 2
                                ? 'text-slate-100'
                                : hasPoints && entry.rank === 3
                                  ? 'text-orange-300'
                                  : hasPoints
                                    ? 'text-amber-200/90'
                                    : 'text-slate-500'
                          }`}
                        >
                          {entry.totalPoints}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center text-sm sm:text-base font-semibold text-slate-200 tabular-nums">
                        {entry.participations}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-lg text-sm font-bold tabular-nums ${
                            entry.firstPlaces > 0
                              ? 'bg-amber-400/15 text-amber-300'
                              : 'text-slate-600'
                          }`}
                        >
                          {entry.firstPlaces}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-lg text-sm font-bold tabular-nums ${
                            entry.secondPlaces > 0
                              ? 'bg-slate-300/15 text-slate-200'
                              : 'text-slate-600'
                          }`}
                        >
                          {entry.secondPlaces}
                        </span>
                      </td>
                      <td className="py-3.5 pl-3 pr-4 sm:pr-6 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-lg text-sm font-bold tabular-nums ${
                            entry.thirdPlaces > 0
                              ? 'bg-orange-500/15 text-orange-300'
                              : 'text-slate-600'
                          }`}
                        >
                          {entry.thirdPlaces}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Tabeli jaluse vihje */}
        {leaderboard.length > 0 && (
          <div className="px-4 sm:px-6 py-3 bg-[#081021] border-t border-slate-800/80 text-[11px] sm:text-xs text-slate-400">
            <span>Vajuta mängija nimele, et näha personaalset statistikat.</span>
          </div>
        )}
      </section>
    </div>
  )
}
