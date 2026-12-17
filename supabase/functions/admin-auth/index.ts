import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'

const ALLOWED_ORIGINS = new Set(['https://sherektus.github.io'])

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false
  if (ALLOWED_ORIGINS.has(origin)) return true
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin)
}

function buildHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Origin',
  }
  if (origin && isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
    headers['Access-Control-Allow-Headers'] =
      'authorization, x-client-info, apikey, content-type'
    headers['Access-Control-Max-Age'] = '86400'
  }
  return headers
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: buildHeaders(origin),
  })
}

function getEnvKey(jsonEnvName: string, fallbackEnvName: string): string {
  const jsonRaw = Deno.env.get(jsonEnvName)
  if (jsonRaw) {
    try {
      const parsed = JSON.parse(jsonRaw) as Record<string, string>
      if (parsed.default) return parsed.default
    } catch {
      // ignore invalid json
    }
  }
  return Deno.env.get(fallbackEnvName) ?? ''
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function extractClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp
  const xff = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (xff) return xff
  const realIp = req.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  return 'unknown'
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin')

  if (req.method === 'OPTIONS') {
    if (origin && !isAllowedOrigin(origin)) {
      return new Response('Forbidden', { status: 403 })
    }
    return new Response(null, { status: 204, headers: buildHeaders(origin) })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405, origin)
  }

  if (origin && !isAllowedOrigin(origin)) {
    return jsonResponse({ error: 'ORIGIN_NOT_ALLOWED' }, 403, origin)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const adminKey = getEnvKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
  const publicKey = getEnvKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')

  if (!supabaseUrl || !adminKey || !publicKey) {
    return jsonResponse({ error: 'SERVER_MISCONFIGURED' }, 500, origin)
  }

  let bodyText = ''
  try {
    bodyText = await req.text()
  } catch {
    return jsonResponse({ error: 'INVALID_BODY' }, 400, origin)
  }

  if (bodyText.length > 4096) {
    return jsonResponse({ error: 'PAYLOAD_TOO_LARGE' }, 413, origin)
  }

  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(bodyText) as Record<string, unknown>
  } catch {
    return jsonResponse({ error: 'INVALID_JSON' }, 400, origin)
  }

  const action = typeof payload.action === 'string' ? payload.action : 'login'

  const supabaseAdmin = createClient(supabaseUrl, adminKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const supabasePublic = createClient(supabaseUrl, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const clientIp = extractClientIp(req)
  const ipHash = await sha256Hex(`${supabaseUrl}::${clientIp}`)

  const checkRateLimit = async (): Promise<Response | null> => {
    const { data: rl } = await supabaseAdmin.rpc('bp_internal_rate_limit_status', {
      p_ip_hash: ipHash,
    })
    if (rl && typeof rl === 'object' && (rl as { locked?: boolean }).locked) {
      const retryAfter = Number((rl as { retry_after_seconds?: number }).retry_after_seconds) || 60
      return jsonResponse(
        { error: 'RATE_LIMITED', retry_after_seconds: retryAfter },
        429,
        origin,
      )
    }
    return null
  }

  const findOrEnsureAdminUser = async () => {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 50,
    })
    if (error) {
      throw new Error('AUTH_LOOKUP_FAILED')
    }
    const existing = data.users.find((u) => u.app_metadata?.role === 'admin')
    if (existing) return existing

    // One-time internal admin identity creation (random unguessable initial secret)
    const randomInitSecret = `${crypto.randomUUID()}`
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: 'system-admin@beerpong.internal',
      password: randomInitSecret,
      email_confirm: true,
      app_metadata: { role: 'admin' },
      user_metadata: {},
    })
    if (createError || !created.user) {
      throw new Error('AUTH_INIT_FAILED')
    }
    return created.user
  }

  const requireAdminCaller = async () => {
    const authHeader = req.headers.get('authorization') ?? ''
    if (!authHeader.toLowerCase().startsWith('bearer ')) {
      return null
    }
    const token = authHeader.slice(7).trim()
    if (!token) return null

    const { data, error } = await supabaseAdmin.auth.getUser(token)
    if (error || !data.user) return null
    if (data.user.app_metadata?.role !== 'admin') return null
    return { user: data.user, token }
  }

  try {
    if (action === 'login') {
      const rateLimitResp = await checkRateLimit()
      if (rateLimitResp) return rateLimitResp

      const password = typeof payload.password === 'string' ? payload.password : ''
      if (!password || password.length > 72) {
        await supabaseAdmin.rpc('bp_internal_rate_limit_record', {
          p_ip_hash: ipHash,
          p_success: false,
        })
        await sleep(300)
        return jsonResponse({ error: 'INVALID_PASSWORD' }, 401, origin)
      }

      const adminUser = await findOrEnsureAdminUser()
      if (!adminUser.email) {
        return jsonResponse({ error: 'SERVER_MISCONFIGURED' }, 500, origin)
      }

      const { data: signInData, error: signInError } =
        await supabasePublic.auth.signInWithPassword({
          email: adminUser.email,
          password,
        })

      if (
        signInError ||
        !signInData.session ||
        signInData.user?.app_metadata?.role !== 'admin'
      ) {
        await supabaseAdmin.rpc('bp_internal_rate_limit_record', {
          p_ip_hash: ipHash,
          p_success: false,
        })
        await sleep(300)
        return jsonResponse({ error: 'INVALID_PASSWORD' }, 401, origin)
      }

      await supabaseAdmin.rpc('bp_internal_rate_limit_record', {
        p_ip_hash: ipHash,
        p_success: true,
      })

      return jsonResponse(
        {
          access_token: signInData.session.access_token,
          refresh_token: signInData.session.refresh_token,
          expires_in: signInData.session.expires_in,
          expires_at: signInData.session.expires_at,
        },
        200,
        origin,
      )
    }

    if (action === 'verify_password') {
      const caller = await requireAdminCaller()
      if (!caller || !caller.user.email) {
        return jsonResponse({ error: 'FORBIDDEN' }, 403, origin)
      }

      const rateLimitResp = await checkRateLimit()
      if (rateLimitResp) return rateLimitResp

      const password = typeof payload.password === 'string' ? payload.password : ''
      if (!password || password.length > 72) {
        await supabaseAdmin.rpc('bp_internal_rate_limit_record', {
          p_ip_hash: ipHash,
          p_success: false,
        })
        await sleep(300)
        return jsonResponse({ error: 'INVALID_PASSWORD' }, 401, origin)
      }

      const { data: checkData, error: checkError } =
        await supabasePublic.auth.signInWithPassword({
          email: caller.user.email,
          password,
        })

      if (checkError || !checkData.session) {
        await supabaseAdmin.rpc('bp_internal_rate_limit_record', {
          p_ip_hash: ipHash,
          p_success: false,
        })
        await sleep(300)
        return jsonResponse({ error: 'INVALID_PASSWORD' }, 401, origin)
      }

      await supabaseAdmin.rpc('bp_internal_rate_limit_record', {
        p_ip_hash: ipHash,
        p_success: true,
      })

      // Clean up the temporary verification session immediately
      await supabaseAdmin.auth.admin.signOut(checkData.session.access_token, 'local')

      return jsonResponse({ ok: true }, 200, origin)
    }

    if (action === 'change_password') {
      const caller = await requireAdminCaller()
      if (!caller || !caller.user.email) {
        return jsonResponse({ error: 'FORBIDDEN' }, 403, origin)
      }

      const rateLimitResp = await checkRateLimit()
      if (rateLimitResp) return rateLimitResp

      const currentPassword =
        typeof payload.currentPassword === 'string' ? payload.currentPassword : ''
      const newPassword = typeof payload.newPassword === 'string' ? payload.newPassword : ''

      if (newPassword.length < 8 || newPassword.length > 72) {
        return jsonResponse({ error: 'PASSWORD_TOO_SHORT' }, 400, origin)
      }

      const { data: checkData, error: checkError } =
        await supabasePublic.auth.signInWithPassword({
          email: caller.user.email,
          password: currentPassword,
        })

      if (checkError || !checkData.session) {
        await supabaseAdmin.rpc('bp_internal_rate_limit_record', {
          p_ip_hash: ipHash,
          p_success: false,
        })
        await sleep(300)
        return jsonResponse({ error: 'INVALID_PASSWORD' }, 401, origin)
      }

      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        caller.user.id,
        { password: newPassword },
      )
      if (updateError) {
        return jsonResponse({ error: 'PASSWORD_UPDATE_FAILED' }, 500, origin)
      }

      // Invalidate all existing sessions across all devices
      await supabaseAdmin.auth.admin.signOut(caller.token, 'global')

      const { data: freshSignIn, error: freshError } =
        await supabasePublic.auth.signInWithPassword({
          email: caller.user.email,
          password: newPassword,
        })

      if (freshError || !freshSignIn.session) {
        return jsonResponse({ ok: true }, 200, origin)
      }

      await supabaseAdmin.rpc('bp_internal_rate_limit_record', {
        p_ip_hash: ipHash,
        p_success: true,
      })

      return jsonResponse(
        {
          ok: true,
          access_token: freshSignIn.session.access_token,
          refresh_token: freshSignIn.session.refresh_token,
          expires_in: freshSignIn.session.expires_in,
          expires_at: freshSignIn.session.expires_at,
        },
        200,
        origin,
      )
    }

    return jsonResponse({ error: 'UNKNOWN_ACTION' }, 400, origin)
  } catch {
    return jsonResponse({ error: 'INTERNAL_ERROR' }, 500, origin)
  }
})
