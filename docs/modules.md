# Module APIs

Public APIs and integration notes for each module, written by the agents that built them. Screens should rely on these.


## Data layer and store (src/db, src/store)

### Public API

## Import paths
- **Screens:** `import { ... } from '@/...'` is not configured, so use relative paths to `src/store` (the barrel, `src/store/index.ts`). It re-exports everything below, including the native runtime.
- **Pure, test-safe imports (no expo-sqlite):** `src/db` (index) and the individual `src/store/*` modules other than `runtime.ts` and `index.ts`.
- **Native only:** `src/db/client.ts` and `src/store/runtime.ts`.
- All store and repository calls are **synchronous**. Records are plain JSON objects. Dates are `LocalDate` strings (`YYYY-MM-DD`, local time); timestamps are ISO strings.

---
## 1. Bootstrapping (`src/store/runtime.ts`, re-exported by `src/store`)
- `initMizanStore(): MizanStore`. Opens `mizan.db`, migrates, loads state, seals finished months and binds the store for the hooks. Idempotent and synchronous. Call it once at the top of the root layout before rendering any hook, and from headless tasks before reading state.
- `getMizanStore(): MizanStore`. Same as above; initialises on first use.
```ts
initMizanStore();              // module scope of src/app/_layout.tsx
const s = getMizanStore().getState();   // outside React
```

## 2. Store state (`MizanState = MizanData & MizanActions`)
**`MizanData` fields:**
- `ready: boolean`
- `today: LocalDate`
- `settings: Settings`
- `categories: CategoryRecord[]`
- `habits: HabitRecord[]`: every habit, archived ones included, ordered by `sort`.
- `logs: LogRecord[]`: every log, undone ones included.
- `excused: ExcusedPeriodRecord[]`
- `jars: JarRecord[]`: oldest first.
- `justSealed: JarRecord[]`: jars sealed since the last `acknowledgeSealed()`.

**Actions** (call via `useMizanActions()` or `getMizanStore().getState()`):
- `init(): void`. The runtime calls this for you.
- `refreshToday(): boolean`. Re-reads the clock and seals finished months on a new day. Returns true when the date changed.
- `completeOnboarding({ presetKeys: string[], customHabits?: NewHabitInput[], settings: SettingsPatch }): { habits: HabitRecord[]; activeCount: number; overSoftCap: boolean }`
  - Creates habits from `src/data/presets.ts` keys in order; unknown keys and duplicates are skipped.
  - Fills `calcMethod`, `asrMethod` and `highLatRule` from `countryCode` when not given.
  - Sets `onboarded: true` and opens the current jar.
- `setSettings(patch: SettingsPatch): Settings`. Nested groups merge one level deep. Changing `monthMode` or `hijriOffset` re-syncs the jars.
- `addHabit(input: NewHabitInput): HabitWriteResult`. Returns `{ habit, activeCount, overSoftCap }`; `overSoftCap` is true when more than 12 habits are active. It never blocks. Throws `HabitValidationError` when the name is empty or a weekdays schedule has no days.
- `updateHabit(id, patch: HabitPatch): HabitRecord`.
  - Throws `HabitValidationError` when switching good/bad on a habit that has logs.
  - Moving to another category picks a free shade there unless `shade` is given.
- `archiveHabit(id): HabitRecord`. Sets `archivedOn` to today, or to tomorrow if the habit was already logged today.
- `restoreHabit(id): HabitWriteResult`
- `deleteHabit(id): void`. Removes the habit and its logs permanently.
- `reorderHabits(ids: string[]): void`
- `logDone(habitId, count = 1, opts?: { prayer?: PrayerName | null }): LogOutcome`. Good habits only. Count habits keep counting past the target; marbles follow the engine rules. `prayer` tags a salah log with the prayer it was for (an unknown prayer throws).
- `logPrayer(habitId, prayer): LogOutcome | null`. Logs one unit tagged with that prayer. Returns null, logging nothing, when that prayer is already logged today (by a tagged log, or by an older untagged log counted in order). The prayer tab and the salah chip use it.
- `undoPrayer(habitId, prayer): LogRecord | null`. Undoes the log behind that one prayer today (`Repository.undoLog`), not just the newest. Null when the prayer isn't logged. An older untagged log with `count > 1` covers several prayers, so undoing one of them undoes all of that log's units.
- `logIntended(habitId): LogOutcome`. Good habits only; idempotent per day.
- `logResisted(habitId): LogOutcome`, `logSlipped(habitId): LogOutcome`. Bad habits only; can be logged several times a day.
- **`LogOutcome`** = `{ log: LogRecord; chip: HabitChip; targetMetNow: boolean; goldEarned: boolean }`. Use `goldEarned` for the streak line and the gold animation.
- **All log actions** throw on a wrong habit kind, an unknown id or an archived habit. They refresh the date first, so a log after midnight goes to the new day, and they store `hijriDate` using the offset in force.
- `undoToday(habitId): LogRecord | null`. Undoes the most recent of today's logs for that habit (long-press). Returns null when there is nothing to undo; previous days can never be undone.
- `makeTawbah(logId): LogRecord`. Only on a slipped log that is not undone. Idempotent, no limit.
- `startExcused({ scope: 'all' | 'salah_fasting', reason?: string | null, start?: LocalDate }): ExcusedPeriodRecord`. Starts an open-ended period (default start: today). Returns the existing open period if one with the same scope already covers that date.
- `endExcused(id, end = today): ExcusedPeriodRecord`. The end date is inclusive and never earlier than the start.
- `updateExcused(id, patch: ExcusedPatch): ExcusedPeriodRecord`
- `deleteExcused(id): void`
- `sealPendingJars(): JarRecord[]`. Returns the jars sealed just now (empty months are dropped, not sealed).
- `acknowledgeSealed(): void`. Clears `justSealed` after the seal animation.
- `saveMarblePositions(jarKey: string, positions: MarblePosition[]): void`. Replaces all positions for that jar; the jar row must exist.
- `loadMarblePositions(jarKey): MarblePosition[]`
- `exportBackup(): BackupData`. Plain JSON. `JSON.stringify` it, then encrypt.
- `importBackup(raw: unknown): BackupData`. Validates with `parseBackup` (throws `BackupError` and leaves data untouched), replaces everything and reloads state.
- `deleteEverything(): void`. Wipes the database, including scheduled-notification rows, and resets to defaults (`onboarded: false`).

## 3. Hooks (`src/store/hooks.ts`)
- `useToday(): LocalDate`. Re-renders just after local midnight (checks at least every 15 minutes) and when the app returns to the foreground; that also seals a finished month. One shared watcher runs no matter how many components use it.
- `useCurrentJar(): CurrentJar` = `{ period: Period; label: string; jar: JarRecord | null; marbles: Marble[]; fill: number; haze: 0..5 }`
  - Marble ids are stable across rebuilds, so match them to saved positions.
  - `fill` of 1 means exactly full.
  - Built with the user's month mode and Hijri offset.
- `useHabitChips(date?: LocalDate): HabitChip[]`. Active habits in the user's order. Each `HabitChip` has:
  - `habit`
  - `scheduled`, `excused`
  - `units`, `target`, `progress` (0..1, for the ring)
  - `met`, `intended`, `resisted`, `slipped`
  - `unrepentedSlipLogIds: string[]` (show "Make tawbah", then `makeTawbah(ids.at(-1))`)
  - `streak`
  - `canUndo`
- `useChipGroups(date?): ChipGroup[]` = `{ category: CategoryRecord; chips: HabitChip[] }[]`. Categories in fixed order; empty ones are omitted.
- `useShelf(): ShelfYear[]` = `{ mode: 'gregorian' | 'hijri'; year: number; jars: JarRecord[] }[]`. Sealed jars only; newest year first, months oldest first.
- `useMonthReview(periodKey: string): MonthReview`. Fields:
  - `periodKey`, `label`, `period`, `jar`
  - `marbles`, `fill`
  - `summary: MonthSummary`, recomputed live from logs: `byCategory`, `byKind`, `bestHabitId`, `resisted`, `tawbah`, `fill`
  - `bestHabit: HabitRecord | null`
  - `habits: { habit, expected, met }[]`
- `useJustSealed(): JarRecord[]`. Play the seal animation, then call `acknowledgeSealed()`.
- `useSettings(): Settings`
- `useMizanReady(): boolean`
- `useMizanActions(): MizanActions`. Stable references, safe in effect deps.
- `useHabits({ includeArchived?: boolean } = {}): HabitRecord[]`
- `useHabit(id?: string): HabitRecord | null`
- `useSoftCap(): { active: number; cap: 12; over: boolean; atOrOver: boolean }`
- `useOpenExcused(): ExcusedPeriodRecord[]`. Periods with no end, or ending today or later.
- `useExcusedPeriods(): ExcusedPeriodRecord[]`
- `useMizan<T>(selector: (s: MizanState) => T): T`. Generic subscription; the selector must return stable references, or wrap it in zustand's `useShallow`.
- `bindMizanStore(store | null)` and `getBoundMizanStore()`. For tests only.

Example:
```tsx
const today = useToday();
const jar = useCurrentJar();
const groups = useChipGroups();
const { logDone, logResisted, logSlipped, undoToday, makeTawbah } = useMizanActions();
<Chip onPress={() => { const o = logDone(chip.habit.id); if (o.goldEarned) playGold(); }} onLongPress={() => undoToday(chip.habit.id)} />
```

## 4. Pure selectors (`src/store/selectors.ts`): for non-React code (notifications, background tasks)
- `selectCurrentJar(state): CurrentJar`. Memoised.
- `selectShelf(state): ShelfYear[]`
- `buildShelf(jars): ShelfYear[]`
- `buildHabitChips(state, date): HabitChip[]`
- `chipFor(state, habit, date): HabitChip`
- `groupChips(chips, categories): ChipGroup[]`
- `buildMonthReview(state, periodKey): MonthReview`
- `selectActiveHabits(state): HabitRecord[]`
- `softCapInfo(habits): SoftCapInfo`
- `excusedOn(excused, date): ExcusedPeriodRecord[]`
- `pausedHabitIds({ habits, excused }, date): string[]`. Habits whose reminders should stop on that date.
- `openExcused(excused, today): ExcusedPeriodRecord[]`
- `currentPeriod(settings, today): Period`
- `cachedPeriod(key, mode, offset): Period`
- `lookupFor(offset): HijriLookup`. Cached.
- `jarFor({ habits, logs, excused, settings }, period, today): Jar`
- `logIndex(logs): LogIndex`
- `lastDayOf(period): LocalDate`
- `memoLast(fn)`
- Types: `ChipData`, `ReviewData`

