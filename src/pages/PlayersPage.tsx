import {
  BarChart3,
  Check,
  Edit3,
  KeyRound,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { RankBadge } from '../components/PlacementBadge'
import type { LeaderboardEntry, Player } from '../types'

interface PlayersPageProps {
  season: string
  canEdit: boolean
  players: Player[]
  leaderboard: LeaderboardEntry[]
  onOpenEditLogin: () => void
  onAddPlayer: (name: string) => { ok: boolean; error?: string }
  onRenamePlayer: (playerId: string, newName: string) => { ok: boolean; error?: string }
  onRequestDeletePlayer: (player: Player, participations: number) => void
  onSelectPlayer: (playerId: string) => void
}

export function PlayersPage({
  season,
  canEdit,
  players,
  leaderboard,
  onOpenEditLogin,
  onAddPlayer,
  onRenamePlayer,
  onRequestDeletePlayer,
  onSelectPlayer,
}: PlayersPageProps) {
  const [newPlayerName, setNewPlayerName] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players])

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('et')
    if (!q) return leaderboard
    return leaderboard.filter((e) => e.name.toLocaleLowerCase('et').includes(q))
  }, [leaderboard, searchQuery])

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const res = onAddPlayer(newPlayerName)
    if (!res.ok) {
      setAddError(res.error ?? 'Mängija lisamine ebaõnnestus.')
      return
    }
    setNewPlayerName('')
    setAddError(null)
  }

  const startEditing = (entry: LeaderboardEntry) => {
    setEditingId(entry.playerId)
    setEditingName(entry.name)
    setEditError(null)
  }

  const saveEdit = (playerId: string) => {
    const res = onRenamePlayer(playerId, editingName)
    if (!res.ok) {
      setEditError(res.error ?? 'Nime muutmine ebaõnnestus.')
      return
    }
    setEditingId(null)
    setEditingName('')
    setEditError(null)
  }

  return (
    <div className="space-y-6">
      {/* Päis + Uue mängija lisamine */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0e1b36] to-[#091224] border border-amber-400/20 p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div>
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-black text-white">
              Mängijad
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Kõik hooaja/ürituse „{season}“ mängijad ({players.length}). Uus mängija ilmub kohe ka
              üldedetabelisse.
            </p>
          </div>

          {canEdit ? (
            <form
              onSubmit={handleAddSubmit}
              className="w-full lg:w-auto flex flex-col sm:flex-row gap-2.5"
            >
              <div className="flex-1 sm:w-72">
                <input
                  type="text"
                  value={newPlayerName}
                  onChange={(e) => {
                    setNewPlayerName(e.target.value)
                    if (addError) setAddError(null)
                  }}
                  placeholder="Sisesta uue mängija nimi..."
                  className="w-full px-4 py-2.5 rounded-xl bg-[#060c18] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition-all shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Lisa mängija</span>
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={onOpenEditLogin}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/35 font-bold text-sm transition-colors self-start lg:self-auto cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>Muutmiseks sisene koodiga</span>
            </button>
          )}
        </div>
        {addError && (
          <p className="mt-2.5 text-xs font-semibold text-rose-400 lg:text-right">{addError}</p>
        )}
      </section>

      {/* Otsing ja nimekiri */}
      <section className="rounded-2xl bg-[#0a1326]/95 border border-slate-800/90 shadow-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Otsi mängijat nime järgi..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#060c18] border border-slate-700/70 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70"
            />
          </div>
          <span className="text-xs text-slate-400">
            Vajuta mängija nimele, et avada tema statistika ja kõik tulemused.
          </span>
        </div>

        {players.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-400">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-white">Mängijaid pole veel lisatud</h3>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Lisa ülaloleva vormi kaudu esimene mängija või lisa mängijaid otse üldkoosoleku
              tulemuste sisestamise vaates.
            </p>
          </div>
        ) : filteredPlayers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Otsingule „{searchQuery}“ vastavaid mängijaid ei leitud.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#081021] border-b border-slate-800 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 pl-4 sm:pl-6 pr-3">Mängija</th>
                  <th className="py-3.5 px-3 text-right">Hooaja punktid</th>
                  <th className="py-3.5 px-3 text-center">Osalemisi</th>
                  <th className="py-3.5 px-3 text-center text-amber-300/90">1. kohti</th>
                  <th className="py-3.5 px-3 text-center text-slate-300">2. kohti</th>
                  <th className="py-3.5 px-3 text-center text-orange-300/90">3. kohti</th>
                  <th className="py-3.5 pl-3 pr-4 sm:pr-6 text-right">Tegevused</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredPlayers.map((entry) => {
                  const player = playerMap.get(entry.playerId)
                  const isEditing = editingId === entry.playerId

                  return (
                    <tr
                      key={entry.playerId}
                      className="hover:bg-[#0f1c36]/75 transition-colors"
                    >
                      <td className="py-3.5 pl-4 sm:pl-6 pr-3">
                        {isEditing ? (
                          <div className="space-y-1 max-w-xs">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveEdit(entry.playerId)
                                  if (e.key === 'Escape') {
                                    setEditingId(null)
                                    setEditError(null)
                                  }
                                }}
                                autoFocus
                                className="w-full px-3 py-1.5 rounded-lg bg-[#060c18] border border-amber-400/60 text-sm text-white font-semibold focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => saveEdit(entry.playerId)}
                                className="p-1.5 rounded-lg bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer"
                                title="Salvesta"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(null)
                                  setEditError(null)
                                }}
                                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                                title="Tühista"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                            {editError && (
                              <p className="text-xs text-rose-400 font-medium">{editError}</p>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(entry.playerId)}
                            className="flex items-center gap-3 text-left group cursor-pointer"
                          >
                            <RankBadge rank={entry.rank} hasPoints={entry.totalPoints > 0} />
                            <div>
                              <div className="font-bold text-white group-hover:text-amber-300 transition-colors text-sm sm:text-base">
                                {entry.name}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {entry.totalPoints > 0
                                  ? `${entry.rank}. koht edetabelis`
                                  : 'Ootab esimest tulemust'}
                              </div>
                            </div>
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right">
                        <span className="text-xl font-black text-amber-300 tabular-nums">
                          {entry.totalPoints}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-center text-sm font-semibold text-slate-200 tabular-nums">
                        {entry.participations}
                      </td>

                      <td className="py-3.5 px-3 text-center text-sm font-bold text-amber-300 tabular-nums">
                        {entry.firstPlaces}
                      </td>

                      <td className="py-3.5 px-3 text-center text-sm font-bold text-slate-200 tabular-nums">
                        {entry.secondPlaces}
                      </td>

                      <td className="py-3.5 px-3 text-center text-sm font-bold text-orange-300 tabular-nums">
                        {entry.thirdPlaces}
                      </td>

                      <td className="py-3.5 pl-3 pr-4 sm:pr-6">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(entry.playerId)}
                            className="p-2 rounded-lg text-slate-300 hover:text-amber-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
                            title="Vaata personaalset statistikat"
                          >
                            <BarChart3 className="w-4 h-4" />
                          </button>
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditing(entry)}
                                className="p-2 rounded-lg text-slate-300 hover:text-sky-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
                                title="Muuda mängija nime"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {player && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRequestDeletePlayer(player, entry.participations)
                                  }
                                  className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                  title="Kustuta mängija"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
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
