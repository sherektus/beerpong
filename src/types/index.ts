export type Placement = 'first' | 'second' | 'third' | 'participated'

export interface Player {
  id: string
  name: string
  createdAt: string
}

export interface MeetingResult {
  playerId: string
  placement: Placement
}

export interface Meeting {
  id: string
  name: string
  date: string // YYYY-MM-DD
  results: MeetingResult[]
  createdAt: string
}

export interface AppData {
  version: number
  season: string
  players: Player[]
  meetings: Meeting[]
}

export interface SeasonSummary {
  season: string
  playersCount: number
  meetingsCount: number
  revision: number
  updatedAt: string
}

export interface LeaderboardEntry {
  rank: number
  playerId: string
  name: string
  totalPoints: number
  participations: number
  firstPlaces: number
  secondPlaces: number
  thirdPlaces: number
  otherParticipations: number
  averagePoints: number
}

export interface PlayerMeetingHistoryItem {
  meetingId: string
  meetingName: string
  meetingDate: string
  placement: Placement
  points: number
}

export type ActiveTab = 'leaderboard' | 'meetings' | 'players'

export type ExcelValueMode = 'auto' | 'placement' | 'points'

export interface ParsedExcelResultRow {
  meetingName: string
  meetingDate: string
  playerName: string
  placement: Placement
}

export interface ExcelImportPreview {
  detectedFormat: 'long' | 'matrix'
  detectedValueMode: 'placement' | 'points'
  meetingsCount: number
  playersCount: number
  resultsCount: number
  warnings: string[]
  meetings: Array<{
    name: string
    date: string
    results: Array<{
      playerName: string
      placement: Placement
    }>
  }>
}
