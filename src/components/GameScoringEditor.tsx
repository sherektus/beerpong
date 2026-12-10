import { Gamepad2 } from 'lucide-react'
import type { ScoringConfig } from '../types'
import { GAME_PRESETS } from '../utils/scoring'

interface GameScoringEditorProps {
  gameName: string
  scoring: ScoringConfig
  onChangeGameName: (value: string) => void
  onChangeScoring: (next: ScoringConfig) => void
  compact?: boolean
  gamePlaceholder?: string
}

export function GameScoringEditor({
  gameName,
  scoring,
  onChangeGameName,
  onChangeScoring,
  compact = false,
  gamePlaceholder = 'Nt. Beerpong, Mälumäng, Piljard, Flunkyball...',
}: GameScoringEditorProps) {
  const updatePoint = (key: keyof ScoringConfig, raw: string) => {
    if (raw === '') {
      onChangeScoring({ ...scoring, [key]: 0 })
      return
    }
    const parsed = Number(raw)
    if (!Number.isFinite(parsed) || parsed < 0) return
    onChangeScoring({ ...scoring, [key]: Math.min(9999, parsed) })
  }

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      {/* Mängu valik */}
      <div className="space-y-2">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
          <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
          <span>Mäng</span>
        </label>

        <div className="flex flex-wrap gap-1.5">
          {GAME_PRESETS.map((preset) => {
            const isSelected =
              gameName.trim().toLocaleLowerCase('et') ===
              preset.name.toLocaleLowerCase('et')
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => onChangeGameName(preset.name)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                    : 'bg-[#060c18] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {preset.name}
              </button>
            )
          })}
        </div>

        <input
          type="text"
          value={gameName}
          onChange={(e) => onChangeGameName(e.target.value)}
          placeholder={gamePlaceholder}
          maxLength={60}
          className="w-full px-3.5 py-2 rounded-xl bg-[#050b16] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
        />
      </div>

      {/* Punktisummad iga koha kohta */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Punktid iga koha eest
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-xl bg-amber-400/10 border border-amber-400/30">
            <label className="block text-[11px] font-semibold text-amber-200 mb-1">
              1. koht
            </label>
            <input
              type="number"
              min={0}
              max={9999}
              step="any"
              value={scoring.first}
              onChange={(e) => updatePoint('first', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#050b16] border border-amber-400/30 text-base font-extrabold text-amber-300 tabular-nums focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="p-2.5 rounded-xl bg-slate-300/8 border border-slate-300/25">
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              2. koht
            </label>
            <input
              type="number"
              min={0}
              max={9999}
              step="any"
              value={scoring.second}
              onChange={(e) => updatePoint('second', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#050b16] border border-slate-600/50 text-base font-extrabold text-slate-100 tabular-nums focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="p-2.5 rounded-xl bg-orange-500/10 border border-orange-400/30">
            <label className="block text-[11px] font-semibold text-orange-200 mb-1">
              3. koht
            </label>
            <input
              type="number"
              min={0}
              max={9999}
              step="any"
              value={scoring.third}
              onChange={(e) => updatePoint('third', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#050b16] border border-orange-400/30 text-base font-extrabold text-orange-300 tabular-nums focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-400/25">
            <label className="block text-[11px] font-semibold text-sky-200 mb-1">
              Osales
            </label>
            <input
              type="number"
              min={0}
              max={9999}
              step="any"
              value={scoring.participated}
              onChange={(e) => updatePoint('participated', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#050b16] border border-sky-400/30 text-base font-extrabold text-sky-300 tabular-nums focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
