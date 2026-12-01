# Amal Jar: Islamic Habit Tracker – Full App Plan

Dec 1, 2026 · @Rumman Hassan

## Overview

Amal Jar is a mobile habit tracker where every good deed drops a glass marble into a monthly jar, seen through an akhirah lens: niyyah, tawbah and consistency. It ships Android first, local-first with no account, and aims to launch in Sha'ban, before Ramadan 1448 (expected around 8 Feb 2027, subject to moon sighting).

**Working name:** Amal Jar ("amal" = deeds). Alternatives: Sent Ahead, Barakah Jar, Mizan.

**Who it's for:** Muslims who want steady ibadah and healthy habits without guilt-heavy streak apps.

**Principles**

- **The jar is the app.** One screen carries the whole experience; no charts or dashboards on the home screen.
- **Mercy over guilt.** Slips can be cleared through tawbah, and a missed day is never punished visually.
- **Ikhlas first.** No leaderboards, no public counts, and nothing about sins is ever shareable.
- **Authentic content only.** Every ayah and hadith carries its reference and grading, reviewed by someone qualified.
- **Private by default.** All data stays on the phone unless the user exports or turns on encrypted backup.
- **One tap.** Logging any habit takes one tap; everything else is optional.

## Core mechanics

Every log becomes a marble, and the marble's kind tells the story of the month at a glance.

| Marble | Dropped when | Look |
| --- | --- | --- |
| Good deed | A good habit's daily target is met | Clear glass in the category's shade |
| Intended | User marks "I intended but missed" | Small, translucent version of the category shade |
| Resisted | User beats the urge on a bad habit | Clear crystal with a soft shine |
| Slipped | User gives in to a bad habit | Dark ember red, heavier fall, duller clink |
| Tawbah | User makes tawbah on a slipped marble | The ember marble slowly brightens into a white pearl |
| Gold | 7 days in a row on one habit | Metallic gold, small sparkle on landing |
| Moon | Every scheduled day of the month met on one habit | Large pale marble that settles on top |

**Grounding.** The intended and resisted marbles follow the hadith that an intended good deed is written as one, a done good deed as ten or more, and a bad deed held back from is written as good (Bukhari 6491, Muslim 131). Tawbah follows 11:114 and 25:70. Gold and moon marbles reflect that the most beloved deeds are the consistent ones, even if small (Bukhari 6464).

**Logging rules**

- One tap on a habit chip logs it; long-press undoes it the same day.
- Count habits (8 glasses of water, 2 pages of Quran) show a progress ring and drop one marble when the target is met, so the jar doesn't overflow.
- Bad habits show two buttons: Resisted and Slipped. Both can be logged several times a day.
- Excused days drop nothing and break no streak (see Islamic features).

**Jar capacity.** Marble size is calculated from the number of scheduled habits and days in the month, so full consistency fills the jar exactly by the last day. A new habit added mid-month recalculates size for future marbles only.

**Haze.** Unrepented slipped marbles from the last 7 days add a faint haze to the glass, in five steps. Each tawbah or good week clears it, so jar health shows without any score.

**Tawbah flow.** Tap a red marble or the "Make tawbah" button. A calm sheet walks through stopping, regret, resolving not to return, and restoring others' rights where needed, with a referenced dua such as Sayyid al-Istighfar. Confirming transforms the marble. There is no limit, and no reward beyond the clear marble.

**Month end.** At midnight on the 1st (Gregorian by default, Hijri if chosen), the jar gets a cork and a handwritten-style label like "Rajab 1448", then slides onto the shelf. A fresh empty jar takes its place.

**The shelf: "Sent ahead".** Sealed jars sit in arched wooden niches, twelve per year, echoing 59:18 on what each soul sends ahead for tomorrow. Tapping a jar opens a month review: marbles by category, best habit, resisted and tawbah counts, and three muhasabah prompts.

## Categories and preset habits

Four fixed categories, each with its own marble colour family; every habit inside gets a distinct shade from that family.

| Category | Marble colours | Good habit presets | Bad habit presets |
| --- | --- | --- | --- |
| Huquq Allah (rights of Allah) | Emerald greens | Five daily salah (one chip with 5 pips, one marble per prayer), Quran by pages or minutes, morning and evening adhkar, tahajjud, duha, Sunnah fasts | Delaying salah past its time |
| Huquq al-Ibad (rights of people) | Saffron and apricot | Call or help parents, sadaqah, one act of kindness, keep family ties, help at home | Backbiting, harsh words or swearing, breaking promises |
| Body as amanah | Turquoise and teal | Water, sleep before a set time, walk or exercise, eat in moderation | Smoking, junk food, late nights |
| Ilm (knowledge) | Lapis and indigo | Read an Islamic book, learn one hadith, attend a halaqah, learn Arabic words | Doomscrolling, wasting time on the phone |

