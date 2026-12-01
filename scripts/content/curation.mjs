/**
 * Curated references for the Mizan content pack.
 *
 * This file holds ONLY references, expected keywords and tags. It never holds
 * religious text: every word of Arabic, English and Urdu is fetched by
 * build-pack.mjs from the published sources and checked against these
 * references. `expect` lists words that must appear (case-insensitive) in the
 * fetched English text, as a guard against a mistyped reference: an item whose
 * text does not contain them is left out of the pack.
 *
 * Tags:
 *  - category keys: huquq_allah, huquq_ibad, body, ilm (match the user's habits)
 *  - themes: mercy, tawbah, hope, consistency, niyyah, gratitude, knowledge,
 *    dhikr, dua, patience, ramadan, friday, parents, kinship, speech
 *  - after_slip: safe to show straight after a slip (mercy and hope only,
 *    never a warning)
 *  - tawbah_dua: offered on the tawbah sheet
 *
 * Considered and left out on purpose (do not re-add without review):
 *  - 7:156 and 14:7 mention punishment; the daily card leans on hope.
 *  - 40:60 ends with a warning of hell.
 *  - 2:222 opens on a fiqh question, which reads oddly as a daily card.
 *  - 31:14: the en.pickthall text served by the API reads "concerning his
 *    partners" where the printed translation reads "parents"; left out until a
 *    verified copy is available.
 *  - Muslim 2759: the source has no Abd al-Baqi number for it, so the
 *    reference cannot be checked.
 */

/** @typedef {{ ref: string, expect: string[], tags: string[], type?: 'ayah' | 'dua' }} QuranRef */
/** @typedef {{ collection: 'bukhari' | 'muslim', number: string, expect: string[], tags: string[], type?: 'hadith' | 'dua' }} HadithRef */

/** @type {QuranRef[]} */
export const QURAN = [
  // Mercy, hope and tawbah (the after-slip pool)
  { ref: '39:53', expect: ['mercy'], tags: ['mercy', 'tawbah', 'hope', 'after_slip', 'huquq_allah'] },
  { ref: '11:114', expect: ['good deeds'], tags: ['tawbah', 'hope', 'after_slip', 'huquq_allah'] },
  { ref: '25:70', expect: ['repent'], tags: ['tawbah', 'mercy', 'after_slip'] },
  { ref: '15:49', expect: ['forgiving'], tags: ['mercy', 'hope', 'after_slip'] },
  { ref: '6:54', expect: ['mercy'], tags: ['mercy', 'tawbah', 'after_slip'] },
  { ref: '4:110', expect: ['forgiv'], tags: ['tawbah', 'mercy', 'after_slip'] },
  { ref: '42:25', expect: ['repentance'], tags: ['tawbah', 'mercy', 'after_slip'] },
  { ref: '12:87', expect: ['despair'], tags: ['hope', 'mercy', 'after_slip'] },
  { ref: '3:135', expect: ['forgiv'], tags: ['tawbah', 'after_slip', 'huquq_allah'] },
  { ref: '66:8', expect: ['repentance'], tags: ['tawbah', 'hope'] },
  { ref: '3:133', expect: ['forgiveness'], tags: ['tawbah', 'hope'] },
  { ref: '7:23', expect: ['lord'], tags: ['tawbah', 'dua', 'tawbah_dua', 'after_slip'], type: 'dua' },

  // Sending ahead, consistency and effort
  { ref: '59:18', expect: ['morrow'], tags: ['consistency', 'niyyah', 'huquq_allah'] },
  { ref: '2:110', expect: ['good'], tags: ['consistency', 'huquq_allah'] },
  { ref: '99:7', expect: ['atom'], tags: ['consistency', 'hope'] },
  { ref: '53:39', expect: ['effort'], tags: ['consistency'] },
  { ref: '29:69', expect: ['strive'], tags: ['consistency', 'hope'] },
  { ref: '2:286', expect: ['scope'], tags: ['mercy', 'consistency', 'body'] },
  { ref: '64:16', expect: ['duty'], tags: ['consistency'] },
  { ref: '94:5', expect: ['ease'], tags: ['hope', 'patience'] },
  { ref: '94:6', expect: ['ease'], tags: ['hope', 'patience'] },
  { ref: '2:153', expect: ['steadfast'], tags: ['patience', 'huquq_allah'] },
  { ref: '16:97', expect: ['good life'], tags: ['hope', 'consistency'] },

  // Remembrance, dua and gratitude
  { ref: '2:152', expect: ['remember'], tags: ['dhikr', 'gratitude', 'huquq_allah'] },
  { ref: '13:28', expect: ['remembrance'], tags: ['dhikr', 'huquq_allah'] },
  { ref: '33:41', expect: ['remember'], tags: ['dhikr', 'huquq_allah'] },
  { ref: '2:186', expect: ['nigh'], tags: ['dua', 'hope', 'huquq_allah', 'ramadan'] },
  { ref: '65:3', expect: ['trust'], tags: ['hope', 'huquq_allah'] },
  { ref: '62:9', expect: ['congregation'], tags: ['friday', 'huquq_allah'] },

  // Ramadan
  { ref: '2:183', expect: ['fast'], tags: ['ramadan', 'huquq_allah', 'body'] },
  { ref: '2:185', expect: ['ramadan'], tags: ['ramadan', 'huquq_allah'] },
  { ref: '97:3', expect: ['thousand'], tags: ['ramadan', 'huquq_allah'] },

  // Rights of people
  { ref: '17:23', expect: ['parents'], tags: ['parents', 'huquq_ibad'] },
  { ref: '4:36', expect: ['neighbour'], tags: ['kinship', 'huquq_ibad'] },
  { ref: '49:10', expect: ['brothers'], tags: ['huquq_ibad'] },
  { ref: '49:12', expect: ['backbite'], tags: ['speech', 'huquq_ibad'] },
  { ref: '3:134', expect: ['forgiving'], tags: ['huquq_ibad', 'patience', 'mercy'] },

  // Body as amanah
  { ref: '7:31', expect: ['prodigal'], tags: ['body'] },
  { ref: '2:195', expect: ['ruin'], tags: ['body', 'huquq_ibad'] },

  // Knowledge
  { ref: '20:114', expect: ['knowledge'], tags: ['knowledge', 'dua', 'ilm'] },
  { ref: '39:9', expect: ['know'], tags: ['knowledge', 'ilm'] },
  { ref: '58:11', expect: ['knowledge'], tags: ['knowledge', 'ilm'] },
];