Example (habit reminders that skip when already done):
```ts
const s = getMizanStore().getState();
const due = buildHabitChips(s, s.today).filter(c => c.scheduled && !c.met && !c.excused);
```

## 5. Habit helpers (`src/store/habitFactory.ts`)
- `HabitValidationError` (class)
- `buildHabit(input, { id, today, nowIso, existing }): HabitRecord`
- `normaliseHabit(h): HabitRecord`. Trims fields. Bad habits are forced to daily, target 1, no per-unit marbles. Invalid reminders are dropped.
- `presetInput(preset): NewHabitInput`
- `applyHabitPatch(current, patch, { hasLogs, habits }): HabitPatch`
- `freeShade(habits, category, exceptId?): number`
- `activeHabitCount(habits): number`
- `isOverSoftCap(n): boolean`
- `isListedActive(h): boolean`

`NewHabitInput` = `{ name; categoryKey; kind: 'good' | 'bad'; niyyah?; schedule? (default daily); targetCount?; unit?; marblePerUnit?; excuseGroup?: 'salah_fasting'; reminders?: HabitReminder[]; shade? (default: first free shade in the category); presetKey? }`.

## 6. Jar lifecycle (`src/store/jarLifecycle.ts`)
- `planJars(jars, today, mode, offset): JarPlan` = `{ currentKey, mode, seal: JarRecord[], discard: string[], reopen: boolean, create: boolean }`
- `sealJar(state, jar, sealedAt): JarRecord`. Freezes the label and the `MonthSummary`.
- `newJar(periodKey, mode, openedAt): JarRecord`

Also exported from `createStore.ts`:
- `createMizanStore({ repo, now?, newId? }): MizanStore`
- `hijriDateKey(date, offset): string`. Returns `'1448-06-11'`.
- `fallbackId(): string`

