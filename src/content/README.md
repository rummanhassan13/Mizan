# Content pack

The ayat, hadith and duas shown in Mizan: the daily card, mercy content after a
slip, and the dua on the tawbah sheet.

**No religious text in this folder is written by hand or generated.** Every item
is fetched from a published source by `scripts/content/build-pack.mjs`, checked
against its reference, and must be approved by a qualified reviewer before a
production build will show it.

## Files

| File | What it is |
| --- | --- |
| `pack.json` | The generated pack. Do not edit text by hand. |
| `index.ts` | Loader and app API: `dailyItem`, `mercyItem`, `tawbahDua`, `reportIssueLink`, `configureContent` |
| `select.ts` | Pure selection logic (deterministic per date, category matching) |
| `pack.ts` | Validation of a pack (bundled or an over-the-air update) |
| `report.ts` | "Report an issue" link builder (item id and pack version only) |
| `scripts/content/curation.mjs` | The curated list: references, expected keywords and tags. No text. |
| `scripts/content/build-pack.mjs` | Fetches, validates and writes `pack.json` |
| `scripts/content/review.mjs` | Records a reviewer's decision |

## Sources

- **Quran Arabic:** Tanzil Quran Text (Uthmani), via `api.alquran.cloud`
  (edition `quran-uthmani`).
- **Quran English:** Mohammed Marmaduke Pickthall, *The Meaning of the Glorious
  Koran* (1930), edition `en.pickthall`.
- **Quran Urdu:** Fateh Muhammad Jalandhry, edition `ur.jalandhry`.
- **Hadith:** Sahih al-Bukhari and Sahih Muslim from `fawazahmed0/hadith-api`
  (Arabic `ara-*`, English `eng-*`: Muhsin Khan for Bukhari, Abdul Hamid
  Siddiqui for Muslim, Urdu `urd-*`). Bukhari numbers use the usual Fath al-Bari
  numbering; Muslim numbers use Abd al-Baqi's numbering, with the source's
  narration suffix kept in `reference` (e.g. `131.01`) and dropped in
  `citation` (`Sahih Muslim 131`).
- Only Sahih al-Bukhari and Sahih Muslim are used, so every hadith is sahih.
  The build script also refuses any narration whose listed grades are not
  sahih or hasan.

## Licensing (check before release)

Each item carries a `licence` note. In short:

- **Tanzil Arabic text** is CC BY 3.0: it may be copied verbatim with attribution
  to tanzil.net, and the text must not be changed. The about/credits screen must
  credit "Tanzil Quran Text, tanzil.net".
- **Pickthall (1930)**: the translator died in 1936; public domain.
- **Jalandhry**: the translator died in 1960; public domain in Pakistan
  (life + 50). Confirm for every other country the app is released in.
- **Hadith translations**: the hadith-api compilation is released under the
  Unlicense, but the source does not state the copyright status of the Muhsin
  Khan and Siddiqui English translations or the Urdu translations. **Someone must
  confirm permission or public-domain status before release**, or swap the
  translation edition in `build-pack.mjs` and rebuild.

## Review workflow

Every item is built with `reviewStatus: "pending"` and `reviewedBy: null`.

1. A qualified reviewer (someone with recognised training in Quran and hadith)
   reads each item: the Arabic, both translations, the citation and the grading,
   using `sourceUrl` to compare with the source.
2. They record the decision:
   ```bash
   node scripts/content/review.mjs approve quran-39-53 bukhari-6491 --by "Shaykh Name"
   node scripts/content/review.mjs reject muslim-131-01 --by "Shaykh Name"
   node scripts/content/review.mjs list pending
   ```
   This sets `reviewStatus`, `reviewedBy` and `reviewedAt`. Nothing else changes.
3. Each decision is tied to the item's `textHash`. Re-running
   `build-pack.mjs` keeps decisions for unchanged text and puts any item whose
   text changed back to `pending`.

### What the app shows

- `approved` items: always shown.
- `pending` items: shown only when `allowUnreviewed` is true. It defaults to
  `__DEV__`, so development builds show everything and **production builds show
  only approved items**. With nothing approved, `dailyItem`, `mercyItem` and
  `tawbahDua` return `null` and screens must hide the card.
- `rejected` items: never shown.

Do not set `allowUnreviewed: true` in a production build.

### Known source issues for the reviewer

These were found while building the pack. They are left as the source has them,
because pack text is never edited by hand. The reviewer decides each one.

- **`bukhari-6491` (English):** the source text has a scraping artefact: "The
  Prophet (ﷺ) narrating about his Lord I'm and said". Reject the item, swap the
  English edition in `build-pack.mjs` and rebuild, or confirm a corrected source
  before approving it.
- **`bukhari-6491` and `muslim-131-01`:** both no longer carry `after_slip`
  (`curation.mjs`), because they cite reward counts, which the after-slip pool
  avoids (`pack.test.ts`). They still appear on the daily card.

## Rebuilding

```bash
node scripts/content/build-pack.mjs            # writes src/content/pack.json
node scripts/content/build-pack.mjs --cache /tmp/hadith-cache
```

The script needs network access to `api.alquran.cloud` and `cdn.jsdelivr.net`.
Items that fail to fetch, whose reference doesn't match, whose English lacks the
curated keywords, or whose grading isn't sahih/hasan are left out and listed;
nothing is filled in by hand. Items tagged `after_slip` that contain warning
words (hell, fire, punishment, torment) lose that tag automatically, so the
after-slip card always leans on hope.

To add an item, add its reference, keywords and tags to `curation.mjs`, rebuild,
and send it for review.

## Tags

- Category keys (`huquq_allah`, `huquq_ibad`, `body`, `ilm`) match the user's
  habits for the daily card.
- Themes: `mercy`, `tawbah`, `hope`, `consistency`, `niyyah`, `gratitude`,
  `knowledge`, `dhikr`, `dua`, `patience`, `ramadan`, `friday`, `parents`,
  `kinship`, `speech`.
- `after_slip`: the mercy pool shown after a slip. `tawbah_dua`: the tawbah sheet.

## Reporting issues

Every card has a "report an issue" link from `reportIssueLink(item.id)`. It
contains only the item id and pack version. By default it opens a new issue on
the project repository; set `configureContent({ reportEmail })` to use email
instead.
