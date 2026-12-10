import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AppData, ExcelImportPreview, Meeting, Placement, Player } from '../types'
import {
  changeCloudPasscode,
  checkCloudRevision,
  clearStoredPasscode,
  CloudAuthError,
  fetchCloudSeasonData,
  loadStoredPasscode,
  saveCloudSeasonData,
  storePasscode,
} from '../utils/cloud'
import {
  calculateLeaderboard,
  isSameName,
  normalizePlayerName,
  sortMeetingsByDateDesc,
} from '../utils/scoring'
import { createEmptyAppData, generateId, saveAppData } from '../utils/storage'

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
  const [data, setData] = useState<AppData>(() => createEmptyAppData())
  const [isUnlocked, setIsUnlocked] = useState(false)
  const [isCheckingStored, setIsCheckingStored] = useState(true)
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced')
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)

  const passcodeRef = useRef<string | null>(null)
  const rememberRef = useRef<boolean>(true)
  const dataRef = useRef<AppData>(data)
  const revisionRef = useRef<number>(1)
  const savingRef = useRef<boolean>(false)
  const pendingSaveRef = useRef<AppData | null>(null)
  const optionsRef = useRef(options)

  useEffect(() => {
    optionsRef.current = options
  }, [options])

  const lockApp = useCallback((message?: string) => {
    clearStoredPasscode()
    passcodeRef.current = null
    pendingSaveRef.current = null
    savingRef.current = false
    setIsUnlocked(false)
    setData(createEmptyAppData())
    dataRef.current = createEmptyAppData()
    revisionRef.current = 1
    setLastSyncedAt(null)
    setSyncStatus('synced')
    setAuthError(message ?? null)
  }, [])

  const applyCloudSnapshot = useCallback((nextData: AppData, revision: number, updatedAt: string) => {
    dataRef.current = nextData
    revisionRef.current = revision
    setData(nextData)
    saveAppData(nextData)
    setLastSyncedAt(updatedAt)
    setSyncStatus('synced')
  }, [])

  const unlockWithPasscode = useCallback(
    async (passcode: string, remember: boolean): Promise<boolean> => {
      setIsAuthSubmitting(true)
      setAuthError(null)
      try {
        const snapshot = await fetchCloudSeasonData(passcode)
        passcodeRef.current = passcode
        rememberRef.current = remember
        storePasscode(passcode, remember)
        applyCloudSnapshot(snapshot.data, snapshot.revision, snapshot.updatedAt)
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
    [applyCloudSnapshot],
  )

  // Automaatne sisenemine meeldejäetud koodiga lehe laadimisel
  useEffect(() => {
    let active = true
    const stored = loadStoredPasscode()
    if (!stored) {
      setIsCheckingStored(false)
      return
    }

    fetchCloudSeasonData(stored.passcode)
      .then((snapshot) => {
        if (!active) return
        passcodeRef.current = stored.passcode
        rememberRef.current = stored.remember
        applyCloudSnapshot(snapshot.data, snapshot.revision, snapshot.updatedAt)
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
  }, [applyCloudSnapshot])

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

        const result = await saveCloudSeasonData(passcode, toSave, revisionRef.current)

        if (result.conflict) {
          pendingSaveRef.current = null
          applyCloudSnapshot(result.data, result.revision, result.updatedAt)
          optionsRef.current.onConflict?.()
          break
        }

        revisionRef.current = result.revision
        setLastSyncedAt(result.updatedAt)
        setSyncStatus('synced')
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
  }, [applyCloudSnapshot, lockApp])

  const commitData = useCallback(
    (updater: (prev: AppData) => AppData) => {
      const next = updater(dataRef.current)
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
        if (silentIfUnchanged) {
          const check = await checkCloudRevision(passcode)
          if (check.revision === revisionRef.current) {
            return false
          }
        }

        const snapshot = await fetchCloudSeasonData(passcode)
        const changed = snapshot.revision !== revisionRef.current
        applyCloudSnapshot(snapshot.data, snapshot.revision, snapshot.updatedAt)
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
    () => calculateLeaderboard(data.players, data.meetings),
    [data.players, data.meetings],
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
    (rawName: string, date: string): ActionResult<Meeting> => {
      const name = rawName.trim()
      if (!name) {
        return { ok: false, error: 'Sisesta üldkoosoleku nimi või number.' }
      }
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return { ok: false, error: 'Vali korrektne kuupäev.' }
      }
      const newMeeting: Meeting = {
        id: generateId('mt'),
        name,
        date,
        results: [],
        createdAt: new Date().toISOString(),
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
    (meetingId: string, rawName: string, date: string): ActionResult => {
      const name = rawName.trim()
      if (!name) {
        return { ok: false, error: 'Üldkoosoleku nimi ei tohi olla tühi.' }
      }
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return { ok: false, error: 'Vali korrektne kuupäev.' }
      }
      commitData((prev) => ({
        ...prev,
        meetings: prev.meetings.map((m) =>
          m.id === meetingId ? { ...m, name, date } : m,
        ),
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
      commitData(() => nextData)
    },
    [commitData],
  )

  const clearAllData = useCallback((): void => {
    commitData(() => createEmptyAppData())
  }, [commitData])

  return {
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
