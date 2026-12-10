import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import type { AppData, Meeting, Player } from '../types'
import {
  buildFullResultsWorkbook,
  generateLeaderboardCsv,
  parseExcelWorkbook,
} from './excel'
import {
  calculateLeaderboard,
  compareEstonian,
  compareEstonianBySurname,
  EKI_ESTONIAN_ALPHABET,
  getPlayerMeetingHistory,
} from './scoring'
import { parseBackupJson, serializeBackupJson } from './storage'

describe('Punktide arvutamine ja edetabeli järjestus', () => {
  const players: Player[] = [
    { id: 'p1', name: 'Kati Karu', createdAt: '2026-09-01T10:00:00Z' },
    { id: 'p2', name: 'Mati Maasikas', createdAt: '2026-09-01T10:00:00Z' },
    { id: 'p3', name: 'Jaan Tamm', createdAt: '2026-09-01T10:00:00Z' },
    { id: 'p4', name: 'Liis Lepp', createdAt: '2026-09-01T10:00:00Z' },
    { id: 'p5', name: 'Uus Mängija', createdAt: '2026-09-02T10:00:00Z' },
  ]

  it('arvutab punktid õigesti (10 / 7 / 5 / 2) ja kaasab ka 0-punktise uue mängija', () => {
    const meetings: Meeting[] = [
      {
        id: 'm1',
        name: 'Üldkoosolek #1',
        date: '2026-09-15',
        createdAt: '2026-09-15T18:00:00Z',
        results: [
          { playerId: 'p1', placement: 'first' }, // 10
          { playerId: 'p2', placement: 'second' }, // 7
          { playerId: 'p3', placement: 'third' }, // 5
          { playerId: 'p4', placement: 'participated' }, // 2
        ],
      },
    ]

    const lb = calculateLeaderboard(players, meetings)
    expect(lb).toHaveLength(5)
    expect(lb[0]).toMatchObject({ name: 'Kati Karu', rank: 1, totalPoints: 10, firstPlaces: 1 })
    expect(lb[1]).toMatchObject({ name: 'Mati Maasikas', rank: 2, totalPoints: 7, secondPlaces: 1 })
    expect(lb[2]).toMatchObject({ name: 'Jaan Tamm', rank: 3, totalPoints: 5, thirdPlaces: 1 })
    expect(lb[3]).toMatchObject({ name: 'Liis Lepp', rank: 4, totalPoints: 2, participations: 1 })
    expect(lb[4]).toMatchObject({ name: 'Uus Mängija', rank: 5, totalPoints: 0, participations: 0 })
  })

  it('toetab hooaja kohandatud punktisüsteemi ja koosolekupõhiseid eri mänge/punkte', () => {
    const customSeasonScoring = { first: 15, second: 10, third: 6, participated: 1 }
    const meetings: Meeting[] = [
      {
        id: 'm1',
        name: 'Mälumäng #1',
        date: '2026-09-15',
        createdAt: '2026-09-15T18:00:00Z',
        results: [
          { playerId: 'p1', placement: 'first' }, // 15 (hooaja süsteem)
          { playerId: 'p2', placement: 'second' }, // 10
        ],
      },
      {
        id: 'm2',
        name: 'Noolemängu erivoor',
        date: '2026-10-01',
        gameName: 'Noolemäng',
        scoring: { first: 20, second: 12, third: 8, participated: 3 },
        createdAt: '2026-10-01T18:00:00Z',
        results: [
          { playerId: 'p2', placement: 'first' }, // 20 (koosoleku erisüsteem) -> kokku 30
          { playerId: 'p1', placement: 'participated' }, // 3 -> kokku 18
        ],
      },
    ]

    const lb = calculateLeaderboard(players.slice(0, 2), meetings, customSeasonScoring)
    expect(lb[0]).toMatchObject({ name: 'Mati Maasikas', totalPoints: 30, rank: 1 })
    expect(lb[1]).toMatchObject({ name: 'Kati Karu', totalPoints: 18, rank: 2 })

    const history = getPlayerMeetingHistory('p2', meetings, customSeasonScoring)
    expect(history[0]).toMatchObject({ meetingName: 'Noolemängu erivoor', gameName: 'Noolemäng', points: 20 })
    expect(history[1]).toMatchObject({ meetingName: 'Mälumäng #1', points: 10 })
  })

  it('järjestab võrdsete punktide korral: 1. kohti -> 2. kohti -> 3. kohti', () => {
    // Kõigil 14 punkti:
    // p1: 1x first (10) + 2x participated (4) = 14 (1. kohti: 1)
    // p2: 2x second (14) = 14 (1. kohti: 0, 2. kohti: 2)
    // p3: 1x second (7) + 1x third (5) + 1x participated (2) = 14 (1. kohti: 0, 2. kohti: 1, 3. kohti: 1)
    // p4: 2x third (10) + 2x participated (4) = 14 (1. kohti: 0, 2. kohti: 0, 3. kohti: 2)
    const meetings: Meeting[] = [
      {
        id: 'm1',
        name: 'ÜK 1',
        date: '2026-09-10',
        createdAt: '2026-09-10T10:00:00Z',
        results: [
          { playerId: 'p1', placement: 'first' },
          { playerId: 'p2', placement: 'second' },
          { playerId: 'p3', placement: 'second' },
          { playerId: 'p4', placement: 'third' },
        ],
      },
      {
        id: 'm2',
        name: 'ÜK 2',
        date: '2026-10-10',
        createdAt: '2026-10-10T10:00:00Z',
        results: [
          { playerId: 'p1', placement: 'participated' },
          { playerId: 'p2', placement: 'second' },
          { playerId: 'p3', placement: 'third' },
          { playerId: 'p4', placement: 'third' },
        ],
      },
      {
        id: 'm3',
        name: 'ÜK 3',
        date: '2026-11-10',
        createdAt: '2026-11-10T10:00:00Z',
        results: [
          { playerId: 'p1', placement: 'participated' },
          { playerId: 'p3', placement: 'participated' },
          { playerId: 'p4', placement: 'participated' },
        ],
      },
      {
        id: 'm4',
        name: 'ÜK 4',
        date: '2026-12-10',
        createdAt: '2026-12-10T10:00:00Z',
        results: [{ playerId: 'p4', placement: 'participated' }],
      },
    ]

    const lb = calculateLeaderboard(players.slice(0, 4), meetings)
    expect(lb.map((e) => e.playerId)).toEqual(['p1', 'p2', 'p3', 'p4'])
    expect(lb.map((e) => e.totalPoints)).toEqual([14, 14, 14, 14])
    expect(lb.map((e) => e.rank)).toEqual([1, 2, 3, 4])
  })

  it('paneb täpselt võrdsete näitajatega mängijad perekonnanime (EKI tähestik) järgi järjestikustele kohtadele (1., 2., 3.)', () => {
    const tiedPlayers: Player[] = [
      { id: 'a', name: 'Rene Nääs', createdAt: '2026-09-01T10:00:00Z' },
      { id: 'b', name: 'Voldemar Nuut', createdAt: '2026-09-01T10:00:00Z' },
      { id: 'c', name: 'Ats Heinvere', createdAt: '2026-09-01T10:00:00Z' },
    ]
    const meetings: Meeting[] = [
      {
        id: 'm1',
        name: 'ÜK 1',
        date: '2026-09-24',
        createdAt: '2026-09-24T18:00:00Z',
        results: [
          { playerId: 'a', placement: 'first' },
          { playerId: 'b', placement: 'first' },
          { playerId: 'c', placement: 'first' },
        ],
      },
    ]

    const lb = calculateLeaderboard(tiedPlayers, meetings)
    // Heinvere (H) < Nuut (Nu) < Nääs (Nä), sest EKI tähestikus on u enne ä-d!
    expect(lb.map((e) => e.name)).toEqual(['Ats Heinvere', 'Voldemar Nuut', 'Rene Nääs'])
    expect(lb.map((e) => e.rank)).toEqual([1, 2, 3])

    // Sama perekonnanime korral järjestab eesnime järgi
    expect(
      ['Mari Tamm', 'Jaan Tamm', 'Hannah Helene Metspalu', 'Kadi-Riin Kutser'].sort(
        compareEstonianBySurname,
      ),
    ).toEqual(['Kadi-Riin Kutser', 'Hannah Helene Metspalu', 'Jaan Tamm', 'Mari Tamm'])
  })

  it('järjestab nimed täpselt EKI eesti-ladina tähestiku järgi (S < Š < Z < Ž < T ja V < W < Õ < Ä < Ö < Ü < X < Y)', () => {
    const expected = Array.from(EKI_ESTONIAN_ALPHABET.toUpperCase())
    const shuffled = [...expected].reverse()
    expect(shuffled.sort(compareEstonian)).toEqual(expected)

    const sampleNames = [
      'Ülo',
      'Õnne',
      'Ärni',
      'Ööbik',
      'Xavier',
      'Ylle',
      'Willem',
      'Voldemar',
      'Trevon',
      'Žürii',
      'Zorro',
      'Šanin',
      'Silver',
      'Kõu Noormets',
      'Kristian Jaamo',
      'Kaarel Kiivit',
    ]
    expect([...sampleNames].sort(compareEstonian)).toEqual([
      'Kaarel Kiivit',
      'Kristian Jaamo',
      'Kõu Noormets',
      'Silver',
      'Šanin',
      'Zorro',
      'Žürii',
      'Trevon',
      'Voldemar',
      'Willem',
      'Õnne',
      'Ärni',
      'Ööbik',
      'Ülo',
      'Xavier',
      'Ylle',
    ])
  })

  it('välistab topeltpunktid, kui sama mängija esineb koosolekul ekslikult kaks korda', () => {
    const meetings: Meeting[] = [
      {
        id: 'm1',
        name: 'ÜK 1',
        date: '2026-09-15',
        createdAt: '2026-09-15T18:00:00Z',
        results: [
          { playerId: 'p1', placement: 'first' },
          { playerId: 'p1', placement: 'second' },
        ],
      },
    ]
    const lb = calculateLeaderboard([players[0]], meetings)
    expect(lb[0].totalPoints).toBe(10)
    expect(lb[0].participations).toBe(1)
  })

  it('tagastab mängija üldkoosolekute ajaloo uuemast vanemani', () => {
    const meetings: Meeting[] = [
      {
        id: 'm1',
        name: 'ÜK 1',
        date: '2026-09-15',
        createdAt: '2026-09-15T18:00:00Z',
        results: [{ playerId: 'p1', placement: 'third' }],
      },
      {
        id: 'm2',
        name: 'ÜK 2',
        date: '2026-10-20',
        createdAt: '2026-10-20T18:00:00Z',
        results: [{ playerId: 'p1', placement: 'first' }],
      },
    ]
    const history = getPlayerMeetingHistory('p1', meetings)
    expect(history).toHaveLength(2)
    expect(history[0]).toMatchObject({ meetingName: 'ÜK 2', points: 10 })
    expect(history[1]).toMatchObject({ meetingName: 'ÜK 1', points: 5 })
  })
})

