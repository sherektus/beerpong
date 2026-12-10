import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AppData, ExcelImportPreview, Meeting, Placement, Player } from '../types'
import {
  calculateLeaderboard,
  isSameName,
  normalizePlayerName,
  sortMeetingsByDateDesc,
} from '../utils/scoring'
import {
  createEmptyAppData,
  generateId,
  loadAppData,
  saveAppData,
} from '../utils/storage'

export interface ActionResult<T = undefined> {
  ok: boolean
  error?: string
  data?: T
}

export function useBeerpongData() {
  const [data, setData] = useState<AppData>(() => loadAppData())

  useEffect(() => {
    saveAppData(data)
  }, [data])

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
      const existing = data.players.find((p) => isSameName(p.name, name))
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
      setData((prev) => {
        if (prev.players.some((p) => isSameName(p.name, name))) return prev
        return {
          ...prev,
          players: [...prev.players, newPlayer],
        }
      })
      return { ok: true, data: newPlayer }
    },
    [data.players],
  )

  const renamePlayer = useCallback(
    (playerId: string, rawNewName: string): ActionResult<Player> => {
      const name = normalizePlayerName(rawNewName)
      if (!name) {
        return { ok: false, error: 'Mängija nimi ei tohi olla tühi.' }
      }
      const conflict = data.players.find(
        (p) => p.id !== playerId && isSameName(p.name, name),
      )
      if (conflict) {
        return {
          ok: false,
          error: `Mängija nimega „${conflict.name}“ on juba olemas.`,
        }
      }
      let updated: Player | undefined
      setData((prev) => ({
        ...prev,
        players: prev.players.map((p) => {
          if (p.id !== playerId) return p
          updated = { ...p, name }
          return updated
        }),
      }))
      return { ok: true, data: updated }
    },
    [data.players],
  )

  const deletePlayer = useCallback((playerId: string): void => {
    setData((prev) => ({
      ...prev,
      players: prev.players.filter((p) => p.id !== playerId),
      meetings: prev.meetings.map((m) => ({
        ...m,
        results: m.results.filter((r) => r.playerId !== playerId),
      })),
    }))
  }, [])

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
      setData((prev) => ({
        ...prev,
        meetings: [...prev.meetings, newMeeting],
      }))
      return { ok: true, data: newMeeting }
    },
    [],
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
      setData((prev) => ({
        ...prev,
        meetings: prev.meetings.map((m) =>
          m.id === meetingId ? { ...m, name, date } : m,
        ),
      }))
      return { ok: true }
    },
    [],
  )

  const deleteMeeting = useCallback((meetingId: string): void => {
    setData((prev) => ({
      ...prev,
      meetings: prev.meetings.filter((m) => m.id !== meetingId),
    }))
  }, [])

  const addResultToMeeting = useCallback(
    (meetingId: string, playerId: string, placement: Placement): ActionResult => {
      const meeting = data.meetings.find((m) => m.id === meetingId)
      if (!meeting) {
        return { ok: false, error: 'Üldkoosolekut ei leitud.' }
      }
      if (meeting.results.some((r) => r.playerId === playerId)) {
        return {
          ok: false,
          error: 'See mängija on sellel üldkoosolekul juba lisatud.',
        }
      }
      setData((prev) => ({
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
    [data.meetings],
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
      const meeting = data.meetings.find((m) => m.id === meetingId)
      if (!meeting) {
        return { ok: false, error: 'Üldkoosolekut ei leitud.' }
      }

      const existing = data.players.find((p) => isSameName(p.name, name))
      if (existing) {
        if (meeting.results.some((r) => r.playerId === existing.id)) {
          return {
            ok: false,
            error: `Mängija „${existing.name}“ on sellel üldkoosolekul juba lisatud.`,
          }
        }
        setData((prev) => ({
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
      setData((prev) => ({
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
    [data.meetings, data.players],
  )

  const addBatchResultsToMeeting = useCallback(
    (
      meetingId: string,
      entries: Array<{ playerId?: string; playerName?: string; placement: Placement }>,
    ): ActionResult<{ addedCount: number; createdPlayersCount: number; skippedCount: number }> => {
      const meeting = data.meetings.find((m) => m.id === meetingId)
      if (!meeting) {
        return { ok: false, error: 'Üldkoosolekut ei leitud.' }
      }

      let addedCount = 0
      let createdPlayersCount = 0
      let skippedCount = 0

      setData((prev) => {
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
    [data.meetings],
  )

  const updateResultPlacement = useCallback(
    (meetingId: string, playerId: string, placement: Placement): void => {
      setData((prev) => ({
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
    [],
  )

  const removeResultFromMeeting = useCallback(
    (meetingId: string, playerId: string): void => {
      setData((prev) => ({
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
    [],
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

      setData((prev) => {
        const basePlayers = mode === 'replace' ? [] : [...prev.players]
        const baseMeetings = mode === 'replace' ? [] : prev.meetings.map((m) => ({ ...m, results: [...m.results] }))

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
    [],
  )

  const restoreData = useCallback((nextData: AppData): void => {
    setData(nextData)
  }, [])

  const clearAllData = useCallback((): void => {
    setData(createEmptyAppData())
  }, [])

  return {
    data,
    leaderboard,
    sortedMeetings,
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
