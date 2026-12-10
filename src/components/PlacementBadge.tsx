import { Award, Medal, Trophy, UserCheck } from 'lucide-react'
import type { Placement } from '../types'
import { getPointsForPlacement, PLACEMENT_LABELS } from '../utils/scoring'

interface PlacementBadgeProps {
  placement: Placement
  showPoints?: boolean
  size?: 'sm' | 'md'
}

export function PlacementBadge({
  placement,
  showPoints = false,
  size = 'md',
}: PlacementBadgeProps) {
  const points = getPointsForPlacement(placement)
  const label = PLACEMENT_LABELS[placement]

  const styles: Record<Placement, string> = {
    first:
      'bg-amber-400/15 text-amber-300 border-amber-400/40 shadow-[0_0_12px_rgba(245,197,66,0.12)]',
    second:
      'bg-slate-300/15 text-slate-200 border-slate-300/35 shadow-[0_0_10px_rgba(203,213,225,0.08)]',
    third:
      'bg-orange-500/15 text-orange-300 border-orange-400/40 shadow-[0_0_10px_rgba(249,115,22,0.1)]',
    participated: 'bg-sky-500/10 text-sky-300 border-sky-400/25',
  }

  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'
  const padding = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-semibold'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${padding} ${styles[placement]}`}
    >
      {placement === 'first' && <Trophy className={iconSize} />}
      {placement === 'second' && <Medal className={iconSize} />}
      {placement === 'third' && <Award className={iconSize} />}
      {placement === 'participated' && <UserCheck className={iconSize} />}
      <span>{label}</span>
      {showPoints && (
        <span className="opacity-80 tabular-nums font-bold">({points} p)</span>
      )}
    </span>
  )
}

interface RankBadgeProps {
  rank: number
  hasPoints: boolean
}

export function RankBadge({ rank, hasPoints }: RankBadgeProps) {
  if (hasPoints && rank === 1) {
    return (
      <div
        className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 text-slate-950 font-extrabold text-sm shadow-[0_0_18px_rgba(245,197,66,0.35)] tabular-nums"
        title="1. koht"
      >
        <Trophy className="w-4 h-4" />
      </div>
    )
  }
  if (hasPoints && rank === 2) {
    return (
      <div
        className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-slate-100 via-slate-300 to-slate-400 text-slate-950 font-extrabold text-sm shadow-[0_0_14px_rgba(226,232,240,0.25)] tabular-nums"
        title="2. koht"
      >
        2
      </div>
    )
  }
  if (hasPoints && rank === 3) {
    return (
      <div
        className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-amber-600 via-orange-500 to-amber-800 text-amber-50 font-extrabold text-sm shadow-[0_0_14px_rgba(217,119,6,0.28)] tabular-nums"
        title="3. koht"
      >
        3
      </div>
    )
  }
  return (
    <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-800/70 border border-slate-700/60 text-slate-300 font-bold text-sm tabular-nums">
      {rank}
    </div>
  )
}