Users can add custom habits in any category, rename presets and archive what they don't use. A soft cap of 12 active habits keeps the jar readable and the routine realistic.

Each habit has a name, a niyyah line, a schedule (daily, chosen weekdays, or a Sunnah rule like Mondays and Thursdays), an optional count target, and optional reminders anchored to a clock time or a prayer ("after Fajr").

## Features by phase

The MVP is everything needed for a calm daily routine plus a light Ramadan layer, so it can launch in Sha'ban; widgets and deeper seasonal modes follow after Eid.

**MVP (launch before Ramadan)**

- [ ] Onboarding: name, language (English or Urdu), location or city, prayer calculation method, Asr method, month mode (Gregorian or Hijri), preset picker
- [ ] Habit editor: category, good or bad, niyyah line, schedule, count target, reminders
- [ ] Jar screen with physics, haptics and glass sounds
- [ ] Resisted and Slipped logging, haze, tawbah flow
- [ ] Gold streak marbles, monthly seal, the "Sent ahead" shelf and month review
- [ ] Prayer times with adhan reminders and gentle "did you pray?" check-ins
- [ ] Habit reminders that skip when already done
- [ ] Hijri and Gregorian dates, Hijri offset setting, optional Hijri month jar
- [ ] Ramadan countdown card, plus Ramadan presets (fasting, taraweeh, daily juz)
- [ ] Excused days
- [ ] Daily ayah or hadith card and jar-based motivation lines
- [ ] App lock (PIN or biometric), encrypted backup export and import, delete all

**v1.1 (after Eid al-Fitr)**

- [ ] Android home-screen widget: today's chips and a mini jar
- [ ] Full Ramadan mode: lantern-styled jar, suhoor and iftar times, last ten nights tracker
- [ ] Seasonal modes: first ten days of Dhul Hijjah, Day of Arafah, Ashura, six fasts of Shawwal
- [ ] Jumu'ah checklist and white days (13th to 15th) nudges
- [ ] Moon marbles and jar milestone animations
- [ ] Share card of a sealed jar showing good marbles only

**v2 (growth)**

- [ ] iOS release and iOS widget
- [ ] Optional account with end-to-end encrypted cloud backup and multi-device sync
- [ ] Accountability circles: a small private group sees only whether each member logged a shared habit today
- [ ] Premium jar and shelf themes
- [ ] Optional AI muhasabah summary of the user's own month, never issuing religious rulings

## Islamic features

Prayer times and Hijri dates are calculated on the phone, offline, with settings that respect differences in method, madhab and moon sighting.

**Prayer times**

- Calculated with the adhan-js library from the user's coordinates, cached so they work offline.
- Settings: calculation method (default picked by country, such as Karachi for Pakistan), Asr method (Hanafi or standard), high-latitude rule, and per-prayer minute adjustments to match the local masjid.
- City search as an alternative to device location.

**Hijri calendar**

- Umm al-Qura calculation by default, with a user offset of −2 to +2 days, because local moon sighting (for example in Pakistan) often differs by a day.
- The month jar follows the Gregorian month by default; Hijri is a toggle in settings and onboarding.
- The header always shows both dates.

**Ramadan countdown**

- A card on the home screen counts the days to the expected start of Ramadan, labelled "expected, subject to moon sighting".
- It grows more prominent from 1 Sha'ban, with nudges at 30, 10, 3 and 1 days.
- When Ramadan starts, the user confirms the first day, which corrects the offset for the whole month.

**Sunnah nudges (opt-in per occasion)**

| Occasion | Nudge |
| --- | --- |
| Mondays and Thursdays | Optional fast reminder the evening before |
| 13th to 15th of each Hijri month | White days fast reminder |
| Friday | Surah Al-Kahf, salawat, dua in the last hour before Maghrib |
| Last ten nights of Ramadan | Night prayer and dua reminders |
| 1 to 10 Dhul Hijjah | Dhikr, fasting, Day of Arafah fast |
| 9 and 10 Muharram | Ashura fast |
| Shawwal | Six fasts tracker |

**Excused days**

- A private toggle pauses chosen habits without breaking streaks or dropping marbles. Scopes: all habits, or salah and fasting only.
- Covers menstruation and postnatal bleeding, illness and travel. The reason is optional and never leaves the phone.
- During an excused period for salah, dhikr and dua habits can continue, and reminders for paused habits stop.

**Religious content**

