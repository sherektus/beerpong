import { useCallback, useMemo, useState } from 'react'
import { ConfirmModal } from './components/ConfirmModal'
import { DataModal } from './components/DataModal'
import { Navbar } from './components/Navbar'
import { PasscodeGate } from './components/PasscodeGate'
import { PlayerModal } from './components/PlayerModal'
import { ToastContainer, type ToastMessage } from './components/Toast'
import { useBeerpongData } from './hooks/useBeerpongData'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { MeetingsPage } from './pages/MeetingsPage'
import { PlayersPage } from './pages/PlayersPage'
import type { ActiveTab, AppData, ExcelImportPreview, Meeting, Placement, Player } from './types'
import { formatEstonianDate } from './utils/scoring'

interface ConfirmState {
  title: string
  message: string
  confirmLabel: string
  variant: 'danger' | 'warning'
  onConfirm: () => void
}

export default function App() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [...prev, { id, type, text }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4200)
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const {
    data,
    leaderboard,
    sortedMeetings,
    isUnlocked,
    isCheckingStored,
    isAuthSubmitting,
    authError,
    syncStatus,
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
  } = useBeerpongData({
    onRemoteUpdate: () => {
      notify('info', 'Punktitabel uuenes teise kasutaja muudatustega.')
    },
    onSyncError: (msg) => {
      notify('error', msg)
    },
    onConflict: () => {
      notify(
        'info',
        'Keegi teine muutis andmeid samal ajal. Laadisin uusimad andmed – tee palun viimane muudatus uuesti.',
      )
    },
  })

  const [activeTab, setActiveTab] = useState<ActiveTab>('leaderboard')
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null)
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)
  const [isDataModalOpen, setIsDataModalOpen] = useState(false)
  const [dataModalSection, setDataModalSection] = useState<
    'import' | 'export' | 'backup' | 'security'
  >('import')
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null)

  const selectedPlayer = useMemo(
    () => (selectedPlayerId ? data.players.find((p) => p.id === selectedPlayerId) ?? null : null),
    [data.players, selectedPlayerId],
  )

  const selectedPlayerStats = useMemo(
    () =>
      selectedPlayerId
        ? leaderboard.find((e) => e.playerId === selectedPlayerId) ?? null
        : null,
    [leaderboard, selectedPlayerId],
  )

  const getPlayerParticipationCount = useCallback(
    (playerId: string) =>
      leaderboard.find((e) => e.playerId === playerId)?.participations ?? 0,
    [leaderboard],
  )

  // --- Kinnitustega kustutamised ---
  const handleRequestDeletePlayer = useCallback(
    (player: Player, participations: number) => {
      const impactText =
        participations > 0
          ? ` Sellega eemaldatakse ka tema ${participations === 1 ? '1 tulemus' : `${participations} tulemust`} üldkoosolekutelt ning punktitabel arvutatakse ümber.`
          : ''

      setConfirmState({
        title: 'Kustuta mängija?',
        message: `Kas oled kindel, et soovid kustutada mängija „${player.name}“?${impactText}`,
        confirmLabel: 'Kustuta mängija',
        variant: 'danger',
        onConfirm: () => {
          deletePlayer(player.id)
          if (selectedPlayerId === player.id) {
            setSelectedPlayerId(null)
          }
          setConfirmState(null)
          notify('info', `Mängija „${player.name}“ kustutati.`)
        },
      })
    },
    [deletePlayer, notify, selectedPlayerId],
  )

  const handleRequestDeleteMeeting = useCallback(
    (meeting: Meeting) => {
      const resultsText =
        meeting.results.length > 0
          ? ` Sellega kustutatakse ka ${meeting.results.length === 1 ? '1 sisestatud tulemus' : `${meeting.results.length} sisestatud tulemust`} ning üldedetabel arvutatakse ümber.`
          : ''

      setConfirmState({
        title: 'Kustuta üldkoosolek?',
        message: `Kas oled kindel, et soovid kustutada üldkoosoleku „${meeting.name}“ (${formatEstonianDate(meeting.date)})?${resultsText}`,
        confirmLabel: 'Kustuta üldkoosolek',
        variant: 'danger',
        onConfirm: () => {
          deleteMeeting(meeting.id)
          if (selectedMeetingId === meeting.id) {
            setSelectedMeetingId(null)
          }
          setConfirmState(null)
          notify('info', `Üldkoosolek „${meeting.name}“ kustutati.`)
        },
      })
    },
    [deleteMeeting, notify, selectedMeetingId],
  )

  const handleRequestRemoveResult = useCallback(
    (meeting: Meeting, player: Player) => {
      setConfirmState({
        title: 'Eemalda tulemus?',
        message: `Kas oled kindel, et soovid eemaldada mängija „${player.name}“ tulemuse üldkoosolekult „${meeting.name}“? Mängija ise jääb hooaja nimekirja alles.`,
        confirmLabel: 'Eemalda tulemus',
        variant: 'danger',
        onConfirm: () => {
          removeResultFromMeeting(meeting.id, player.id)
          setConfirmState(null)
          notify('info', `Mängija „${player.name}“ tulemus eemaldati.`)
        },
      })
    },
    [notify, removeResultFromMeeting],
  )

  const handleRequestClearAll = useCallback(() => {
    setConfirmState({
      title: 'Tühjenda kõik andmed?',
      message: `Kas oled kindel, et soovid kustutada kõik ${data.players.length} mängijat ja ${data.meetings.length} üldkoosolekut ühisest andmebaasist? Seda tegevust ei saa ilma varukoopiata tagasi võtta.`,
      confirmLabel: 'Tühjenda kõik andmed',
      variant: 'danger',
      onConfirm: () => {
        clearAllData()
        setSelectedMeetingId(null)
        setSelectedPlayerId(null)
        setConfirmState(null)
        notify('info', 'Kõik rakenduse andmed tühjendati.')
      },
    })
  }, [clearAllData, data.meetings.length, data.players.length, notify])

  // --- CRUD ümbrised koos tagasisidega ---
  const handleAddPlayer = useCallback(
    (name: string) => {
      const res = addPlayer(name)
      if (res.ok && res.data) {
        notify('success', `Mängija „${res.data.name}“ lisati nimekirja ja edetabelisse.`)
      }
      return res
    },
    [addPlayer, notify],
  )

  const handleRenamePlayer = useCallback(
    (playerId: string, newName: string) => {
      const res = renamePlayer(playerId, newName)
      if (res.ok) {
        notify('success', `Mängija nimi muudeti kujule „${newName.trim()}“.`)
      }
      return res
    },
    [notify, renamePlayer],
  )

  const handleAddMeeting = useCallback(
    (name: string, date: string) => {
      const res = addMeeting(name, date)
      if (res.ok && res.data) {
        notify('success', `Üldkoosolek „${res.data.name}“ loodi edukalt.`)
      }
      return res
    },
    [addMeeting, notify],
  )

  const handleUpdateMeeting = useCallback(
    (meetingId: string, name: string, date: string) => {
      const res = updateMeeting(meetingId, name, date)
      if (res.ok) {
        notify('success', 'Üldkoosoleku andmed uuendati.')
      }
      return res
    },
    [notify, updateMeeting],
  )

  const handleAddResult = useCallback(
    (meetingId: string, playerId: string, placement: Placement) => {
      const res = addResultToMeeting(meetingId, playerId, placement)
      if (res.ok) {
        const playerName = data.players.find((p) => p.id === playerId)?.name ?? 'Mängija'
        notify('success', `Tulemus lisatud: ${playerName}.`)
      }
      return res
    },
    [addResultToMeeting, data.players, notify],
  )

  const handleAddNewPlayerAndResult = useCallback(
    (meetingId: string, playerName: string, placement: Placement) => {
      const res = addNewPlayerAndResult(meetingId, playerName, placement)
      if (res.ok && res.data) {
        notify(
          'success',
          res.data.createdNew
            ? `Uus mängija „${res.data.player.name}“ loodi ja tulemus salvestati.`
            : `Olemasoleva mängija „${res.data.player.name}“ tulemus salvestati.`,
        )
      }
      return res
    },
    [addNewPlayerAndResult, notify],
  )

  const handleAddBatchResults = useCallback(
    (
      meetingId: string,
      entries: Array<{ playerId?: string; playerName?: string; placement: Placement }>,
    ) => {
      const res = addBatchResultsToMeeting(meetingId, entries)
      if (res.ok && res.data) {
        const { addedCount, skippedCount } = res.data
        if (addedCount > 0) {
          const skipText = skippedCount > 0 ? ` (${skippedCount} topeltkannet eirati)` : ''
          notify('success', `Lisati ${addedCount} tulemust${skipText}.`)
        } else {
          notify('info', 'Uusi tulemusi ei lisatud (valitud mängijad olid juba lisatud).')
        }
      }
      return res
    },
    [addBatchResultsToMeeting, notify],
  )

  const handleUpdatePlacement = useCallback(
    (meetingId: string, playerId: string, placement: Placement) => {
      updateResultPlacement(meetingId, playerId, placement)
    },
    [updateResultPlacement],
  )

  const handleImportExcel = useCallback(
    (preview: ExcelImportPreview, mode: 'merge' | 'replace') => {
      const execute = () => {
        const summary = importFromExcelPreview(preview, mode)
        setSelectedMeetingId(null)
        notify(
          'success',
          `Import õnnestus: ${summary.resultsImported} tulemust, ${summary.meetingsAdded + summary.meetingsUpdated} üldkoosolekut.`,
        )
      }

      if (mode === 'replace' && (data.players.length > 0 || data.meetings.length > 0)) {
        setConfirmState({
          title: 'Asenda kõik olemasolevad andmed?',
          message:
            'Valisid impordirežiimi „Asenda kõik andmed“. Senised mängijad ja üldkoosolekud kustutatakse ning asendatakse Exceli faili sisuga.',
          confirmLabel: 'Asenda andmed',
          variant: 'warning',
          onConfirm: () => {
            setConfirmState(null)
            execute()
          },
        })
      } else {
        execute()
      }
    },
    [data.meetings.length, data.players.length, importFromExcelPreview, notify],
  )

  const handleRestoreBackup = useCallback(
    (restored: AppData) => {
      const execute = () => {
        restoreData(restored)
        setSelectedMeetingId(null)
        setSelectedPlayerId(null)
        notify(
          'success',
          `Varukoopia taastati: ${restored.players.length} mängijat ja ${restored.meetings.length} üldkoosolekut.`,
        )
      }

      if (data.players.length > 0 || data.meetings.length > 0) {
        setConfirmState({
          title: 'Taasta andmed varukoopiast?',
          message: `Praegused andmed (${data.players.length} mängijat, ${data.meetings.length} üldkoosolekut) asendatakse varukoopiaga (${restored.players.length} mängijat, ${restored.meetings.length} üldkoosolekut).`,
          confirmLabel: 'Taasta varukoopia',
          variant: 'warning',
          onConfirm: () => {
            setConfirmState(null)
            execute()
          },
        })
      } else {
        execute()
      }
    },
    [data.meetings.length, data.players.length, notify, restoreData],
  )

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab)
    if (tab !== 'meetings') {
      setSelectedMeetingId(null)
    }
  }

  const handleOpenMeeting = (meetingId: string) => {
    setActiveTab('meetings')
    setSelectedMeetingId(meetingId)
  }

  const handleManualRefresh = async () => {
    const changed = await refreshFromCloud(false)
    notify(
      'info',
      changed ? 'Laaditi uusimad andmed pilvest.' : 'Andmed on juba kõige uuemad.',
    )
  }

  const handleLock = () => {
    setSelectedMeetingId(null)
    setSelectedPlayerId(null)
    setIsDataModalOpen(false)
    setConfirmState(null)
    lockApp()
  }

  // Kui kasutaja pole veel ligipääsukoodiga sisenenud
  if (!isUnlocked) {
    return (
      <PasscodeGate
        isCheckingStored={isCheckingStored}
        isSubmitting={isAuthSubmitting}
        error={authError}
        onSubmit={async (code, remember) => {
          await unlockWithPasscode(code, remember)
        }}
      />
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenDataModal={() => {
          setDataModalSection('import')
          setIsDataModalOpen(true)
        }}
        onRefresh={() => {
          void handleManualRefresh()
        }}
        onLock={handleLock}
        syncStatus={syncStatus}
        meetingsCount={data.meetings.length}
        playersCount={data.players.length}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'leaderboard' && (
          <LeaderboardPage
            leaderboard={leaderboard}
            meetings={data.meetings}
            onSelectPlayer={setSelectedPlayerId}
            onGoToMeetings={() => setActiveTab('meetings')}
            onGoToPlayers={() => setActiveTab('players')}
            onOpenImportModal={() => {
              setDataModalSection('import')
              setIsDataModalOpen(true)
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'meetings' && (
          <MeetingsPage
            meetings={sortedMeetings}
            players={data.players}
            selectedMeetingId={selectedMeetingId}
            onSelectMeeting={setSelectedMeetingId}
            onAddMeeting={handleAddMeeting}
            onUpdateMeeting={handleUpdateMeeting}
            onRequestDeleteMeeting={handleRequestDeleteMeeting}
            onAddResult={handleAddResult}
            onAddNewPlayerAndResult={handleAddNewPlayerAndResult}
            onAddBatchResults={handleAddBatchResults}
            onUpdateResultPlacement={handleUpdatePlacement}
            onRequestRemoveResult={handleRequestRemoveResult}
            onRenamePlayer={handleRenamePlayer}
            onRequestDeletePlayer={handleRequestDeletePlayer}
            onSelectPlayer={setSelectedPlayerId}
            getPlayerParticipationCount={getPlayerParticipationCount}
          />
        )}

        {activeTab === 'players' && (
          <PlayersPage
            players={data.players}
            leaderboard={leaderboard}
            onAddPlayer={handleAddPlayer}
            onRenamePlayer={handleRenamePlayer}
            onRequestDeletePlayer={handleRequestDeletePlayer}
            onSelectPlayer={setSelectedPlayerId}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/70 bg-[#050a14]/80 py-4 px-4 sm:px-6 mt-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>BEERPONGI 2026/2027 – ÜLDKOOSOLEKUTE PUNKTITABEL</span>
          <span>Ühised andmed sünkroonitakse automaatselt pilveandmebaasi</span>
        </div>
      </footer>

      {/* Mängija personaalne statistika */}
      <PlayerModal
        player={selectedPlayer}
        stats={selectedPlayerStats}
        meetings={data.meetings}
        onClose={() => setSelectedPlayerId(null)}
        onRenamePlayer={handleRenamePlayer}
        onRequestDeletePlayer={handleRequestDeletePlayer}
        onOpenMeeting={handleOpenMeeting}
      />

      {/* Impordi / Ekspordi / Varukoopia / Ligipääsukoodi aken */}
      <DataModal
        isOpen={isDataModalOpen}
        initialSection={dataModalSection}
        data={data}
        leaderboard={leaderboard}
        onClose={() => setIsDataModalOpen(false)}
        onImportExcel={handleImportExcel}
        onRestoreBackup={handleRestoreBackup}
        onRequestClearAll={handleRequestClearAll}
        onChangePasscode={updatePasscode}
        onNotify={notify}
      />

      {/* Kinnitusaken (kustutamine / asendamine) */}
      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      {/* Teavitused */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
