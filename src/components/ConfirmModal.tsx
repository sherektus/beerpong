import { AlertCircle, AlertTriangle, Loader2, ShieldAlert, X } from 'lucide-react'
import { useEffect, useState } from 'react'

export interface DoubleControlConfig {
  keyword: string
  verifyPassword: (password: string) => Promise<{ ok: boolean; error?: string }>
}

interface ConfirmModalProps {
  isOpen: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'warning'
  doubleControl?: DoubleControlConfig
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Kustuta',
  cancelLabel = 'Tühista',
  variant = 'danger',
  doubleControl,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const [acknowledged, setAcknowledged] = useState(false)
  const [typedKeyword, setTypedKeyword] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isVerifying, setIsVerifying] = useState(false)

  useEffect(() => {
    if (!isOpen) {
      setAcknowledged(false)
      setTypedKeyword('')
      setAdminPassword('')
      setError(null)
      setIsVerifying(false)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isVerifying) onCancel()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, isVerifying, onCancel])

  if (!isOpen) return null

  const keywordMatches = doubleControl
    ? typedKeyword.trim().toUpperCase() === doubleControl.keyword.toUpperCase()
    : true

  const canSubmit = doubleControl
    ? acknowledged && keywordMatches && adminPassword.trim().length > 0 && !isVerifying
    : !isVerifying

  const handleConfirmClick = async () => {
    if (!doubleControl) {
      onConfirm()
      return
    }

    setError(null)
    if (!acknowledged) {
      setError('Märgi kinnitusruut enne jätkamist.')
      return
    }
    if (!keywordMatches) {
      setError(`Sisesta kinnitussõna täpselt: ${doubleControl.keyword}`)
      return
    }
    if (!adminPassword.trim()) {
      setError('Sisesta administraatori parool topeltkontrolliks.')
      return
    }

    setIsVerifying(true)
    const verification = await doubleControl.verifyPassword(adminPassword)
    setIsVerifying(false)

    if (!verification.ok) {
      setError(verification.error ?? 'Administraatori parooli kontroll ebaõnnestus.')
      return
    }

    setAdminPassword('')
    onConfirm()
  }

  const confirmClass =
    variant === 'danger'
      ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/40'
      : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg shadow-amber-950/40'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={() => {
        if (!isVerifying) onCancel()
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#0d172d] border border-slate-700/70 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div
              className={`flex items-center justify-center w-10 h-10 rounded-xl shrink-0 ${
                variant === 'danger'
                  ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                  : 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
              }`}
            >
              {doubleControl ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <h3 id="confirm-modal-title" className="text-lg font-bold text-slate-100">
              {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={isVerifying}
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Sulge"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm leading-relaxed text-slate-300">{message}</p>

          {doubleControl && (
            <div className="p-4 rounded-xl bg-rose-950/25 border border-rose-500/35 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-rose-300">
                Administraatori topeltkontroll
              </p>

              <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  disabled={isVerifying}
                  onChange={(e) => {
                    setAcknowledged(e.target.checked)
                    setError(null)
                  }}
                  className="mt-0.5 accent-rose-500"
                />
                <span>Saan aru, et see toiming muudab või eemaldab hulgiandmeid.</span>
              </label>

              <div>
                <label
                  htmlFor="double-control-keyword"
                  className="block text-[11px] font-semibold text-slate-300 mb-1"
                >
                  Kinnitamiseks kirjuta sõna{' '}
                  <code className="px-1.5 py-0.5 rounded bg-slate-900 text-rose-300 font-bold">
                    {doubleControl.keyword}
                  </code>
                </label>
                <input
                  id="double-control-keyword"
                  type="text"
                  value={typedKeyword}
                  disabled={isVerifying}
                  onChange={(e) => {
                    setTypedKeyword(e.target.value)
                    setError(null)
                  }}
                  placeholder={doubleControl.keyword}
                  autoComplete="off"
                  className="w-full px-3 py-2 rounded-xl bg-[#060c18] border border-slate-700 focus:border-rose-400 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="double-control-password"
                  className="block text-[11px] font-semibold text-slate-300 mb-1"
                >
                  Sisesta administraatori parool uuesti
                </label>
                <input
                  id="double-control-password"
                  type="password"
                  value={adminPassword}
                  disabled={isVerifying}
                  onChange={(e) => {
                    setAdminPassword(e.target.value)
                    setError(null)
                  }}
                  placeholder="Administraatori parool..."
                  autoComplete="current-password"
                  className="w-full px-3 py-2 rounded-xl bg-[#060c18] border border-slate-700 focus:border-rose-400 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-4 bg-[#091122] border-t border-slate-800/80">
          <button
            type="button"
            disabled={isVerifying}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => {
              void handleConfirmClick()
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${confirmClass}`}
          >
            {isVerifying && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isVerifying ? 'Kontrollin...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
