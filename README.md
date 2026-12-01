# Mizan

An Islamic habit tracker where every good deed drops a glass marble into a monthly jar.
Android first, local-first, no account. Full product plan: [`docs/plan.md`](docs/plan.md).

## Status

The MVP is built end to end and wired together: every screen in the plan, the
services under them, and the app shell. Typecheck, the Jest suite, `expo-doctor` and an
Android export bundle all pass. **Nothing has run on a phone yet**; see
[Open items before launch](#open-items-before-launch).

| Area | Where | State |
| --- | --- | --- |
| Marble engine (marbles, capacity, streaks, gold, moon, haze, tawbah, summary, seal) | `src/engine/` | Done, unit-tested |
| Hijri calendar (table-based Umm al-Qura, offset, month jars, Ramadan countdown) | `src/calendar/` | Done, unit-tested |
| Prayer times (adhan-js), methods, next prayer, today's rows | `src/prayer/` | Done, unit-tested |
| Location (device, offline city search, country defaults) | `src/location/` | Done, unit-tested |
| SQLite data layer (Drizzle migrations, repositories, backup format) | `src/db/` | Done, unit-tested |
| Store (Zustand) and hooks, month sealing, day rollover | `src/store/` | Done, unit-tested |
| Jar rendering (Skia + matter-js physics, seal, tawbah pearl, sounds, haptics) | `src/jar/` | Done, unit-tested logic |
| Notifications (rolling 7-day planner, adapter, background refresh) | `src/notifications/` | Done, unit-tested |
| Theme, fonts, i18n (English and Urdu, RTL), UI kit, motivation lines | `src/theme/`, `src/i18n/`, `src/ui/`, `src/motivation/` | Done, unit-tested |
| Content pack (ayat, hadith, duas with references) | `src/content/` | Built from sources; **awaiting scholarly review** |
| App lock (PIN, biometrics), encrypted backup, delete everything | `src/security/` | Done, unit-tested |
| Jar home, tawbah sheet, daily card | `src/app/(tabs)/index.tsx`, `src/app/tawbah/`, `src/app/daily.tsx` | Done |
| Habit editor, manage habits, 4-step onboarding ending in the first marble | `src/app/habit/`, `src/app/habits.tsx`, `src/app/onboarding/` | Done |
| "Sent ahead" shelf, month review, prayer times tab | `src/app/(tabs)/shelf.tsx`, `src/app/review/`, `src/app/(tabs)/prayer.tsx` | Done |
| Settings and its 7 sub-pages | `src/app/(tabs)/settings.tsx`, `src/app/settings/` | Done |
| App shell: providers, onboarding gate, tabs, lock, notification wiring | `index.ts`, `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, `src/boot/` | Done |

## Running it

Mizan needs a **development build**. Expo Go will not work: the app uses Skia, Reanimated
worklets, expo-sqlite, background tasks, local authentication and other native modules
that Expo Go doesn't bundle.

```bash
npm install

# Local Android build (Android Studio SDK + a device or emulator):
npx expo run:android

# Or a cloud build with EAS (see eas.json):
npx eas-cli@latest build --profile development --platform android   # debug APK for testers' phones
npx eas-cli@latest build --profile preview --platform android       # release APK, internal distribution
npx eas-cli@latest build --profile production --platform android    # AAB for Google Play

npx expo start      # Metro for the development build
```

For the full dev-client launcher (pick a Metro server from the app), add it once with
`npx expo install expo-dev-client` before building the `development` profile; without it the
profile still produces a debug build that connects to Metro on the default port.

Checks to run before calling anything done:

```bash
npm test                # Jest (all suites)
npm run typecheck       # tsc --noEmit
npx expo-doctor         # dependency and config checks
npx expo export --platform android --output-dir /tmp/mizan-export   # the JS bundle builds
```

There is no ESLint setup yet: `npx expo lint` installs `eslint` and `eslint-config-expo` and
writes `eslint.config.js` the first time it runs. Do that deliberately and commit the result.

## Project structure

```
index.ts                 Entry: defines the background notification task, then loads Expo Router
app.json, eas.json       Expo config (plugins, permissions, splash) and EAS build profiles
src/app/                 Routes only (Expo Router)
  _layout.tsx            Providers, splash, onboarding gate (Stack.Protected), modals
  (tabs)/                Jar, Prayer, Shelf ("Sent ahead"), Settings
  onboarding/            Four steps ending in the user's first marble
  habit/, habits.tsx     Habit editor (modal) and the manage list
  tawbah/, daily.tsx     Tawbah sheet and daily reminder card (modals)
  review/                Month review
  settings/              Location, prayer, notifications, excused days, lock, backup, delete
src/boot/                App shell wiring: notification source, store watcher, tap routing, lifecycle
src/features/<screen>/   Screen logic (pure .ts with tests) and screen components
src/features/common.ts   Small helpers shared between features
src/engine/              Pure marble engine (no React/Expo imports)
src/store/, src/db/      Zustand store over SQLite; logs are the source of truth
src/jar/                 Skia jar, physics, sounds
src/calendar/, src/prayer/, src/location/, src/notifications/   Offline services
src/content/             Referenced content pack (never hand-written or generated)
src/security/            App lock, encrypted backup, wipe
src/theme/, src/i18n/, src/ui/, src/motivation/                 Look, language, components, lines
docs/plan.md             Product plan;  docs/modules.md  module APIs and integration notes
```

## Open items before launch

- **Run it on real phones.** Nothing has run on a device or emulator yet. Check the seal
  and slide animation, the tawbah pearl, JarView inside the scroll view, the lock screen with
  the share sheet and file picker, Face ID, content:// backup files, scrypt timing (about
  1 to 2 s at N=2^15 on a mid-range phone), formSheet/modal presentation, Nastaliq clipping
  in inputs, chips and prayer rows, and RTL layout throughout.
- **Phase 0 performance gate:** 60 fps with 450 marbles on a mid-range Android phone,
  including the shelf with several years of mini jars on a low-end phone.
- **Masjid timetables:** prayer times must match a local masjid timetable within 2 minutes
  for 5 cities (Karachi, Lahore, London, Toronto, Dubai). Add the real timetables as test
  fixtures; current tests are sanity windows only.
- **Reminders on Samsung, Xiaomi and Pixel:** exact alarms are not requested
  (`SCHEDULE_EXACT_ALARM` is not declared), so Android may deliver reminders a few minutes
  late. Measure it, and check the battery-optimisation guidance in onboarding against the
  real menu paths on those phones.
- **Native Urdu review** of all Urdu copy: `src/i18n/resources/ur.ts`, the feature tables
  in `src/features/*/strings.ts` and `src/security/strings.ts`, notification text, method,
  month and country names.
- **Scholar review of the content pack** (`src/content/`): every ayah, hadith and dua must
  be approved before a production build shows it, including the 59:18 shelf card and the
  tawbah dua. Confirm the translation licences.
- **Google Play closed testing:** at least 12 testers for 14 days before production (check
  the current rule). Recruit testers early.
- **Smaller follow-ups:** fold the feature-local string tables into `src/i18n/resources`;
  tag salah logs with the prayer (a `prayer` column on logs) so the prayer tab can record
  which prayer was prayed rather than counting in order; a "discard changes?" prompt in the
  habit editor; a privacy policy URL for Settings; set up ESLint.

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

## Earlier risks, now resolved or tracked

- **Hermes and `Intl` Hijri calendars:** resolved. `src/calendar/umalqura.ts` is a
  table-based Umm al-Qura conversion (1400 to 1500 AH), and calendar and prayer formatting
  no longer use `Intl`.
- **Prayer times vs. local masjid timetables:** still open; see Open items before launch.
- **Religious content:** sourced into `src/content/pack.json` with references and gradings
  by script, never written by hand. It is hidden in production builds until a qualified
  reviewer approves each item.
