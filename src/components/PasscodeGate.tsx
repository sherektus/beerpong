import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trophy,
} from 'lucide-react'
import { useState } from 'react'

interface PasscodeGateProps {
  isCheckingStored: boolean
  isSubmitting: boolean
  error: string | null
  onSubmit: (passcode: string, remember: boolean) => Promise<void>
}

export function PasscodeGate({
  isCheckingStored,
  isSubmitting,
  error,
  onSubmit,
}: PasscodeGateProps) {
  const [passcode, setPasscode] = useState('')
  const [showPasscode, setShowPasscode] = useState(false)
  const [remember, setRemember] = useState(true)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passcode.trim() || isSubmitting) return
    await onSubmit(passcode, remember)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Brändi päis */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 text-slate-950 flex items-center justify-center shadow-[0_0_36px_rgba(245,197,66,0.3)]">
            <Trophy className="w-8 h-8 stroke-[2.2]" />
          </div>
          <div>
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-black tracking-tight text-white">
              BEERPONGI <span className="text-amber-400">2026/2027</span>
            </h1>
            <p className="text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase mt-1">
              Üldkoosolekute punktitabel
            </p>
          </div>
        </div>

        {/* Sisenemise kaart */}
        <div className="rounded-2xl bg-[#0b1428]/95 border border-amber-400/25 shadow-2xl overflow-hidden">
          {isCheckingStored ? (
            <div className="p-10 flex flex-col items-center justify-center gap-3 text-slate-300">
              <Loader2 className="w-7 h-7 text-amber-400 animate-spin" />
              <p className="text-sm font-medium">Ühendan ühise punktitabeliga...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-5">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-amber-400/12 border border-amber-400/30 text-amber-300 shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    Sisesta ligipääsukood
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5 leading-relaxed">
                    Koodiga saad näha teiste sisestatud tulemusi ja teha ühisesse tabelisse
                    muudatusi.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="passcode-input"
                  className="block text-xs font-semibold text-slate-400 uppercase tracking-wider"
                >
                  Ligipääsukood
                </label>
                <div className="relative">
                  <input
                    id="passcode-input"
                    type={showPasscode ? 'text' : 'password'}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    autoFocus
                    autoComplete="current-password"
                    placeholder="Sisesta kood..."
                    disabled={isSubmitting}
                    className="w-full pl-4 pr-11 py-3 rounded-xl bg-[#060c18] border border-slate-700/80 focus:border-amber-400 text-white text-sm sm:text-base placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/25 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
                    aria-label={showPasscode ? 'Peida kood' : 'Näita koodi'}
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-4 h-4 rounded accent-amber-400 cursor-pointer"
                />
                <span className="text-xs sm:text-sm text-slate-300">
                  Jäta kood selles seadmes meelde
                </span>
              </label>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs sm:text-sm text-rose-200"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={!passcode.trim() || isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Kontrollin koodi...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Sisene punktitabelisse</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-slate-500">
          Kõik muudatused sünkroonitakse reaalajas pilveandmebaasi.
        </p>
      </div>
    </div>
  )
}
