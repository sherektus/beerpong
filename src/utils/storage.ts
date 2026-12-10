import type { AppData, Meeting, Placement, Player } from '../types'
import { normalizePlayerName } from './scoring'

export const STORAGE_KEY = 'beerpong_2026_2027_data_v1'
export const CURRENT_SCHEMA_VERSION = 1
export const SEASON_LABEL = '2026/2027'

const VALID_PLACEMENTS: Placement[] = ['first', 'second', 'third', 'participated']

export function createEmptyAppData(season: string = SEASON_LABEL): AppData {
  return {
    version: CURRENT_SCHEMA_VERSION,
    season,
    players: [],
    meetings: [],
  }
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`
}

export function validateAndSanitizeAppData(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Vigane andmefaili struktuur.')
  }

  const candidate = raw as Record<string, unknown>

  if (!Array.isArray(candidate.players) || !Array.isArray(candidate.meetings)) {
    throw new Error('Fail ei sisalda kehtivaid mängijate ega üldkoosolekute andmeid.')
  }

  const players: Player[] = []
  const validPlayerIds = new Set<string>()
  const seenNames = new Set<string>()

  for (const item of candidate.players) {
    if (!item || typeof item !== 'object') continue
    const p = item as Record<string, unknown>
    const id = typeof p.id === 'string' && p.id.trim() ? p.id.trim() : generateId('pl')
    const name = typeof p.name === 'string' ? normalizePlayerName(p.name) : ''
    if (!name) continue

    const lower = name.toLocaleLowerCase('et')
    if (seenNames.has(lower) || validPlayerIds.has(id)) continue

    seenNames.add(lower)
    validPlayerIds.add(id)
    players.push({
      id,
      name,
      createdAt:
        typeof p.createdAt === 'string' && p.createdAt ? p.createdAt : new Date().toISOString(),
    })
  }

  const meetings: Meeting[] = []
  const seenMeetingIds = new Set<string>()

  for (const item of candidate.meetings) {
    if (!item || typeof item !== 'object') continue
    const m = item as Record<string, unknown>
    const id = typeof m.id === 'string' && m.id.trim() ? m.id.trim() : generateId('mt')
    if (seenMeetingIds.has(id)) continue
    seenMeetingIds.add(id)

    const name = typeof m.name === 'string' ? m.name.trim() : ''
    if (!name) continue

    const date =
      typeof m.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.date.trim())
        ? m.date.trim()
        : new Date().toISOString().slice(0, 10)

    const rawResults = Array.isArray(m.results) ? m.results : []
    const seenPlayersInMeeting = new Set<string>()
    const results = []

    for (const rItem of rawResults) {
      if (!rItem || typeof rItem !== 'object') continue
      const r = rItem as Record<string, unknown>
      const playerId = typeof r.playerId === 'string' ? r.playerId.trim() : ''
      const placement = r.placement as Placement

      if (!playerId || !validPlayerIds.has(playerId)) continue
      if (!VALID_PLACEMENTS.includes(placement)) continue
      if (seenPlayersInMeeting.has(playerId)) continue

      seenPlayersInMeeting.add(playerId)
      results.push({ playerId, placement })
    }

    meetings.push({
      id,
      name,
      date,
      results,
      createdAt:
        typeof m.createdAt === 'string' && m.createdAt ? m.createdAt : new Date().toISOString(),
    })
  }

  return {
    version: CURRENT_SCHEMA_VERSION,
    season: typeof candidate.season === 'string' && candidate.season ? candidate.season : SEASON_LABEL,
    players,
    meetings,
  }
}

export function loadAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createEmptyAppData()
    const parsed = JSON.parse(raw)
    return validateAndSanitizeAppData(parsed)
  } catch {
    return createEmptyAppData()
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Kui salvestusruum on täis või keelatud, ei kukuta rakendust kokku
  }
}

export function serializeBackupJson(data: AppData): string {
  return JSON.stringify(
    {
      ...data,
      exportedAt: new Date().toISOString(),
    },
    null,
    2,
  )
}

export function parseBackupJson(jsonText: string): AppData {
  let parsed: unknown
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    throw new Error('Varukoopia fail ei ole korrektne JSON-fail.')
  }
  return validateAndSanitizeAppData(parsed)
}
