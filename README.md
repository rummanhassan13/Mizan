# Mizan

An Islamic habit tracker where every good deed drops a glass marble into a monthly jar.
Android first, local-first, no account. Full product plan: [`docs/plan.md`](docs/plan.md).

## Status

The MVP is built end to end and wired together: every screen in the plan, the
services under them, and the app shell. Typecheck, the Jest suite, ESLint (no errors),
`expo-doctor` and an Android export bundle all pass. **Nothing has run on a phone yet**; see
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
npx eslint .            # or npm run lint; eslint-config-expo (flat config in eslint.config.js), 0 errors
npx expo-doctor         # dependency and config checks
npx expo export --platform android --output-dir /tmp/mizan-export   # the JS bundle builds
```

ESLint reports a few warnings (import order in tests, `require()` for optional native crypto);
errors fail the check.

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
scripts/                 Build-time Node scripts: content pack, Umm al-Qura table, jar sounds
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
  in `src/features/*/strings.ts` (including the privacy policy and excused-days copy in
  settings, the habit editor notes and the "marked as prayed" line on the jar),
  `src/features/boot/errorCopy.ts`, `src/security/strings.ts`, notification text in
  `src/notifications/strings.ts` (including `prayerTimeMarkerText`, the neutral prayer-time
  marker on excused days), method, month and country names.
- **Scholar review of the content pack** (`src/content/`): every ayah, hadith and dua must
  be approved before a production build shows it, including the 59:18 shelf card and the
  tawbah dua. Confirm the translation licences. Known source issue: the English of
  `bukhari-6491` has a scraping artefact ("narrating about his Lord I'm and said"); see
  `src/content/README.md`.
- **Privacy policy URL:** the policy is in the app (Settings → Privacy policy); host the
  same text at a public URL for the Google Play listing.
- **Google Play closed testing:** at least 12 testers for 14 days before production (check
  the current rule). Recruit testers early.
- **Smaller follow-ups:** fold the feature-local string tables into `src/i18n/resources`;
  a "discard changes?" prompt in the habit editor; optionally offer to archive Ramadan
  habits once Ramadan ends.

## Engine rules

- `src/engine` is pure TypeScript: no React, Expo or native imports. Logs in, marbles out.
- Logs are the source of truth. `buildJar()` derives every marble from logs and returns
  stable ids (`good:<habit>:<date>`, `good:<habit>:<date>:<n>` for per-unit habits such as
  salah, `gold:<habit>:<date>`, log ids for slips), so saved marble positions keep matching
  after a rebuild.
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
9. **Each salah log says which prayer it was for** (`logs.prayer`, schema v3). The prayer
   tab logs and undoes the prayer tapped; the salah chip on the jar logs the first unlogged
   prayer whose time has begun (the first unlogged one in order without a location); "Prayed
   Asr?" check-ins follow per-prayer state. Logs from before v3 have no prayer and count in
   order from Fajr, filling whatever the tagged logs left open. Marble ids don't depend on
   the prayer: they stay `good:<habit>:<date>:<n>`, numbered by unit in log order.
10. **Habit edits apply from today.** Schedule, target and marble-per-unit changes keep the
    old rules for past days (`pastRules`), archived stretches are remembered (`pauses`), and
    Ramadan presets carry `season: 'ramadan'` (due only in Ramadan). The editor says so.
11. **Daily capacity is frozen** on the jar row (`jars.units`) at each day's first log and at
    rollover, so later edits (an excused period ended, a habit added or archived) never
    resize marbles already in the jar.
12. **The seal ceremony is persisted** (`jars.sealSeenAt`), so it plays once even across
    restarts, waits until the jar screen is focused, the app is in the foreground and the app
    lock is not covering it, and is cancelled if a Hijri offset change reopens the jar.
13. **Data format versions:** SQLite schema v3 (`PRAGMA user_version`; v2 added habit history,
    jar units and the seal flag; v3 added `logs.prayer`). Backups are `BACKUP_VERSION` 3 and
    older backups (1 and 2) still import.
14. **No Android Auto Backup** (`android.allowBackup: false`): data leaves the phone only as
    an encrypted backup file the user exports.

## Earlier risks, now resolved or tracked

- **Hermes and `Intl` Hijri calendars:** resolved. `src/calendar/umalqura.ts` is a
  table-based Umm al-Qura conversion (1400 to 1500 AH), and calendar and prayer formatting
  no longer use `Intl`.
- **Prayer times vs. local masjid timetables:** still open; see Open items before launch.
- **Religious content:** sourced into `src/content/pack.json` with references and gradings
  by script, never written by hand. It is hidden in production builds until a qualified
  reviewer approves each item.