- A bundled content pack of ayat, hadith and duas, each with Arabic, English and Urdu text, source, reference number and grading.
- Hadith limited to sahih and hasan narrations; every item reviewed by a qualified person before release.
- Quran translations must be licensed or public domain; check the terms of each English and Urdu translation before bundling.
- Content updates ship over the air, and an in-app "report an issue" link sits on every card.
- Nothing religious is ever generated by AI.

## Design and theme

The feel is a quiet evening in a masjid courtyard: parchment and night-teal surfaces, gold light, geometric pattern and glass, with nothing loud.

**Palette**

| Role | Name | Hex |
| --- | --- | --- |
| Light background | Parchment | #F6F0E4 |
| Dark background | Night teal | #0E2F36 |
| Text | Ink | #1B2430 |
| Accent and gold marbles | Lantern gold | #C9A24B |
| Huquq Allah | Emerald | #1F7A5A |
| Huquq al-Ibad | Saffron | #E39B3A |
| Body as amanah | Turquoise | #2FA4A9 |
| Ilm | Lapis | #2E4A9E |
| Slipped marbles | Ember | #6E1F24 |

**Pattern and form**

- Eight-point star and girih patterns as a faint background texture at about 5% opacity.
- The jar sits inside a mihrab-shaped arch; the shelf is carved wood with arched niches.
- Dark mode is a night sky with a thin crescent and faint stars; light mode is warm parchment.
- Only geometry, light and glass in the artwork, with no images of people or animals.

**Type**

- English headings in an elegant serif (Fraunces or Cormorant Garamond), UI text in a clean sans (Inter).
- Arabic ayat and duas in Amiri; Urdu in Noto Nastaliq Urdu, with full right-to-left layout.

**Sound and motion**

- Natural sounds only: glass clinks, a soft water drop, a quiet chime. No music, since many users avoid instruments.
- Marbles fall with real physics and a light haptic tap on landing.
- Tawbah: the ember marble glows from within and turns to pearl over about two seconds.
- Month seal: the cork presses in and the label writes itself, then the jar slides to the shelf.

**Accessibility**

- Each category marble carries a small etched symbol, so colour isn't the only signal.
- Reduced-motion setting replaces physics with a gentle fade-in, and text scales with system font size.

## Screens and flows

Nine screens cover the MVP, and the jar screen does most of the work.

| Screen | What it shows |
| --- | --- |
| Jar (home) | Hijri and Gregorian date, next prayer countdown, Ramadan countdown chip, the jar, habit chips grouped by category |
| Habit editor | Name, category, good or bad, niyyah, schedule, target, reminders |
| Tawbah sheet | Steps of tawbah, a referenced dua, confirm button |
| Shelf: "Sent ahead" | Sealed jars in arched niches, by year |
| Month review | Marbles by category, best habit, resisted and tawbah counts, three muhasabah prompts |
| Prayer times | Today's five prayers with logged state, method shown, settings link |
| Daily reminder card | Ayah or hadith of the day with reference and share option |
| Onboarding | Four short steps ending in a jar with the first marble |
| Settings | Language, month mode, Hijri offset, prayer settings, excused days, app lock, backup, delete all |

**Daily logging**

1. Open the app to the jar; chips for today's habits sit below it.
2. Tap a chip; a marble drops with a clink and a haptic tap.
3. For a bad habit, tap Resisted or Slipped on its chip.
4. Long-press a chip to undo today's log.

**Tawbah**

1. Tap a red marble in the jar, or the "Make tawbah" link that appears after a slip.
2. Read the short steps and the dua.
3. Confirm; the marble turns to pearl and the haze lifts a step.

**Month end**

1. On the first open after midnight on the 1st, the old jar is sealed with a short animation.
2. It slides to the shelf and a new empty jar appears.
3. A card invites the user to open the month review.

## Tech stack and architecture

React Native with Expo, a local SQLite database and on-device calculation for prayer times and Hijri dates; no backend is needed until v2.

&#91;embedded content: On-device architecture · cloud optional\]

Screens call three local services; the marble engine writes to SQLite and the widget snapshot, and the only cloud pieces are optional encrypted backup and over-the-air content updates.

