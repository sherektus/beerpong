import type {
  LeaderboardEntry,
  Meeting,
  Placement,
  Player,
  PlayerMeetingHistoryItem,
  ScoringConfig,
} from '../types'

export const DEFAULT_GAME_NAME = 'Beerpong'

export const GAME_PRESETS: Array<{
  name: string
  scoring: ScoringConfig
}> = [
  { name: 'Beerpong', scoring: { first: 10, second: 7, third: 5, participated: 2 } },
  { name: 'Mälumäng', scoring: { first: 10, second: 7, third: 5, participated: 2 } },
  { name: 'Flunkyball', scoring: { first: 10, second: 7, third: 5, participated: 2 } },
  { name: 'Piljard', scoring: { first: 10, second: 7, third: 5, participated: 2 } },
  { name: 'Noolemäng', scoring: { first: 10, second: 7, third: 5, participated: 2 } },
  { name: 'Lauamäng', scoring: { first: 10, second: 7, third: 5, participated: 2 } },
]

export const DEFAULT_SCORING: ScoringConfig = {
  first: 10,
  second: 7,
  third: 5,
  participated: 2,
}

export const POINTS_MAP: Record<Placement, number> = DEFAULT_SCORING

export const PLACEMENT_LABELS: Record<Placement, string> = {
  first: '1. koht',
  second: '2. koht',
  third: '3. koht',
  participated: 'Osales',
}

export const PLACEMENT_ORDER: Record<Placement, number> = {
  first: 1,
  second: 2,
  third: 3,
  participated: 4,
}

export function getPlacementOptions(scoring: ScoringConfig = DEFAULT_SCORING): Array<{
  value: Placement
  label: string
  points: number
}> {
  return [
    { value: 'first', label: '1. koht', points: scoring.first },
    { value: 'second', label: '2. koht', points: scoring.second },
    { value: 'third', label: '3. koht', points: scoring.third },
    { value: 'participated', label: 'Osales', points: scoring.participated },
  ]
}

export const PLACEMENT_OPTIONS = getPlacementOptions(DEFAULT_SCORING)

export function sanitizeScoringConfig(raw: unknown, fallback: ScoringConfig = DEFAULT_SCORING): ScoringConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback }
  const obj = raw as Record<string, unknown>
  const parseScore = (val: unknown, def: number): number => {
    const num = Number(val)
    if (!Number.isFinite(num) || num < 0) return def
    return Math.min(9999, Math.round(num * 10) / 10)
  }
  return {
    first: parseScore(obj.first, fallback.first),
    second: parseScore(obj.second, fallback.second),
    third: parseScore(obj.third, fallback.third),
    participated: parseScore(obj.participated, fallback.participated),
  }
}

export function isSameScoring(a: ScoringConfig, b: ScoringConfig): boolean {
  return (
    a.first === b.first &&
    a.second === b.second &&
    a.third === b.third &&
    a.participated === b.participated
  )
}

export function getMeetingScoring(
  meeting: Pick<Meeting, 'scoring'>,
  seasonScoring: ScoringConfig = DEFAULT_SCORING,
): ScoringConfig {
  return meeting.scoring ?? seasonScoring
}

export function getPointsForPlacement(
  placement: Placement,
  scoring: ScoringConfig = DEFAULT_SCORING,
): number {
  return scoring[placement]
}

export function formatHeaderGameTitle(gameName: string): string {
  const clean = gameName.trim()
  if (!clean || clean.toLocaleLowerCase('et') === 'beerpong') {
    return 'BEERPONGI'
  }
  return clean.toLocaleUpperCase('et')
}

export function normalizePlayerName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

export function isSameName(a: string, b: string): boolean {
  return normalizePlayerName(a).toLocaleLowerCase('et') === normalizePlayerName(b).toLocaleLowerCase('et')
}

// EKI ametlik eesti-ladina järjestustähestik (https://eki.ee/teatmik/kiri-ja-tahestik/):
// Aa, Bb, Cc, Dd, Ee, Ff, Gg, Hh, Ii, Jj, Kk, Ll, Mm, Nn, Oo, Pp, Qq, Rr,
// Ss, Šš, Zz, Žž, Tt, Uu, Vv, Ww, Õõ, Ää, Öö, Üü, Xx, Yy
export const EKI_ESTONIAN_ALPHABET = 'abcdefghijklmnopqrsšzžtuvwõäöüxy'