describe('Exceli, CSV ja varukoopia import/eksport', () => {
  const sampleData: AppData = {
    version: 1,
    season: '2026/2027',
    gameName: 'Beerpong',
    scoring: { first: 10, second: 7, third: 5, participated: 2 },
    players: [
      { id: 'pl_1', name: 'Õnne Õun', createdAt: '2026-09-01T10:00:00Z' },
      { id: 'pl_2', name: 'Pärt Pähkel', createdAt: '2026-09-01T10:00:00Z' },
    ],
    meetings: [
      {
        id: 'mt_1',
        name: 'Sügisene üldkoosolek',
        date: '2026-09-20',
        createdAt: '2026-09-20T18:00:00Z',
        results: [
          { playerId: 'pl_1', placement: 'first' },
          { playerId: 'pl_2', placement: 'second' },
        ],
      },
    ],
  }

  it('ekspordib ja impordib meie enda Exceli faili kadudeta', () => {
    const wb = buildFullResultsWorkbook(sampleData)
    expect(wb.SheetNames).toContain('Üldedetabel')
    expect(wb.SheetNames).toContain('Kõik tulemused')
    expect(wb.SheetNames).toContain('Koosolekute maatriks')

    const preview = parseExcelWorkbook(wb, 'auto')
    expect(preview.detectedFormat).toBe('long')
    expect(preview.meetingsCount).toBe(1)
    expect(preview.playersCount).toBe(2)
    expect(preview.resultsCount).toBe(2)
    expect(preview.meetings[0].name).toBe('Sügisene üldkoosolek')
    expect(preview.meetings[0].date).toBe('2026-09-20')
  })

  it('loeb maatriks-tüüpi Exceli faili punktidega (10, 7, 5, 2) ja eirab koondveerge', () => {
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet([
      ['Mängija', 'ÜK 1 (15.09.2026)', 'ÜK 2 (20.10.2026)', 'Punkte kokku'],
      ['Mari Maasikas', 10, 7, 17],
      ['Jaan Tamm', 5, 2, 7],
      ['Kertu Kask', '', 10, 10],
    ])
    XLSX.utils.book_append_sheet(wb, ws, 'Tabel')

    const preview = parseExcelWorkbook(wb, 'auto')
    expect(preview.detectedFormat).toBe('matrix')
    expect(preview.detectedValueMode).toBe('points')
    expect(preview.meetingsCount).toBe(2)
    expect(preview.playersCount).toBe(3)
    expect(preview.resultsCount).toBe(5)
    expect(preview.meetings[0]).toMatchObject({
      name: 'ÜK 1',
      date: '2026-09-15',
    })
    expect(preview.meetings[1].results).toEqual([
      { playerName: 'Mari Maasikas', placement: 'second' },
      { playerName: 'Jaan Tamm', placement: 'participated' },
      { playerName: 'Kertu Kask', placement: 'first' },
    ])
  })

  it('ekspordib CSV UTF-8 BOM-iga ja täpitähtedega', () => {
    const lb = calculateLeaderboard(sampleData.players, sampleData.meetings)
    const csv = generateLeaderboardCsv(lb)
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('Õnne Õun')
    expect(csv).toContain('Pärt Pähkel')
  })

  it('salvestab ja taastab JSON varukoopia täpselt', () => {
    const json = serializeBackupJson(sampleData)
    const restored = parseBackupJson(json)
    expect(restored.players).toHaveLength(2)
    expect(restored.meetings).toHaveLength(1)
    expect(restored.meetings[0].results).toHaveLength(2)
  })

  it('hoiab ühe koosoleku koos ka siis, kui kuupäev või koosoleku nimi on ainult esimesel real', () => {
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet([
      ['Üldkoosolek', 'Kuupäev', 'Mängija', 'Tulemus'],
      ['1. üldkoosolek', '24.09.2026', 'Voldemar Nuut', '1. koht'],
      ['1. Üldkoosolek', '', 'Rene Nääs', '1. koht'],
      ['', '', 'Kadi-Riin Kutser', '2. koht'],
      ['2. üldkoosolek', '22.10.2026', 'Trevon Peek', 'Osales'],
      ['2. üldkoosolek', '', 'Mark Weber', '1. koht'],
    ])
    XLSX.utils.book_append_sheet(wb, ws, 'Kõik tulemused')

    const preview = parseExcelWorkbook(wb, 'auto')
    expect(preview.meetingsCount).toBe(2)
    expect(preview.resultsCount).toBe(5)
    expect(preview.meetings[0]).toMatchObject({
      name: '1. üldkoosolek',
      date: '2026-09-24',
    })
    expect(preview.meetings[0].results).toHaveLength(3)
    expect(preview.meetings[1]).toMatchObject({
      name: '2. üldkoosolek',
      date: '2026-10-22',
    })
    expect(preview.meetings[1].results).toHaveLength(2)
  })
})
