import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  HardDriveDownload,
  HardDriveUpload,
  KeyRound,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type {
  AppData,
  ExcelImportPreview,
  ExcelValueMode,
  LeaderboardEntry,
} from '../types'
import {
  downloadAllResultsExcel,
  downloadImportTemplateExcel,
  downloadLeaderboardCsv,
  downloadLeaderboardExcel,
  parseExcelFile,
  triggerFileDownload,
} from '../utils/excel'
import { formatEstonianDate, getTodayIsoDate } from '../utils/scoring'
import { parseBackupJson, serializeBackupJson } from '../utils/storage'

interface DataModalProps {
  isOpen: boolean
  initialSection?: 'import' | 'export' | 'backup' | 'security'
  canEdit: boolean
  data: AppData
  leaderboard: LeaderboardEntry[]
  onClose: () => void
  onOpenEditLogin: () => void
  onImportExcel: (preview: ExcelImportPreview, mode: 'merge' | 'replace') => void
  onRestoreBackup: (restored: AppData) => void
  onRequestClearAll: () => void
  onChangePasscode: (
    currentPasscode: string,
    newPasscode: string,
  ) => Promise<{ ok: boolean; error?: string }>
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void
}

export function DataModal({
  isOpen,
  initialSection = 'import',
  canEdit,
  data,
  leaderboard,
  onClose,
  onOpenEditLogin,
  onImportExcel,
  onRestoreBackup,
  onRequestClearAll,
  onChangePasscode,
  onNotify,
}: DataModalProps) {
  const [section, setSection] = useState<'import' | 'export' | 'backup' | 'security'>(
    initialSection,
  )
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [valueMode, setValueMode] = useState<ExcelValueMode>('auto')
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge')
  const [preview, setPreview] = useState<ExcelImportPreview | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)
  const [isParsing, setIsParsing] = useState(false)

  const [backupCandidate, setBackupCandidate] = useState<AppData | null>(null)
  const [backupFileName, setBackupFileName] = useState<string>('')
  const [backupError, setBackupError] = useState<string | null>(null)

  const [currentPasscode, setCurrentPasscode] = useState('')
  const [newPasscode, setNewPasscode] = useState('')
  const [confirmPasscode, setConfirmPasscode] = useState('')
  const [passcodeError, setPasscodeError] = useState<string | null>(null)
  const [isUpdatingPasscode, setIsUpdatingPasscode] = useState(false)

  const excelInputRef = useRef<HTMLInputElement>(null)
  const backupInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen) {
      setSection(!canEdit && initialSection !== 'export' ? 'export' : initialSection)
    } else {
      setSelectedFile(null)
      setPreview(null)
      setParseError(null)
      setBackupCandidate(null)
      setBackupFileName('')
      setBackupError(null)
      setCurrentPasscode('')
      setNewPasscode('')
      setConfirmPasscode('')
      setPasscodeError(null)
    }
  }, [isOpen, initialSection])

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  const analyzeExcelFile = async (file: File, mode: ExcelValueMode) => {
    setIsParsing(true)
    setParseError(null)
    try {
      const result = await parseExcelFile(file, mode)
      setPreview(result)
    } catch (err) {
      setPreview(null)
      setParseError(
        err instanceof Error ? err.message : 'Exceli faili lugemine ebaõnnestus.',
      )
    } finally {
      setIsParsing(false)
    }
  }

  const handleExcelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setSelectedFile(file)
    await analyzeExcelFile(file, valueMode)
    e.target.value = ''
  }

  const handleValueModeChange = async (nextMode: ExcelValueMode) => {
    setValueMode(nextMode)
    if (selectedFile) {
      await analyzeExcelFile(selectedFile, nextMode)
    }
  }

  const handleConfirmExcelImport = () => {
    if (!preview) return
    onImportExcel(preview, importMode)
    onClose()
  }

  const handleDownloadBackup = () => {
    const json = serializeBackupJson(data)
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' })
    const seasonSlug =
      data.season
        .toLocaleLowerCase('et')
        .replace(/[^a-z0-9õäöüšž]+/gi, '-')
        .replace(/^-+|-+$/g, '') || 'hooaeg'
    triggerFileDownload(blob, `beerpong-${seasonSlug}-varukoopia-${getTodayIsoDate()}.json`)
    onNotify('success', 'Andmete varukoopia (.json) laaditi alla.')
  }

  const handleBackupFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBackupError(null)
    setBackupCandidate(null)
    try {
      const text = await file.text()
      const parsed = parseBackupJson(text)
      setBackupCandidate(parsed)
      setBackupFileName(file.name)
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'Varukoopia faili lugemine ebaõnnestus.',
      )
    } finally {
      e.target.value = ''
    }
  }

  const handleConfirmRestore = () => {
    if (!backupCandidate) return
    onRestoreBackup(backupCandidate)
    onClose()
  }

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasscodeError(null)
    if (!currentPasscode) {
      setPasscodeError('Sisesta praegune administraatori parool.')
      return
    }
    if (newPasscode.length < 8 || newPasscode.length > 72) {
      setPasscodeError('Uus parool peab olema vähemalt 8 märki pikk (kuni 72 märki).')
      return
    }
    if (newPasscode !== confirmPasscode) {
      setPasscodeError('Uus parool ja kinnitus ei ühti.')
      return
    }
    setIsUpdatingPasscode(true)
    const res = await onChangePasscode(currentPasscode, newPasscode)
    setIsUpdatingPasscode(false)
    if (!res.ok) {
      setPasscodeError(res.error ?? 'Parooli muutmine ebaõnnestus.')
      return
    }
    setCurrentPasscode('')
    setNewPasscode('')
    setConfirmPasscode('')
    onNotify('success', 'Administraatori parool muudeti edukalt! Kõik teised sessioonid logiti välja.')
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0b1428] border border-amber-400/25 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Päis */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-slate-800 bg-[#0e1a33]">
          <div>
            <h2 id="data-modal-title" className="text-lg sm:text-xl font-extrabold text-white">
              Andmete import, eksport ja varukoopia
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {data.season} • {data.meetings.length} üldkoosolekut • {data.players.length} mängijat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Sulge"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sektsiooni vahelehed */}
        {canEdit ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-2 bg-[#081021] border-b border-slate-800/80">
            <button
              type="button"
              onClick={() => setSection('import')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                section === 'import'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Exceli import</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('export')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                section === 'export'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Eksport</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('backup')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                section === 'backup'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <HardDriveDownload className="w-4 h-4 shrink-0" />
              <span>Varukoopia</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('security')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                section === 'security'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>Parool</span>
            </button>
          </div>
        ) : (
          <div className="px-5 sm:px-6 py-3 bg-[#081021] border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="text-xs text-slate-300">
              Vaatamisrežiimis saad andmeid eksportida. Importimiseks, taastamiseks ja koodi
              muutmiseks sisene muutmisrežiimi.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenEditLogin()
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shrink-0 transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Sisene muutmisrežiimi</span>
            </button>
          </div>
        )}

        {/* Sisu */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {canEdit && section === 'import' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0e1a33]/80 border border-slate-700/50 text-xs sm:text-sm text-slate-300 space-y-2">
                <p className="font-semibold text-amber-300">
                  Toetatud Exceli (.xlsx / .xls) failide kujud:
                </p>
                <ul className="list-disc list-inside space-y-1 text-slate-300/90">
                  <li>
                    <strong className="text-white">Rida-realt tabel:</strong> veerud{' '}
                    <code className="text-amber-200">Üldkoosolek</code>,{' '}
                    <code className="text-amber-200">Kuupäev</code>,{' '}
                    <code className="text-amber-200">Mängija</code>,{' '}
                    <code className="text-amber-200">Tulemus</code> (või{' '}
                    <code className="text-amber-200">Punktid</code>).
                  </li>
                  <li>
                    <strong className="text-white">Maatriks-tabel:</strong> esimeses veerus mängijate
                    nimed ja järgmistes veergudes iga üldkoosolek (tulemuseks kas{' '}
                    <code className="text-amber-200">1. koht / 2 / 3 / Osales</code> või punktid{' '}
                    <code className="text-amber-200">10 / 7 / 5 / 2</code>).
                  </li>
                </ul>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      downloadImportTemplateExcel()
                      onNotify('info', 'Exceli impordimall laaditi alla.')
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Laadi alla Exceli näidismall (.xlsx)</span>
                  </button>
                </div>
              </div>

              {/* Faili valik */}
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleExcelFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => excelInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl border-2 border-dashed border-amber-400/40 hover:border-amber-400/75 bg-[#091225] hover:bg-[#0d1933] text-amber-200 font-semibold text-sm transition-all cursor-pointer"
                >
                  <Upload className="w-5 h-5 text-amber-400" />
                  <span>
                    {selectedFile ? `Valitud: ${selectedFile.name}` : 'Vali Exceli (.xlsx) fail'}
                  </span>
                </button>

                <div className="sm:w-52">
                  <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Lahtrite väärtused
                  </label>
                  <select
                    value={valueMode}
                    onChange={(e) => handleValueModeChange(e.target.value as ExcelValueMode)}
                    className="w-full px-3 py-2 rounded-xl bg-[#070e1d] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-amber-400"
                  >
                    <option value="auto">Tuvasta automaatselt</option>
                    <option value="placement">Kohad (1, 2, 3, Osales)</option>
                    <option value="points">Punktid (10, 7, 5, 2)</option>
                  </select>
                </div>
              </div>

              {isParsing && (
                <div className="flex items-center gap-2 text-sm text-amber-300">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Analüüsin Exceli faili...</span>
                </div>
              )}

              {parseError && (
                <div className="flex items-start gap-2.5 p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 text-sm text-rose-200">
                  <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}

              {preview && (
                <div className="space-y-4 p-4 rounded-xl bg-[#091226] border border-emerald-500/35">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Fail loeti edukalt! Eelvaade:</span>
                    </div>
                    <span className="text-xs text-slate-400">
                      Kuju: {preview.detectedFormat === 'long' ? 'Rida-realt' : 'Maatriks'} •
                      Tõlgendus:{' '}
                      {preview.detectedValueMode === 'points' ? 'Punktid (10/7/5/2)' : 'Kohad (1/2/3/Osales)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="p-3 rounded-lg bg-[#0e1a33] border border-slate-700/50">
                      <div className="text-xl font-extrabold text-white tabular-nums">
                        {preview.meetingsCount}
                      </div>
                      <div className="text-xs text-slate-400">Üldkoosolekut</div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#0e1a33] border border-slate-700/50">
                      <div className="text-xl font-extrabold text-amber-300 tabular-nums">
                        {preview.playersCount}
                      </div>
                      <div className="text-xs text-slate-400">Mängijat</div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#0e1a33] border border-slate-700/50">
                      <div className="text-xl font-extrabold text-emerald-300 tabular-nums">
                        {preview.resultsCount}
                      </div>
                      <div className="text-xs text-slate-400">Tulemust</div>
                    </div>
                  </div>

                  {/* Tuvastatud koosolekud */}
                  <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-800 divide-y divide-slate-800/80 bg-[#070e1d]">
                    {preview.meetings.map((m, idx) => (
                      <div
                        key={`${m.name}-${idx}`}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-slate-200">{m.name}</span>
                        <span className="text-slate-400 tabular-nums">
                          {formatEstonianDate(m.date)} • {m.results.length} tulemust
                        </span>
                      </div>
                    ))}
                  </div>

                  {preview.warnings.length > 0 && (
                    <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 space-y-1 max-h-28 overflow-y-auto">
                      <p className="font-bold">Märkused ({preview.warnings.length}):</p>
                      {preview.warnings.slice(0, 6).map((w, i) => (
                        <p key={i}>• {w}</p>
                      ))}
                      {preview.warnings.length > 6 && (
                        <p>... ja veel {preview.warnings.length - 6} märkust.</p>
                      )}
                    </div>
                  )}

                  {/* Impordi režiim */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                        importMode === 'merge'
                          ? 'bg-amber-400/10 border-amber-400/50'
                          : 'bg-[#0c162b] border-slate-700/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="import-mode"
                        checked={importMode === 'merge'}
                        onChange={() => setImportMode('merge')}
                        className="mt-1 accent-amber-400"
                      />
                      <div className="text-xs">
                        <div className="font-bold text-white">Liida olemasolevate andmetega</div>
                        <div className="text-slate-400 mt-0.5">
                          Lisab uued mängijad ja koosolekud olemasolevate juurde.
                        </div>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                        importMode === 'replace'
                          ? 'bg-rose-500/10 border-rose-500/50'
                          : 'bg-[#0c162b] border-slate-700/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="import-mode"
                        checked={importMode === 'replace'}
                        onChange={() => setImportMode('replace')}
                        className="mt-1 accent-rose-500"
                      />
                      <div className="text-xs">
                        <div className="font-bold text-white">Asenda kõik andmed</div>
                        <div className="text-slate-400 mt-0.5">
                          Kustutab senised andmed ja asendab faili sisuga.
                        </div>
                      </div>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmExcelImport}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
                  >
                    Impordi {preview.resultsCount} tulemust rakendusse
                  </button>
                </div>
              )}
            </div>
          )}

          {section === 'export' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-[#0e1a33] border border-slate-700/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm sm:text-base">
                      Kõik tulemused Exceli failina (.xlsx)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Sisaldab 4 töölehte: Üldedetabel, Kõik tulemused, Koosolekute maatriks ja
                      Üldkoosolekud. Saab hiljem uuesti importida.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadAllResultsExcel(data)
                    onNotify('success', 'Kõik tulemused eksporditi Exceli (.xlsx) failina.')
                  }}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm shrink-0 transition-colors cursor-pointer"
                >
                  Laadi alla (.xlsx)
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#0e1a33] border border-slate-700/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-400/15 text-amber-300 border border-amber-400/30">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm sm:text-base">
                      Üldedetabel Exceli failina (.xlsx)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Hooaja/ürituse „{data.season}“ edetabel koos kohtade, punktide, osalemiste ja
                      poodiumitega.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadLeaderboardExcel(leaderboard, data.season)
                    onNotify('success', 'Üldedetabel eksporditi Exceli (.xlsx) failina.')
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#16284d] hover:bg-[#1e3564] text-amber-200 border border-amber-400/30 font-semibold text-sm shrink-0 transition-colors cursor-pointer"
                >
                  Laadi alla (.xlsx)
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#0e1a33] border border-slate-700/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/30">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm sm:text-base">
                      Üldedetabel CSV failina (.csv)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Semikooloniga eraldatud UTF-8 fail eesti täpitähtede toega (avaneb otse Excelis).
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadLeaderboardCsv(leaderboard, data.season)
                    onNotify('success', 'Üldedetabel eksporditi CSV failina.')
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#16284d] hover:bg-[#1e3564] text-sky-200 border border-sky-400/30 font-semibold text-sm shrink-0 transition-colors cursor-pointer"
                >
                  Laadi alla (.csv)
                </button>
              </div>
            </div>
          )}

          {canEdit && section === 'backup' && (
            <div className="space-y-4">
              {/* Varukoopia allalaadimine */}
              <div className="p-4 rounded-xl bg-[#0e1a33] border border-slate-700/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-400/15 text-amber-300 border border-amber-400/30">
                    <HardDriveDownload className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm sm:text-base">
                      Salvesta varukoopia (.json)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Salvestab kõik mängijad, üldkoosolekud ja tulemused ühte faili, et saaksid
                      andmed igal ajal taastada või teise seadmesse viia.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm shrink-0 transition-colors cursor-pointer"
                >
                  Loo varukoopia
                </button>
              </div>

              {/* Varukoopia taastamine */}
              <div className="p-4 rounded-xl bg-[#0e1a33] border border-slate-700/50 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/30">
                    <HardDriveUpload className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm sm:text-base">
                      Taasta andmed varukoopiast (.json)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Vali varem salvestatud JSON-varukoopia fail. Taastamine asendab praegused
                      rakenduse andmed.
                    </p>
                  </div>
                </div>

                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleBackupFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-xl border-2 border-dashed border-sky-400/35 hover:border-sky-400/70 bg-[#081022] hover:bg-[#0c1730] text-sky-200 font-semibold text-sm transition-all cursor-pointer"
                >
                  {backupFileName
                    ? `Valitud varukoopia: ${backupFileName}`
                    : 'Vali varukoopia (.json) fail'}
                </button>

                {backupError && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{backupError}</span>
                  </div>
                )}

                {backupCandidate && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 space-y-3">
                    <p className="text-xs sm:text-sm text-emerald-200 font-medium">
                      Varukoopia on kehtiv: <strong>{backupCandidate.players.length} mängijat</strong>{' '}
                      ja <strong>{backupCandidate.meetings.length} üldkoosolekut</strong> (hooaeg{' '}
                      {backupCandidate.season}).
                    </p>
                    <button
                      type="button"
                      onClick={handleConfirmRestore}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm transition-colors cursor-pointer"
                    >
                      Taasta andmed varukoopiast (asendab praegused andmed)
                    </button>
                  </div>
                )}
              </div>

              {/* Kõigi andmete tühjendamine */}
              <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-rose-300 text-sm">Tühjenda kõik andmed</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Eemaldab kõik mängijad ja üldkoosolekud. Soovitame enne teha varukoopia.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={data.players.length === 0 && data.meetings.length === 0}
                  onClick={() => {
                    onClose()
                    onRequestClearAll()
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 border border-rose-500/35 font-semibold text-xs sm:text-sm shrink-0 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Tühjenda</span>
                </button>
              </div>
            </div>
          )}

          {canEdit && section === 'security' && (
            <form onSubmit={handlePasscodeSubmit} className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0e1a33] border border-slate-700/50 space-y-1">
                <h3 className="font-bold text-white text-sm sm:text-base">
                  Muuda administraatori parooli
                </h3>
                <p className="text-xs text-slate-400">
                  Parooli muutmisel logitakse kõik teised seadmed automaatselt välja. Parooli
                  kontrollitakse serveripoolselt Supabase Auth kaudu ning andmebaasi kaitsevad Row
                  Level Security (RLS) reeglid.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Praegune parool
                  </label>
                  <input
                    type="password"
                    value={currentPasscode}
                    onChange={(e) => setCurrentPasscode(e.target.value)}
                    placeholder="Sisesta praegune parool"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Uus parool (vähemalt 8 märki)
                  </label>
                  <input
                    type="password"
                    value={newPasscode}
                    onChange={(e) => setNewPasscode(e.target.value)}
                    placeholder="Sisesta uus tugev parool"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Korda uut parooli
                  </label>
                  <input
                    type="password"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="Sisesta uus parool uuesti"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {passcodeError && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{passcodeError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isUpdatingPasscode}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-sm transition-colors cursor-pointer"
              >
                {isUpdatingPasscode ? 'Salvestan uut parooli...' : 'Salvesta uus parool'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
