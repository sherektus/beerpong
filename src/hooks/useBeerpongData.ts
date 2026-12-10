import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  AppData,
  ExcelImportPreview,
  Meeting,
  Placement,
  Player,
  ScoringConfig,
  SeasonSummary,
} from '../types'
import {
  archiveCloudSeason,
  changeCloudPasscode,
  checkCloudRevision,
  clearStoredPasscode,
  CloudAuthError,
  createCloudSeason,
  fetchCloudSeasonData,
  listCloudSeasons,
  loadStoredActiveSeason,
  loadStoredPasscode,
  renameCloudSeason,
  saveCloudSeasonData,
  storeActiveSeason,
  storePasscode,
} from '../utils/cloud'
import {
  calculateLeaderboard,
  DEFAULT_GAME_NAME,
  DEFAULT_SCORING,
  formatHeaderGameTitle,
  isSameName,
  normalizePlayerName,
  sanitizeScoringConfig,
  sortMeetingsByDateDesc,
} from '../utils/scoring'
import { createEmptyAppData, generateId, saveAppData, SEASON_LABEL } from '../utils/storage'

export interface ActionResult<T = undefined> {
  ok: boolean
  error?: string
  data?: T
}

export type SyncStatus = 'synced' | 'saving' | 'refreshing' | 'error'

interface UseBeerpongDataOptions {
  onRemoteUpdate?: () => void
  onSyncError?: (message: string) => void
  onConflict?: () => void
}

