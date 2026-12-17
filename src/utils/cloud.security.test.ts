import { describe, expect, it } from 'vitest'
import cloudSrc from './cloud.ts?raw'
import { validateAndSanitizeAppData } from './storage'

describe('Turvalisuse kontrollid (source & data hygiene)', () => {
  it('ei sisalda lähtekoodis kõvakodeeritud Supabase URL-i ega API-võtmeid', () => {
    expect(cloudSrc).not.toMatch(/https:\/\/[a-z0-9]+\.supabase\.co/i)
    expect(cloudSrc).not.toMatch(/sb_publishable_[A-Za-z0-9_-]+/)
    expect(cloudSrc).not.toMatch(/sb_secret_[A-Za-z0-9_-]+/)
    expect(cloudSrc).not.toMatch(/service_role/i)
    expect(cloudSrc).toContain('import.meta.env.VITE_SUPABASE_URL')
    expect(cloudSrc).toContain('import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY')
  })

  it('nõuab HTTPS-ühendust ning ei luba URL-i kaudu sessiooni süstimist ega localStorage püsiseanssi', () => {
    expect(cloudSrc).toContain("startsWith('https://')")
    expect(cloudSrc).toContain('persistSession: false')
    expect(cloudSrc).toContain('detectSessionInUrl: false')
  })

  it('lükkab tagasi vigase või rikutud andmestruktuuri', () => {
    expect(() => validateAndSanitizeAppData(null)).toThrow()
    expect(() => validateAndSanitizeAppData({})).toThrow()
    expect(() => validateAndSanitizeAppData({ players: 'bad', meetings: [] })).toThrow()
  })
})
