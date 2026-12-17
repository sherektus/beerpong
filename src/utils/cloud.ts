import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { AppData, ScoringConfig, SeasonSummary } from '../types'
import { DEFAULT_GAME_NAME, DEFAULT_SCORING, sanitizeScoringConfig } from './scoring'
import { createEmptyAppData, SEASON_LABEL, validateAndSanitizeAppData } from './storage'

const LEGACY_PASSCODE_SESSION_KEY = 'beerpong_2026_2027_passcode_session'
const LEGACY_PASSCODE_LOCAL_KEY = 'beerpong_2026_2027_passcode_remembered'
const ACTIVE_SEASON_KEY = 'beerpong_active_season_v1'

const RAW_SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '')
const RAW_SUPABASE_PUBLISHABLE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()

export class CloudAuthError extends Error {
  constructor(message = 'Vale parool või puuduvad administraatori õigused.') {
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

let cachedClient: SupabaseClient | null = null

function assertConfig(): { url: string; key: string } {
  if (!RAW_SUPABASE_URL || !RAW_SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
      'Pilveandmebaasi keskkonnamuutujad (VITE_SUPABASE_URL ja VITE_SUPABASE_PUBLISHABLE_KEY) on seadistamata.',
    )
  }
  if (!RAW_SUPABASE_URL.startsWith('https://')) {
    throw new Error('Turvanõue: pilveandmebaasi aadress peab kasutama HTTPS-ühendust.')
  }
  return { url: RAW_SUPABASE_URL, key: RAW_SUPABASE_PUBLISHABLE_KEY }
}

export function getSupabaseClient(): SupabaseClient {
  if (cachedClient) return cachedClient
  const { url, key } = assertConfig()
  cachedClient = createClient(url, key, {
    auth: {
      // Hoia sessiooni ainult mälus (mitte localStorage'is), et lehe värskendamisel
      // oleks rakendus alati vaikimisi turvalises vaatamisrežiimis.
      persistSession: false,
      autoRefreshToken: true,
      // Keela URL-i parameetrite/hash'i kaudu sessiooni süstimine.
      detectSessionInUrl: false,
    },
  })
  return cachedClient
}

interface AdminAuthResponse {
  ok?: boolean
  access_token?: string
  refresh_token?: string
  expires_in?: number
  expires_at?: number
  error?: string
  retry_after_seconds?: number
}

async function callAdminAuthEndpoint(
  payload: Record<string, unknown>,
  accessToken?: string,
): Promise<AdminAuthResponse> {
  const { url, key } = assertConfig()
  const headers: Record<string, string> = {
    apikey: key,
    'Content-Type': 'application/json',
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`
  }

  const response = await fetch(`${url}/functions/v1/admin-auth`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })

  let body: AdminAuthResponse = {}
  try {
    body = (await response.json()) as AdminAuthResponse
  } catch {
    // ignore non-JSON body
  }

  if (!response.ok) {
    if (body.error === 'RATE_LIMITED' || response.status === 429) {
      const secs = Number(body.retry_after_seconds) || 60
      const mins = Math.max(1, Math.ceil(secs / 60))
      throw new CloudAuthError(
        `Liiga palju valesid katseid. Turvalisuse huvides proovi uuesti ${mins} minuti pärast.`,
      )
    }
    if (body.error === 'INVALID_PASSWORD' || response.status === 401) {
      throw new CloudAuthError('Vale parool. Kontrolli parooli ja proovi uuesti.')
    }
    if (body.error === 'FORBIDDEN' || response.status === 403) {
      throw new CloudAuthError('Administraatori sessioon on aegunud või puuduvad õigused.')
    }
    if (body.error === 'PASSWORD_TOO_SHORT') {
      throw new Error('Uus parool peab olema vähemalt 8 märki pikk (kuni 72 märki).')
    }
    throw new Error('Ühenduse viga autentimisserveriga. Proovi uuesti.')
  }

  return body
}

export async function loginAdmin(password: string): Promise<void> {
  const supabase = getSupabaseClient()
  const result = await callAdminAuthEndpoint({
    action: 'login',
    password,
  })

  if (!result.access_token || !result.refresh_token) {
    throw new CloudAuthError('Autentimine ebaõnnestus.')
  }

  const { data, error } = await supabase.auth.setSession({
    access_token: result.access_token,
    refresh_token: result.refresh_token,
  })

  if (error || !data.session || data.user?.app_metadata?.role !== 'admin') {
    await supabase.auth.signOut({ scope: 'local' })
    throw new CloudAuthError('Administraatori õiguste kinnitamine ebaõnnestus.')
  }
}

export async function logoutAdmin(): Promise<void> {
  try {
    const supabase = getSupabaseClient()
    await supabase.auth.signOut({ scope: 'local' })
  } catch {
    // ignore sign-out errors if client wasn't initialized
  }
}

export async function getVerifiedAdminAccessToken(): Promise<string | null> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.auth.getSession()
  if (error || !data.session) return null
  if (data.session.user?.app_metadata?.role !== 'admin') return null
  return data.session.access_token
}

export async function verifyAdminPasswordForDoubleControl(password: string): Promise<void> {
  const token = await getVerifiedAdminAccessToken()
  if (!token) {
    throw new CloudAuthError('Administraatori sessioon on aegunud. Logi uuesti sisse.')
  }
  await callAdminAuthEndpoint(
    {
      action: 'verify_password',
      password,
    },
    token,
  )
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const token = await getVerifiedAdminAccessToken()
  if (!token) {
    throw new CloudAuthError('Parooli muutmiseks pead olema administraatorina sisse logitud.')
  }

  const result = await callAdminAuthEndpoint(
    {
      action: 'change_password',
      currentPassword,
      newPassword,
    },
    token,
  )

  if (result.access_token && result.refresh_token) {
    const supabase = getSupabaseClient()
    await supabase.auth.setSession({
      access_token: result.access_token,
      refresh_token: result.refresh_token,
    })
  }
}

function mapPostgrestError(err: { code?: string; message?: string }): Error {
  const code = err.code ?? ''
  const message = err.message ?? ''

  if (code === '42501' || message.toLowerCase().includes('row-level security') || message.toLowerCase().includes('permission denied')) {
    return new CloudAuthError('Administraatori õigused puuduvad või sessioon on aegunud.')
  }
  if (code === '23505') {
    return new Error('Sellise nimega hooaeg või üritus on juba olemas.')
  }
  if (message.includes('CANNOT_DELETE_LAST_SEASON')) {
    return new Error('Viimast allesjäänud hooaega/üritust ei saa kustutada.')
  }
  return new Error(message || 'Ühenduse viga pilveandmebaasiga.')
}

export async function listPublicCloudSeasons(): Promise<SeasonSummary[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('beerpong_season_summaries')
    .select('season, players_count, meetings_count, revision, updated_at')
    .order('updated_at', { ascending: false })

  if (error) {
    throw mapPostgrestError(error)
  }

  const mapped = (data ?? []).map((item) => ({
    season: String(item.season),
    playersCount: Number(item.players_count) || 0,
    meetingsCount: Number(item.meetings_count) || 0,
    revision: Number(item.revision) || 1,
    updatedAt: String(item.updated_at || new Date().toISOString()),
  }))

  // Hoia vaikehooaeg (2026/2027) nimekirja eesotsas, seejärel uuemad ees
  mapped.sort((a, b) => {
    if (a.season === SEASON_LABEL && b.season !== SEASON_LABEL) return -1
    if (b.season === SEASON_LABEL && a.season !== SEASON_LABEL) return 1
    return b.updatedAt.localeCompare(a.updatedAt) || a.season.localeCompare(b.season, 'et')
  })

  return mapped
}

export async function fetchPublicCloudSeasonData(
  season: string = SEASON_LABEL,
): Promise<CloudSeasonSnapshot> {
  const supabase = getSupabaseClient()

  let { data: row, error } = await supabase
    .from('beerpong_seasons')
    .select('season, data, revision, updated_at')
    .eq('season', season)
    .eq('archived', false)
    .maybeSingle()

  if (error) {
    throw mapPostgrestError(error)
  }

  if (!row) {
    const fallback = await supabase
      .from('beerpong_seasons')
      .select('season, data, revision, updated_at')
      .eq('archived', false)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (fallback.error) {
      throw mapPostgrestError(fallback.error)
    }
    row = fallback.data
  }

  if (!row) {
    const empty = createEmptyAppData(season, DEFAULT_GAME_NAME, DEFAULT_SCORING)
    return {
      season,
      data: empty,
      revision: 1,
      updatedAt: new Date().toISOString(),
    }
  }

  const sanitized = validateAndSanitizeAppData(row.data)
  const resolvedSeason = String(row.season || sanitized.season || season)
  return {
    season: resolvedSeason,
    data: { ...sanitized, season: resolvedSeason },
    revision: Number(row.revision) || 1,
    updatedAt: String(row.updated_at || new Date().toISOString()),
  }
}

export async function checkPublicCloudRevision(
  season: string = SEASON_LABEL,
): Promise<{ revision: number; updatedAt: string | null }> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('beerpong_seasons')
    .select('revision, updated_at')
    .eq('season', season)
    .eq('archived', false)
    .maybeSingle()

  if (error) {
    throw mapPostgrestError(error)
  }

  return {
    revision: Number(data?.revision) || 0,
    updatedAt: data?.updated_at ? String(data.updated_at) : null,
  }
}

export async function createCloudSeason(
  seasonName: string,
  gameName: string = DEFAULT_GAME_NAME,
  scoring: ScoringConfig = DEFAULT_SCORING,
): Promise<CloudSeasonSnapshot> {
  const token = await getVerifiedAdminAccessToken()
  if (!token) {
    throw new CloudAuthError('Uue hooaja loomiseks pead olema administraatorina sisse logitud.')
  }

  const cleanName = seasonName.trim()
  if (!cleanName || cleanName.length > 80) {
    throw new Error('Sisesta korrektne hooaja või ürituse nimi (1–80 märki).')
  }

  const initialData = createEmptyAppData(
    cleanName,
    gameName.trim() || DEFAULT_GAME_NAME,
    sanitizeScoringConfig(scoring, DEFAULT_SCORING),
  )

  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('beerpong_seasons')
    .insert({
      season: cleanName,
      data: initialData,
      revision: 1,
      archived: false,
    })
    .select('season, data, revision, updated_at')
    .single()

  if (error) {
    throw mapPostgrestError(error)
  }

  return {
    season: String(data.season),
    data: validateAndSanitizeAppData(data.data),
    revision: Number(data.revision) || 1,
    updatedAt: String(data.updated_at || new Date().toISOString()),
  }
}

export async function renameCloudSeason(
  oldSeason: string,
  newSeason: string,
): Promise<CloudSeasonSnapshot> {
  const token = await getVerifiedAdminAccessToken()
  if (!token) {
    throw new CloudAuthError('Ümbernimetamiseks pead olema administraatorina sisse logitud.')
  }

  const cleanOld = oldSeason.trim()
  const cleanNew = newSeason.trim()
  if (!cleanNew || cleanNew.length > 80) {
    throw new Error('Sisesta korrektne hooaja või ürituse nimi (1–80 märki).')
  }

  const supabase = getSupabaseClient()
  const { data: existing, error: fetchErr } = await supabase
    .from('beerpong_seasons')
    .select('season, data, revision')
    .eq('season', cleanOld)
    .eq('archived', false)
    .maybeSingle()

  if (fetchErr) throw mapPostgrestError(fetchErr)
  if (!existing) throw new Error('Valitud hooaega või üritust ei leitud.')

  const nextData = {
    ...validateAndSanitizeAppData(existing.data),
    season: cleanNew,
  }

  const { data: updated, error: updateErr } = await supabase
    .from('beerpong_seasons')
    .update({
      season: cleanNew,
      data: nextData,
      revision: (Number(existing.revision) || 1) + 1,
    })
    .eq('season', cleanOld)
    .eq('archived', false)
    .select('season, data, revision, updated_at')
    .maybeSingle()

  if (updateErr) throw mapPostgrestError(updateErr)
  if (!updated) {
    throw new CloudAuthError('Administraatori õigused puuduvad või rida ei leitud.')
  }

  return {
    season: String(updated.season),
    data: validateAndSanitizeAppData(updated.data),
    revision: Number(updated.revision) || 1,
    updatedAt: String(updated.updated_at || new Date().toISOString()),
  }
}

export async function archiveCloudSeason(seasonName: string): Promise<void> {
  const token = await getVerifiedAdminAccessToken()
  if (!token) {
    throw new CloudAuthError('Kustutamiseks pead olema administraatorina sisse logitud.')
  }

  const cleanTarget = seasonName.trim()
  const archivedName = `${cleanTarget}__archived_${Math.floor(Date.now() / 1000)}`

  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('beerpong_seasons')
    .update({
      archived: true,
      season: archivedName,
    })
    .eq('season', cleanTarget)
    .eq('archived', false)
    .select('season')
    .maybeSingle()

  if (error) throw mapPostgrestError(error)
  if (!data) {
    throw new Error('Valitud hooaega või üritust ei leitud.')
  }
}

export async function saveCloudSeasonData(
  data: AppData,
  expectedRevision: number | null,
  season: string = data.season || SEASON_LABEL,
): Promise<CloudSaveResult> {
  const token = await getVerifiedAdminAccessToken()
  if (!token) {
    throw new CloudAuthError('Salvestamiseks pead olema administraatorina sisse logitud.')
  }

  const payloadData: AppData = { ...data, season }
  const supabase = getSupabaseClient()

  if (expectedRevision !== null) {
    const { data: updated, error } = await supabase
      .from('beerpong_seasons')
      .update({
        data: payloadData,
        revision: expectedRevision + 1,
      })
      .eq('season', season)
      .eq('archived', false)
      .eq('revision', expectedRevision)
      .select('season, data, revision, updated_at')
      .maybeSingle()

    if (error) throw mapPostgrestError(error)

    if (updated) {
      const sanitized = validateAndSanitizeAppData(updated.data)
      return {
        conflict: false,
        data: { ...sanitized, season },
        revision: Number(updated.revision) || 1,
        updatedAt: String(updated.updated_at || new Date().toISOString()),
      }
    }

    // 0 rida uuendati: kontrolli, kas keegi teine muutis samaaegselt (revision konflikt)
    const { data: latest, error: latestErr } = await supabase
      .from('beerpong_seasons')
      .select('season, data, revision, updated_at')
      .eq('season', season)
      .eq('archived', false)
      .maybeSingle()

    if (latestErr) throw mapPostgrestError(latestErr)
    if (latest && Number(latest.revision) !== expectedRevision) {
      const sanitized = validateAndSanitizeAppData(latest.data)
      return {
        conflict: true,
        data: { ...sanitized, season },
        revision: Number(latest.revision) || 1,
        updatedAt: String(latest.updated_at || new Date().toISOString()),
      }
    }

    if (latest) {
      throw new CloudAuthError('Administraatori õigused puuduvad või sessioon on aegunud.')
    }
  }

  // Kui rida puudub, lisa uus rida (RLS kontrollib admin-rolli)
  const { data: inserted, error: insertErr } = await supabase
    .from('beerpong_seasons')
    .insert({
      season,
      data: payloadData,
      revision: 1,
      archived: false,
    })
    .select('season, data, revision, updated_at')
    .single()

  if (insertErr) throw mapPostgrestError(insertErr)

  const sanitized = validateAndSanitizeAppData(inserted.data)
  return {
    conflict: false,
    data: { ...sanitized, season },
    revision: Number(inserted.revision) || 1,
    updatedAt: String(inserted.updated_at || new Date().toISOString()),
  }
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

export function clearLegacyStoredPasscodes(): void {
  try {
    window.localStorage.removeItem(LEGACY_PASSCODE_LOCAL_KEY)
    window.sessionStorage.removeItem(LEGACY_PASSCODE_SESSION_KEY)
  } catch {
    // ignore storage errors
  }
}
