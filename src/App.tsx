import { Loader2, Trophy } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { ConfirmModal, type DoubleControlConfig } from './components/ConfirmModal'
import { DataModal } from './components/DataModal'
import { GuideModal } from './components/GuideModal'
import { Navbar } from './components/Navbar'
import { PasscodeGate } from './components/PasscodeGate'
import { PlayerModal } from './components/PlayerModal'
import { SeasonModal } from './components/SeasonModal'
import { ToastContainer, type ToastMessage } from './components/Toast'
import { useBeerpongData } from './hooks/useBeerpongData'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { MeetingsPage } from './pages/MeetingsPage'
import { PlayersPage } from './pages/PlayersPage'
import type {
  ActiveTab,
  AppData,
  ExcelImportPreview,
  Meeting,
  Placement,
  Player,
  ScoringConfig,
  SeasonSummary,
} from './types'
import {
  formatEstonianDate,
  formatFullSyncTime,
  formatHeaderGameTitle,
} from './utils/scoring'

interface ConfirmState {
  title: string
  message: string
  confirmLabel: string
  variant: 'danger' | 'warning'
  doubleControl?: DoubleControlConfig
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
    activeSeason,
    seasons,
    isSwitchingSeason,
    isInitialLoading,
    initialLoadError,
    data,
    leaderboard,
    sortedMeetings,
    canEdit,
    isAuthSubmitting,
    authError,
    syncStatus,
    lastSyncedAt,
    unlockEditMode,
    lockEditMode,
    verifyDoubleControl,
    clearAuthError,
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
  const [isSeasonModalOpen, setIsSeasonModalOpen] = useState(false)
  const [seasonModalTab, setSeasonModalTab] = useState<'list' | 'settings' | 'create'>('list')
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false)
  const [isDataModalOpen, setIsDataModalOpen] = useState(false)
  const [isEditLoginOpen, setIsEditLoginOpen] = useState(false)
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

  // --- Hooaegade / ürituste tegevused ---
  const handleSwitchSeason = useCallback(
    async (seasonName: string) => {
      const res = await switchSeason(seasonName)
      if (!res.ok) {
        notify('error', res.error ?? 'Hooaja/ürituse vahetamine ebaõnnestus.')
        return
      }
      setSelectedMeetingId(null)
      setSelectedPlayerId(null)
      notify('info', `Aktiivne hooaeg / üritus: ${seasonName}`)
    },
    [notify, switchSeason],
  )

  const openSeasonModal = useCallback((tab: 'list' | 'settings' | 'create' = 'list') => {
    setSeasonModalTab(tab)
    setIsSeasonModalOpen(true)
  }, [])

  const handleCreateSeason = useCallback(
    async (name: string, gameName: string, scoring: ScoringConfig) => {
      const res = await createSeason(name, gameName, scoring)
      if (res.ok && res.data) {
        setSelectedMeetingId(null)
        setSelectedPlayerId(null)
        notify('success', `Loodi uus punktitabel: „${res.data}“ (${gameName}).`)
      }
      return res
    },
    [createSeason, notify],
  )

  const handleUpdateSeasonSettings = useCallback(
    (gameName: string, scoring: ScoringConfig) => {
      const res = updateSeasonSettings(gameName, scoring)
      if (res.ok) {
        notify('success', `Mäng (${gameName}) ja punktisüsteem salvestati.`)
      }
      return res
    },
    [notify, updateSeasonSettings],
  )

  const handleRenameSeason = useCallback(
    async (oldSeason: string, newName: string) => {
      const res = await renameSeason(oldSeason, newName)
      if (res.ok && res.data) {
        notify('success', `Hooaeg / üritus nimetati ümber: „${res.data}“.`)
      }
      return res
    },
    [notify, renameSeason],
  )

  const handleRequestDeleteSeason = useCallback(
    (target: SeasonSummary) => {
      setConfirmState({
        title: 'Kustuta hooaeg / üritus?',
        message: `Kas oled kindel, et soovid eemaldada hooaja/ürituse „${target.season}“ (${target.playersCount} mängijat, ${target.meetingsCount} võistlust)?`,
        confirmLabel: 'Kustuta',
        variant: 'danger',
        doubleControl: {
          keyword: 'KUSTUTA',
          verifyPassword: verifyDoubleControl,
        },
        onConfirm: () => {
          setConfirmState(null)
          void deleteSeason(target.season).then((res) => {
            if (!res.ok) {
              notify('error', res.error ?? 'Kustutamine ebaõnnestus.')
              return
            }
            setSelectedMeetingId(null)
            setSelectedPlayerId(null)
            notify('info', `Hooaeg / üritus „${target.season}“ eemaldati.`)
          })
        },
      })
    },
    [deleteSeason, notify, verifyDoubleControl],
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
        message: `Kas oled kindel, et soovid eemaldada mängija „${player.name}“ tulemuse üldkoosolekult „${meeting.name}“? Mängija ise jääb nimekirja alles.`,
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
      message: `Kas oled kindel, et soovid kustutada kõik ${data.players.length} mängijat ja ${data.meetings.length} üldkoosolekut hooajast/üritusest „${activeSeason}“? Teised hooajad jäävad alles.`,
      confirmLabel: 'Tühjenda andmed',
      variant: 'danger',
      doubleControl: {
        keyword: 'KUSTUTA',
        verifyPassword: verifyDoubleControl,
      },
      onConfirm: () => {
        clearAllData()
        setSelectedMeetingId(null)
        setSelectedPlayerId(null)
        setConfirmState(null)
        notify('info', `Hooaja/ürituse „${activeSeason}“ andmed tühjendati.`)
      },
    })
  }, [activeSeason, clearAllData, data.meetings.length, data.players.length, notify, verifyDoubleControl])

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
    (name: string, date: string, customGameName?: string, customScoring?: ScoringConfig) => {
      const res = addMeeting(name, date, customGameName, customScoring)
      if (res.ok && res.data) {
        notify('success', `Üldkoosolek „${res.data.name}“ loodi edukalt.`)
      }
      return res
    },
    [addMeeting, notify],
  )

  const handleUpdateMeeting = useCallback(
    (
      meetingId: string,
      name: string,
      date: string,
      customGameName?: string,
      customScoring?: ScoringConfig,
    ) => {
      const res = updateMeeting(meetingId, name, date, customGameName, customScoring)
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
          doubleControl: {
            keyword: 'ASENDA',
            verifyPassword: verifyDoubleControl,
          },
          onConfirm: () => {
            setConfirmState(null)
            execute()
          },
        })
      } else {
        execute()
      }
    },
    [data.meetings.length, data.players.length, importFromExcelPreview, notify, verifyDoubleControl],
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
          doubleControl: {
            keyword: 'TAASTA',
            verifyPassword: verifyDoubleControl,
          },
          onConfirm: () => {
            setConfirmState(null)
            execute()
          },
        })
      } else {
        execute()
      }
    },
    [data.meetings.length, data.players.length, notify, restoreData, verifyDoubleControl],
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

  const openEditLogin = useCallback(() => {
    clearAuthError()
    setIsEditLoginOpen(true)
  }, [clearAuthError])

  const handleLock = () => {
    setIsSeasonModalOpen(false)
    setIsGuideModalOpen(false)
    setIsDataModalOpen(false)
    setConfirmState(null)
    lockEditMode()
    notify('info', 'Muutmisrežiim lukustati (vaatamisrežiim).')
  }

  // Alglaadimine pilveandmebaasist
  if (isInitialLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 text-slate-950 flex items-center justify-center shadow-[0_0_28px_rgba(245,197,66,0.3)]">
            <Trophy className="w-7 h-7 stroke-[2.2]" />
          </div>
          <div className="flex items-center gap-2 text-slate-300 text-sm font-semibold">
            <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
            <span>Laen punktitabelit...</span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        activeTab={activeTab}
        activeSeason={activeSeason}
        activeGameName={data.gameName}
        seasonsCount={seasons.length}
        isSwitchingSeason={isSwitchingSeason}
        canEdit={canEdit}
        onSelectTab={handleSelectTab}
        onOpenSeasonModal={() => openSeasonModal('list')}
        onOpenGuideModal={() => setIsGuideModalOpen(true)}
        onOpenDataModal={() => {
          setDataModalSection(canEdit ? 'import' : 'export')
          setIsDataModalOpen(true)
        }}
        onOpenEditLogin={openEditLogin}
        onRefresh={() => {
          void handleManualRefresh()
        }}
        onLock={handleLock}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        meetingsCount={data.meetings.length}
        playersCount={data.players.length}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {/* Režiimi ja salvestamise/uuendamise staatus */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          {canEdit ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-400/12 border border-amber-400/35 text-amber-200">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>Muutmisrežiim aktiivne</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={openEditLogin}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#0b152a]/90 hover:bg-[#101e3b] border border-slate-700/80 hover:border-amber-400/40 text-slate-300 hover:text-amber-200 transition-colors cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              <span>Vaatamisrežiim • Muutmiseks sisene koodiga</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              void handleManualRefresh()
            }}
            disabled={syncStatus === 'saving' || syncStatus === 'refreshing' || isSwitchingSeason}
            title="Vajuta andmete värskendamiseks pilvest"
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer disabled:opacity-80 tabular-nums ${
              syncStatus === 'error' || initialLoadError
                ? 'bg-rose-500/12 border-rose-500/35 text-rose-200'
                : syncStatus === 'saving' || syncStatus === 'refreshing' || isSwitchingSeason
                  ? 'bg-amber-400/10 border-amber-400/30 text-amber-200'
                  : 'bg-[#0b152a]/90 hover:bg-[#101e3b] border-emerald-500/25 text-emerald-300/95'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                syncStatus === 'error' || initialLoadError
                  ? 'bg-rose-400'
                  : syncStatus === 'saving' || syncStatus === 'refreshing' || isSwitchingSeason
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-emerald-400'
              }`}
            />
            {syncStatus === 'saving' ? (
              <span>Salvestan muudatusi pilve...</span>
            ) : syncStatus === 'refreshing' || isSwitchingSeason ? (
              <span>Uuendan andmeid pilvest...</span>
            ) : syncStatus === 'error' || initialLoadError ? (
              <span>Ühenduse viga – vajuta uuesti proovimiseks</span>
            ) : (
              <span>
                {lastSyncedAt
                  ? `Andmed uuendatud ja salvestatud: ${formatFullSyncTime(lastSyncedAt)}`
                  : 'Andmed on pilves salvestatud'}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'leaderboard' && (
          <LeaderboardPage
            season={activeSeason}
            gameName={data.gameName}
            scoring={data.scoring}
            canEdit={canEdit}
            leaderboard={leaderboard}
            meetings={data.meetings}
            onSelectPlayer={setSelectedPlayerId}
            onOpenSeasonModal={openSeasonModal}
            onOpenEditLogin={openEditLogin}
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
            seasonGameName={data.gameName}
            seasonScoring={data.scoring}
            canEdit={canEdit}
            meetings={sortedMeetings}
            players={data.players}
            selectedMeetingId={selectedMeetingId}
            onSelectMeeting={setSelectedMeetingId}
            onOpenEditLogin={openEditLogin}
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
            season={activeSeason}
            canEdit={canEdit}
            players={data.players}
            leaderboard={leaderboard}
            onOpenEditLogin={openEditLogin}
            onAddPlayer={handleAddPlayer}
            onRenamePlayer={handleRenamePlayer}
            onRequestDeletePlayer={handleRequestDeletePlayer}
            onSelectPlayer={setSelectedPlayerId}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/70 bg-[#050a14]/80 py-4 px-4 sm:px-6 mt-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span className="text-slate-500">
            {formatHeaderGameTitle(data.gameName)} {activeSeason} – ÜLDKOOSOLEKUTE PUNKTITABEL
          </span>
          <span className="inline-flex items-center gap-2 tabular-nums">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                syncStatus === 'error'
                  ? 'bg-rose-400'
                  : syncStatus === 'saving' || syncStatus === 'refreshing' || isSwitchingSeason
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-emerald-400'
              }`}
            />
            {syncStatus === 'saving' ? (
              <span className="text-amber-300 font-medium">Salvestan muudatusi pilve...</span>
            ) : syncStatus === 'refreshing' || isSwitchingSeason ? (
              <span className="text-amber-300 font-medium">Uuendan andmeid pilvest...</span>
            ) : syncStatus === 'error' ? (
              <span className="text-rose-300 font-medium">
                Salvestamine ebaõnnestus – kontrolli ühendust
              </span>
            ) : (
              <span className="text-emerald-300/90 font-medium">
                {lastSyncedAt
                  ? `Andmed uuendatud ja salvestatud: ${formatFullSyncTime(lastSyncedAt)}`
                  : 'Andmed on pilves sünkroonitud'}
              </span>
            )}
          </span>
        </div>
      </footer>

      {/* Kasutusjuhend */}
      <GuideModal
        isOpen={isGuideModalOpen}
        activeSeason={activeSeason}
        activeGameName={data.gameName}
        activeScoring={data.scoring}
        onClose={() => setIsGuideModalOpen(false)}
      />

      {/* Muutmisrežiimi koodi aken */}
      <PasscodeGate
        isOpen={isEditLoginOpen}
        isSubmitting={isAuthSubmitting}
        error={authError}
        onSubmit={async (code) => {
          const ok = await unlockEditMode(code)
          if (ok) {
            notify('success', 'Muutmisrežiim avatud!')
          }
          return ok
        }}
        onClose={() => {
          clearAuthError()
          setIsEditLoginOpen(false)
        }}
      />

      {/* Hooaegade ja ürituste valija / haldus */}
      <SeasonModal
        isOpen={isSeasonModalOpen}
        initialTab={seasonModalTab}
        activeSeason={activeSeason}
        activeGameName={data.gameName}
        activeScoring={data.scoring}
        canEdit={canEdit}
        seasons={seasons}
        isBusy={isSwitchingSeason}
        onClose={() => setIsSeasonModalOpen(false)}
        onOpenEditLogin={openEditLogin}
        onSwitchSeason={handleSwitchSeason}
        onCreateSeason={handleCreateSeason}
        onRenameSeason={handleRenameSeason}
        onUpdateSeasonSettings={handleUpdateSeasonSettings}
        onRequestDeleteSeason={handleRequestDeleteSeason}
      />

      {/* Mängija personaalne statistika */}
      <PlayerModal
        season={activeSeason}
        seasonScoring={data.scoring}
        canEdit={canEdit}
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
        canEdit={canEdit}
        data={data}
        leaderboard={leaderboard}
        onClose={() => setIsDataModalOpen(false)}
        onOpenEditLogin={openEditLogin}
        onImportExcel={handleImportExcel}
        onRestoreBackup={handleRestoreBackup}
        onRequestClearAll={handleRequestClearAll}
        onChangePasscode={updatePasscode}
        onNotify={notify}
      />

      {/* Kinnitusaken (kustutamine / asendamine koos administraatori topeltkontrolliga) */}
      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        doubleControl={confirmState?.doubleControl}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      {/* Teavitused */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