const EKI_CHAR_RANK = new Map<string, number>(
  Array.from(EKI_ESTONIAN_ALPHABET).map((ch, idx) => [ch, idx + 1]),
)

const SPECIAL_LIGATURES: Record<string, string> = {
  æ: 'ae',
  œ: 'oe',
  ß: 'ss',
  ø: 'o',
  ł: 'l',
  đ: 'd',
  ð: 'dh',
  þ: 'th',
}

function toEkiSortKey(input: string): string {
  const lowered = normalizePlayerName(input).toLocaleLowerCase('et')
  let result = ''
  for (const ch of lowered) {
    if (EKI_CHAR_RANK.has(ch) || ch === ' ' || (ch >= '0' && ch <= '9')) {
      result += ch
      continue
    }
    if (SPECIAL_LIGATURES[ch]) {
      result += SPECIAL_LIGATURES[ch]
      continue
    }
    // EKI reegel: lisamärkidega võõrtähed järjestatakse põhitähe alla (nt č -> c, á -> a)
    const stripped = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    result += stripped || ch
  }
  return result
}

function getEkiCharOrder(ch: string): number {
  if (ch === ' ') return 0
  const rank = EKI_CHAR_RANK.get(ch)
  if (rank !== undefined) return rank
  if (ch >= '0' && ch <= '9') return 100 + ch.charCodeAt(0)
  return 1000 + ch.charCodeAt(0)
}

export function compareEstonian(a: string, b: string): number {
  const keyA = toEkiSortKey(a)
  const keyB = toEkiSortKey(b)
  const minLen = Math.min(keyA.length, keyB.length)

  for (let i = 0; i < minLen; i++) {
    const chA = keyA[i]
    const chB = keyB[i]
    if (chA === chB) continue
    const orderA = getEkiCharOrder(chA)
    const orderB = getEkiCharOrder(chB)
    if (orderA !== orderB) return orderA - orderB
  }

  if (keyA.length !== keyB.length) {
    return keyA.length - keyB.length
  }
  return a.localeCompare(b, 'et')
}

function splitEstonianName(fullName: string): { surname: string; givenName: string } {
  const normalized = normalizePlayerName(fullName)
  if (!normalized) return { surname: '', givenName: '' }
  const parts = normalized.split(' ')
  if (parts.length === 1) {
    return { surname: parts[0], givenName: '' }
  }
  const surname = parts[parts.length - 1]
  const givenName = parts.slice(0, -1).join(' ')
  return { surname, givenName }
}

export function compareEstonianBySurname(a: string, b: string): number {
  const nameA = splitEstonianName(a)
  const nameB = splitEstonianName(b)
  const surnameDiff = compareEstonian(nameA.surname, nameB.surname)
  if (surnameDiff !== 0) return surnameDiff
  const givenDiff = compareEstonian(nameA.givenName, nameB.givenName)
  if (givenDiff !== 0) return givenDiff
  return compareEstonian(a, b)
}

export function compareLeaderboardEntries(
  a: Omit<LeaderboardEntry, 'rank'>,
  b: Omit<LeaderboardEntry, 'rank'>,
): number {
  // 1. Kõige rohkem punkte kokku
  if (b.totalPoints !== a.totalPoints) {
    return b.totalPoints - a.totalPoints
  }
  // 2. Võrdsete punktide korral rohkem 1. kohti
  if (b.firstPlaces !== a.firstPlaces) {
    return b.firstPlaces - a.firstPlaces
  }
  // 3. Seejärel rohkem 2. kohti
  if (b.secondPlaces !== a.secondPlaces) {
    return b.secondPlaces - a.secondPlaces
  }
  // 4. Seejärel rohkem 3. kohti
  if (b.thirdPlaces !== a.thirdPlaces) {
    return b.thirdPlaces - a.thirdPlaces
  }
  // 5. Lisaks rohkem osalemisi, seejärel perekonnanime järgi (EKI eesti tähestik)
  if (b.participations !== a.participations) {
    return b.participations - a.participations
  }
  return compareEstonianBySurname(a.name, b.name)
}