export function useBeerpongData(options: UseBeerpongDataOptions = {}) {
  const [activeSeason, setActiveSeason] = useState<string>(() => loadStoredActiveSeason())
  const [seasons, setSeasons] = useState<SeasonSummary[]>([])
  const [data, setData] = useState<AppData>(() => createEmptyAppData(loadStoredActiveSeason()))
  const [isUnlocked, setIsUnlocked] = useState(false)
  const [isCheckingStored, setIsCheckingStored] = useState(true)
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false)
  const [isSwitchingSeason, setIsSwitchingSeason] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced')
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)

  const passcodeRef = useRef<string | null>(null)
  const rememberRef = useRef<boolean>(true)
  const activeSeasonRef = useRef<string>(activeSeason)
  const dataRef = useRef<AppData>(data)
  const revisionRef = useRef<number>(1)
  const savingRef = useRef<boolean>(false)
  const pendingSaveRef = useRef<AppData | null>(null)
  const optionsRef = useRef(options)

  useEffect(() => {
    optionsRef.current = options
  }, [options])

  useEffect(() => {
    document.title = `${formatHeaderGameTitle(data.gameName)} ${activeSeason} – ÜLDKOOSOLEKUTE PUNKTITABEL`
  }, [activeSeason, data.gameName])

  const lockApp = useCallback((message?: string) => {
    clearStoredPasscode()
    passcodeRef.current = null
    pendingSaveRef.current = null
    savingRef.current = false
    setIsUnlocked(false)
    setSeasons([])
    const empty = createEmptyAppData(activeSeasonRef.current)
    setData(empty)
    dataRef.current = empty
    revisionRef.current = 1
    setLastSyncedAt(null)
    setSyncStatus('synced')
    setAuthError(message ?? null)
  }, [])

  const syncLocalSeasonSummary = useCallback((nextData: AppData, revision: number, updatedAt: string) => {
    setSeasons((prev) => {
      const exists = prev.some((s) => s.season === nextData.season)
      const updatedItem: SeasonSummary = {
        season: nextData.season,
        playersCount: nextData.players.length,
        meetingsCount: nextData.meetings.length,
        revision,
        updatedAt,
      }
      if (!exists) return [updatedItem, ...prev]
      return prev.map((s) => (s.season === nextData.season ? updatedItem : s))
    })
  }, [])

  const applyCloudSnapshot = useCallback(
    (seasonName: string, nextData: AppData, revision: number, updatedAt: string) => {
      const normalizedData: AppData = { ...nextData, season: seasonName }
      activeSeasonRef.current = seasonName
      setActiveSeason(seasonName)
      storeActiveSeason(seasonName)
      dataRef.current = normalizedData
      revisionRef.current = revision
      setData(normalizedData)
      saveAppData(normalizedData)
      setLastSyncedAt(updatedAt)
      setSyncStatus('synced')
      syncLocalSeasonSummary(normalizedData, revision, updatedAt)
    },
    [syncLocalSeasonSummary],
  )

  const loadSeasonAndList = useCallback(
    async (passcode: string, targetSeason: string) => {
      const [seasonsList, snapshot] = await Promise.all([
        listCloudSeasons(passcode),
        fetchCloudSeasonData(passcode, targetSeason),
      ])
      setSeasons(seasonsList)
      applyCloudSnapshot(snapshot.season, snapshot.data, snapshot.revision, snapshot.updatedAt)
    },
    [applyCloudSnapshot],
  )

  const unlockWithPasscode = useCallback(
    async (passcode: string, remember: boolean): Promise<boolean> => {
      setIsAuthSubmitting(true)
      setAuthError(null)
      try {
        await loadSeasonAndList(passcode, activeSeasonRef.current)
        passcodeRef.current = passcode
        rememberRef.current = remember
        storePasscode(passcode, remember)
        setIsUnlocked(true)
        return true
      } catch (err) {
        if (err instanceof CloudAuthError) {
          setAuthError(err.message)
        } else {
          setAuthError(
            err instanceof Error
              ? err.message
              : 'Ühendus pilveandmebaasiga ebaõnnestus. Kontrolli internetiühendust.',
          )
        }
        return false
      } finally {
        setIsAuthSubmitting(false)
      }
    },
    [loadSeasonAndList],
  )

  // Automaatne sisenemine meeldejäetud koodiga lehe laadimisel
  useEffect(() => {
    let active = true
    const stored = loadStoredPasscode()
    if (!stored) {
      setIsCheckingStored(false)
      return
    }

    loadSeasonAndList(stored.passcode, activeSeasonRef.current)
      .then(() => {
        if (!active) return
        passcodeRef.current = stored.passcode
        rememberRef.current = stored.remember
        setIsUnlocked(true)
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof CloudAuthError) {
          clearStoredPasscode()
          setAuthError('Salvestatud ligipääsukood ei kehti enam. Sisesta uus kood.')
        } else {
          setAuthError('Ühendus serveriga ebaõnnestus. Proovi uuesti siseneda.')
        }
      })
      .finally(() => {
        if (active) setIsCheckingStored(false)
      })

    return () => {
      active = false
    }
  }, [loadSeasonAndList])

  const flushCloudSave = useCallback(async () => {
    if (savingRef.current) return
    const passcode = passcodeRef.current
    if (!passcode) return

    savingRef.current = true
    setSyncStatus('saving')

    try {
      while (pendingSaveRef.current) {
        const toSave = pendingSaveRef.current
        pendingSaveRef.current = null
        const targetSeason = toSave.season || activeSeasonRef.current

        const result = await saveCloudSeasonData(
          passcode,
          toSave,
          revisionRef.current,
          targetSeason,
        )

        if (targetSeason !== activeSeasonRef.current) {
          break
        }

        if (result.conflict) {
          pendingSaveRef.current = null
          applyCloudSnapshot(targetSeason, result.data, result.revision, result.updatedAt)
          optionsRef.current.onConflict?.()
          break
        }

        revisionRef.current = result.revision
        setLastSyncedAt(result.updatedAt)
        setSyncStatus('synced')
        syncLocalSeasonSummary(toSave, result.revision, result.updatedAt)
      }
    } catch (err) {
      if (err instanceof CloudAuthError) {
        lockApp('Ligipääsukood on vahepeal muutunud. Sisesta uus kood.')
        return
      }
      setSyncStatus('error')
      optionsRef.current.onSyncError?.(
        err instanceof Error
          ? `Pilve salvestamine ebaõnnestus: ${err.message}`
          : 'Pilve salvestamine ebaõnnestus. Kontrolli internetiühendust.',
      )
    } finally {
      savingRef.current = false
    }
  }, [applyCloudSnapshot, lockApp, syncLocalSeasonSummary])

  const commitData = useCallback(
    (updater: (prev: AppData) => AppData) => {
      const nextRaw = updater(dataRef.current)
      const next: AppData = { ...nextRaw, season: activeSeasonRef.current }
      dataRef.current = next
      setData(next)
      saveAppData(next)
      pendingSaveRef.current = next
      void flushCloudSave()
    },
    [flushCloudSave],
  )

  const refreshFromCloud = useCallback(
    async (silentIfUnchanged = false): Promise<boolean> => {
      const passcode = passcodeRef.current
      if (!passcode || savingRef.current || pendingSaveRef.current) return false

      if (!silentIfUnchanged) {
        setSyncStatus('refreshing')
      }

      try {
        const currentSeason = activeSeasonRef.current
        if (silentIfUnchanged) {
          const [check, list] = await Promise.all([
            checkCloudRevision(passcode, currentSeason),
            listCloudSeasons(passcode),
          ])
          setSeasons(list)
          if (check.revision === revisionRef.current && check.revision > 0) {
            return false
          }
        } else {
          const list = await listCloudSeasons(passcode)
          setSeasons(list)
        }

        const snapshot = await fetchCloudSeasonData(passcode, currentSeason)
        const changed =
          snapshot.revision !== revisionRef.current || snapshot.season !== currentSeason
        applyCloudSnapshot(snapshot.season, snapshot.data, snapshot.revision, snapshot.updatedAt)
        if (changed && silentIfUnchanged) {
          optionsRef.current.onRemoteUpdate?.()
        }
        return changed
      } catch (err) {
        if (err instanceof CloudAuthError) {
          lockApp('Ligipääsukood on vahepeal muutunud. Sisesta uus kood.')
          return false
        }
        if (!silentIfUnchanged) {
          setSyncStatus('error')
          optionsRef.current.onSyncError?.('Andmete värskendamine pilvest ebaõnnestus.')
        }
        return false
      }
    },
    [applyCloudSnapshot, lockApp],
  )

  const switchSeason = useCallback(
    async (targetSeason: string): Promise<ActionResult> => {
      const passcode = passcodeRef.current
      if (!passcode) return { ok: false, error: 'Sessioon puudub.' }
      if (targetSeason === activeSeasonRef.current) return { ok: true }

      setIsSwitchingSeason(true)
      setSyncStatus('refreshing')
      try {
        // Oota ära pooleliolev salvestus, kui käib
        if (pendingSaveRef.current) {
          await flushCloudSave()
        }
        const [list, snapshot] = await Promise.all([
          listCloudSeasons(passcode),
          fetchCloudSeasonData(passcode, targetSeason),
        ])
        setSeasons(list)
        applyCloudSnapshot(snapshot.season, snapshot.data, snapshot.revision, snapshot.updatedAt)
        return { ok: true }
      } catch (err) {
        if (err instanceof CloudAuthError) {
          lockApp('Ligipääsukood on vahepeal muutunud. Sisesta uus kood.')
          return { ok: false, error: err.message }
        }
        setSyncStatus('error')
        return {
          ok: false,
          error:
            err instanceof Error ? err.message : 'Hooaja/ürituse vahetamine ebaõnnestus.',
        }
      } finally {
        setIsSwitchingSeason(false)
      }
    },
    [applyCloudSnapshot, flushCloudSave, lockApp],
  )

  const createSeason = useCallback(
    async (
      rawName: string,
      rawGameName?: string,
      customScoring?: ScoringConfig,
    ): Promise<ActionResult<string>> => {
      const passcode = passcodeRef.current
      if (!passcode) return { ok: false, error: 'Sessioon puudub.' }
      const name = rawName.trim()
      if (!name) return { ok: false, error: 'Sisesta uue hooaja või ürituse nimi.' }

      const gameName = rawGameName?.trim() || DEFAULT_GAME_NAME
      const scoring = sanitizeScoringConfig(customScoring, DEFAULT_SCORING)

      setIsSwitchingSeason(true)
      try {
        if (pendingSaveRef.current) {
          await flushCloudSave()
        }
        const created = await createCloudSeason(passcode, name)
        const configuredData: AppData = {
          ...created.data,
          season: created.season,
          gameName,
          scoring,
        }
        const saved = await saveCloudSeasonData(
          passcode,
          configuredData,
          created.revision,
          created.season,
        )
        const list = await listCloudSeasons(passcode)
        setSeasons(list)
        applyCloudSnapshot(created.season, saved.data, saved.revision, saved.updatedAt)
        return { ok: true, data: created.season }
      } catch (err) {
        if (err instanceof CloudAuthError) {
          lockApp('Ligipääsukood on vahepeal muutunud. Sisesta uus kood.')
          return { ok: false, error: err.message }
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Uue hooaja/ürituse loomine ebaõnnestus.',
        }
      } finally {
        setIsSwitchingSeason(false)
      }
    },
    [applyCloudSnapshot, flushCloudSave, lockApp],
  )

  const updateSeasonSettings = useCallback(
    (rawGameName: string, customScoring: ScoringConfig): ActionResult => {
      const gameName = rawGameName.trim()
      if (!gameName) {
        return { ok: false, error: 'Sisesta mängu nimi.' }
      }
      const scoring = sanitizeScoringConfig(customScoring, DEFAULT_SCORING)
      commitData((prev) => ({
        ...prev,
        gameName,
        scoring,
      }))
      return { ok: true }
    },
    [commitData],
  )

  const renameSeason = useCallback(
    async (oldSeason: string, rawNewName: string): Promise<ActionResult<string>> => {
      const passcode = passcodeRef.current
      if (!passcode) return { ok: false, error: 'Sessioon puudub.' }
      const newName = rawNewName.trim()
      if (!newName) return { ok: false, error: 'Hooaja või ürituse nimi ei tohi olla tühi.' }

      try {
        if (pendingSaveRef.current) {
          await flushCloudSave()
        }
        const renamed = await renameCloudSeason(passcode, oldSeason, newName)
        const list = await listCloudSeasons(passcode)
        setSeasons(list)
        if (activeSeasonRef.current === oldSeason) {
          applyCloudSnapshot(renamed.season, renamed.data, renamed.revision, renamed.updatedAt)
        }
        return { ok: true, data: renamed.season }
      } catch (err) {
        if (err instanceof CloudAuthError) {
          lockApp('Ligipääsukood on vahepeal muutunud. Sisesta uus kood.')
          return { ok: false, error: err.message }
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Ümbernimetamine ebaõnnestus.',
        }
      }
    },
    [applyCloudSnapshot, flushCloudSave, lockApp],
  )

  const deleteSeason = useCallback(
    async (seasonName: string): Promise<ActionResult> => {
      const passcode = passcodeRef.current
      if (!passcode) return { ok: false, error: 'Sessioon puudub.' }

      setIsSwitchingSeason(true)
      try {
        if (pendingSaveRef.current && activeSeasonRef.current !== seasonName) {
          await flushCloudSave()
        } else if (activeSeasonRef.current === seasonName) {
          pendingSaveRef.current = null
        }

        await archiveCloudSeason(passcode, seasonName)
        const list = await listCloudSeasons(passcode)
        setSeasons(list)

        if (activeSeasonRef.current === seasonName) {
          const fallbackSeason = list[0]?.season ?? SEASON_LABEL
          const snapshot = await fetchCloudSeasonData(passcode, fallbackSeason)
          applyCloudSnapshot(snapshot.season, snapshot.data, snapshot.revision, snapshot.updatedAt)
        }
        return { ok: true }
      } catch (err) {
        if (err instanceof CloudAuthError) {
          lockApp('Ligipääsukood on vahepeal muutunud. Sisesta uus kood.')
          return { ok: false, error: err.message }
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Hooaja/ürituse kustutamine ebaõnnestus.',
        }
      } finally {
        setIsSwitchingSeason(false)
      }
    },
    [applyCloudSnapshot, flushCloudSave, lockApp],
  )

  // Automaatne taustasünkroonimine (iga 8 sekundi järel ja akna fookusesse naastes)
  useEffect(() => {
    if (!isUnlocked) return

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshFromCloud(true)
      }
    }, 8000)

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshFromCloud(true)
      }
    }

    window.addEventListener('focus', handleVisibilityOrFocus)
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', handleVisibilityOrFocus)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
    }
  }, [isUnlocked, refreshFromCloud])

  const updatePasscode = useCallback(
    async (currentPasscode: string, newPasscode: string): Promise<ActionResult> => {
      if (newPasscode.length < 4) {
        return { ok: false, error: 'Uus ligipääsukood peab olema vähemalt 4 märki pikk.' }
      }
      try {
        await changeCloudPasscode(currentPasscode, newPasscode)
        passcodeRef.current = newPasscode
        storePasscode(newPasscode, rememberRef.current)
        return { ok: true }
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error ? err.message : 'Ligipääsukoodi muutmine ebaõnnestus.',
        }
      }
    },
    [],
  )

  const leaderboard = useMemo(
    () => calculateLeaderboard(data.players, data.meetings, data.scoring),
    [data.players, data.meetings, data.scoring],
  )

  const sortedMeetings = useMemo(
    () => sortMeetingsByDateDesc(data.meetings),
    [data.meetings],
  )

  const addPlayer = useCallback(
    (rawName: string): ActionResult<Player> => {
      const name = normalizePlayerName(rawName)
      if (!name) {
        return { ok: false, error: 'Sisesta mängija nimi.' }
      }
      const existing = dataRef.current.players.find((p) => isSameName(p.name, name))
      if (existing) {
        return {
          ok: false,
          error: `Mängija „${existing.name}“ on juba nimekirjas olemas.`,
        }
      }
      const newPlayer: Player = {
        id: generateId('pl'),
        name,
        createdAt: new Date().toISOString(),
      }
      commitData((prev) => {
        if (prev.players.some((p) => isSameName(p.name, name))) return prev
        return {
          ...prev,
          players: [...prev.players, newPlayer],
        }
      })
      return { ok: true, data: newPlayer }
    },
    [commitData],
  )

  const renamePlayer = useCallback(
    (playerId: string, rawNewName: string): ActionResult<Player> => {
      const name = normalizePlayerName(rawNewName)
      if (!name) {
        return { ok: false, error: 'Mängija nimi ei tohi olla tühi.' }
      }
      const conflict = dataRef.current.players.find(
        (p) => p.id !== playerId && isSameName(p.name, name),
      )
      if (conflict) {
        return {
          ok: false,
          error: `Mängija nimega „${conflict.name}“ on juba olemas.`,
        }
      }
      let updated: Player | undefined
      commitData((prev) => ({
        ...prev,
        players: prev.players.map((p) => {
          if (p.id !== playerId) return p
          updated = { ...p, name }
          return updated
        }),
      }))
      return { ok: true, data: updated }
    },
    [commitData],
  )

  const deletePlayer = useCallback(
    (playerId: string): void => {
      commitData((prev) => ({
        ...prev,
        players: prev.players.filter((p) => p.id !== playerId),
        meetings: prev.meetings.map((m) => ({
          ...m,
          results: m.results.filter((r) => r.playerId !== playerId),
        })),
      }))
    },
    [commitData],
  )

  const addMeeting = useCallback(
    (
      rawName: string,
      date: string,
      customGameName?: string,
      customScoring?: ScoringConfig,
    ): ActionResult<Meeting> => {
      const name = rawName.trim()
      if (!name) {
        return { ok: false, error: 'Sisesta üldkoosoleku nimi või number.' }
      }
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return { ok: false, error: 'Vali korrektne kuupäev.' }
      }
      const cleanGame = customGameName?.trim() || undefined
      const cleanScoring = customScoring
        ? sanitizeScoringConfig(customScoring, dataRef.current.scoring)
        : undefined
      const newMeeting: Meeting = {
        id: generateId('mt'),
        name,
        date,
        results: [],
        createdAt: new Date().toISOString(),
        ...(cleanGame ? { gameName: cleanGame } : {}),
        ...(cleanScoring ? { scoring: cleanScoring } : {}),
      }
      commitData((prev) => ({
        ...prev,
        meetings: [...prev.meetings, newMeeting],
      }))
      return { ok: true, data: newMeeting }
    },
    [commitData],
  )

  const updateMeeting = useCallback(
    (
      meetingId: string,
      rawName: string,
      date: string,
      customGameName?: string,
      customScoring?: ScoringConfig,
    ): ActionResult => {
      const name = rawName.trim()
      if (!name) {
        return { ok: false, error: 'Üldkoosoleku nimi ei tohi olla tühi.' }
      }
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return { ok: false, error: 'Vali korrektne kuupäev.' }
      }
      const cleanGame = customGameName?.trim() || undefined
      const cleanScoring = customScoring
        ? sanitizeScoringConfig(customScoring, dataRef.current.scoring)
        : undefined
      commitData((prev) => ({
        ...prev,
        meetings: prev.meetings.map((m) => {
          if (m.id !== meetingId) return m
          const next: Meeting = {
            id: m.id,
            name,
            date,
            results: m.results,
            createdAt: m.createdAt,
            ...(cleanGame ? { gameName: cleanGame } : {}),
            ...(cleanScoring ? { scoring: cleanScoring } : {}),
          }
          return next
        }),
      }))
      return { ok: true }
    },
    [commitData],
  )

  const deleteMeeting = useCallback(
    (meetingId: string): void => {
      commitData((prev) => ({
        ...prev,
        meetings: prev.meetings.filter((m) => m.id !== meetingId),
      }))
    },
    [commitData],
  )

  const addResultToMeeting = useCallback(
    (meetingId: string, playerId: string, placement: Placement): ActionResult => {
      const meeting = dataRef.current.meetings.find((m) => m.id === meetingId)
      if (!meeting) {
        return { ok: false, error: 'Üldkoosolekut ei leitud.' }
      }
      if (meeting.results.some((r) => r.playerId === playerId)) {
        return {
          ok: false,
          error: 'See mängija on sellel üldkoosolekul juba lisatud.',
        }
      }
      commitData((prev) => ({
        ...prev,
        meetings: prev.meetings.map((m) => {
          if (m.id !== meetingId) return m
          if (m.results.some((r) => r.playerId === playerId)) return m
          return {
            ...m,
            results: [...m.results, { playerId, placement }],
          }
        }),
      }))
      return { ok: true }
    },
    [commitData],
  )

  const addNewPlayerAndResult = useCallback(
    (
      meetingId: string,
      rawPlayerName: string,
      placement: Placement,
    ): ActionResult<{ player: Player; createdNew: boolean }> => {
      const name = normalizePlayerName(rawPlayerName)
      if (!name) {
        return { ok: false, error: 'Sisesta mängija nimi.' }
      }
      const meeting = dataRef.current.meetings.find((m) => m.id === meetingId)
      if (!meeting) {
        return { ok: false, error: 'Üldkoosolekut ei leitud.' }
      }

      const existing = dataRef.current.players.find((p) => isSameName(p.name, name))
      if (existing) {
        if (meeting.results.some((r) => r.playerId === existing.id)) {
          return {
            ok: false,
            error: `Mängija „${existing.name}“ on sellel üldkoosolekul juba lisatud.`,
          }
        }
        commitData((prev) => ({
          ...prev,
          meetings: prev.meetings.map((m) => {
            if (m.id !== meetingId) return m
            if (m.results.some((r) => r.playerId === existing.id)) return m
            return {
              ...m,
              results: [...m.results, { playerId: existing.id, placement }],
            }
          }),
        }))
        return { ok: true, data: { player: existing, createdNew: false } }
      }

      const newPlayer: Player = {
        id: generateId('pl'),
        name,
        createdAt: new Date().toISOString(),
      }
      commitData((prev) => ({
        ...prev,
        players: [...prev.players, newPlayer],
        meetings: prev.meetings.map((m) =>
          m.id === meetingId
            ? { ...m, results: [...m.results, { playerId: newPlayer.id, placement }] }
            : m,
        ),
      }))
      return { ok: true, data: { player: newPlayer, createdNew: true } }
    },
    [commitData],
  )

  const addBatchResultsToMeeting = useCallback(
    (
      meetingId: string,
      entries: Array<{ playerId?: string; playerName?: string; placement: Placement }>,
    ): ActionResult<{ addedCount: number; createdPlayersCount: number; skippedCount: number }> => {
      const meeting = dataRef.current.meetings.find((m) => m.id === meetingId)
      if (!meeting) {
        return { ok: false, error: 'Üldkoosolekut ei leitud.' }
      }

      let addedCount = 0
      let createdPlayersCount = 0
      let skippedCount = 0

      commitData((prev) => {
        const nextPlayers = [...prev.players]
        const targetMeeting = prev.meetings.find((m) => m.id === meetingId)
        if (!targetMeeting) return prev

        const existingIdsInMeeting = new Set(targetMeeting.results.map((r) => r.playerId))
        const nextResults = [...targetMeeting.results]

        for (const item of entries) {
          let resolvedPlayerId = item.playerId

          if (!resolvedPlayerId && item.playerName) {
            const cleanName = normalizePlayerName(item.playerName)
            if (!cleanName) {
              skippedCount++
              continue
            }
            const found = nextPlayers.find((p) => isSameName(p.name, cleanName))
            if (found) {
              resolvedPlayerId = found.id
            } else {
              const created: Player = {
                id: generateId('pl'),
                name: cleanName,
                createdAt: new Date().toISOString(),
              }
              nextPlayers.push(created)
              resolvedPlayerId = created.id
              createdPlayersCount++
            }
          }

          if (!resolvedPlayerId || existingIdsInMeeting.has(resolvedPlayerId)) {
            skippedCount++
            continue
          }

          existingIdsInMeeting.add(resolvedPlayerId)
          nextResults.push({ playerId: resolvedPlayerId, placement: item.placement })
          addedCount++
        }

        return {
          ...prev,
          players: nextPlayers,
          meetings: prev.meetings.map((m) =>
            m.id === meetingId ? { ...m, results: nextResults } : m,
          ),
        }
      })

      return {
        ok: true,
        data: { addedCount, createdPlayersCount, skippedCount },
      }
    },
    [commitData],
  )

  const updateResultPlacement = useCallback(
    (meetingId: string, playerId: string, placement: Placement): void => {
      commitData((prev) => ({
        ...prev,
        meetings: prev.meetings.map((m) =>
          m.id === meetingId
            ? {
                ...m,
                results: m.results.map((r) =>
                  r.playerId === playerId ? { ...r, placement } : r,
                ),
              }
            : m,
        ),
      }))
    },
    [commitData],
  )

  const removeResultFromMeeting = useCallback(
    (meetingId: string, playerId: string): void => {
      commitData((prev) => ({
        ...prev,
        meetings: prev.meetings.map((m) =>
          m.id === meetingId
            ? {
                ...m,
                results: m.results.filter((r) => r.playerId !== playerId),
              }
            : m,
        ),
      }))
    },
    [commitData],
  )

  const importFromExcelPreview = useCallback(
    (
      preview: ExcelImportPreview,
      mode: 'merge' | 'replace',
    ): { meetingsAdded: number; meetingsUpdated: number; playersCreated: number; resultsImported: number } => {
      let meetingsAdded = 0
      let meetingsUpdated = 0
      let playersCreated = 0
      let resultsImported = 0

      commitData((prev) => {
        const basePlayers = mode === 'replace' ? [] : [...prev.players]
        const baseMeetings =
          mode === 'replace'
            ? []
            : prev.meetings.map((m) => ({ ...m, results: [...m.results] }))

        const ensurePlayer = (rawName: string): Player => {
          const cleanName = normalizePlayerName(rawName)
          const existing = basePlayers.find((p) => isSameName(p.name, cleanName))
          if (existing) return existing
          const created: Player = {
            id: generateId('pl'),
            name: cleanName,
            createdAt: new Date().toISOString(),
          }
          basePlayers.push(created)
          playersCreated++
          return created
        }

        for (const incoming of preview.meetings) {
          const existingMeeting = baseMeetings.find(
            (m) =>
              m.name.trim().toLocaleLowerCase('et') ===
                incoming.name.trim().toLocaleLowerCase('et') &&
              m.date === incoming.date,
          )

          if (existingMeeting) {
            meetingsUpdated++
            for (const res of incoming.results) {
              const player = ensurePlayer(res.playerName)
              const existingResult = existingMeeting.results.find(
                (r) => r.playerId === player.id,
              )
              if (existingResult) {
                existingResult.placement = res.placement
              } else {
                existingMeeting.results.push({
                  playerId: player.id,
                  placement: res.placement,
                })
              }
              resultsImported++
            }
          } else {
            const seenInNew = new Set<string>()
            const newResults = []
            for (const res of incoming.results) {
              const player = ensurePlayer(res.playerName)
              if (seenInNew.has(player.id)) continue
              seenInNew.add(player.id)
              newResults.push({
                playerId: player.id,
                placement: res.placement,
              })
              resultsImported++
            }
            baseMeetings.push({
              id: generateId('mt'),
              name: incoming.name.trim(),
              date: incoming.date,
              results: newResults,
              createdAt: new Date().toISOString(),
            })
            meetingsAdded++
          }
        }

        return {
          ...prev,
          players: basePlayers,
          meetings: baseMeetings,
        }
      })

      return { meetingsAdded, meetingsUpdated, playersCreated, resultsImported }
    },
    [commitData],
  )

  const restoreData = useCallback(
    (nextData: AppData): void => {
      commitData(() => ({ ...nextData, season: activeSeasonRef.current }))
    },
    [commitData],
  )

  const clearAllData = useCallback((): void => {
    commitData((prev) =>
      createEmptyAppData(activeSeasonRef.current, prev.gameName, prev.scoring),
    )
  }, [commitData])

  return {
    activeSeason,
    seasons,
    isSwitchingSeason,
    data,
    leaderboard,
    sortedMeetings,
    isUnlocked,
    isCheckingStored,
    isAuthSubmitting,
    authError,
    syncStatus,
    lastSyncedAt,
    unlockWithPasscode,
    lockApp,
    refreshFromCloud,
    switchSeason,
    createSeason,
    renameSeason,
    deleteSeason,
    updateSeasonSettings,
    updatePasscode,
    addPlayer,
    renamePlayer,
    deletePlayer,
    addMeeting,
    updateMeeting,
    deleteMeeting,
    addResultToMeeting,
    addNewPlayerAndResult,
    addBatchResultsToMeeting,
    updateResultPlacement,
    removeResultFromMeeting,
    importFromExcelPreview,
    restoreData,
    clearAllData,
  }
}
