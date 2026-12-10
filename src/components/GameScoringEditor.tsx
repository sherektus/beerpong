import { Gamepad2 } from 'lucide-react'
import type { Placement, ScoringConfig } from '../types'
import { GAME_PRESETS } from '../utils/scoring'

export type ScoringDraft = Record<Placement, string>

export interface GameScoringFieldErrors {
  seasonName?: boolean
  gameName?: boolean
  first?: boolean
  second?: boolean
  third?: boolean
  participated?: boolean
}

export function scoringToDraft(scoring: ScoringConfig): ScoringDraft {
  return {
    first: String(scoring.first),
    second: String(scoring.second),
    third: String(scoring.third),
    participated: String(scoring.participated),
  }
}

export function validateGameAndScoringForm(params: {
  requireSeasonName?: boolean
  seasonName?: string
  gameName: string
  scoringDraft: ScoringDraft
}): {
  ok: boolean
  scoring?: ScoringConfig
  fieldErrors: GameScoringFieldErrors
  missingLabels: string[]
  errorMessage: string | null
} {
  const fieldErrors: GameScoringFieldErrors = {}
  const missingLabels: string[] = []

  if (params.requireSeasonName && !params.seasonName?.trim()) {
    fieldErrors.seasonName = true
    missingLabels.push('Hooaja või ürituse nimi')
  }

  if (!params.gameName.trim()) {
    fieldErrors.gameName = true
    missingLabels.push('Mäng')
  }

  const fields: Array<{ key: Placement; label: string }> = [
    { key: 'first', label: '1. koha punktid' },
    { key: 'second', label: '2. koha punktid' },
    { key: 'third', label: '3. koha punktid' },
    { key: 'participated', label: 'Osalemise punktid' },
  ]

  const parsed: Partial<ScoringConfig> = {}
  for (const f of fields) {
    const raw = params.scoringDraft[f.key].trim().replace(',', '.')
    if (raw === '') {
      fieldErrors[f.key] = true
      missingLabels.push(f.label)
      continue
    }
    const num = Number(raw)
    if (!Number.isFinite(num) || num < 0 || num > 9999) {
      fieldErrors[f.key] = true
      missingLabels.push(`${f.label} (peab olema arv 0–9999)`)
      continue
    }
    parsed[f.key] = Math.round(num * 10) / 10
  }

  if (missingLabels.length > 0) {
    const prefix =
      missingLabels.length === 1
        ? 'Palun täida puuduv lahter: '
        : 'Palun täida puuduvad lahtrid: '
    return {
      ok: false,
      fieldErrors,
      missingLabels,
      errorMessage: `${prefix}${missingLabels.join(', ')}.`,
    }
  }

  return {
    ok: true,
    scoring: parsed as ScoringConfig,
    fieldErrors: {},
    missingLabels: [],
    errorMessage: null,
  }
}

interface GameScoringEditorProps {
  gameName: string
  scoringDraft: ScoringDraft
  fieldErrors?: GameScoringFieldErrors
  onChangeGameName: (value: string) => void
  onChangeScoringDraft: (next: ScoringDraft) => void
  compact?: boolean
  gamePlaceholder?: string
}

export function GameScoringEditor({
  gameName,
  scoringDraft,
  fieldErrors = {},
  onChangeGameName,
  onChangeScoringDraft,
  compact = false,
  gamePlaceholder = 'Nt. Beerpong, Mälumäng, Piljard, Flunkyball...',
}: GameScoringEditorProps) {
  const updatePoint = (key: Placement, raw: string) => {
    if (raw !== '' && !/^\d*([.,]\d*)?$/.test(raw)) return
    onChangeScoringDraft({ ...scoringDraft, [key]: raw })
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
          className={`w-full px-3.5 py-2 rounded-xl bg-[#050b16] border text-sm text-white placeholder:text-slate-500 focus:outline-none ${
            fieldErrors.gameName
              ? 'border-rose-500 focus:border-rose-400 ring-1 ring-rose-500/40'
              : 'border-slate-700/80 focus:border-amber-400'
          }`}
        />
      </div>

      {/* Punktisummad iga koha kohta */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Punktid iga koha eest
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div
            className={`p-2.5 rounded-xl border ${
              fieldErrors.first
                ? 'bg-rose-500/10 border-rose-500'
                : 'bg-amber-400/10 border-amber-400/30'
            }`}
          >
            <label className="block text-[11px] font-semibold text-amber-200 mb-1">
              1. koht
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={scoringDraft.first}
              onChange={(e) => updatePoint('first', e.target.value)}
              placeholder="10"
              className={`w-full px-2.5 py-1.5 rounded-lg bg-[#050b16] border text-base font-extrabold text-amber-300 tabular-nums placeholder:text-slate-600 focus:outline-none ${
                fieldErrors.first
                  ? 'border-rose-500 focus:border-rose-400'
                  : 'border-amber-400/30 focus:border-amber-400'
              }`}
            />
          </div>

          <div
            className={`p-2.5 rounded-xl border ${
              fieldErrors.second
                ? 'bg-rose-500/10 border-rose-500'
                : 'bg-slate-300/8 border-slate-300/25'
            }`}
          >
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              2. koht
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={scoringDraft.second}
              onChange={(e) => updatePoint('second', e.target.value)}
              placeholder="7"
              className={`w-full px-2.5 py-1.5 rounded-lg bg-[#050b16] border text-base font-extrabold text-slate-100 tabular-nums placeholder:text-slate-600 focus:outline-none ${
                fieldErrors.second
                  ? 'border-rose-500 focus:border-rose-400'
                  : 'border-slate-600/50 focus:border-amber-400'
              }`}
            />
          </div>

          <div
            className={`p-2.5 rounded-xl border ${
              fieldErrors.third
                ? 'bg-rose-500/10 border-rose-500'
                : 'bg-orange-500/10 border-orange-400/30'
            }`}
          >
            <label className="block text-[11px] font-semibold text-orange-200 mb-1">
              3. koht
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={scoringDraft.third}
              onChange={(e) => updatePoint('third', e.target.value)}
              placeholder="5"
              className={`w-full px-2.5 py-1.5 rounded-lg bg-[#050b16] border text-base font-extrabold text-orange-300 tabular-nums placeholder:text-slate-600 focus:outline-none ${
                fieldErrors.third
                  ? 'border-rose-500 focus:border-rose-400'
                  : 'border-orange-400/30 focus:border-amber-400'
              }`}
            />
          </div>

          <div
            className={`p-2.5 rounded-xl border ${
              fieldErrors.participated
                ? 'bg-rose-500/10 border-rose-500'
                : 'bg-sky-500/10 border-sky-400/25'
            }`}
          >
            <label className="block text-[11px] font-semibold text-sky-200 mb-1">
              Osales
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={scoringDraft.participated}
              onChange={(e) => updatePoint('participated', e.target.value)}
              placeholder="2"
              className={`w-full px-2.5 py-1.5 rounded-lg bg-[#050b16] border text-base font-extrabold text-sky-300 tabular-nums placeholder:text-slate-600 focus:outline-none ${
                fieldErrors.participated
                  ? 'border-rose-500 focus:border-rose-400'
                  : 'border-sky-400/30 focus:border-amber-400'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
