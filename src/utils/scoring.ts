import type {
  LeaderboardEntry,
  Meeting,
  Placement,
  Player,
  PlayerMeetingHistoryItem,
} from '../types'

export const POINTS_MAP: Record<Placement, number> = {
  first: 10,
  second: 7,
  third: 5,
  participated: 2,
}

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

export const PLACEMENT_OPTIONS: Array<{
  value: Placement
  label: string
  points: number
}> = [
  { value: 'first', label: '1. koht', points: 10 },
  { value: 'second', label: '2. koht', points: 7 },
  { value: 'third', label: '3. koht', points: 5 },
  { value: 'participated', label: 'Osales', points: 2 },
]

export function getPointsForPlacement(placement: Placement): number {
  return POINTS_MAP[placement]
}

export function normalizePlayerName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

export function isSameName(a: string, b: string): boolean {
  return normalizePlayerName(a).toLocaleLowerCase('et') === normalizePlayerName(b).toLocaleLowerCase('et')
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
  // 5. Lisaks rohkem osalemisi, seejärel tähestikuline järjekord
  if (b.participations !== a.participations) {
    return b.participations - a.participations
  }
  return a.name.localeCompare(b.name, 'et')
}

export function calculateLeaderboard(
  players: Player[],
  meetings: Meeting[],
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
    const seenInMeeting = new Set<string>()
    for (const result of meeting.results) {
      // Topeltlisamise kaitse ka arvutamisel
      if (seenInMeeting.has(result.playerId)) continue
      seenInMeeting.add(result.playerId)

      const entry = statsMap.get(result.playerId)
      if (!entry) continue

      entry.totalPoints += getPointsForPlacement(result.placement)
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

  // Standardne spordiedetabeli järjekorranumber (võrdsete näitajate korral jagatud koht)
  const ranked: LeaderboardEntry[] = []
  for (let i = 0; i < rawEntries.length; i++) {
    const current = rawEntries[i]
    const prev = i > 0 ? ranked[i - 1] : null
    const isTied =
      prev !== null &&
      prev.totalPoints === current.totalPoints &&
      prev.firstPlaces === current.firstPlaces &&
      prev.secondPlaces === current.secondPlaces &&
      prev.thirdPlaces === current.thirdPlaces

    ranked.push({
      ...current,
      rank: isTied && prev ? prev.rank : i + 1,
    })
  }

  return ranked
}

export function getPlayerMeetingHistory(
  playerId: string,
  meetings: Meeting[],
): PlayerMeetingHistoryItem[] {
  const history: PlayerMeetingHistoryItem[] = []

  for (const meeting of meetings) {
    const result = meeting.results.find((r) => r.playerId === playerId)
    if (result) {
      history.push({
        meetingId: meeting.id,
        meetingName: meeting.name,
        meetingDate: meeting.date,
        placement: result.placement,
        points: getPointsForPlacement(result.placement),
      })
    }
  }

  // Uuemad eespool
  history.sort((a, b) => {
    const dateDiff = b.meetingDate.localeCompare(a.meetingDate)
    if (dateDiff !== 0) return dateDiff
    return b.meetingName.localeCompare(a.meetingName, 'et')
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