## 7. Data layer types (`src/db/types.ts`, re-exported by `src/db` and `src/store`)
- **`HabitRecord`** extends the engine `Habit` with: `name`, `niyyah`, `targetCount`, `marblePerUnit`, `unit: string | null`, `reminders: HabitReminder[]`, `isPreset`, `presetKey: string | null`, `archivedOn: LocalDate | null`, `sort`, `createdAt`, `updatedAt`.
- **`HabitReminder`** = `{ kind: 'clock'; time: 'HH:MM' } | { kind: 'prayer'; prayer: PrayerName; offsetMin: number }`. A negative `offsetMin` means before the prayer.
- **`LogRecord`** extends the engine `Log` with: `hijriDate: string`, `undoneAt: string | null`, `repentedAt: string | null`. The engine's optional `prayer?: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'` (schema v3) says which prayer a salah log was for; both repositories leave it out when it is NULL.
- **`ExcusedPeriodRecord`** extends the engine `ExcusedPeriod` with: `reason: string | null` (private) and `createdAt`.
- **`JarRecord`** = `{ periodKey; periodType: 'gregorian' | 'hijri'; label; openedAt; sealedAt: string | null; summary: MonthSummary | null; units?: FrozenUnits; sealSeenAt?: string }`. `label` is English (for example "Rajab 1448"); localise it from `periodKey` and `periodType` if needed. `units` is the frozen daily capacity (frozen at each day's first log and at rollover), so later edits never resize marbles already in the jar. `sealSeenAt` records that the seal ceremony was shown, so it survives a restart.
- **`HabitRecord`** also carries (inherited from the engine `Habit`, managed by the store, left out when empty): `season?: 'ramadan'` (due only in Ramadan), `pastRules?: PastRules[]` (schedule, target and marble-per-unit before each edit, so past days keep their rules) and `pauses?: HabitPause[]` (earlier archived stretches).
- **`MarblePosition`** = `{ marbleId; x; y; angle }`
- **`ScheduledNotificationRecord`** = `{ osId; kind: string; ref: string | null; fireAt: ISO }`
- **`CategoryRecord`** = `{ key; name; colourFamily; sort }`
- **`Settings`**:
  - Profile: `name`, `language: 'en' | 'ur'`, `theme: 'system' | 'light' | 'dark'`
  - Calendar: `monthMode: 'gregorian' | 'hijri'`, `hijriOffset` (−2..2)
  - Location: `lat`, `lng`, `city`, `countryCode` (all nullable)
  - Prayer: `calcMethod: CalcMethod`, `asrMethod: 'standard' | 'hanafi'`, `highLatRule`, `prayerAdjustments: Record<PrayerName, number>`
  - Feel: `sounds`, `haptics`, `reducedMotion`
  - App lock (flags only): `appLockEnabled`, `appLockBiometric`
  - `notifications`:
    - `prayerReminders`
    - `prayerHeadsUpMin` (0 = off)
    - `checkIns`
    - `habitReminders`
    - `ramadanCountdown`
    - `quietHours: { enabled; start: 'HH:MM'; end: 'HH:MM' }` (default 22:30–06:00)
    - `sunnah: { monThu; whiteDays; friday; lastTenNights; dhulHijjah; ashura; shawwal }` (all default false)
  - `moonMarbles` (v1.1 flag, default false)
  - `onboarded`
- **`SettingsPatch`**: a deep-partial settings update. **`HabitPatch`** and **`ExcusedPatch`**: partial updates for habits and excused periods.
- **`BackupData`** = `{ format: 'mizan-backup'; version: 3; schemaVersion; exportedAt; settings; habits; logs; excusedPeriods; jars; marblePositions: (MarblePosition & { jarKey })[] }`. Constants: `BACKUP_VERSION` (3), `BACKUP_FORMAT`. `parseBackup` reads versions 1 to 3: v2 added habit history, jar `units` and `sealSeenAt` (a v1 file's sealed jars count as seen); v3 added `prayer` on logs (older files have none, and their salah logs count in order).

## 8. `src/db` (pure exports)
- `DEFAULT_SETTINGS` (deep-frozen)
- `mergeSettings(base, patch)`
- `settingsFromStored(obj)`
- `prayerSettingsFrom(settings): PrayerSettings`. Pass this to `prayerTimesFor` / `nextPrayer` in `src/prayer/times.ts`.
- `withCountryDefaults(patch)`
- `isClockTime(v)`
- `parseBackup(unknown): BackupData`; throws `BackupError`
- `CATEGORY_ROWS`, `COLOUR_FAMILY`
- `Repository` (interface)
- `createMemoryRepository(seed?: BackupData): Repository`
- `MIGRATIONS`, `SCHEMA_VERSION` (3), `migrate(client, migrations?)`. v1: the tables; v2: habit `season`, `past_rules`, `pauses`, jar `units`, `seal_seen_at`; v3: nullable `logs.prayer` (CHECK on the five prayer names).

**`Repository` methods:**
- Settings: `getSettings`, `updateSettings`
- Categories: `listCategories`
- Habits: `listHabits({ includeArchived })`, `getHabit`, `insertHabit`, `updateHabit(id, patch, updatedAt)`, `deleteHabit`, `reorderHabits(ids, updatedAt)`
- Logs: `listLogs({ habitId?, from?, to? })`, `getLog`, `insertLog`, `undoLatestLog(habitId, date, at)`, `undoLog(id, at)` (one log by id; null when missing or already undone), `setLogRepented(id, at | null)`
- Excused periods: `listExcused`, `insertExcused`, `updateExcused`, `deleteExcused`
- Jars: `listJars`, `getJar`, `upsertJar`, `deleteJar`
- Marble positions: `saveMarblePositions`, `loadMarblePositions`
- Scheduled notifications: `listScheduledNotifications`, `replaceScheduledNotifications(rows)`, `insertScheduledNotification`, `deleteScheduledNotification(osId)`
- Whole database: `exportAll(exportedAt)`, `importAll(data)`, `deleteAll()`

## 9. Native data access (`src/db/client.ts`)
- `getDatabase(): SQLiteDatabase`. The single, migrated expo-sqlite connection (WAL, foreign_keys and secure_delete on).
- `getRepository(): Repository`. SQLite-backed.
- `DATABASE_NAME = 'mizan.db'`

Notifications module example:
```ts
const repo = getRepository();
for (const n of repo.listScheduledNotifications()) await cancel(n.osId);
repo.replaceScheduledNotifications(newRows);
```

`createSqliteRepository(client: SQLiteDatabase): Repository` (`src/db/sqliteRepo.ts`) takes any open, migrated expo-sqlite client.

### Integration notes

1. **Root layout (`src/app/_layout.tsx`, owned by integration):**
   - Call `initMizanStore()` from `src/store` once, before any hook renders. Module scope or a `useState(() => initMizanStore())` initialiser both work; it is synchronous.
   - Wrap it in try/catch and show an error screen if it throws. It throws when the database comes from a newer app version.
   - Use `useMizanReady()` / `useSettings().onboarded` to route between onboarding and the jar screen.
   - Mount `useToday()` somewhere always rendered (for example the jar screen) so midnight rollover and month sealing happen while the app is open.
2. **app.json:** the `expo-sqlite` plugin is already there; no other config, plugins or permissions are needed for this module.
3. **Headless background tasks** (notifications rescheduling with expo-background-task): call `getMizanStore()`, read `getState()`, and use `buildHabitChips` / `pausedHabitIds` / `prayerSettingsFrom(settings)` from `src/store`. Use `getRepository()` from `src/db/client` for the `scheduled_notifications` table.
4. **Notifications agent:**
   - Before calling `deleteEverything()`, cancel the OS notifications listed by `getRepository().listScheduledNotifications()`, because delete-all wipes that table.
   - `importBackup` keeps the table; reschedule after an import.
   - Quiet hours default to enabled, 22:30–06:00, and are meant for non-prayer reminders.
   - Never put `habit.name` of a `kind: 'bad'` habit in notification text.
5. **Security/backup agent:**
   - Export: `JSON.stringify(getState().exportBackup())`, then encrypt with AES-GCM.
   - Import: decrypt, then `getState().importBackup(JSON.parse(text))`. It throws `BackupError`, with a readable message, on bad files.
   - App-lock flags are `settings.appLockEnabled` / `appLockBiometric`. The PIN and passphrase belong in expo-secure-store; they are never stored here.
6. **Content agent:** the `content_items` table is NOT created by these migrations. Create it on `getDatabase()` with `CREATE TABLE IF NOT EXISTS` (for example tracked in your own `content_meta` table), and do NOT touch `PRAGMA user_version`: src/db/migrations.ts owns it.
7. **Jar/physics agent:**
   - Marble ids from `useCurrentJar().marbles` are stable; animate ids that are new since the last render.
   - Persist settled positions with `saveMarblePositions(jar.period.key, ...)`. `useCurrentJar().jar` is null only before onboarding.
   - `useMonthReview(key).marbles` together with `loadMarblePositions(key)` renders sealed jars on the shelf.
8. **i18n:** `JarRecord.label` and `CurrentJar.label` are English source strings from `periodLabel`. For Urdu, localise from `periodKey` + `periodType`. Preset habit names are English source strings too; translate them by `habit.presetKey` when `isPreset` is true.
9. **Tests:** the SQLite tests use Node's built-in `node:sqlite` (Node ≥ 22.5; this box has 22.23) through a small stand-in for expo-sqlite, and skip themselves automatically on older Node. The jest config needs no changes.

### Open issues

- Drizzle's expo driver never finalizes the statements it prepares; expo-sqlite releases them when the database closes. This is normal for that driver, but worth checking for memory use on a low-end phone during Phase 0.
- Salah logs made before schema v3 have no prayer. They count in order from Fajr, filling whichever prayers the tagged logs left open (`prayerLogsOn`), so the screens stay consistent; only undoing one of them can pick a different prayer than the user meant.


## Jar rendering (src/jar)

### Public API

## Import paths
- Components and helpers: `import { JarView, MiniJar, ... } from '<root>/src/jar'` (for example `'../jar'` from `src/app/*`, or `'@/jar'` if the integrator adds that alias).
- **Pure helpers that are safe in Jest** (no Skia, Expo or native code): import from the submodules directly: `src/jar/plan`, `src/jar/placement`, `src/jar/radius`, `src/jar/styles`, `src/jar/geometry`, `src/jar/constants`, `src/jar/glyphs`.

**Units:** all positions are *jar design units*. The jar box is 300 wide by 400 tall, the rim is at y=0 and the base at y=400. They do not depend on screen size, so store them exactly as given.

---
### `JarView` (component), from `src/jar`
```ts
function JarView(props: JarViewProps): JSX.Element

interface JarViewProps {
  marbles: readonly Marble[];                // engine buildJar(...).marbles for this month
  haze?: number;                             // engine hazeLevel(), 0..5 (default 0)
  savedPositions?: Readonly<Positions> | null; // from the marbles table (x, y); keyed by marble id
  onPositionsSettled?: (positions: Positions) => void; // all current marbles' rounded positions, after new ones rest, are packed, or are removed
  onMarblePress?: (marble: Marble) => void;  // tap on any marble; open tawbah when marble.kind === 'slipped'
  reducedMotion?: boolean;                   // default false: no physics, sparkles or glow; marbles fade in
  soundsEnabled?: boolean;                   // default true (settings.sounds)
  hapticsEnabled?: boolean;                  // default true (settings.haptics)
  colorScheme?: 'light' | 'dark';            // default 'light'
  width: number; height: number;             // dp; the scene (360x560 units) is contain-fitted and centred
  label?: string;                            // cork label text, e.g. "Rajab 1448" (shown when sealed)
  sealed?: boolean;                          // cork + label in place. A false-to-true change while mounted animates the seal
  animateSeal?: boolean;                     // default true; false makes `sealed` show instantly
  onSealAnimationEnd?: () => void;           // after the label finishes writing (about 3s; 0.5s with reduced motion)
  showArch?: boolean;                        // default true: the mihrab niche behind the jar
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;               // describe the jar (e.g. "Jar for Rajab, 42 marbles"); the jar draws no text itself
  testID?: string;
  ref?: Ref<JarViewHandle>;                  // React 19 ref-as-prop
}

interface JarViewHandle {
  playSealAnimation(): Promise<void>;        // plays the seal animation; resolves when done (also fires onSealAnimationEnd)
  getPositions(): Positions;                 // current rounded positions for all current marbles
}
```
Behaviour:
- Marbles whose id is not in `savedPositions` (and not already placed) are new. Up to 40 at once drop from the neck with physics. Beyond that, all but the newest 3 are packed and faded in. With reduced motion, all are packed and faded in.
- Same id with kind `slipped` changing to `tawbah` while mounted plays the 2-second pearl transformation and a soft water-drop cue. Nothing animates on first mount.
- A marble that disappears (undo) is removed, and its position is dropped on the next `onPositionsSettled`.
- A new array with the same content does nothing, so passing a fresh `marbles` array each render is fine.
- Never shows any habit name. Sounds respect `soundsEnabled`; haptics respect `hapticsEnabled`.

Example:
```tsx
const jarRef = useRef<JarViewHandle>(null);
<JarView
  key={period.key}
  ref={jarRef}
  marbles={jar.marbles}
  haze={hazeLevel(logs, today)}
  savedPositions={positionsFromDb}
  onPositionsSettled={(p) => savePositions(jarId, p)}
  onMarblePress={(m) => m.kind === 'slipped' && router.push({ pathname: '/tawbah', params: { logId: m.logId } })}
  reducedMotion={settings.reducedMotion}
  soundsEnabled={settings.sounds}
  hapticsEnabled={settings.haptics}
  colorScheme={scheme}
  width={w}
  height={h}
  label="Rajab 1448"
  sealed={false}
/>
// month end: await jarRef.current?.playSealAnimation(); then slide to the shelf
```

### `MiniJar` (component), from `src/jar`
```ts
function MiniJar(props: MiniJarProps): JSX.Element
interface MiniJarProps {
  marbles: readonly Marble[];
  positions?: Readonly<Positions> | null;   // saved positions; missing ones are packed (repeatable)
  width: number; height: number;            // dp; the jar plus cork is contain-fitted
  colorScheme?: 'light' | 'dark';
  sealed?: boolean;                         // default true (cork + label)
  label?: string;                           // text hidden (blank paper) when drawn very small
  style?: StyleProp<ViewStyle>; accessibilityLabel?: string; testID?: string;
}
```
Static: no physics, sound or animation. Example: `<MiniJar marbles={m} positions={p} width={90} height={120} label="Rajab 1448" />`. The cork and label are recorded once into a Skia picture (`recordSeal(label, font, scheme)` in `src/jar/render/SealLayer.tsx`), so shelf jars mount none of `<SealLayer/>`'s shared or derived values; the home jar keeps the animated `<SealLayer/>`.

---
### Types, from `src/jar` and `src/jar/plan`
- `type Placement = { x: number; y: number }`
- `type Positions = Record<string /*marble id*/, Placement>`

### Pure helpers
- `sanitizePositions(saved?: Positions | null): Positions` (from `src/jar/plan`): drops non-finite or far-out-of-jar entries.
- `roundPositions(p: Positions): Positions` (from `src/jar/plan`): rounds to 0.01 for storage.
- `hitTest(discs: Iterable<{id,x,y,r}>, x, y, slop = 4): string | null` (from `src/jar/plan`): the marble under a point.
- `marbleContentKey(marbles): string` (from `src/jar/plan`): changes only when something drawn changes.
- `reconcile(prevKinds: ReadonlyMap<string, MarbleKind>, next: Marble[], isPlaced: (id: string) => boolean)` returns `{ known, fresh, removed, repented }` (from `src/jar/plan`).
- `planArrivals(fresh, { reducedMotion, activeNow?, maxActive?, dropTail? })` returns `{ pack: Marble[], drop: Marble[] }` (from `src/jar/plan`).
- `arrivalOrder(marbles)` (from `src/jar/plan`): keeps engine order, moon marbles last.
- `shouldFreeze({ sleeping, speed, calmSteps, ageSteps })` (from `src/jar/plan`).
- `placeMarbles(marbles, positions?)` returns `PlacedMarble[]` (`{ marble, x, y, r }`) (from `src/jar/placement`, also exported from `src/jar`). Repeatable static layout, useful for share cards: filter to good marbles before calling, since slips must never be shared.
- `marbleRadius(size: number, opts?: { fillableArea?, packing?, min?, max? }): number` (from `src/jar/radius`): r = sqrt(size × fillableArea × 0.72 / π), clamped to 3.2..46.
- `visualFor(kind, category, shade, scheme)` returns `MarbleVisual` (from `src/jar/styles`). The colours of each marble kind, e.g. for a legend.
- `CATEGORY_GLYPHS: Record<CategoryKey, string>` (from `src/jar/glyphs`): unit-space SVG paths (stroke them) for reuse in chips and legends, so colour is not the only signal.
- Constants (from `src/jar/constants`): `JAR_W` (300), `JAR_H` (400), `SCENE` ({ width: 360, height: 560, jarX: 30, jarY: 136 }), `MAX_ACTIVE` (40), `PACKING` (0.72), `TIMING`.
- `JAR_SHAPE` (from `src/jar/geometry`): outline, fillable area, neck.
- `JarPhysics` class (from `src/jar/physics`): internal, but pure and usable in tests. Methods: `enqueue({ id, r, kind })`, `addObstacle(id, x, y, r)`, `removeObstacle(id)`, `cancel(id)`, `step()`, `advance(ms)`, `runUntilIdle()`, `activeBodies()`, `idle`, `activeCount`, `isActive(id)`, `dispose()`.

### Integration notes

1. **Data flow (most important).** Load `savedPositions` together with `marbles` before first rendering `JarView`. A marble that first appears without a known position counts as new and gets dropped or packed, which changes where it sits. Store `onPositionsSettled` output in the `marbles` table `x`/`y` columns (design units) or as JSON per jar. Positions are display-only and safe to lose: a jar without them is packed the same way every time. Debounce the DB write if you like; it fires once per batch of landings.
2. **One mount per month.** Give `JarView` `key={period.key}` so a new month starts with fresh internal state (positions, physics, seal state).
3. **Month seal.** Either render with `sealed={false}` and flip it to `true` (animates unless `animateSeal={false}`), or call `ref.current.playSealAnimation()` and await it. Then do the slide to the shelf in the screen (for example a Reanimated translate of the container) and mount the new jar. The shelf uses `<MiniJar marbles positions label />`. Pass the label text (Hijri or Gregorian month name) from the calendar or i18n layer.
4. **Tawbah.** `onMarblePress(m)`: when `m.kind === 'slipped'`, open the tawbah sheet with `m.logId`. After confirming, set `repentedAt` on the log, rebuild with the engine and pass the new marbles. The same id becomes `'tawbah'` and `JarView` plays the transformation by itself. Haze clears through the `haze` prop.
5. **Reduced motion.** Pass the app setting, or fall back to `AccessibilityInfo.isReduceMotionEnabled()` / Reanimated `useReducedMotion()`.
6. **Providers and config.** None needed: no GestureHandlerRootView (taps use `Pressable`), no app.json plugin for expo-audio playback, and Skia, Reanimated and worklets need no extra setup beyond what is installed. The babel worklets plugin must be active (default with Reanimated 4 and babel-preset-expo).
7. **Audio mode (global).** On its first sound, the jar calls `setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' })` once, so clinks stay quiet when the phone is on silent and never pause other audio. If another module later plays audio that must sound in silent mode, it should set its own mode before playing.
8. **Fonts.** The label loads Fraunces 400 italic directly from `@expo-google-fonts/fraunces/400Regular_Italic` through Skia, with a system serif fallback. No expo-font loading is needed for the jar.
9. **Jest for screens.** `src/jar/index.ts` pulls in Skia, expo-audio and expo-haptics. Screen tests should `jest.mock('<path>/jar', () => ({ JarView: () => null, MiniJar: () => null }))` or import pure helpers from `src/jar/plan`, `src/jar/placement` and the other pure submodules.
10. **Regenerating sounds.** `node scripts/synthesize-sounds.js`. It is repeatable; an integrator may add `"sounds": "node scripts/synthesize-sounds.js"` to package.json scripts (I did not edit package.json). Metro already treats `.wav` as an asset.
11. **Share card (v1.1).** Use `placeMarbles(marbles.filter(m => m.kind === 'good' || m.kind === 'gold' || m.kind === 'moon'), positions)` and `MiniJar`-style drawing. Never include slipped, tawbah or excused data.

