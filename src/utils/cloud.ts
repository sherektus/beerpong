import type { AppData, SeasonSummary } from '../types'
import { SEASON_LABEL, validateAndSanitizeAppData } from './storage'

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://kdvjmcbcwwxgttzawxyt.supabase.co'
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_8V-MHgLdabzatSOAV-aibQ_qQ-q51HS'

const PASSCODE_SESSION_KEY = 'beerpong_2026_2027_passcode_session'
const PASSCODE_LOCAL_KEY = 'beerpong_2026_2027_passcode_remembered'
const ACTIVE_SEASON_KEY = 'beerpong_active_season_v1'

export class CloudAuthError extends Error {
  constructor(message = 'Vale ligipääsukood.') {
    super(message)
    this.name = 'CloudAuthError'
  }
}

export interface CloudSeasonSnapshot {
  season: string
  data: AppData
  revision: number
  updatedAt: string
}

export interface CloudSaveResult {
  conflict: boolean
  data: AppData
  revision: number
  updatedAt: string
}

async function callRpc<T>(fnName: string, payload: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    let errorMessage = 'Ühenduse viga serveriga.'
    let errorCode = ''
    try {
      const errBody = (await response.json()) as { message?: string; code?: string }
      errorMessage = errBody.message || errorMessage
      errorCode = errBody.code || ''
    } catch {
      // ignore non-JSON body
    }

    if (errorMessage.includes('INVALID_PASSCODE') || errorCode === 'P0001') {
      throw new CloudAuthError('Vale ligipääsukood. Kontrolli koodi ja proovi uuesti.')
    }
    if (errorMessage.includes('PASSCODE_TOO_SHORT')) {
      throw new Error('Uus ligipääsukood peab olema vähemalt 4 märki pikk.')
    }
    if (errorMessage.includes('SEASON_ALREADY_EXISTS') || errorCode === '23505') {
      throw new Error('Sellise nimega hooaeg või üritus on juba olemas.')
    }
    if (errorMessage.includes('INVALID_SEASON_NAME')) {
      throw new Error('Sisesta korrektne hooaja või ürituse nimi (1–80 märki).')
    }
    if (errorMessage.includes('CANNOT_DELETE_LAST_SEASON')) {
      throw new Error('Viimast allesjäänud hooaega/üritust ei saa kustutada.')
    }
    if (errorMessage.includes('SEASON_NOT_FOUND')) {
      throw new Error('Valitud hooaega või üritust ei leitud.')
    }
    throw new Error(errorMessage)
  }

  return (await response.json()) as T
}

export async function verifyCloudPasscode(passcode: string): Promise<void> {
  await callRpc<{ ok: boolean }>('bp_verify_passcode', {
    p_passcode: passcode,
  })
}

export async function listPublicCloudSeasons(): Promise<SeasonSummary[]> {
  const raw = await callRpc<
    Array<{
      season: string
      players_count: number
      meetings_count: number
      revision: number
      updated_at: string
    }>
  >('bp_public_list_seasons', {})

  return (raw ?? []).map((item) => ({
    season: item.season,
    playersCount: Number(item.players_count) || 0,
    meetingsCount: Number(item.meetings_count) || 0,
    revision: Number(item.revision) || 1,
    updatedAt: item.updated_at || new Date().toISOString(),
  }))
}

export async function fetchPublicCloudSeasonData(
  season: string = SEASON_LABEL,
): Promise<CloudSeasonSnapshot> {
  const raw = await callRpc<{
    season?: string
    data: unknown
    revision: number
    updated_at: string
  }>('bp_public_get_season_data', {
    p_season: season,
  })

  const sanitized = validateAndSanitizeAppData(raw.data)
  const resolvedSeason = raw.season || sanitized.season || season
  return {
    season: resolvedSeason,
    data: { ...sanitized, season: resolvedSeason },
    revision: Number(raw.revision) || 1,
    updatedAt: raw.updated_at || new Date().toISOString(),
  }
}

export async function checkPublicCloudRevision(
  season: string = SEASON_LABEL,
): Promise<{ revision: number; updatedAt: string | null }> {
  const raw = await callRpc<{
    revision: number
    updated_at: string | null
  }>('bp_public_check_revision', {
    p_season: season,
  })

  return {
    revision: Number(raw.revision) || 0,
    updatedAt: raw.updated_at,
  }
}

export async function listCloudSeasons(passcode: string): Promise<SeasonSummary[]> {
  const raw = await callRpc<
    Array<{
      season: string
      players_count: number
      meetings_count: number
      revision: number
      updated_at: string
    }>
  >('bp_list_seasons', {
    p_passcode: passcode,
  })

  return (raw ?? []).map((item) => ({
    season: item.season,
    playersCount: Number(item.players_count) || 0,
    meetingsCount: Number(item.meetings_count) || 0,
    revision: Number(item.revision) || 1,
    updatedAt: item.updated_at || new Date().toISOString(),
  }))
}

