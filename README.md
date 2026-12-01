# Mizan

An Islamic habit tracker where every good deed drops a glass marble into a monthly jar.
Android first, local-first, no account. Full product plan: [`docs/plan.md`](docs/plan.md).

## Status

Foundation is in place: the Expo + TypeScript project, plus the pure-TypeScript logic
that everything else sits on, with tests.

| Area | Where | State |
| --- | --- | --- |
| Marble engine (marbles, capacity, streaks, gold, moon, haze, tawbah, summary, seal) | `src/engine/` | Done, unit-tested |
| Hijri dates, offset, month jars, Ramadan countdown | `src/calendar/hijri.ts` | Done, unit-tested |
| Prayer times (adhan-js), next prayer, country defaults | `src/prayer/times.ts` | Done, unit-tested |
| Categories, preset habits | `src/data/presets.ts` | Done |
| Palette and category shades | `src/theme/palette.ts` | Done |
| Jar screen (Skia + matter-js), SQLite, notifications, UI | — | Not started |

## Commands

```bash
npm install
npm test            # Jest unit tests
npm run typecheck   # tsc --noEmit
npm start           # Expo dev server
```

## Engine rules

- `src/engine` is pure TypeScript: no React, Expo or native imports. Logs in, marbles out.
- Logs are the source of truth. `buildJar()` derives every marble from logs and returns
  stable ids (`good:<habit>:<date>`, `gold:<habit>:<date>`, log ids for slips), so saved
  marble positions keep matching after a rebuild.
- Undo sets `undoneAt`; nothing is deleted.
- The Hijri calendar is injected (`HijriLookup`), so the engine never touches `Intl`.

## Decisions made where the plan left room

These are interpretations; each is a small, isolated change if you want it different.

1. **Tawbah is stored on the slipped log** (`repentedAt`), not on the marble. That keeps
   the "marbles can always be rebuilt from logs" rule true. The `marbles` table can still
   cache it.
2. **Capacity makes room for gold marbles.** A perfect month fills the jar exactly,
   golds included. Each day's marble size is worked out from what was known that day
   (habits, excused periods that had started, each habit's streak so far). So a habit
   added mid-month only resizes future marbles, and rebuilds are deterministic.
   Moon marbles sit outside capacity and settle on top, as the plan describes.
3. **A bad habit's day counts toward a streak** when it was resisted at least once and
   never slipped. Simply not logging doesn't count.
4. **An "intended" day doesn't extend a streak** (it resets like a miss, with no visual
   penalty). Its marble is half size and is replaced if the deed gets done that day.
5. **Excused days**: an unmet excused day neither breaks nor counts. If the user still
   does the habit on an excused day, the marble drops and the day counts.
6. **Haze** = unrepented, non-undone slips dated in the last 7 days, capped at 5 steps.
7. **Moon marbles** (v1.1) need at least 7 scheduled days in the month and are behind
   the `moonMarbles` flag.
8. **Salah** is one habit with target 5 and `marblePerUnit`, so each prayer drops its own
   marble. Other count habits drop one marble when the target is met.

## Open risks to check in Phase 0

- **Hermes and `Intl` Hijri calendars.** `src/calendar/hijri.ts` uses Intl's
  `islamic-umalqura` calendar. Node supports it; Hermes on Android may not. Check this on a
  device first. If it isn't supported, swap the single `umalqura()` function for a
  table-based Umm al-Qura library.
- **Prayer times vs. local masjid timetables.** The tests check ordering, Hanafi vs.
  standard Asr, adjustments and plausible Karachi windows. The plan's gate (within
  2 minutes of a masjid timetable for 5 cities) needs real timetables added as fixtures.
- **Religious content** (ayat, hadith, duas) is deliberately not included. It needs
  sourcing, references and grading, and review by a qualified person.