### Open issues

- Not run on a device or emulator: the Reanimated animations (tawbah, fade-in, seal), the 60fps frame loop, haptics and audio are typechecked and written against the installed .d.ts files, but unverified at runtime. The Phase 0 gate (60fps with 450 marbles on a mid-range Android) still needs a device run.
- Bitmap caching of settled marbles uses Skia.Surface.MakeOffscreen on the JS thread, then makeNonTextureImage. If that returns null or throws on a device, it falls back to drawing the cached Picture (correct, but slower to redraw at 450 marbles).
- Physics runs on the JS thread via requestAnimationFrame, in fixed 120 Hz steps capped at 4 per frame. A busy JS thread (for example DB work during a drop) can make falling marbles stutter; resting positions stay correct.
- Undo removes a marble but leaves a small gap; marbles above it stay frozen and do not re-settle. Deliberate for simplicity, and usually invisible because undo applies to the newest marble on top.
- The packing factor is 0.72 (measured), not the ~0.8 the brief suggested, so a perfect month fills to the shoulder and not into the neck. Physics-dropped marbles pack similarly; check on a device that a perfect month looks 'exactly full'.
- Draw-order tie-breaking in hitTest prefers the closest centre, so tiny marbles under big ones (the moon) can be hard to tap; the tap slop is 8dp.


## Services (src/calendar, src/location, src/notifications, src/prayer)

### Public API

All modules are pure TypeScript unless marked **native**. Barrel imports: `src/prayer` (pure), `src/location` (includes native `device`), `src/notifications` (includes native adapter and background). Pure code can import the individual files.

## src/calendar/hijri.ts (pure, no Intl)
Existing exports unchanged: `toHijri(date, offset=0)`, `fromHijri(h, offset=0)` (now throws `RangeError` for an impossible day), `hijriLookup(offset)`, `hijriMonthDays(y, m, offset)`, `periodKeyFor`, `periodFor`, `clampOffset`, `ramadanCountdown(today, offset)`, `offsetForConfirmedRamadan(day)`, `HIJRI_MONTHS`, `RAMADAN`, `SHABAN`, `HIJRI_OFFSET_MIN/MAX`, `type HijriDate {year, month, day}`, `type MonthMode`.

Extended:
- `periodLabel(key, mode, language: 'en'|'ur' = 'en'): string`, e.g. `periodLabel('1448-09','hijri','ur')` returns `'رمضان 1448'`.
- `formatHijri(h, language='en'): string` returns "12 Rajab 1448".

New:
- `formatGregorian('2026-12-01', language='en')` returns "1 December 2026" (Urdu: "1 دسمبر 2026").
- `hijriMonthName(month, language)`, `gregorianMonthName(month, language)`.
- `HIJRI_MONTHS_UR`, `GREGORIAN_MONTHS`, `GREGORIAN_MONTHS_UR`.
- `hijriMonthLength(year, month): 29|30`.
- `type CalendarLanguage = 'en'|'ur'`.

## src/calendar/umalqura.ts (pure)
- `gregorianToHijri(date: LocalDate): HijriDate` (no offset).
- `hijriToGregorian(h): LocalDate` (throws `RangeError` if invalid).
- `hijriMonthLength(y, m)`.
- `isInUmalquraTable(date): boolean` (1400–1500 AH; outside it the tabular calendar is used).

## src/prayer (barrel `src/prayer/index.ts`, pure)
Everything from times.ts is re-exported: `prayerTimesFor`, `nextPrayer`, `defaultSettingsForCountry`, `PRAYERS`, and the types `PrayerName`, `CalcMethod`, `PrayerSettings`, `Location`, `DayTimes`.

**methods.ts**
- `type PrayerLanguage = 'en'|'ur'`, `type AsrMethod`, `type HighLatitudeRuleKey`.
- `methodName(method, lang='en')`: e.g. `methodName('Karachi')` returns "University of Islamic Sciences, Karachi".
- `methodDetail(method, lang)`: e.g. "Fajr 18°, Isha 18°" or "Fajr 18.5°, Isha 90 min after Maghrib".
- `methodInfo(method, lang): MethodInfo {key, name, shortName, region, detail}`.
- `methodOptions(lang): MethodInfo[]`: 12 methods for a picker, in display order; `Other` is excluded. `METHOD_ORDER` is the list behind it.
- `asrOptions(lang): {key:'standard'|'hanafi', label, description}[]`, `asrLabel(asr, lang)`.
- `highLatitudeOptions(lang)`: `{key, label, description}[]` for recommended, middleofthenight, seventhofthenight, twilightangle. `highLatitudeLabel(rule, lang)`.
- `prayerName(name: PrayerName|'sunrise', lang='en', {friday?})`: returns "Jumu'ah" for Dhuhr when `friday` is true.
- `methodSummary(settings: PrayerSettings, lang)`: e.g. "University of Islamic Sciences, Karachi · Hanafi Asr".

**format.ts** (device-local time, no Intl)
- `formatPrayerTime(date, {hour12?: boolean}={})`: "5:42 AM", or "05:42" with `hour12:false`.
- `countdownTo(target: Date, now: Date): {totalMs, hours, minutes, seconds}` (never negative).
- `formatCountdown(ms, lang='en')`: "2h 14m", "14m" or "45s"; Urdu "2 گھنٹے 14 منٹ".

**today.ts**
- `todaysPrayers(location, date: LocalDate, settings: PrayerSettings, logged: PrayerLogs | number, now: Date): TodayPrayers`
  - `TodayPrayers` = `{date, prayers: PrayerSlot[], sunrise: Date, loggedCount, next: {name, time, tomorrow: boolean}}`.
  - `PrayerSlot` = `{name, time: Date, logged: boolean, state: 'past'|'current'|'upcoming', isNext: boolean}`.
  - Fajr is current until sunrise, Isha until midnight. Pass `prayerLogsOn(...)` for per-prayer logged state; a plain unit count still means "the first `units` prayers".
- `prayerLogsOn(logs, habitId, date): PrayerLogs` (`Record<PrayerName, logId | null>`). Active "done" logs only. A log tagged with a prayer covers it; untagged (older) logs, extra units and duplicates fill the earliest open prayers in order, so the number covered always equals the units (max 5).
- `loggedPrayers(PrayerLogs): PrayerName[]`.
- `prayerToLog(PrayerLogs, starts | null, now): PrayerName | null`: the first unlogged prayer whose time has begun, else the first unlogged one in order (also when there are no times). The salah chip uses it through `src/features/home/salahChip.ts`.
- `nextPrayerCountdown(location, today, now, settings, lang='en'): {name, time, countdown, label}`.
- `salahUnitsOn(logs, habitId, date): number` (ignores undone logs).
- `findSalahHabit(habits)`: the active habit with `presetKey 'salah'`, or null.
- `loggedPrayerCount(units)`, `isPrayerLogged(prayer, units)`, `nextUnloggedPrayer(units): PrayerName|null`.
- `prayerSettingsFrom(settings): PrayerSettings`: maps `{calcMethod, asrMethod, highLatRule, prayerAdjustments}`.
- `locationFrom(settings): Location|null`: from `{lat, lng}`.

Usage:
```ts
const loc = locationFrom(settings);
const ps = prayerSettingsFrom(settings);
const salah = findSalahHabit(habits);
const logged = salah ? prayerLogsOn(logs, salah.id, today) : 0;
const t = loc && todaysPrayers(loc, today, ps, logged, new Date());
```

## src/location (barrel `src/location/index.ts`)
**Pure**
- `type City {id, name, countryCode, region?, latitude, longitude, timeZone, aliases?}`. Ids look like `karachi-pk` or `hyderabad-telangana-in`.
- `CITIES: readonly City[]` (about 435 cities).
- `searchCities(query, {limit?=20, preferCountry?}): City[]`
  - Prefix match that ignores case and accents; later words also match ("york" finds New York); aliases match too (Bombay, Mecca, Urdu spellings).
  - "london, canada" or "hyderabad, pk" narrows by country.
  - An empty query returns `[]`.
- `cityById(id)`.
- `cityLabel(city, lang)`: e.g. "Hyderabad, Telangana, India".
- `countryName(cc, lang)`, `COUNTRY_NAMES`.
- `nearestCity({latitude, longitude}): {city, distanceKm}`, `distanceKm(a, b)`.
- `normalizeSearchText(s)`, `foldLatin(s)`.
- `type Place {latitude, longitude, city|null, countryCode|null, timeZone|null, source:'device'|'list'}`.
- `placeFromCity(city): Place`.
- `placeFromPosition(pos, geocoded?)`: rounds to about 1 km and falls back to the nearest city within 60 km.
- `settingsPatchForPlace(place): {lat, lng, city, countryCode}`: pass straight to the settings update.
- `coarsen(n)`.

**Native (device.ts)**
- `getLocationPermission()` and `requestLocationPermission()`: both return `'granted'|'denied'|'blocked'|'undetermined'`. `blocked` means the user must open system settings.
- `getCoarsePosition({timeoutMs?=15000}): Promise<{latitude, longitude}|null>`.
- `reverseGeocode(pos): Promise<Place>` (never throws).
- `locateDevice({timeoutMs?}): Promise<{status:'ok', place} | {status:'denied'|'blocked'|'unavailable'}>`.

Onboarding usage:
```ts
const r = await locateDevice();
if (r.status === 'ok') {
  update({ ...settingsPatchForPlace(r.place), ...countryDefaults(r.place.countryCode) });
} else {
  // show city search: searchCities(q) -> placeFromCity(city)
}
```

