import * as XLSX from 'xlsx'
import type {
  AppData,
  ExcelImportPreview,
  ExcelValueMode,
  LeaderboardEntry,
  Placement,
} from '../types'
import {
  calculateLeaderboard,
  formatEstonianDate,
  getMeetingScoring,
  getPointsForPlacement,
  getTodayIsoDate,
  normalizePlayerName,
  PLACEMENT_LABELS,
  sortMeetingsByDateAsc,
} from './scoring'

// --- Helper: failide allalaadimine brauseris ---
export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// --- CSV eksport (Üldedetabel, UTF-8 BOM eesti täpitähtede jaoks) ---
export function generateLeaderboardCsv(entries: LeaderboardEntry[]): string {
  const headers = [
    'Koht',
    'Mängija',
    'Punkte kokku',
    'Osalemisi',
    '1. kohti',
    '2. kohti',
    '3. kohti',
  ]

  const escapeCell = (value: string | number): string => {
    const str = String(value)
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  const rows = entries.map((e) => [
    e.rank,
    e.name,
    e.totalPoints,
    e.participations,
    e.firstPlaces,
    e.secondPlaces,
    e.thirdPlaces,
  ])

  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(';'))
  return '\uFEFF' + lines.join('\r\n')
}

function slugifySeason(season: string): string {
  return (
    season
      .toLocaleLowerCase('et')
      .replace(/[^a-z0-9õäöüšž]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'hooaeg'
  )
}

export function downloadLeaderboardCsv(entries: LeaderboardEntry[], season = '2026/2027'): void {
  const csv = generateLeaderboardCsv(entries)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const dateStr = getTodayIsoDate()
  triggerFileDownload(blob, `beerpong-${slugifySeason(season)}-uldedetabel-${dateStr}.csv`)
}

// --- Excel (.xlsx) eksport: ainult üldedetabel ---
export function buildLeaderboardWorkbook(entries: LeaderboardEntry[]): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()
  const rows = entries.map((e) => ({
    Koht: e.rank,
    Mängija: e.name,
    'Punkte kokku': e.totalPoints,
    Osalemisi: e.participations,
    '1. kohti': e.firstPlaces,
    '2. kohti': e.secondPlaces,
    '3. kohti': e.thirdPlaces,
  }))

  const ws = XLSX.utils.json_to_sheet(rows, {
    header: [
      'Koht',
      'Mängija',
      'Punkte kokku',
      'Osalemisi',
      '1. kohti',
      '2. kohti',
      '3. kohti',
    ],
  })
  ws['!cols'] = [
    { wch: 8 },
    { wch: 28 },
    { wch: 15 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
  ]
  XLSX.utils.book_append_sheet(wb, ws, 'Üldedetabel')
  return wb
}

export function downloadLeaderboardExcel(entries: LeaderboardEntry[], season = '2026/2027'): void {
  const wb = buildLeaderboardWorkbook(entries)
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  triggerFileDownload(
    blob,
    `beerpong-${slugifySeason(season)}-uldedetabel-${getTodayIsoDate()}.xlsx`,
  )
}

// --- Excel (.xlsx) eksport: kõik tulemused + edetabel + maatriks + koosolekud ---
export function buildFullResultsWorkbook(data: AppData): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()
  const leaderboard = calculateLeaderboard(data.players, data.meetings, data.scoring)
  const meetingsAsc = sortMeetingsByDateAsc(data.meetings)
  const playerMap = new Map(data.players.map((p) => [p.id, p.name]))

  // 1. Üldedetabel
  const lbRows = leaderboard.map((e) => ({
    Koht: e.rank,
    Mängija: e.name,
    'Punkte kokku': e.totalPoints,
    Osalemisi: e.participations,
    '1. kohti': e.firstPlaces,
    '2. kohti': e.secondPlaces,
    '3. kohti': e.thirdPlaces,
  }))
  const wsLb = XLSX.utils.json_to_sheet(lbRows, {
    header: [
      'Koht',
      'Mängija',
      'Punkte kokku',
      'Osalemisi',
      '1. kohti',
      '2. kohti',
      '3. kohti',
    ],
  })
  wsLb['!cols'] = [
    { wch: 8 },
    { wch: 28 },
    { wch: 15 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
  ]
  XLSX.utils.book_append_sheet(wb, wsLb, 'Üldedetabel')

  // 2. Kõik tulemused (rida-realt – parim formaat tagasi importimiseks)
  const resultRows: Array<Record<string, string | number>> = []
  for (const meeting of meetingsAsc) {
    const meetingScoring = getMeetingScoring(meeting, data.scoring)
    for (const res of meeting.results) {
      const playerName = playerMap.get(res.playerId)
      if (!playerName) continue
      resultRows.push({
        Üldkoosolek: meeting.name,
        Kuupäev: meeting.date,
        Mängija: playerName,
        Tulemus: PLACEMENT_LABELS[res.placement],
        Punktid: getPointsForPlacement(res.placement, meetingScoring),
      })
    }
  }
  const wsResults = XLSX.utils.json_to_sheet(resultRows, {
    header: ['Üldkoosolek', 'Kuupäev', 'Mängija', 'Tulemus', 'Punktid'],
  })
  wsResults['!cols'] = [
    { wch: 26 },
    { wch: 14 },
    { wch: 26 },
    { wch: 14 },
    { wch: 10 },
  ]
  XLSX.utils.book_append_sheet(wb, wsResults, 'Kõik tulemused')

  // 3. Koosolekute maatriks (Mängijad ridadel, koosolekud veergudes)
  const matrixHeader = [
    'Mängija',
    ...meetingsAsc.map((m) => `${m.name} (${formatEstonianDate(m.date)})`),
    'Punkte kokku',
  ]
  const matrixAoA: Array<Array<string | number>> = [matrixHeader]
  for (const entry of leaderboard) {
    const row: Array<string | number> = [entry.name]
    for (const meeting of meetingsAsc) {
      const found = meeting.results.find((r) => r.playerId === entry.playerId)
      row.push(found ? PLACEMENT_LABELS[found.placement] : '')
    }
    row.push(entry.totalPoints)
    matrixAoA.push(row)
  }
  const wsMatrix = XLSX.utils.aoa_to_sheet(matrixAoA)
  wsMatrix['!cols'] = [
    { wch: 26 },
    ...meetingsAsc.map(() => ({ wch: 20 })),
    { wch: 14 },
  ]
  XLSX.utils.book_append_sheet(wb, wsMatrix, 'Koosolekute maatriks')

  // 4. Üldkoosolekud
  const meetingRows = meetingsAsc.map((m) => ({
    Üldkoosolek: m.name,
    Kuupäev: m.date,
    Osalejaid: m.results.length,
  }))
  const wsMeetings = XLSX.utils.json_to_sheet(meetingRows, {
    header: ['Üldkoosolek', 'Kuupäev', 'Osalejaid'],
  })
  wsMeetings['!cols'] = [{ wch: 28 }, { wch: 14 }, { wch: 12 }]
  XLSX.utils.book_append_sheet(wb, wsMeetings, 'Üldkoosolekud')

  return wb
}

export function downloadAllResultsExcel(data: AppData): void {
  const wb = buildFullResultsWorkbook(data)
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  triggerFileDownload(
    blob,
    `beerpong-${slugifySeason(data.season)}-koik-tulemused-${getTodayIsoDate()}.xlsx`,
  )
}

// --- Exceli impordimall (.xlsx) kasutajale abiks ---
export function downloadImportTemplateExcel(): void {
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet([
    ['Üldkoosolek', 'Kuupäev', 'Mängija', 'Tulemus'],
    ['Üldkoosolek #1', '2026-09-15', 'Eesnimi Perenimi', '1. koht'],
    ['Üldkoosolek #1', '2026-09-15', 'Teine Mängija', '2. koht'],
    ['Üldkoosolek #1', '2026-09-15', 'Kolmas Mängija', '3. koht'],
    ['Üldkoosolek #1', '2026-09-15', 'Neljas Mängija', 'Osales'],
  ])
  ws['!cols'] = [{ wch: 22 }, { wch: 14 }, { wch: 24 }, { wch: 14 }]
  XLSX.utils.book_append_sheet(wb, ws, 'Kõik tulemused')

  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  triggerFileDownload(blob, 'beerpong-impordi-mall.xlsx')
}

// --- Exceli (.xlsx) nutikas import ---

function tryParseDateValue(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear()
    const m = String(value.getMonth() + 1).padStart(2, '0')
    const d = String(value.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }

  if (typeof value === 'number' && value > 20000 && value < 80000) {
    const parsed = XLSX.SSF.parse_date_code(value)
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`
    }
  }

  const str = String(value).trim()
  if (!str) return null

  // YYYY-MM-DD
  const isoMatch = str.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/)
  if (isoMatch) {
    const [, y, m, d] = isoMatch
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
  }
  // DD.MM.YYYY or DD/MM/YYYY
  const euMatch = str.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/)
  if (euMatch) {
    const [, d, m, y] = euMatch
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
  }

  return null
}

function parseDateValue(value: unknown, fallbackDate: string): string {
  return tryParseDateValue(value) ?? fallbackDate
}

function extractDateFromHeader(header: string, fallbackDate: string): { cleanName: string; date: string } {
  const date = parseDateValue(header, fallbackDate)
  // Eemaldab sulgudes oleva kuupäeva, kui see oli kujul "Üldkoosolek #1 (15.09.2026)"
  const cleanName = header
    .replace(/\s*\(\s*\d{1,4}[./-]\d{1,2}[./-]\d{1,4}\s*\)\s*$/, '')
    .trim()
  return { cleanName: cleanName || header.trim(), date }
}

function parsePlacementCell(
  value: unknown,
  mode: 'placement' | 'points',
): Placement | null {
  if (value === null || value === undefined) return null
  const raw = String(value).trim()
  if (!raw || raw === '-' || raw === '—' || raw === '0' || raw.toLowerCase() === 'ei osalenud') {
    return null
  }

  const lower = raw.toLocaleLowerCase('et')

  // Selged tekstilised väärtused
  if (
    lower === '1. koht' ||
    lower === '1.koht' ||
    lower === 'esimene' ||
    lower === 'i koht' ||
    lower === '1st'
  ) {
    return 'first'
  }
  if (
    lower === '2. koht' ||
    lower === '2.koht' ||
    lower === 'teine' ||
    lower === 'ii koht' ||
    lower === '2nd'
  ) {
    return 'second'
  }
  if (
    lower === '3. koht' ||
    lower === '3.koht' ||
    lower === 'kolmas' ||
    lower === 'iii koht' ||
    lower === '3rd'
  ) {
    return 'third'
  }
  if (
    lower === 'osales' ||
    lower === 'osalemine' ||
    lower === 'o' ||
    lower === 'x' ||
    lower === 'jah' ||
    lower === 'yes' ||
    lower === 'participated'
  ) {
    return 'participated'
  }

  // Numbrilised väärtused (nt "10", "10 p", "7", "5", "2", "1", "2.", "3.")
  const numMatch = lower.match(/^(\d+)\.?\s*(p|pt|punkti|koht)?$/)
  if (numMatch) {
    const num = Number(numMatch[1])
    const suffix = numMatch[2] || ''

    if (suffix === 'koht') {
      if (num === 1) return 'first'
      if (num === 2) return 'second'
      if (num === 3) return 'third'
      if (num >= 4) return 'participated'
      return null
    }

    if (suffix === 'p' || suffix === 'pt' || suffix === 'punkti') {
      if (num === 10) return 'first'
      if (num === 7) return 'second'
      if (num === 5) return 'third'
      if (num === 2) return 'participated'
      return null
    }

    if (mode === 'points') {
      if (num === 10) return 'first'
      if (num === 7) return 'second'
      if (num === 5) return 'third'
      if (num === 2) return 'participated'
      return null
    } else {
      if (num === 1) return 'first'
      if (num === 2) return 'second'
      if (num === 3) return 'third'
      if (num === 10) return 'first'
      if (num === 7) return 'second'
      if (num === 5) return 'third'
      if (num >= 4) return 'participated'
      return null
    }
  }

  return null
}

function detectValueMode(values: unknown[], requestedMode: ExcelValueMode): 'placement' | 'points' {
  if (requestedMode === 'placement' || requestedMode === 'points') {
    return requestedMode
  }
  let pointLikeCount = 0
  let placementLikeCount = 0

  for (const val of values) {
    if (val === null || val === undefined) continue
    const str = String(val).trim().toLocaleLowerCase('et')
    if (!str) continue

    if (str === '10' || str === '7' || str === '5' || /^(10|7|5|2)\s*(p|pt|punkti)$/.test(str)) {
      pointLikeCount++
    } else if (
      str === '1' ||
      str === '1.' ||
      str === '3' ||
      str === '3.' ||
      str.includes('koht') ||
      str === 'osales' ||
      str === 'x' ||
      str === 'o'
    ) {
      placementLikeCount++
    }
  }

  return pointLikeCount > placementLikeCount ? 'points' : 'placement'
}

const SUMMARY_COLUMN_PATTERNS = [
  /^koht$/i,
  /^rank$/i,
  /^nr\.?$/i,
  /^#$/,
  /^punkte?\s*kokku$/i,
  /^kokku$/i,
  /^summa$/i,
  /^total$/i,
  /^punktid$/i,
  /^osalemisi$/i,
  /^osalemised$/i,
  /^1\.?\s*koht/i,
  /^2\.?\s*koht/i,
  /^3\.?\s*koht/i,
  /^keskmine$/i,
]

function isSummaryColumn(header: string): boolean {
  const h = header.trim()
  if (!h) return true
  return SUMMARY_COLUMN_PATTERNS.some((re) => re.test(h))
}

function findHeaderIndex(headers: string[], candidates: RegExp[]): number {
  return headers.findIndex((h) => candidates.some((re) => re.test(h.trim())))
}

export function parseExcelWorkbook(
  workbook: XLSX.WorkBook,
  valueMode: ExcelValueMode = 'auto',
): ExcelImportPreview {
  if (!workbook.SheetNames.length) {
    throw new Error('Exceli fail ei sisalda ühtegi töölehte.')
  }

  // Eelistame meie enda eksporditud lehte "Kõik tulemused" või "Tulemused"
  const preferredSheetName =
    workbook.SheetNames.find((n) => /^(kõik\s+tulemused|tulemused|results)$/i.test(n.trim())) ||
    workbook.SheetNames.find((n) => /^(koosolekute\s+maatriks|maatriks)$/i.test(n.trim())) ||
    workbook.SheetNames[0]

  const sheet = workbook.Sheets[preferredSheetName]
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  })

  // Leia esimene mittetühi päiserida
  const headerRowIndex = rows.findIndex(
    (row) => Array.isArray(row) && row.filter((c) => String(c ?? '').trim() !== '').length >= 2,
  )
  if (headerRowIndex === -1) {
    throw new Error('Exceli töölehel ei leitud loetavat tabelit.')
  }

  const rawHeaders = rows[headerRowIndex].map((c) => String(c ?? '').trim())
  const dataRows = rows.slice(headerRowIndex + 1)

  const playerColIdx = findHeaderIndex(rawHeaders, [
    /^mängija(\s+nimi)?$/i,
    /^nimi$/i,
    /^osaleja$/i,
    /^player(\s+name)?$/i,
    /^name$/i,
  ])
  const meetingColIdx = findHeaderIndex(rawHeaders, [
    /^üldkoosolek$/i,
    /^koosolek$/i,
    /^võistlus$/i,
    /^etapp$/i,
    /^meeting$/i,
    /^event$/i,
  ])
  const resultColIdx = findHeaderIndex(rawHeaders, [
    /^tulemus$/i,
    /^koht$/i,
    /^placement$/i,
    /^result$/i,
    /^punktid$/i,
    /^points$/i,
  ])
  const dateColIdx = findHeaderIndex(rawHeaders, [/^kuupäev$/i, /^date$/i, /^aeg$/i])

  const warnings: string[] = []
  const today = getTodayIsoDate()

  // --- FORMAAT 1: Rida-realt tabel (Üldkoosolek | Kuupäev | Mängija | Tulemus) ---
  if (playerColIdx !== -1 && meetingColIdx !== -1 && resultColIdx !== -1) {
    const sampleValues = dataRows.map((r) => (Array.isArray(r) ? r[resultColIdx] : null))
    const resolvedMode = detectValueMode(sampleValues, valueMode)

    const meetingsMap = new Map<
      string,
      {
        name: string
        date: string | null
        results: Map<string, { playerName: string; placement: Placement }>
      }
    >()
    const lastKeyByMeetingName = new Map<string, string>()
    let lastMeetingName = ''

    for (let i = 0; i < dataRows.length; i++) {
      const row = dataRows[i]
      if (!Array.isArray(row)) continue
      const rawMeetingName = String(row[meetingColIdx] ?? '').trim()
      const playerName = normalizePlayerName(String(row[playerColIdx] ?? ''))
      const rawVal = row[resultColIdx]

      if (rawMeetingName) {
        lastMeetingName = rawMeetingName
      }
      const meetingName = rawMeetingName || lastMeetingName
      if (!meetingName || !playerName) continue

      const placement = parsePlacementCell(rawVal, resolvedMode)
      if (!placement) {
        if (String(rawVal ?? '').trim() !== '') {
          warnings.push(`Rida ${headerRowIndex + i + 2}: tundmatu tulemus „${String(rawVal)}“ (${playerName}).`)
        }
        continue
      }

      const nameKey = meetingName.toLocaleLowerCase('et')
      const explicitDate = dateColIdx !== -1 ? tryParseDateValue(row[dateColIdx]) : null

      let meetingKey: string
      if (explicitDate) {
        // Kui sama nimega koosolek loodi varem tühja kuupäevaga, liidame selle sama koosoleku külge
        const undatedKey = `${nameKey}__`
        const datedKey = `${nameKey}__${explicitDate}`
        if (meetingsMap.has(undatedKey) && !meetingsMap.has(datedKey)) {
          const existingUndated = meetingsMap.get(undatedKey)!
          existingUndated.date = explicitDate
          meetingsMap.delete(undatedKey)
          meetingsMap.set(datedKey, existingUndated)
        }
        meetingKey = datedKey
        lastKeyByMeetingName.set(nameKey, datedKey)
      } else {
        // Tühi/ühendatud kuupäeva lahter: kasuta sama koosoleku viimati nähtud kuupäeva
        meetingKey = lastKeyByMeetingName.get(nameKey) ?? `${nameKey}__`
        if (!lastKeyByMeetingName.has(nameKey)) {
          lastKeyByMeetingName.set(nameKey, meetingKey)
        }
      }

      if (!meetingsMap.has(meetingKey)) {
        meetingsMap.set(meetingKey, {
          name: meetingName,
          date: explicitDate,
          results: new Map(),
        })
      }

      const m = meetingsMap.get(meetingKey)!
      const pKey = playerName.toLocaleLowerCase('et')
      if (m.results.has(pKey)) {
        warnings.push(
          `Topeltkanne eirati: mängija „${playerName}“ esines üldkoosolekul „${meetingName}“ mitu korda.`,
        )
        continue
      }
      m.results.set(pKey, { playerName, placement })
    }

    const meetings = Array.from(meetingsMap.values()).map((m) => ({
      name: m.name,
      date: m.date ?? today,
      results: Array.from(m.results.values()),
    }))

    const uniquePlayers = new Set<string>()
    let resultsCount = 0
    for (const m of meetings) {
      for (const r of m.results) {
        uniquePlayers.add(r.playerName.toLocaleLowerCase('et'))
        resultsCount++
      }
    }

    if (resultsCount === 0) {
      throw new Error('Failist ei leitud ühtegi kehtivat tulemust.')
    }

    return {
      detectedFormat: 'long',
      detectedValueMode: resolvedMode,
      meetingsCount: meetings.length,
      playersCount: uniquePlayers.size,
      resultsCount,
      warnings,
      meetings,
    }
  }

  // --- FORMAAT 2: Maatriks (Mängija ridadel, iga üldkoosolek eraldi veerus) ---
  const resolvedPlayerCol = playerColIdx !== -1 ? playerColIdx : 0
  const meetingColumns: Array<{ idx: number; name: string; date: string }> = []

  for (let col = 0; col < rawHeaders.length; col++) {
    if (col === resolvedPlayerCol) continue
    const header = rawHeaders[col]
    if (!header || isSummaryColumn(header)) continue
    const { cleanName, date } = extractDateFromHeader(header, today)
    meetingColumns.push({ idx: col, name: cleanName, date })
  }

  if (meetingColumns.length === 0) {
    throw new Error(
      'Faili struktuuri ei õnnestunud tuvastada. Veendu, et failis oleks veerud „Üldkoosolek“, „Kuupäev“, „Mängija“, „Tulemus“ või maatriks, kus esimeses veerus on mängijad ja järgmistes veergudes üldkoosolekud.',
    )
  }

  const allCellValues: unknown[] = []
  for (const row of dataRows) {
    if (!Array.isArray(row)) continue
    for (const mc of meetingColumns) {
      allCellValues.push(row[mc.idx])
    }
  }
  const resolvedMode = detectValueMode(allCellValues, valueMode)

  const meetingsMap = new Map<
    number,
    { name: string; date: string; results: Map<string, { playerName: string; placement: Placement }> }
  >()
  for (const mc of meetingColumns) {
    meetingsMap.set(mc.idx, { name: mc.name, date: mc.date, results: new Map() })
  }

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i]
    if (!Array.isArray(row)) continue
    const playerName = normalizePlayerName(String(row[resolvedPlayerCol] ?? ''))
    if (!playerName || /^(kokku|summa|total)$/i.test(playerName)) continue

    const pKey = playerName.toLocaleLowerCase('et')
    for (const mc of meetingColumns) {
      const cellVal = row[mc.idx]
      const placement = parsePlacementCell(cellVal, resolvedMode)
      if (!placement) {
        if (String(cellVal ?? '').trim() !== '' && String(cellVal ?? '').trim() !== '-' && String(cellVal ?? '').trim() !== '0') {
          warnings.push(
            `Rida ${headerRowIndex + i + 2} (${mc.name}): tundmatu väärtus „${String(cellVal)}“ (${playerName}).`,
          )
        }
        continue
      }
      const m = meetingsMap.get(mc.idx)!
      if (m.results.has(pKey)) {
        warnings.push(`Topeltkanne eirati: „${playerName}“ veerus „${mc.name}“.`)
        continue
      }
      m.results.set(pKey, { playerName, placement })
    }
  }

  const meetings = Array.from(meetingsMap.values())
    .filter((m) => m.results.size > 0)
    .map((m) => ({
      name: m.name,
      date: m.date,
      results: Array.from(m.results.values()),
    }))

  const uniquePlayers = new Set<string>()
  let resultsCount = 0
  for (const m of meetings) {
    for (const r of m.results) {
      uniquePlayers.add(r.playerName.toLocaleLowerCase('et'))
      resultsCount++
    }
  }

  if (resultsCount === 0) {
    throw new Error(
      'Failist ei leitud ühtegi kehtivat tulemust. Proovi vahetada väärtuste tõlgendust (Kohad vs Punktid) või kasuta impordimalli.',
    )
  }

  return {
    detectedFormat: 'matrix',
    detectedValueMode: resolvedMode,
    meetingsCount: meetings.length,
    playersCount: uniquePlayers.size,
    resultsCount,
    warnings,
    meetings,
  }
}

export async function parseExcelFile(
  file: File,
  valueMode: ExcelValueMode = 'auto',
): Promise<ExcelImportPreview> {
  const arrayBuffer = await file.arrayBuffer()
  const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true })
  return parseExcelWorkbook(workbook, valueMode)
}
