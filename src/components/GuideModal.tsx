import {
  BookOpen,
  CalendarDays,
  Cloud,
  Database,
  FolderKanban,
  KeyRound,
  ListChecks,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { useEffect } from 'react'

import type { ScoringConfig } from '../types'
import { formatHeaderGameTitle } from '../utils/scoring'

interface GuideModalProps {
  isOpen: boolean
  activeSeason: string
  activeGameName: string
  activeScoring: ScoringConfig
  onClose: () => void
}

export function GuideModal({
  isOpen,
  activeSeason,
  activeGameName,
  activeScoring,
  onClose,
}: GuideModalProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0b1428] border border-amber-400/25 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Päis */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-slate-800 bg-gradient-to-r from-[#0e1b36] to-[#0a1326]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-300">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 id="guide-modal-title" className="text-lg sm:text-xl font-extrabold text-white">
                Kasutusjuhend
              </h2>
              <p className="text-xs text-slate-400">
                Kuidas kasutada {formatHeaderGameTitle(activeGameName)} {activeSeason} punktitabelit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Sulge juhend"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sisu */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm text-slate-300">
          {/* 1. Kiire algus */}
          <section className="p-4 rounded-xl bg-gradient-to-br from-amber-400/10 to-[#0d1933] border border-amber-400/25 space-y-3">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm uppercase tracking-wider">
              <ListChecks className="w-4 h-4" />
              <span>Kiire algus (3 sammu)</span>
            </div>
            <ol className="space-y-2 text-xs sm:text-sm leading-relaxed">
              <li className="flex gap-2.5">
                <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  <strong className="text-white">Loo üldkoosolek:</strong> ava menüüst{' '}
                  <strong className="text-amber-200">Üldkoosolekud</strong>, sisesta koosoleku nimi
                  või number ja kuupäev ning vajuta <em>Lisa üldkoosolek</em>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  <strong className="text-white">Sisesta tulemused:</strong> vali mängijaid
                  olemasolevast nimekirjast, lisa uusi mängijaid otse vormist või kasuta režiimi{' '}
                  <strong className="text-amber-200">Lisa mitu järjest</strong>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  <strong className="text-white">Automaatne edetabel ja pilvesalvestus:</strong>{' '}
                  punktid, esikolmik ja kohad arvutatakse kohe ümber ning salvestatakse automaatselt
                  pilve kõigile koodiga kasutajatele.
                </span>
              </li>
            </ol>
          </section>

          {/* 2. Punktisüsteem ja järjestus */}
          <section className="p-4 rounded-xl bg-[#0e1a33]/85 border border-slate-700/50 space-y-3">
            <div className="flex items-center gap-2 text-white font-bold">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Punktisüsteem ja järjestamise reeglid</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="py-2 px-2.5 rounded-lg bg-amber-400/12 border border-amber-400/30">
                <div className="text-[11px] text-amber-200">1. koht</div>
                <div className="text-base font-black text-amber-300 tabular-nums">
                  {activeScoring.first} p
                </div>
              </div>
              <div className="py-2 px-2.5 rounded-lg bg-slate-300/10 border border-slate-300/25">
                <div className="text-[11px] text-slate-300">2. koht</div>
                <div className="text-base font-black text-slate-100 tabular-nums">
                  {activeScoring.second} p
                </div>
              </div>
              <div className="py-2 px-2.5 rounded-lg bg-orange-500/12 border border-orange-400/30">
                <div className="text-[11px] text-orange-200">3. koht</div>
                <div className="text-base font-black text-orange-300 tabular-nums">
                  {activeScoring.third} p
                </div>
              </div>
              <div className="py-2 px-2.5 rounded-lg bg-sky-500/10 border border-sky-400/25">
                <div className="text-[11px] text-sky-200">Osales</div>
                <div className="text-base font-black text-sky-300 tabular-nums">
                  {activeScoring.participated} p
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300/90">
              <strong className="text-white">Järjestus:</strong> 1) enim punkte kokku → 2) rohkem 1.
              kohti → 3) rohkem 2. kohti → 4) rohkem 3. kohti → 5) võrdsete näitajate korral{' '}
              <strong className="text-amber-200">perekonnanime järgi</strong> EKI eesti tähestikus.
              Paarismängu puhul saad mõlemale paarilisele määrata sama koha (nt mõlemale 1. koht),
              kuid ühte mängijat ei saa samale koosolekule kaks korda lisada.
            </p>
          </section>

          {/* 3. Põhifunktsioonide kaardid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <section className="p-4 rounded-xl bg-[#0e1a33]/85 border border-slate-700/50 space-y-1.5">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <FolderKanban className="w-4 h-4 text-amber-400" />
                <span>Hooajad, üritused ja muud mängud</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-300/90">
                Vajuta ülaribal nupule <strong className="text-amber-200">{activeSeason} ▾</strong>{' '}
                (või avalehel punktikaartidele), et valida muu mäng (nt Mälumäng, Piljard,
                Noolemäng), muuta iga koha punktisummasid või luua uus hooaeg/üritus. Samuti saad
                määrata eraldi mängu ja punktid üksikule võistlusele.
              </p>
            </section>

            <section className="p-4 rounded-xl bg-[#0e1a33]/85 border border-slate-700/50 space-y-1.5">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <CalendarDays className="w-4 h-4 text-amber-400" />
                <span>Tulemuste muutmine</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-300/90">
                Ava koosoleku juures <strong>Ava tulemused</strong>. Tabelis saad iga mängija kohta
                muuta otse rippmenüüst, muuta mängija nime (pliiatsi ikoon) või eemaldada tulemuse.
                Kõik kustutamised küsivad alati kinnitust.
              </p>
            </section>

            <section className="p-4 rounded-xl bg-[#0e1a33]/85 border border-slate-700/50 space-y-1.5">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Users className="w-4 h-4 text-sky-400" />
                <span>Mängijad ja statistika</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-300/90">
                Vajutades ükskõik millise mängija nimele (edetabelis, koosolekul või vahelehel{' '}
                <strong>Mängijad</strong>), avaneb tema personaalne statistika ja kõigi osaletud
                üldkoosolekute ajalugu.
              </p>
            </section>

            <section className="p-4 rounded-xl bg-[#0e1a33]/85 border border-slate-700/50 space-y-1.5">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Database className="w-4 h-4 text-emerald-400" />
                <span>Exceli import, eksport ja varukoopia</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-300/90">
                Ülariba nupu <strong>Andmed</strong> alt saad importida olemasolevaid tulemusi{' '}
                <code>.xlsx</code> failist (lae sealt vajadusel alla ka mall), eksportida edetabeli
                Exceli/CSV failina ning teha ja taastada JSON-varukoopia.
              </p>
            </section>
          </div>

          {/* 4. Pilvesünkroonimine ja ligipääsukood */}
          <section className="p-4 rounded-xl bg-[#091224] border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-white font-bold text-sm">
              <Cloud className="w-4 h-4 text-emerald-400" />
              <span>Ühine pilvesünkroonimine ja ligipääsukood</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300/90">
              Kõik muudatused salvestuvad ühisesse pilveandmebaasi ja teiste tehtud muudatused
              laetakse automaatselt ~8 sekundi jooksul. Saad andmeid ka käsitsi värskendada ülariba{' '}
              <strong className="text-emerald-300">pilve-ikoonist</strong>.
            </p>
            <p className="text-xs leading-relaxed text-slate-300/90 flex items-start gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-white">Vaatamine on avalik:</strong> edetabelit, tulemusi ja
                statistikat saab vaadata ilma koodita. Tulemuste lisamiseks ja muutmiseks vajuta
                ülaribal <strong className="text-amber-200">Muuda</strong> ning sisesta
                ligipääsukood. Muutmisrežiimis saad koodi muuta menüüst{' '}
                <strong className="text-amber-200">Andmed → Ligipääsukood</strong> ning vajadusel
                muutmisrežiimi uuesti lukustada nupust <strong>Lukusta</strong>.
              </span>
            </p>
          </section>
        </div>

        {/* Jalus */}
        <div className="flex items-center justify-end px-5 sm:px-6 py-4 bg-[#080f1f] border-t border-slate-800/80">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-sm transition-all cursor-pointer"
          >
            Selge, sulge juhend
          </button>
        </div>
      </div>
    </div>
  )
}