## src/notifications (barrel `src/notifications/index.ts`)
**Pure types**
- `NotificationPrefs` has the same shape as `settings.notifications`.
- `ReminderHabit`: a `HabitRecord` fits as is.
- `PlannerInput {now, language, prefs, location, prayerSettings, habits, todayLogs, excused, hijriOffset, hijri?, salahHabitId?, days?=7, maxPending?=60}`.
- `PlannedNotification {key, kind:'prayer'|'headsUp'|'checkIn'|'habit'|'sunnah'|'ramadan', channel:'prayer'|'reminders'|'nudges', fireAt: ISO, title, body, ref, data: Record<string,string>}`. `data` holds `key`, `kind`, `date`, plus `ref`/`habitId`, for routing a tap.
- `AppSnapshot {settings, habits, logs, excused}`: the stored `Settings`, `HabitRecord[]`, `LogRecord[]` and `ExcusedPeriodRecord[]` fit as is.
- `ScheduledEntry {osId, kind, ref, fireAt}`: identical to the database's `ScheduledNotificationRecord`.

**Pure functions**
- `planNotifications(input): PlannedNotification[]`, sorted by time. Check-ins ("Prayed Asr?") are per prayer: one is planned only for a prayer `prayerLogsOn` shows as not logged today, whatever else is logged. Prayer-anchored habit reminders are exempt from quiet hours; clock-time ones inside quiet hours are dropped (the habit editor shows a note).
- `plannerInputFrom(snapshot, now, {days?, maxPending?, salahHabitId?}?): PlannerInput`.
- `diffSchedule(plan, scheduled, {now, pendingIds?}): {toSchedule, toCancel, keep}`.
- `osIdFor(n)`, `keyFromOsId(id)`, `entryFor(n)`, `fingerprint(s)`.
- `inQuietHours(date, quiet)`, `clockMinutes('HH:MM')`.
- Constants: `MAX_PENDING=60`, `MAX_NON_PRAYER_PER_DAY=6`, `CHECK_IN_LEAD_MIN=20`, `DEFAULT_WINDOW_DAYS=7`.

**Native (adapter)**
- `ensureNotificationChannels(language)`.
- `requestNotificationPermission(language): Promise<'granted'|'denied'|'blocked'|'undetermined'>` (creates the channels first), `getNotificationPermission()`.
- `canScheduleExactAlarms(): Promise<boolean>`, `openExactAlarmSettings(): Promise<boolean>`.
- `configureForegroundNotifications()`.
- `syncNotifications(plan, scheduled, {now?}): Promise<SyncResult {records, scheduled, cancelled, failed}>`. Persist `records`.
- `cancelAllNotifications(): Promise<[]>`: cancels only this app's notifications.
- `CHANNEL_IDS`, `requestFor(n)`.

**Native (background)**
- `defineNotificationRefreshTask(source: NotificationRefreshSource)`: call at module scope.
- `setNotificationRefreshSource(source)`.
- `refreshNotifications({source?, now?}): Promise<SyncResult|null>`: returns null when there is no data or permission isn't granted.
- `registerNotificationRefreshTask(minutes=360): Promise<boolean>`, `unregisterNotificationRefreshTask()`.
- `NOTIFICATION_REFRESH_TASK`.
- `NotificationRefreshSource = { load(): Promise<{snapshot: AppSnapshot; scheduled: ScheduledEntry[]} | null>; save(records: ScheduledEntry[]): Promise<void> }`.

Usage:
```ts
// app/_layout.tsx, at module scope:
configureForegroundNotifications();
defineNotificationRefreshTask({
  load: async () => {
    const repo = await openRepo();
    const s = repo.getSettings();
    if (!s.onboarded) return null;
    return {
      snapshot: { settings: s, habits: repo.listHabits(), logs: repo.listLogs({ from: today, to: today }), excused: repo.listExcused() },
      scheduled: repo.listScheduledNotifications(),
    };
  },
  save: async (records) => (await openRepo()).replaceScheduledNotifications(records),
});

// after onboarding:
await requestNotificationPermission(lang);
await registerNotificationRefreshTask();

// on app open and after every log, undo or settings change:
void refreshNotifications();
```

### Integration notes

Root layout (src/app/_layout.tsx, not mine to edit):
1. At module scope, import from 'src/notifications' and call `configureForegroundNotifications()` and `defineNotificationRefreshTask(source)`. The source's `load` must read from the database itself, because the background task runs without the React tree. Use the db repo: `getSettings`, `listHabits`, today's logs, excused periods, and `listScheduledNotifications()`. `save` should call `replaceScheduledNotifications(records)`. `ScheduledEntry` and the db's `ScheduledNotificationRecord` are the same shape; I checked this with tsc.
2. After onboarding, or when the user turns reminders on: call `requestNotificationPermission(settings.language)`, then `registerNotificationRefreshTask()`.
3. Call `refreshNotifications()` (fire-and-forget) on app open or foreground, and after every log, undo, habit edit, excused-period change or settings change.
4. On "delete everything": call `cancelAllNotifications()` and `unregisterNotificationRefreshTask()`.
5. When the user turns all reminders off: call `cancelAllNotifications()`.

app.json (not mine to edit):
- Add `"android": { "permissions": ["android.permission.SCHEDULE_EXACT_ALARM", "android.permission.POST_NOTIFICATIONS", "android.permission.ACCESS_COARSE_LOCATION"] }`.
- Add the plugins `expo-notifications` (optionally with an `icon` and `color: "#C9A24B"`), `expo-location` (with `locationWhenInUsePermission` text, e.g. "Mizan uses your approximate location to calculate prayer times on your phone. Mizan never sends it anywhere."), and `expo-background-task`.
- `ACCESS_FINE_LOCATION` is not needed: only Low accuracy is requested.

Settings screen:
- Offer an "Allow exact reminders" row when `canScheduleExactAlarms()` is false; it calls `openExactAlarmSettings()`. Android 14+ denies exact alarms by default.

Tapping a notification:
- `notification.request.content.data` holds `key`, `kind`, `date`, and `ref`/`habitId`. Use it to route: `checkIn`/`prayer` to the prayer screen, `habit` to the jar.

Language:
- `ensureNotificationChannels(lang)` runs inside every refresh, so channel names follow the language setting.

README (not mine to edit):
- The "Hermes and Intl Hijri calendars" risk is resolved: calendar and prayer formatting no longer use Intl. `periodLabel` and `formatHijri` take an optional language argument.

Store and selectors:
- Can switch Urdu labels to `periodLabel(key, mode, 'ur')`.
- `fromHijri` now throws `RangeError` for an impossible day (e.g. 30 in a 29-day month). Before, it silently searched; no current callers pass such dates.

Regenerating the table:
- `node scripts/generate-umalqura-table.js` needs a Node build with full ICU (the default build has it).

### Open issues

- Jest pins the timezone to UTC, and setting TZ at runtime has no effect, so the planner tests use London in winter, where local time equals UTC. The planner computes everything in device-local time, but behaviour across a DST change has not been tested.
- The prayer time windows are sanity checks drawn from known sunrise and sunset times, not real masjid timetables. The Phase 0 requirement (within 2 minutes of a local masjid timetable for 5 cities) still needs real timetables added as test data.
- When a user picks a city in a different timezone from the phone, prayer times are shown and notified in the phone's local time. The city's IANA timezone is stored on City and Place in case a screen wants to show city-local times later.
- The urdu text (notification strings, including `prayerTimeMarkerText` for excused days, method, Asr and high-latitude labels, month and country names) was written by me and should be reviewed by a native speaker. None of it is religious text.
- reverseGeocodeAsync uses the operating system's geocoder, which on Android may need the network. When it fails, the code falls back to the nearest listed city within 60 km.
- Background refresh timing is controlled by Android's WorkManager (at most every 6 hours, and it needs battery and network). If the app isn't opened, the next day's check-ins are only planned when the background task runs.


## Theme, i18n, UI kit, motivation (src/theme, src/i18n, src/ui, src/motivation)

### Public API

## src/theme (import from `'../theme'`)

### Provider and hooks
- `ThemeProvider(props: { preference?: 'system'|'light'|'dark' = 'system'; language?: 'en'|'ur' = 'en'; reducedMotion?: boolean = false; haptics?: boolean = true; children })`
  - Pass the user's settings in. The provider adds the phone's colour scheme (`useColorScheme`) and its reduce-motion switch (AccessibilityInfo).
  - Example: `<ThemeProvider preference={s.theme} language={s.language} reducedMotion={s.reducedMotion} haptics={s.haptics}>`
- `useTheme(): Theme`. Outside a provider it returns the light English theme.
- `Theme` fields:
  - `scheme`: `'light'|'dark'`; `isDark`
  - `colors`: `ThemeColors`; `spacing`; `radii`; `motion`
  - `type`: `Record<TextVariant, TextStyleToken>`; `fonts`: `FontFamilies`
  - `language`; `isRTL` (actual layout direction now, from I18nManager); `textDirection`: `'ltr'|'rtl'` (from the language)
  - `reducedMotion` (app setting OR system); `haptics`
- `createTheme({ scheme, language, isRTL?, reducedMotion?, haptics? }): Theme`: pure version of the above.
- `useSystemReducedMotion(): boolean`
- `useAppFonts(): { loaded: boolean; error: Error | null }`: loads Fraunces 400/600, Inter 400/500/600, Amiri 400/700 and Noto Nastaliq Urdu 400/600. Call it in the root layout and keep the splash screen up until `loaded || error`.
- `FONT_SOURCES`: the family-name → font asset map.