| Layer | Choice | Why |
| --- | --- | --- |
| App framework | React Native + Expo (dev builds), TypeScript, Expo Router | One codebase for Android now and iOS later; fast builds and over-the-air updates |
| Jar rendering | @shopify/react-native-skia | GPU-drawn glass, glow and haze effects at 60fps |
| Physics | matter-js, with settled marbles frozen into a cached image | A full month can hold 400+ marbles; only new ones are simulated |
| UI animation | react-native-reanimated, expo-haptics, expo-audio | Springy chips, haptic taps, glass sounds |
| State | Zustand | Small and simple for a local-first app |
| Database | expo-sqlite + Drizzle ORM with migrations | Typed queries, works offline, easy to back up |
| Prayer times | adhan-js | Offline, well-tested, supports all major methods |
| Hijri dates | An Umm al-Qura conversion library plus the user offset | Check maintenance and accuracy before choosing |
| Location | expo-location, plus an offline city list | Coordinates for prayer times without needing GPS every time |
| Notifications | expo-notifications (local), expo-background-task to reschedule | No server needed; a rolling 7-day schedule stays within OS limits |
| Languages | i18next, React Native RTL support, Amiri and Noto Nastaliq Urdu fonts | English and Urdu from day one |
| Security | expo-local-authentication, expo-secure-store | App lock and safe storage of the backup passphrase |
| Widget (v1.1) | react-native-android-widget | Native Android widget from React Native code |
| Builds and updates | EAS Build, Submit and Update | Store builds plus quick content fixes |
| Testing | Jest, React Native Testing Library, Maestro | Unit tests for the marble engine, end-to-end flows |
| Crash reporting | Sentry, with habit names and notes scrubbed | Find crashes without seeing private data |
| v2 backup and sync | Supabase (auth, Postgres, storage) holding only encrypted blobs | The server never sees habits or slips |
| v2 payments | RevenueCat | Handles Play and App Store billing |
| Landing page | Lovable, hosted on Vercel | Quick marketing site and privacy policy |

**How you build it:** Claude Code for the app and the marble engine; Lovable only for the landing page, since the app is native mobile.

**Architecture rules**

- The marble engine is pure TypeScript (logs in, marbles, streaks, haze and seal events out), so it's fully unit-tested without the UI.
- Marbles are derived from logs and can always be rebuilt; settled positions are stored only so the jar looks the same on every open.
- The widget reads a small snapshot the app writes after every log, never the database directly.

## Data model

Eight local SQLite tables; logs are the source of truth and everything else can be rebuilt from them.

| Table | Key fields |
| --- | --- |
| settings | name, language, theme, month\_mode (gregorian or hijri), hijri\_offset, lat, lng, city, calc\_method, asr\_method, high\_lat\_rule, prayer\_adjustments, sounds, haptics, app\_lock |
| categories | id, key, name, colour\_family, sort |
| habits | id, category\_id, name, niyyah, kind (good or bad), schedule (JSON), target\_count, unit, reminders (JSON, clock time or prayer anchor), shade, is\_preset, archived\_at, sort |
| logs | id, habit\_id, local\_date, hijri\_date, type (done, intended, resisted, slipped), count, created\_at, undone\_at |
| marbles | id, log\_id, jar\_id, kind, colour, size, x, y, created\_at, repented\_at |
| jars | id, period\_type, period\_key (2026-12 or 1448-07), label, sealed\_at, summary (JSON) |
| excused\_periods | id, start\_date, end\_date, scope (all or salah\_fasting), reason (optional) |
| content\_items | id, type (ayah, hadith, dua), arabic, english, urdu, source, reference, grading, tags, reviewed\_by |

**Rules**

- Dates are stored as the user's local date, with the Hijri date computed at log time using the offset then in force.
- Undo sets undone\_at rather than deleting, so the month review stays accurate.
- A schedule notification table tracks the OS IDs of pending reminders so they can be cancelled and rebuilt cleanly.
- Backup export is the full database as JSON, encrypted with a user passphrase (AES-GCM) before it leaves the app.

## Notifications and motivation

Reminders are local, discreet and capped, and motivation comes from the user's own jar and authentic sources, always leaning on hope over fear.

**Reminders**

- Prayer: at each adhan time, with an optional heads-up before; a gentle "Prayed Asr?" check-in shortly before the next prayer if it isn't logged.
- Habits: at a set clock time or anchored to a prayer ("after Isha"), skipped automatically when already done.
- A cap of 6 non-prayer reminders a day, plus quiet hours.
- Bad-habit names never appear on the lock screen.
- Scheduling runs as a rolling 7-day window, refreshed on app open and by a background task, because iOS allows only 64 pending local notifications and Android may delay inexact alarms.

**Motivation**

| Type | Example | Trigger |
| --- | --- | --- |
| Jar line | "Half full and it's only the 12th." | Opening the app |
| Streak line | "Seven days of morning adhkar. Here's your gold marble." | Gold marble earned |
| Mercy line | "Three resisted in a row. The glass is clearing." | After resisted or tawbah |
| Daily card | An ayah or hadith with reference, matched to the user's categories | Once a day |
| Milestone | A short wobble and line at a quarter, half and full jar | Jar fill level |
| Season | "10 days until Ramadan (expected)." | Countdown dates, Fridays, white days |