/**
 * Hadith references. Bukhari numbers follow the usual (Fath al-Bari) numbering;
 * Muslim numbers follow Muhammad Fu'ad Abd al-Baqi's numbering, with the
 * narration suffix the source uses (e.g. 131.01 is the first narration of 131).
 * Only Sahih al-Bukhari and Sahih Muslim are used, so every item is sahih.
 * @type {HadithRef[]}
 */
export const HADITH = [
  { collection: 'bukhari', number: '6306', expect: ['forgiveness'], tags: ['tawbah', 'dua', 'tawbah_dua', 'huquq_allah'], type: 'dua' },
  { collection: 'bukhari', number: '6491', expect: ['intend', 'good deed'], tags: ['niyyah', 'hope', 'mercy', 'after_slip', 'huquq_allah'] },
  { collection: 'muslim', number: '131.01', expect: ['good'], tags: ['niyyah', 'hope', 'mercy', 'after_slip'] },
  { collection: 'bukhari', number: '6464', expect: ['regular'], tags: ['consistency', 'huquq_allah'] },
  { collection: 'bukhari', number: '1', expect: ['intention'], tags: ['niyyah'] },
  { collection: 'muslim', number: '2564.03', expect: ['heart'], tags: ['niyyah'] },
  { collection: 'bukhari', number: '39', expect: ['easy'], tags: ['consistency', 'mercy', 'body'] },
  { collection: 'bukhari', number: '6309', expect: ['repentance'], tags: ['tawbah', 'mercy', 'hope', 'after_slip'] },
  { collection: 'bukhari', number: '6307', expect: ['forgiveness'], tags: ['tawbah', 'huquq_allah'] },
  { collection: 'muslim', number: '2702.01', expect: ['forgiveness'], tags: ['tawbah', 'after_slip'] },
  { collection: 'bukhari', number: '1145', expect: ['night'], tags: ['dua', 'hope', 'huquq_allah'] },
  { collection: 'bukhari', number: '6407', expect: ['praises'], tags: ['dhikr', 'huquq_allah'] },
  { collection: 'muslim', number: '2999', expect: ['thanks'], tags: ['gratitude', 'patience'] },
  { collection: 'bukhari', number: '38', expect: ['ramadan'], tags: ['ramadan', 'hope', 'huquq_allah'] },
  { collection: 'bukhari', number: '1901', expect: ['qadr'], tags: ['ramadan', 'hope', 'huquq_allah'] },
  { collection: 'muslim', number: '233.03', expect: ['friday', 'ramadhan'], tags: ['friday', 'ramadan', 'hope', 'huquq_allah'] },
  { collection: 'bukhari', number: '935', expect: ['friday'], tags: ['friday', 'dua', 'huquq_allah'] },
  { collection: 'bukhari', number: '13', expect: ['brother'], tags: ['huquq_ibad'] },
  { collection: 'bukhari', number: '5971', expect: ['mother'], tags: ['parents', 'huquq_ibad'] },
  { collection: 'bukhari', number: '5986', expect: ['kin'], tags: ['kinship', 'huquq_ibad'] },
  { collection: 'bukhari', number: '6018', expect: ['neighbor'], tags: ['speech', 'huquq_ibad'] },
  { collection: 'bukhari', number: '6114', expect: ['anger'], tags: ['speech', 'huquq_ibad', 'body'] },
  { collection: 'muslim', number: '2699.01', expect: ['knowledge'], tags: ['knowledge', 'huquq_ibad', 'ilm'] },
  { collection: 'bukhari', number: '71', expect: ['religion'], tags: ['knowledge', 'ilm'] },
  { collection: 'bukhari', number: '6412', expect: ['health', 'free time'], tags: ['body', 'ilm', 'gratitude'] },
];