### Colours and tokens
- `ThemeColors` keys:
  - Surfaces: `background`, `surface`, `surfaceRaised`, `surfaceSunken`
  - Text: `text`, `textMuted`, `textFaint`, `textOnAccent`
  - Borders: `border`, `borderStrong`
  - Accent: `accent` (#C9A24B lantern gold), `accentText` (gold that's readable as text), `accentSoft`
  - Status: `ember` (#6E1F24), `emberSoft`, `danger`, `dangerSoft`, `success`, `successSoft`
  - Marble tones: `pearl`, `crystal`
  - Artwork: `pattern`, `crescent`, `star`
  - Other: `overlay`, `focus`
  - `category: Record<CategoryKey, { base; soft; text; on }>`. `base` is the marble colour, `soft` the chip wash, `text` passes WCAG AA on the background and on `soft`, `on` is the text colour on `base`.
- `lightColors`, `darkColors`, `colorsFor(scheme)`
- `resolveScheme(pref, system): 'light'|'dark'`
- Colour helpers: `mix(a, b, t)`, `withAlpha(hex, a)`, `contrastRatio(a, b)`, `luminance(hex)`
- `spacing`: { none 0, xxs 2, xs 4, sm 8, md 12, lg 16, xl 24, xxl 32, xxxl 48 }; `GUTTER` = 16
- `radii`: { xs 4, sm 8, md 12, lg 18, xl 24, arch 36, pill 999 }
- `MIN_TOUCH` = 48
- `motion`: { pressScale, spring, durationFast, durationBase, durationSlow }
- `sheetShadow(scheme)`
- Types: `ColorScheme`, `ThemePreference`, `SpacingKey`, `RadiusKey`
- `palette`, `categoryShades`, `shadeColour`, `nextFreeShade`: unchanged from palette.ts, re-exported.

### Fonts
- `FONT`: family-name constants, e.g. `FONT.serifSemiBold = 'Fraunces_600SemiBold'`.
- `fontFamiliesFor(lang): FontFamilies`, with roles heading, headingStrong, body, bodyMedium, bodyStrong, arabic, urdu, numeric, numericStrong. In Urdu, headings and body become Nastaliq; numerals always stay Inter.
- `typographyFor(lang)`: styles for the variants display | title | heading | subheading | body | bodyStrong | callout | label | caption | overline | numeric | arabic | urdu.
- `maxFontScaleFor(variant)`
- Constants: `NASTALIQ_LINE_HEIGHT`, `ARABIC_LINE_HEIGHT`

## src/i18n (import from `'../i18n'`)

### Setup and language switching
- `initI18n(language = 'en'): { language; needsRestart }`
  - Synchronous; safe to call twice. Bundles en and ur resources, sets up react-i18next, and calls `I18nManager.allowRTL/forceRTL` for the next launch.
  - Call it before the first render.
- `changeLanguage(lang): Promise<{ language; needsRestart }>`
  - All text updates immediately.
  - If `needsRestart` is true, show the `common.restart.*` dialog and call `restartApp()` when the user agrees.
- `restartApp(reason?): Promise<boolean>`: `reloadAppAsync` from 'expo', with a `DevSettings` fallback in development. Returns false if it couldn't reload; then ask the user to close and reopen the app.
- `applyLayoutDirection(lang)`, `layoutNeedsRestart(lang)`, `isLayoutRTL()`

### Hooks and plain helpers
- `useLanguage(): 'en'|'ur'`: reactive.
- `currentLanguage()`: not reactive, for code outside React.
- `useTranslation`: re-exported from react-i18next. Example: `const { t } = useTranslation(); t('jar.ramadanChip', { count: 10 })`
- `i18n`: the i18next instance.
- RTL helpers: `isRTLLanguage`, `needsRestartForLanguage(currentIsRTL, lang)`, `normaliseLanguage(code)`, `directional(isRTL, ltr, rtl)`, `LANGUAGES`
- Types: `AppLanguage`, `LanguageChangeResult`

### Pure label helpers (use these for dynamic keys instead of building key strings)
- `presetName(key, lang)`
- `categoryName(key, lang)`, `categoryShortName(key, lang)`
- `marbleKindName(kind, lang)`
- `habitDisplayName({ name, presetKey }, lang)`: a preset the user hasn't renamed shows in the UI language; a renamed or custom habit shows exactly what the user wrote.
- `unitLabel(unit, count, lang)`: e.g. "8 glasses" / "2 صفحات".
- `weekdayName(0–6, lang, 'short'|'long')`
- `prayerLabel(name, lang, { friday })`
- `pluralCategory(n)`
- `RESOURCES`, `en`, `ur`, `TranslationShape`

### Translation key groups (all keys are type-checked; plural keys take `{ count }`)
- `common.*`: save, cancel, done, delete, remove, undo, back, next, skip, close, edit, confirm, continue, add, on, off, yes, no, notNow, today, yesterday, tomorrow, loading, retry, somethingWrong, share, reportIssue, optional, privateOnPhone, minutes(count), minutesShort, days(count), increase, decrease, selected, `restart.{title, body, action, later}`
- `categories.<key>.{name, short, description}`
- `presets.<presetKey>` (every PRESETS key)
- `units.{prayers, pages, glasses, words, minutes, times}` (count)
- `marbles.<kind>.{name, description}`
- `prayers.{fajr, sunrise, dhuhr, jumuah, asr, maghrib, isha}`
- `weekdays.{short, long}.'0'..'6'`
- `chip.*`: the HabitChip labels.
- `jar.*`: title, dates{hijri, gregorian}, nextPrayer{prayer, time}, nextPrayerAt, ramadanChip(count), ramadanExpected, ramadanToday, ramadanDay{day}, confirmRamadanTitle/Body/Yes/No, emptyJar, noHabitsTitle/Body, addHabit, makeTawbah, jarA11y{label, percent, count}, hazeA11y, shelf, prayerTimes, dailyCard, settings, excusedBanner, overCap, sealedTitle{label}, sealedBody, openReview, marbleSheetTitle{kind}, marbleFrom{habit, date}, tawbahOnMarble
- `habitEditor.*`: titleNew/Edit, name, namePlaceholder, nameRequired, category, kind, kindGood/Bad (+Hint), niyyah (+Placeholder, Hint), schedule, scheduleDaily/Weekdays/Sunnah, sunnahMonThu, sunnahWhiteDays, chooseDays, target, targetToggle, targetHint, unit, unitPlaceholder, reminders, remindersHint, noReminders, addReminder, reminderClock, reminderPrayer, reminderAt{time}, reminderAtPrayer{prayer}, reminderAfter/Before{minutes, prayer}, reminderOffset, removeReminder, excuseGroup (+Hint), colour, archive, archiveTitle/Body, unarchive, saved, presetNote
- `tawbah.*`: title, intro, stepsHeading, `steps.{stop, regret, resolve, restore}.{title, body}`, duaHeading, duaUnavailable, reference{source, reference}, grading{grading}, showTranslation, hideTranslation, confirm, confirmHint, done, noLimit, private
- `shelf.*`: title "Sent ahead", subtitle, emptyTitle/Body, year, yearHijri, currentJar, jarA11y{label}, emptyNiche
- `review.*`: title{label}, subtitle, mirrorNote, byCategory, byKind, bestHabit, bestHabitDetail{met, expected}, noBestHabit, resisted(count), tawbah(count), fill{percent}, consistency, muhasabahHeading, muhasabahIntro ("A few quiet questions to sit with."; answers are not stored), `prompts.{helped, hardest, carry}`, sealedOn{date}, stillOpen
- `prayer.*`: title, today, method{method}, asrMethod{asr}, logged, notLogged, now, next, upcoming, markPrayed/unmarkPrayed{prayer}, settingsLink, noLocationTitle/Body, setLocation, adjusted{minutes}, location{place}, differenceNote
- `dailyCard.*`: title, ayah, hadith, dua, reference, grading, reviewedBy{name}, share, reportIssue, unavailable, translation
- `onboarding.*`:
  - stepOf{current, total}
  - welcome.{title, body, name, namePlaceholder, language, mirrorNote}
  - location.{title, body, useMyLocation, locating, orCity, cityPlaceholder, noResults, denied, selected{place}, method, methodHint, asr, asrHint}
  - calendar.{title, body, gregorian, gregorianHint, hijri, hijriHint, offset, offsetHint{date}}
  - habits.{title, body, selected(count), overCap, leaveSection, buildSection, ramadanSection, finish, firstMarble}
  - battery.{title, body, openSettings}
  - notificationsPermission.{title, body, allow}
- `settings.*`:
  - title; `sections.{profile, appearance, calendar, prayer, notifications, sunnah, feedback, excused, privacy, backup, data, about}`
  - name, language, languageEnglish, languageUrdu
  - theme, themeSystem/Light/Dark
  - monthMode, monthGregorian/Hijri, monthModeHint
  - hijriOffset, hijriOffsetValue(count), hijriOffsetHint{date}
  - location, locationNotSet, calcMethod, asrMethod, highLatRule, highLatHint, adjustments, adjustmentsHint, adjustmentValue{sign, minutes}
  - prayerReminders, headsUp, headsUpOff, checkIns, habitReminders, habitRemindersHint, ramadanCountdown, quietHours, quietHoursHint, quietStart, quietEnd
  - `sunnah.{monThu, whiteDays, friday, lastTenNights, dhulHijjah, ashura, shawwal}`
  - sounds, haptics, reducedMotion, reducedMotionHint, moonMarbles
  - `excused.{title, description, start, end, activeSince{date}, scope, scopeAll, scopeSalahFasting, scopeSalahFastingHint, reason, reasonPlaceholder, reasonPrivate, history, none, range{start, end}, ongoing, deletePeriod}`
  - `appLock.{title, hint, biometric, biometricUnavailable, setPin, changePin, enterPin, newPin, confirmPin, pinMismatch, pinWrong, lockedTitle, unlock, usePin, biometricPrompt, forgotPin}`
  - `backup.{title, hint, export, import, passphrase, passphraseConfirm, passphraseHint, passphraseTooShort, passphraseMismatch, exporting, exported, importing, imported, wrongPassphrase, invalidFile, replaceWarning, lastExport{date}}`
  - `deleteAll.{title, hint, confirmTitle, confirmBody, confirmTypeLabel, confirmWord, action, done}`
  - privacyNote, privacyPolicy, version{version}, contentSources
- `timePicker.{hours, minutes, a11y}`

## src/ui (import from `'../ui'`). All components read `useTheme()` and `useTranslation()`.

### Layout and text
- `Screen({ children, scroll = true, header?, footer?, padded = true, edges = all four, pattern = true, sky = true, keyboardAvoiding = false, gap?, contentContainerStyle?, refreshControl?, scrollProps?, testID? })`
  - Safe-area frame with the background artwork. `header` and `footer` stay fixed.
  - Use `scroll={false}` for the jar screen.
- `PatternBackground({ pattern?, sky?, opacity = 0.05, tile = 72 })`: absolute-fill background.
- `Text({ variant = 'body', tone = 'default' | 'muted' | 'faint' | 'accent' | 'danger' | 'success' | 'onAccent' | 'inverse', color?, align?: 'start'|'center'|'end', ...TextProps })`
  - Use `variant="arabic"` for Amiri content-pack text and `variant="urdu"` for Nastaliq content text.
  - Example: `<Text variant="heading">{t('shelf.title')}</Text>`
- `toneColor(theme, tone)`

### Buttons and surfaces
- `Button({ label, onPress?, variant = 'primary' | 'secondary' | 'ghost' | 'danger', size = 'sm' | 'md' | 'lg', icon?, iconEnd?, loading?, disabled?, fullWidth?, accessibilityLabel?, accessibilityHint?, style?, reducedMotion?, testID? })`
- `Card({ children, tone = 'surface' | 'raised' | 'sunken' | 'accent', padding: SpacingKey = 'lg', onPress?, onLongPress?, accessibilityLabel?, accessibilityHint?, style?, testID? })`
- `Chip({ label, selected?, onPress?, onLongPress?, icon?, category?, disabled?, accessibilityLabel?, accessibilityHint?, style?, testID? })`: selectable pill (preset picker, weekdays).

### HabitChip
`HabitChip(props)`:
- Identity: `name` (already display-translated), `categoryKey`, `shade?`, `kind: 'good'|'bad'`
- Today's state: `units`, `target`, `marblePerUnit?`, `done`, `intended?`, `excused?`, `scheduled? = true`, `resisted?`, `slipped?`, `streak?` (shown from 3 days), `tawbahPending?`
- Handlers: `onPress?` (good habits), `onResisted?`, `onSlipped?`, `onLongPress?` (undo), `onMakeTawbah?`
- Other: `disabled?`, `reducedMotion?`, `style?`, `testID?`. In tests, the bad-habit buttons have test IDs `${testID}-resisted` and `${testID}-slipped`.

The look is chosen automatically: bad → two buttons; `marblePerUnit` with target 5 → 5 salah pips; target > 1 → progress ring; otherwise a check circle.

Example with the store's chip:
```
<HabitChip
  name={habitDisplayName(c.habit, lang)}
  categoryKey={c.habit.categoryKey}
  shade={c.habit.shade}
  kind={c.habit.kind}
  units={c.units}
  target={c.target}
  marblePerUnit={c.habit.marblePerUnit}
  done={c.met}
  intended={c.intended}
  excused={c.excused}
  scheduled={c.scheduled}
  resisted={c.resisted}
  slipped={c.slipped}
  streak={c.streak}
  tawbahPending={c.unrepentedSlipLogIds.length > 0}
  onPress={...}
  onResisted={...}
  onSlipped={...}
  onLongPress={c.canUndo ? undo : undefined}
  onMakeTawbah={...}
/>
```

### Other components
- `ProgressRing({ progress, size = 30, strokeWidth = 3, color?, trackColor?, children? })`
- `Sheet({ visible, onClose, title?, subtitle?, children, footer?, scroll = true, dismissable = true, maxHeightRatio = 0.9, reducedMotion?, testID? })`: bottom-sheet modal with an arched top; fades instead of sliding under reduced motion.
- `ListItem({ title, subtitle?, value?, icon?, leading?, trailing?, chevron?, onPress?, onLongPress?, destructive?, disabled?, accessibilityLabel?, accessibilityHint?, style?, testID? })` and `ListSection({ title?, footer?, children, style? })`: settings rows.
- `Toggle({ value, onValueChange, label?, hint?, disabled?, accessibilityLabel?, style?, testID? })`: without a label it works as a ListItem trailing control.
- `SegmentedControl<T extends string>({ segments: { value, label, accessibilityLabel? }[], value, onChange, accessibilityLabel?, disabled?, style?, testID? })`
- `Stepper({ value, onChange, min?, max?, step = 1, format?, accessibilityLabel?, disabled?, compact?, style?, testID? })`
  - Screen readers treat it as an adjustable control.
  - In tests, the buttons are `${testID}-inc` and `${testID}-dec` and need `{ includeHiddenElements: true }`.
- `TextField({ label?, hint?, error?, containerStyle?, ref?, ...TextInputProps })`: React 19 ref-as-prop.
- `TimePicker({ value: 'HH:MM', onChange, minuteStep = 5, label?, disabled?, style?, testID? })`: hour and minute steppers that wrap round midnight.
- `Header({ title?, subtitle?, subtitlePosition = 'below', onBack?, actions?: { icon, accessibilityLabel, onPress, testID? }[], trailing?, size = 'large' | 'compact', style? })`
- `IconButton({ icon, accessibilityLabel, onPress, color?, size?, disabled?, testID? })`
- `EmptyState({ title, body?, icon?, art?, actionLabel?, onAction?, style? })`
- `Divider({ inset?, spacing?, vertical?, style? })`
- `Badge({ label, tone = 'neutral' | 'accent' | 'success' | 'ember' | 'danger', category?, icon?, solid?, accessibilityLabel?, style? })`
- `Icon({ name: IconName, size = 22, color?, strokeWidth?, accessibilityLabel? })`
  - Names: back, forward, chevron, chevronDown, close, plus, minus, check, settings, shelf, moon, clock, lock, trash, share, info, edit, calendar, bell, location, backup, restore, sun, sparkle, drop, undo, more, star, and `category:<CategoryKey>`.
  - back, forward, chevron and undo mirror in RTL.
- `PressableScale({ children, style?, contentStyle?, pressedScale = 0.96, reducedMotion?, ...PressableProps })`

### Pure helpers
- Feedback: `tapHaptic(enabled)`, `impactHaptic(enabled)`, `useReducedMotionPref(override?)`
- Controls: `ringDash`, `clamp`, `stepValue`, `parseClock`, `formatClock`, `shiftClock`, `snapClock`, `setClockPart`, `textAlignFor`, `pips`, `chipVariant`
- Geometry: `eightPointStarPath`, `girihTilePath`, `patternPath`, `crescentPath`, `starField`, `seededRandom`

## src/motivation (import from `'../motivation'`). Pure.
Every builder returns `MotivationLine { kind: 'jar'|'streak'|'mercy'|'milestone'|'season'; key: string; text: string }`. Every input includes `{ language: 'en'|'ur'; date: LocalDate }`, and the date seeds which variant is picked.

- `jarLine({ language, date, fill, dayOfPeriod, daysInPeriod, marbleCount })`: e.g. "Half full and it's only the 12th." Ahead of pace it celebrates; behind pace it encourages and never scolds.
- `streakLine({ language, date, habitName, kind, streak })`: e.g. "Seven days of morning adhkar. Here's your gold marble." A bad habit is phrased as "free of / holding firm against".
- `mercyLine({ language, date, event: 'resisted'|'slipped'|'tawbah', resistedInARow?, haze })`: e.g. "Three resisted in a row. The glass is clearing."
- `resistedRun(logs)`: consecutive non-undone resisted logs back to the latest slip; feeds `resistedInARow`.
- `crossedMilestone(prevFill, fill): 0.25|0.5|1|null` and `milestoneLine({ language, date, previousFill, fill }) | null`
- `seasonLine({ language, date, hijri: {year, month, day}, ramadan: {daysUntil, inRamadan, dayOfRamadan}, countdownFrom = 30 }) | null`
  - Pass `toHijri(today, offset)` and `ramadanCountdown(today, offset)` from src/calendar/hijri.
  - Priority: in Ramadan → Eid al-Fitr → Eid al-Adha → Arafah → Ashura → 9 Muharram → Dhul Hijjah first ten → Ramadan tomorrow → Ramadan countdown → white days → Friday → Shawwal.
- `openingLine({ ...jarLine input, season?: { hijri, ramadan } })`: the single line to show when the app opens (the season line on a special day, otherwise the jar line).
- `firstLine(...lines)`: the first non-null line; lets a screen apply its own priority and still show only one.
- `dayOfPeriod(periodDays, today)`
- Lower-level: `fillPhrase`, `numberWord`, `ordinal`, `streakSpan`, `softenName`, `hashString`, `pickSeeded`, `COPY`, `FILL_PHRASES`

### Integration notes

The root layout (src/app/_layout.tsx, owned by whoever does integration) must:
1. Call `initI18n(settings.language)` once, before the first render. It is synchronous, so it can run at module level with the default language and be called again once settings load.
2. Call `useAppFonts()` and keep the splash screen up (expo-splash-screen `preventAutoHideAsync`/`hideAsync`) until `loaded || error`.
3. Wrap the tree as `<GestureHandlerRootView style={{flex:1}}><SafeAreaProvider><ThemeProvider preference={settings.theme} language={settings.language} reducedMotion={settings.reducedMotion} haptics={settings.haptics}>…<Stack screenOptions={{ headerShown:false }} /></ThemeProvider></SafeAreaProvider></GestureHandlerRootView>`. Expo Router may already provide a SafeAreaProvider; adding one is harmless. Set the Stack's `contentStyle` backgroundColor to `useTheme().colors.background` to avoid white flashes.
4. Choosing Urdu in onboarding, or switching language in settings: call `changeLanguage(lang)`. If it returns `needsRestart`, show `t('common.restart.title'/'body'/'action'/'later')` and call `restartApp()` if the user agrees; if that resolves false, tell them to reopen the app. Also call `initI18n(savedLanguage)` on every launch, so the layout direction stays in step after a restore or delete-all.
5. Use the status bar style `theme.isDark ? 'light' : 'dark'` (expo-status-bar).

No app.json change is required for RTL: `I18nManager.forceRTL` handles it, and expo-localization's `supportsRTL` is optional. No new packages are needed. There is nothing to add to the Jest config: tests that render UI components mock react-native-reanimated inline (see src/ui/__tests__/components.test.tsx), because Reanimated 4's own mock fails under jest-expo here.

Two cross-folder points:
- src/ui/Icon.tsx imports `CATEGORY_GLYPHS` from src/jar/glyphs.ts (read only). If that export is renamed, update Icon.tsx.
- src/i18n/types.ts type-checks every `t()` key against the English file across the whole app. Screens must use real keys. For preset, category, marble, unit, weekday and prayer names they should call the label helpers rather than build key strings.

### Open issues

- The Urdu copy is my own Urdu and should be read by a native speaker before release, especially the tawbah step explanations and the motivation lines.
- Nothing has been run on a device yet. These need checking there: Noto Nastaliq Urdu clipping inside inputs, chips and SegmentedControl; Android text alignment in RTL (textAlignFor assumes React Native swaps left/right by itself in an RTL layout); and react-native-svg drawing the background lattice smoothly on low-end phones (one path, memoised per window size).
- On a font load error, text falls back to the system font, which is an acceptable degradation. Without the Nastaliq font, Urdu looks noticeably different.
- Every UI component reads `t()`, so screens need `initI18n` to have run first. Isolated tests should call `initI18n('en')` in `beforeAll`.
- Season lines rely on the caller passing a Hijri date with the user's offset applied. The Eid, Arafah and Ashura lines say what the calendar calculates, not a confirmed moon sighting. Ramadan lines say 'expected' until the user confirms the first day.


## Security (src/security)

### Public API

Import from `src/security` (the barrel). Pure pieces that are safe in Jest without native mocks: `lockController.ts`, `lockPolicy.ts`, `pin.ts`, `backupCrypto.ts`, `externalScreen.ts`.

**App lock**
- `<LockGate onDeleteEverything={deleteAppData}>…</LockGate>`: locks on a cold start and when the app returns after the chosen timeout; a plain cover hides content in the app switcher. Children stay mounted under an opaque overlay, so navigation state survives a lock. Needs `useSafeAreaInsets`, `useTheme` and i18n, so it sits inside those providers (the root layout does this). Pass `deleteAppData` from `src/features/settings/wipeAll`, not `deleteAllData`: the gate wipes the security keys itself after calling it.
- `isLockEnabled()`, `setPin(pin)`, `clearPin()`, `verifyPin(pin, now?)` → `{ ok: true } | { ok: false, reason: 'wrong' | 'locked_out' | 'not_set', retryInMs, … }`, `pinRetryInMs(now?)`, `resetPinAttempts()`, `getLockSettings()`, `updateLockSettings(patch)` (`{ timeoutMs, biometrics }`).
- The source of truth for the lock is secure storage (PIN hash and lock settings). `settings.appLockEnabled` / `appLockBiometric` are display-only mirrors kept in step by the lock page and by backup restore.
- `LOCK_TIMEOUT_OPTIONS_MS`, `DEFAULT_LOCK_TIMEOUT_MS`, `SUSPENDED_GRACE_MS` (10 min), `FREE_ATTEMPTS`, `shouldLockOnReturn`, `lockoutMsAfter`, `PIN_MIN_LENGTH`, `PIN_MAX_LENGTH`, `isValidPin`.
- `getBiometricStatus()`, `authenticateWithBiometrics({ promptMessage, cancelLabel? })`.
- Lock state machine: `lockReducer`, `INITIAL_LOCK_STATE`, `onLockConfigChange(fn)`, `notifyLockConfigChanged()`.
- `useAppUncovered(): boolean` (`src/security/uncovered.ts`, context provided by `LockGate` around its children): false while the gate is checking, locked or showing its privacy cover; true outside a gate. `useScreenVisible()` in `src/features/home/visibility.ts` is `focused && foreground && uncovered`, so the month-end seal never plays behind the lock screen.

**Leaving the app on purpose** (so coming back doesn't lock early)
- `withAppSuspended(fn)` / `beginAppSuspension()`: for flows whose promise lasts until the user returns (expo-sharing, the document picker).
- `leavingForExternalScreen()` / `openExternal(fn)` (`src/security/externalScreen.ts`): for `Linking.openURL`, `Linking.openSettings` and React Native `Share.share`, whose promises resolve before the user returns. The suspension is held until the app actually goes to the background. Used by the daily card's share, every "Report an issue" link and every "Open phone settings" button.

**Encrypted backup**
- `exportBackupFile(data, passphrase, options?)`, options `{ dialogTitle, onProgress, now, deps, scrypt }`: JSON → scrypt (N=2^15) → AES-256-GCM → `.mizan` file → share sheet.
- `pickBackupFile()` → `{ uri, name, size } | null`; `readBackupFile(file, passphrase, options?)` → the decrypted JSON. Throws `BackupCryptoError` with `code` `unreadable`, `not_a_backup`, `unsupported_version`, `damaged`, `wrong_passphrase_or_damaged` or `share_unavailable`.
- `encryptBackup`, `decryptBackup`, `parseEnvelope`, `passphraseIssue`, `MIN_PASSPHRASE_LENGTH` (8), `BACKUP_SCRYPT`, `clearBackupExports()`, `backupFileName()`, `setBackupFileIO()` (tests), `BACKUP_FILE_EXTENSION`, `MAX_BACKUP_FILE_BYTES`.
- Crypto runs on `@noble/hashes` scrypt and `@noble/ciphers` AES-GCM; `setDefaultCryptoDeps()` swaps in Node's crypto for tests. `src/security/__tests__/nobleBackend.test.ts` checks the two backends agree byte for byte (Jest transforms `@noble` via `transformIgnorePatterns` in package.json).

**Wipe**
- `deleteEverything()`: every secure-store key the module owns plus exported backup files in the cache. The full "delete everything" is `deleteAllData()` in `src/features/settings/wipeAll.ts`: cancel notifications, unregister the background task, `store.deleteEverything()` (database, settings), reset the language, then this.

### Integration notes
- `app.json` has the `expo-local-authentication` plugin with a `faceIDPermission` string. `expo-document-picker` and `expo-sharing` need no further config. All three are native modules: a development build is required.


## App shell and integration (src/app/_layout.tsx, src/boot, index.ts)

- **Entry (`index.ts`, package.json `main`)**: calls `setupNotifications()` (`src/boot/notifications.ts`) before handing over to `expo-router/entry`, so a headless background run (no UI) finds the TaskManager task and its data source.
- **Root layout** (module scope): `SplashScreen.preventAutoHideAsync()`, `initMizanStore()` in try/catch (a plain error screen shows if the database can't be opened, for example a newer schema), `initI18n(settings.language)`, `setupNotifications()` (idempotent).
- **Providers**: `GestureHandlerRootView` → `SafeAreaProvider` → `ThemeProvider` (theme, language, reducedMotion, haptics from settings) → `LockGate` → `Stack`. The splash screen hides once `useAppFonts()` is loaded or failed. The status bar follows the theme. If `settings.language` changes underneath the screens (backup restore, delete everything), i18n is moved to it.
- **Routing gate**: every route except `onboarding/*` sits in `<Stack.Protected guard={settings.onboarded} redirectTo="/onboarding">`. Onboarding is never guarded, so its last step can show the new jar after `completeOnboarding()` and then `router.replace('/(tabs)')` itself. Delete everything flips `onboarded` to false, which removes the protected screens from history and lands on onboarding.
- **Screen options**: tabs, `habits`, `review/[periodKey]` and `settings/*` are card pushes; `habit/new`, `habit/[id]`, `tawbah/[logId]` and `daily` are full-height modals; `onboarding` has `gestureEnabled: false`. Every screen draws its own header (`headerShown: false`).
- **Tabs** (`src/app/(tabs)/_layout.tsx`, `Tabs` from `expo-router/js-tabs`): Jar (`index`, `t('jar.title')`, icon `jar`), Prayer (`t('prayer.title')`, `moon`), Shelf (`t('shelf.title')` "Sent ahead", `shelf`), Settings (`t('settings.title')`, `settings`). Themed colours; the bar mirrors in RTL.
- **Day rollover**: `useAppLifecycle(store)` calls `refreshToday()` on open and on every return to the foreground (first open after midnight rolls the day and seals a finished month); `useToday()` on the jar screen covers midnight while the app stays open.
- **Notifications**:
  - `storeNotificationSource` (`src/boot/notifications.ts`) reads the snapshot from the store (`getMizanStore()` opens the database in a headless run, `refreshToday()` first) and persists OS ids with `getRepository().replaceScheduledNotifications()`.
  - `requestNotificationRefresh()` (`src/notifications/sync.ts`) is the single debounced (1.5 s), never-throwing "re-plan soon". Overlapping refreshes are serialised. The old per-feature helpers (`features/home/reminders`, `features/prayer/reminders`, `features/habits/sync`, `features/settings/sync`) are now re-exports of it.
  - `watchStoreForReminders(store)` re-plans whenever `settings`, `habits`, `logs` or `excused` change, whatever changed them (screens, backup import, onboarding). `refreshNotificationsNow()` runs on open and foreground.
  - `registerNotificationRefreshTask()` runs whenever the app is open and onboarded (idempotent), so a permission granted later from Settings also gets the background refresh.
  - Tapping a notification routes by `data.kind` (`src/boot/notificationRoutes.ts`): `prayer`, `headsUp` and `checkIn` go to `/prayer`; `habit`, `sunnah` and `ramadan` go to the jar.
  - Exact alarms: `SCHEDULE_EXACT_ALARM` is deliberately not declared. `canScheduleExactAlarms()` returns true when the permission cannot be asked for, so the "Allow exact reminders" rows stay hidden; reminders are scheduled best-effort. Declaring the permission later brings the rows back.
- **Settings added at integration**: `ramadanConfirmedYear: number | null` and `ramadanPromptDismissedOn: LocalDate | null` (the jar's "Confirm first day" answers). They live in the settings table, so they are backed up and wiped with everything else; the earlier expo-sqlite/kv-store workaround is gone.
- **Shared helpers**: `src/features/common.ts` holds `CATEGORY_ORDER`, `isFriday`, `nextTickDelay`, `fillTemplate` and `hijriPreview`, which several feature folders had each written; the feature modules re-export them under their old names.
- **Store barrel**: `src/store` now re-exports the data-layer types (`export type * from '../db/types'`), so `ExcusedPeriodRecord`, `Settings`, `SettingsPatch` etc. come from `src/store` as documented above.
- **HabitChip**: optional `longPressLabel` / `longPressHint` props describe the long-press for screen readers when it does something other than undo (the jar uses them for its options sheet).
- **HabitValidationError** now has a `code` (`name_required`, `no_days`, `kind_locked`, `count_min`); the editor shows translated text per code instead of the English `message`.
- **Icons**: `jar`, `chevronUp` and `archive` were added to `src/ui/Icon`.
- **Privacy policy**: `src/app/settings/privacy.tsx` (Settings → Privacy policy). Its copy lives in `src/features/settings/strings.ts` (`privacyPolicy*`). `app.json` sets `android.allowBackup: false`, so Android Auto Backup never copies the database to Google Drive; the only way data leaves the phone is an encrypted backup the user exports.
- **Shelf jar cache**: `src/features/shelf/jarCache.ts` (`shelfJarMarbles`) keeps each shelf jar's marbles and rebuilds one only when its own days' logs, the habits, excused periods, frozen units, Hijri offset, moon setting or judged-up-to day change, so logging today never re-renders sealed jars. `jarFor` passes the store's cached `logIndex(logs)` to `buildJar({ index })`, so rebuilds don't re-index every log.
- **Per-prayer salah**: the prayer tab logs and undoes the tapped prayer (`logPrayer` / `undoPrayer`); the salah chip on the jar and in the onboarding finale logs `prayerToLog`'s pick through `logChipDone` (`src/features/home/salahChip.ts`) and says which prayer it marked. Marble ids are unchanged (`good:<habit>:<date>:<n>`, numbered by unit in log order).
- **Seal ceremony**: `sealReducer` has a `withdrawn` event. JarStage dispatches it with the current `justSealed` list, so a ceremony for a jar that a Hijri offset change reopened or discarded is cancelled.
- **Calendar**: `periodFor(key, …)` throws `RangeError` for a malformed key (it used to loop forever on NaN dates).
- **Build scripts** live in `scripts/`: `generate-umalqura-table.js`, `synthesize-sounds.js` and `content/*.mjs`. The ESLint override for Node globals covers that folder.