**Tone rules**

- After a slip, show mercy-focused content (such as 39:53 on not despairing of Allah's mercy), never warnings of punishment.
- No hasanat numbers or claims that a deed was accepted.
- Short, warm, specific; never more than one line.

## Privacy and religious sensitivity

The app holds a record of someone's worship and their slips, so privacy and adab are product features, not settings.

**Privacy**

- All data lives on the phone; there is no account in the MVP and no ads, ever.
- Optional app lock with PIN or biometrics.
- Slipped marbles, tawbah history and excused reasons never leave the device and never appear on share cards.
- Backups are encrypted with the user's passphrase before export; v2 cloud sync stores only encrypted blobs.
- No analytics on habit content; crash reports are scrubbed of names and notes.
- One-tap "delete everything" in settings, plus a plain-language privacy policy.

**Religious sensitivity**

- A short note in onboarding and the month review: the jar is a mirror for muhasabah, not a measure of what Allah accepts.
- No leaderboards or public counts, to protect ikhlas and avoid riya; sins stay concealed.
- Respect differences: Asr method, calculation method and Hijri offset are always the user's choice, and the method used is shown.
- No fatwas or rulings anywhere; questions of fiqh point the user to a scholar.
- Content review by a qualified person before launch and before each content update.
- No music and no images of living beings in the default theme.

## Monetisation

Every worship feature stays free forever; money comes from optional cosmetics and convenience, starting in v2.

| Tier | Includes | Price idea |
| --- | --- | --- |
| Free | Jar, all habits and categories, tawbah, prayer times, reminders, Ramadan and seasonal modes, widget, local backup | Free |
| Amal+ | Extra jar and shelf themes, encrypted cloud sync across devices, accountability circles, extended month review | Small yearly subscription or one-time lifetime unlock, with regional pricing |

- No ads, so there's no risk of haram or interest-based ads appearing beside worship.
- Optional "support the app" tip, with a clear statement if part of it goes to sadaqah.
- Use RevenueCat for billing and regional price tiers (for example PKR pricing in Pakistan).
- As a portfolio piece, the free version alone is enough at launch.

## Roadmap, testing and risks

About nine weeks from today to a Play Store launch on 1 Feb 2027, one week before the expected start of Ramadan; widgets and seasonal modes follow after Eid.

&#91;embedded content: Roadmap · 3 phases to launch, then v1.1 and v2\]

Dates are targets; the launch date is the one to protect, since Ramadan is the natural moment for people to start a new routine.

**Phase gates**

- **Phase 0, spike (1 week):** physics prototype holds 60fps with 450 marbles on a mid-range Android phone, and prayer times match a local masjid timetable within 2 minutes for 5 test cities. Exit: both pass.
- **Phase 1, MVP (5 weeks):** every MVP feature built, Urdu and English complete, content pack reviewed. Exit: the user runs it daily for a week with no data loss.
- **Phase 2, closed testing (3 weeks):** Google Play requires new personal developer accounts to run a closed test with at least 12 testers for 14 days before production (check the current rule). Recruit testers from your masjid, family and WhatsApp groups now. Exit: no crash-level bugs and reminders arrive on Samsung, Xiaomi and Pixel phones.

**Testing**

- Unit tests for the marble engine: streaks, gold and moon rules, haze, month seal on both Gregorian and Hijri boundaries, timezone changes, excused periods and undo.
- Prayer time tests against known timetables for Karachi, Lahore, London, Toronto and Dubai.
- Maestro end-to-end flows: onboarding, daily logging, tawbah, month end, backup and restore.
- Manual checks: right-to-left Urdu layout, dark mode, reduced motion, low-end phone performance.

**Risks**

| Risk | Mitigation |
| --- | --- |
| Physics stutters on cheap phones | Freeze settled marbles into a cached image; cap active bodies; reduced-motion fallback |
| Reminders arrive late or not at all | Rolling schedule, battery-optimisation guidance during onboarding, test on Xiaomi and Samsung |
| Prayer or Hijri dates disputed | Method, Asr and offset settings, with the method shown on screen |
| Errors in religious content | References and grading on every item, qualified review, report button, fixes over the air |
| Users feel judged by red marbles | Tawbah, haze that clears, mercy-first wording, no counts on share cards |
| Scope creep delays the Ramadan launch | MVP list frozen after Phase 0; anything new goes to v1.1 |
| Closed testing takes longer than planned | Start recruiting testers during Phase 1 |
