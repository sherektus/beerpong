import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'

interface PasscodeModalProps {
  isOpen: boolean
  isSubmitting: boolean
  error: string | null
  onSubmit: (passcode: string, remember: boolean) => Promise<boolean>
  onClose: () => void
}

export function PasscodeGate({
  isOpen,
  isSubmitting,
  error,
  onSubmit,
  onClose,
}: PasscodeModalProps) {
  const [passcode, setPasscode] = useState('')
  const [showPasscode, setShowPasscode] = useState(false)
  const [remember, setRemember] = useState(true)

  useEffect(() => {
    if (!isOpen) {
      setPasscode('')
      setShowPasscode(false)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passcode.trim() || isSubmitting) return
    const ok = await onSubmit(passcode, remember)
    if (ok) {
      setPasscode('')
      onClose()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="passcode-modal-title"
      onClick={() => {
        if (!isSubmitting) onClose()
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#0b1428] border border-amber-400/25 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-800 bg-[#0e1a33]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-300 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 id="passcode-modal-title" className="text-base sm:text-lg font-extrabold text-white">
                Sisene muutmisrežiimi
              </h2>
              <p className="text-xs text-slate-400">
                Edetabelit saad vaadata vabalt, muutmiseks on vaja koodi.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Sulge"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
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
                placeholder="Sisesta muutmiskood..."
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
              Jäta muutmiskood selles seadmes meelde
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

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 font-semibold text-sm border border-slate-700 transition-colors cursor-pointer"
            >
              Tühista
            </button>
            <button
              type="submit"
              disabled={!passcode.trim() || isSubmitting}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Kontrollin...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Ava muutmisrežiim</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
