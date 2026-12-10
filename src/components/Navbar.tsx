import {
  CalendarDays,
  ChevronDown,
  Cloud,
  CloudOff,
  Database,
  HelpCircle,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Trophy,
  Users,
} from 'lucide-react'
import type { SyncStatus } from '../hooks/useBeerpongData'
import type { ActiveTab } from '../types'

import {
  formatCompactSyncTime,
  formatFullSyncTime,
  formatHeaderGameTitle,
} from '../utils/scoring'

interface NavbarProps {
  activeTab: ActiveTab
  activeSeason: string
  activeGameName: string
  seasonsCount: number
  isSwitchingSeason: boolean
  canEdit: boolean
  onSelectTab: (tab: ActiveTab) => void
  onOpenSeasonModal: () => void
  onOpenGuideModal: () => void
  onOpenDataModal: () => void
  onOpenEditLogin: () => void
  onRefresh: () => void
  onLock: () => void
  syncStatus: SyncStatus
  lastSyncedAt: string | null
  meetingsCount: number
  playersCount: number
}

export function Navbar({
  activeTab,
  activeSeason,
  activeGameName,
  seasonsCount,
  isSwitchingSeason,
  canEdit,
  onSelectTab,
  onOpenSeasonModal,
  onOpenGuideModal,
  onOpenDataModal,
  onOpenEditLogin,
  onRefresh,
  onLock,
  syncStatus,
  lastSyncedAt,
  meetingsCount,
  playersCount,
}: NavbarProps) {
  const navItems: Array<{
    id: ActiveTab
    label: string
    icon: typeof Trophy
    badge?: number
  }> = [
    { id: 'leaderboard', label: 'Üldedetabel', icon: Trophy },
    { id: 'meetings', label: 'Üldkoosolekud', icon: CalendarDays, badge: meetingsCount },
    { id: 'players', label: 'Mängijad', icon: Users, badge: playersCount },
  ]

  const isBusy = syncStatus === 'saving' || syncStatus === 'refreshing' || isSwitchingSeason
  const compactTime = formatCompactSyncTime(lastSyncedAt)
  const fullTime = formatFullSyncTime(lastSyncedAt)

  const syncLabel =
    syncStatus === 'saving'
      ? 'Salvestan...'
      : syncStatus === 'refreshing' || isSwitchingSeason
        ? 'Uuendan...'
        : syncStatus === 'error'
          ? 'Salvestamise viga'
          : compactTime
            ? `Salvestatud ${compactTime}`
            : 'Salvestatud'

  const syncTooltip =
    syncStatus === 'saving'
      ? 'Salvestan muudatusi pilve...'
      : syncStatus === 'refreshing' || isSwitchingSeason
        ? 'Laen uusimaid andmeid pilvest...'
        : syncStatus === 'error'
          ? 'Sünkroonimise viga – vajuta uuesti proovimiseks'
          : fullTime
            ? `Viimati salvestatud / uuendatud: ${fullTime} (vajuta värskendamiseks)`
            : 'Pilves sünkroonitud – vajuta värskendamiseks'

  return (
    <header className="sticky top-0 z-40 border-b border-amber-400/15 bg-[#070e1d]/90 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-2 sm:gap-3 h-16 sm:h-20">
          {/* Logo + hooaja/ürituse valija */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 overflow-hidden">
            <button
              type="button"
              onClick={() => onSelectTab('leaderboard')}
              className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 text-slate-950 shadow-[0_0_24px_rgba(245,197,66,0.28)] hover:scale-105 transition-transform shrink-0 cursor-pointer"
              aria-label="Avalehele"
            >
              <Trophy className="w-5 h-5 stroke-[2.2]" />
            </button>

            <div className="min-w-0 overflow-hidden">
              <div className="flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectTab('leaderboard')}
                  className="font-[var(--font-display)] font-extrabold tracking-tight text-sm sm:text-base leading-tight text-white truncate max-w-full cursor-pointer text-left"
                >
                  {formatHeaderGameTitle(activeGameName)}
                </button>
                <button
                  type="button"
                  onClick={onOpenSeasonModal}
                  title="Vaheta hooaega või üritust"
                  className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 font-extrabold text-[11px] sm:text-xs max-w-full sm:max-w-[160px] xl:max-w-[135px] shrink-0 transition-colors cursor-pointer"
                >
                  <span className="truncate">{activeSeason}</span>
                  {seasonsCount > 1 && (
                    <span className="hidden sm:inline-flex items-center justify-center px-1 rounded bg-amber-400/20 text-[10px] font-bold text-amber-200 tabular-nums shrink-0">
                      {seasonsCount}
                    </span>
                  )}
                  <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                </button>
              </div>
              <p className="hidden sm:block text-[11px] font-semibold tracking-[0.06em] text-slate-400 uppercase truncate">
                Üldkoosolekute punktitabel
              </p>
            </div>
          </div>

          {/* Desktop navigeerimine */}
          <nav
            className="hidden xl:flex items-center gap-1 p-1 rounded-2xl bg-[#0b152b] border border-slate-700/50 shrink-0"
            aria-label="Põhimenüü"
          >
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-[0_0_18px_rgba(245,197,66,0.25)]'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[11px] font-bold rounded-md tabular-nums ${
                        isActive
                          ? 'bg-slate-950/20 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Parempoolsed tööriistad: sünkroonimine, juhend, andmed, lukusta */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isBusy}
              title={syncTooltip}
              aria-label={syncLabel}
              className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-70 ${
                syncStatus === 'error'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : isBusy
                    ? 'bg-amber-400/12 border-amber-400/35 text-amber-200'
                    : 'bg-[#0d1932] hover:bg-[#132447] border-emerald-500/30 text-emerald-300'
              }`}
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : syncStatus === 'error' ? (
                <CloudOff className="w-4 h-4 shrink-0" />
              ) : (
                <Cloud className="w-4 h-4 shrink-0" />
              )}
              <RefreshCw className="w-3 h-3 opacity-70 hidden sm:block shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenGuideModal}
              title="Kasutusjuhend"
              className="flex items-center gap-1.5 px-2 sm:px-2.5 py-2 rounded-xl text-xs sm:text-[13px] font-semibold bg-[#0e1a33] hover:bg-[#16284f] text-slate-200 hover:text-amber-300 border border-slate-700/70 hover:border-amber-400/40 transition-all cursor-pointer"
              aria-label="Ava kasutusjuhend"
            >
              <HelpCircle className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="hidden sm:inline">Juhend</span>
            </button>

            <button
              type="button"
              onClick={onOpenDataModal}
              className="flex items-center gap-1.5 px-2 sm:px-2.5 py-2 rounded-xl text-xs sm:text-[13px] font-semibold bg-[#101e3b] hover:bg-[#16284f] text-amber-300 border border-amber-400/30 hover:border-amber-400/50 transition-all cursor-pointer"
              aria-label="Andmed"
            >
              <Database className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Andmed</span>
            </button>

            {canEdit ? (
              <button
                type="button"
                onClick={onLock}
                title="Lukusta muutmisrežiim (tagasi vaatamisrežiimi)"
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-2 rounded-xl text-xs sm:text-[13px] font-semibold bg-emerald-500/12 hover:bg-rose-500/15 text-emerald-300 hover:text-rose-300 border border-emerald-500/35 hover:border-rose-500/40 transition-colors cursor-pointer"
                aria-label="Lukusta muutmisrežiim"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Lukusta</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenEditLogin}
                title="Sisene koodiga muutmisrežiimi"
                className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-xl text-xs sm:text-[13px] font-extrabold bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-md shadow-amber-500/15 transition-all cursor-pointer"
                aria-label="Sisene muutmisrežiimi"
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Muuda</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobiili / tahvli navigeerimine */}
        <nav
          className="xl:hidden grid grid-cols-3 gap-1.5 pb-3"
          aria-label="Mobiilimenüü"
        >
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center justify-center gap-1.5 px-1.5 sm:px-2.5 py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'bg-[#0c162c] text-slate-300 border border-slate-800 hover:bg-[#11203f] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`hidden sm:inline-flex px-1.5 py-0.5 text-[10px] font-bold rounded-md tabular-nums ${
                      isActive
                        ? 'bg-slate-950/20 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