export function calculateLeaderboard(
  players: Player[],
  meetings: Meeting[],
  seasonScoring: ScoringConfig = DEFAULT_SCORING,
): LeaderboardEntry[] {
  const statsMap = new Map<string, Omit<LeaderboardEntry, 'rank'>>()

  for (const player of players) {
    statsMap.set(player.id, {
      playerId: player.id,
      name: player.name,
      totalPoints: 0,
      participations: 0,
      firstPlaces: 0,
      secondPlaces: 0,
      thirdPlaces: 0,
      otherParticipations: 0,
      averagePoints: 0,
    })
  }

  for (const meeting of meetings) {
    const meetingScoring = getMeetingScoring(meeting, seasonScoring)
    const seenInMeeting = new Set<string>()
    for (const result of meeting.results) {
      // Topeltlisamise kaitse ka arvutamisel
      if (seenInMeeting.has(result.playerId)) continue
      seenInMeeting.add(result.playerId)

      const entry = statsMap.get(result.playerId)
      if (!entry) continue

      entry.totalPoints += getPointsForPlacement(result.placement, meetingScoring)
      entry.participations += 1
      if (result.placement === 'first') entry.firstPlaces += 1
      else if (result.placement === 'second') entry.secondPlaces += 1
      else if (result.placement === 'third') entry.thirdPlaces += 1
      else entry.otherParticipations += 1
    }
  }

  const rawEntries = Array.from(statsMap.values()).map((entry) => ({
    ...entry,
    averagePoints:
      entry.participations > 0
        ? Math.round((entry.totalPoints / entry.participations) * 10) / 10
        : 0,
  }))

  rawEntries.sort(compareLeaderboardEntries)

  // Iga mängija saab unikaalse koha (viigi korral tähestikulises järjekorras)
  return rawEntries.map((entry, index) => ({
    ...entry,
    rank: index + 1,
  }))
}

export function getPlayerMeetingHistory(
  playerId: string,
  meetings: Meeting[],
  seasonScoring: ScoringConfig = DEFAULT_SCORING,
): PlayerMeetingHistoryItem[] {
  const history: PlayerMeetingHistoryItem[] = []

  for (const meeting of meetings) {
    const result = meeting.results.find((r) => r.playerId === playerId)
    if (result) {
      const meetingScoring = getMeetingScoring(meeting, seasonScoring)
      history.push({
        meetingId: meeting.id,
        meetingName: meeting.name,
        meetingDate: meeting.date,
        gameName: meeting.gameName,
        placement: result.placement,
        points: getPointsForPlacement(result.placement, meetingScoring),
      })
    }
  }

  // Uuemad eespool
  history.sort((a, b) => {
    const dateDiff = b.meetingDate.localeCompare(a.meetingDate)
    if (dateDiff !== 0) return dateDiff
    return compareEstonian(b.meetingName, a.meetingName)
  })

  return history
}

export function sortMeetingsByDateDesc(meetings: Meeting[]): Meeting[] {
  return [...meetings].sort((a, b) => {
    const dateDiff = b.date.localeCompare(a.date)
    if (dateDiff !== 0) return dateDiff
    return b.createdAt.localeCompare(a.createdAt)
  })
}

export function sortMeetingsByDateAsc(meetings: Meeting[]): Meeting[] {
  return [...meetings].sort((a, b) => {
    const dateDiff = a.date.localeCompare(b.date)
    if (dateDiff !== 0) return dateDiff
    return a.createdAt.localeCompare(b.createdAt)
  })
}

export function formatEstonianDate(isoDate: string): string {
  if (!isoDate) return '—'
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return isoDate
  const [, year, month, day] = match
  return `${day}.${month}.${year}`
}

export function getTodayIsoDate(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatCompactSyncTime(isoTimestamp: string | null): string | null {
  if (!isoTimestamp) return null
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) return null

  const now = new Date()
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()

  if (sameDay) {
    return `${hh}:${mm}`
  }
  const dd = String(date.getDate()).padStart(2, '0')
  const mo = String(date.getMonth() + 1).padStart(2, '0')
  return `${dd}.${mo} ${hh}:${mm}`
}

export function formatFullSyncTime(isoTimestamp: string | null): string | null {
  if (!isoTimestamp) return null
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) return null

  const dd = String(date.getDate()).padStart(2, '0')
  const mo = String(date.getMonth() + 1).padStart(2, '0')
  const yyyy = date.getFullYear()
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  const ss = String(date.getSeconds()).padStart(2, '0')
  return `${dd}.${mo}.${yyyy} kell ${hh}:${mm}:${ss}`
}