export async function createCloudSeason(
  passcode: string,
  seasonName: string,
): Promise<CloudSeasonSnapshot> {
  const raw = await callRpc<{
    season: string
    data: unknown
    revision: number
    updated_at: string
  }>('bp_create_season', {
    p_passcode: passcode,
    p_season: seasonName,
  })

  return {
    season: raw.season,
    data: validateAndSanitizeAppData(raw.data),
    revision: Number(raw.revision) || 1,
    updatedAt: raw.updated_at || new Date().toISOString(),
  }
}

export async function renameCloudSeason(
  passcode: string,
  oldSeason: string,
  newSeason: string,
): Promise<CloudSeasonSnapshot> {
  const raw = await callRpc<{
    season: string
    data: unknown
    revision: number
    updated_at: string
  }>('bp_rename_season', {
    p_passcode: passcode,
    p_old_season: oldSeason,
    p_new_season: newSeason,
  })

  return {
    season: raw.season,
    data: validateAndSanitizeAppData(raw.data),
    revision: Number(raw.revision) || 1,
    updatedAt: raw.updated_at || new Date().toISOString(),
  }
}

export async function archiveCloudSeason(passcode: string, seasonName: string): Promise<void> {
  await callRpc<{ ok: boolean }>('bp_archive_season', {
    p_passcode: passcode,
    p_season: seasonName,
  })
}

export async function fetchCloudSeasonData(
  passcode: string,
  season: string = SEASON_LABEL,
): Promise<CloudSeasonSnapshot> {
  const raw = await callRpc<{
    season?: string
    data: unknown
    revision: number
    updated_at: string
  }>('bp_get_season_data', {
    p_passcode: passcode,
    p_season: season,
  })

  const sanitized = validateAndSanitizeAppData(raw.data)
  const resolvedSeason = raw.season || sanitized.season || season
  return {
    season: resolvedSeason,
    data: { ...sanitized, season: resolvedSeason },
    revision: Number(raw.revision) || 1,
    updatedAt: raw.updated_at || new Date().toISOString(),
  }
}

export async function checkCloudRevision(
  passcode: string,
  season: string = SEASON_LABEL,
): Promise<{ revision: number; updatedAt: string | null }> {
  const raw = await callRpc<{
    revision: number
    updated_at: string | null
  }>('bp_check_revision', {
    p_passcode: passcode,
    p_season: season,
  })

  return {
    revision: Number(raw.revision) || 0,
    updatedAt: raw.updated_at,
  }
}

export async function saveCloudSeasonData(
  passcode: string,
  data: AppData,
  expectedRevision: number | null,
  season: string = data.season || SEASON_LABEL,
): Promise<CloudSaveResult> {
  const payloadData: AppData = { ...data, season }
  const raw = await callRpc<{
    conflict: boolean
    data: unknown
    revision: number
    updated_at: string
  }>('bp_save_season_data', {
    p_passcode: passcode,
    p_data: payloadData,
    p_expected_revision: expectedRevision,
    p_season: season,
  })

  const sanitized = validateAndSanitizeAppData(raw.data)
  return {
    conflict: Boolean(raw.conflict),
    data: { ...sanitized, season },
    revision: Number(raw.revision) || 1,
    updatedAt: raw.updated_at || new Date().toISOString(),
  }
}

export async function changeCloudPasscode(
  currentPasscode: string,
  newPasscode: string,
): Promise<void> {
  await callRpc<{ ok: boolean }>('bp_change_passcode', {
    p_current_passcode: currentPasscode,
    p_new_passcode: newPasscode,
  })
}

export function loadStoredActiveSeason(): string {
  try {
    const saved = window.localStorage.getItem(ACTIVE_SEASON_KEY)
    if (saved && saved.trim()) return saved.trim()
  } catch {
    // ignore storage errors
  }
  return SEASON_LABEL
}

export function storeActiveSeason(season: string): void {
  try {
    window.localStorage.setItem(ACTIVE_SEASON_KEY, season)
  } catch {
    // ignore storage errors
  }
}

export function loadStoredPasscode(): { passcode: string; remember: boolean } | null {
  try {
    const remembered = window.localStorage.getItem(PASSCODE_LOCAL_KEY)
    if (remembered) return { passcode: remembered, remember: true }
    const session = window.sessionStorage.getItem(PASSCODE_SESSION_KEY)
    if (session) return { passcode: session, remember: false }
  } catch {
    // ignore storage errors
  }
  return null
}

export function storePasscode(passcode: string, remember: boolean): void {
  try {
    if (remember) {
      window.localStorage.setItem(PASSCODE_LOCAL_KEY, passcode)
      window.sessionStorage.removeItem(PASSCODE_SESSION_KEY)
    } else {
      window.sessionStorage.setItem(PASSCODE_SESSION_KEY, passcode)
      window.localStorage.removeItem(PASSCODE_LOCAL_KEY)
    }
  } catch {
    // ignore storage errors
  }
}

export function clearStoredPasscode(): void {
  try {
    window.localStorage.removeItem(PASSCODE_LOCAL_KEY)
    window.sessionStorage.removeItem(PASSCODE_SESSION_KEY)
  } catch {
    // ignore storage errors
  }
}
