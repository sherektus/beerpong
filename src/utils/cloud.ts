import type { AppData } from '../types'
import { SEASON_LABEL, validateAndSanitizeAppData } from './storage'

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://kdvjmcbcwwxgttzawxyt.supabase.co'
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_8V-MHgLdabzatSOAV-aibQ_qQ-q51HS'

const PASSCODE_SESSION_KEY = 'beerpong_2026_2027_passcode_session'
const PASSCODE_LOCAL_KEY = 'beerpong_2026_2027_passcode_remembered'

export class CloudAuthError extends Error {
  constructor(message = 'Vale ligipääsukood.') {
    super(message)
    this.name = 'CloudAuthError'
  }
}

export interface CloudSeasonSnapshot {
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
    throw new Error(errorMessage)
  }

  return (await response.json()) as T
}

export async function fetchCloudSeasonData(passcode: string): Promise<CloudSeasonSnapshot> {
  const raw = await callRpc<{
    data: unknown
    revision: number
    updated_at: string
  }>('bp_get_season_data', {
    p_passcode: passcode,
    p_season: SEASON_LABEL,
  })

  return {
    data: validateAndSanitizeAppData(raw.data),
    revision: Number(raw.revision) || 1,
    updatedAt: raw.updated_at || new Date().toISOString(),
  }
}

export async function checkCloudRevision(
  passcode: string,
): Promise<{ revision: number; updatedAt: string | null }> {
  const raw = await callRpc<{
    revision: number
    updated_at: string | null
  }>('bp_check_revision', {
    p_passcode: passcode,
    p_season: SEASON_LABEL,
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
): Promise<CloudSaveResult> {
  const raw = await callRpc<{
    conflict: boolean
    data: unknown
    revision: number
    updated_at: string
  }>('bp_save_season_data', {
    p_passcode: passcode,
    p_data: data,
    p_expected_revision: expectedRevision,
    p_season: SEASON_LABEL,
  })

  return {
    conflict: Boolean(raw.conflict),
    data: validateAndSanitizeAppData(raw.data),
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
