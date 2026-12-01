#!/usr/bin/env node
/**
 * Records a qualified reviewer's decision on content pack items.
 *
 *   node scripts/content/review.mjs approve <id> [<id> ...] --by "Reviewer name"
 *   node scripts/content/review.mjs reject  <id> [<id> ...] --by "Reviewer name"
 *   node scripts/content/review.mjs reset   <id> [<id> ...]
 *   node scripts/content/review.mjs list [pending|approved|rejected]
 *
 * Only the review fields change; the text is never edited here. A decision is
 * tied to the item's textHash, so a later rebuild that changes the text puts
 * the item back to 'pending' automatically.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACK = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'content', 'pack.json');
const [command, ...rest] = process.argv.slice(2);
const byIndex = rest.indexOf('--by');
const reviewer = byIndex >= 0 ? rest[byIndex + 1] : null;
const ids = rest.filter((_, i) => byIndex < 0 || (i !== byIndex && i !== byIndex + 1));

const pack = JSON.parse(readFileSync(PACK, 'utf8'));

if (command === 'list') {
  const want = ids[0];
  for (const it of pack.items) {
    if (!want || it.reviewStatus === want) console.log(`${it.reviewStatus.padEnd(8)} ${it.id.padEnd(16)} ${it.citation}`);
  }
  process.exit(0);
}

const STATUS = { approve: 'approved', reject: 'rejected', reset: 'pending' }[command];
if (!STATUS || ids.length === 0) {
  console.error('Usage: review.mjs approve|reject|reset <id> [...] --by "Name"   or   review.mjs list [status]');
  process.exit(1);
}
if (STATUS !== 'pending' && !reviewer) {
  console.error('A reviewer name is required: --by "Name"');
  process.exit(1);
}

const now = new Date().toISOString();
let changed = 0;
for (const id of ids) {
  const it = pack.items.find((x) => x.id === id);
  if (!it) {
    console.error(`No item with id ${id}`);
    process.exitCode = 1;
    continue;
  }
  it.reviewStatus = STATUS;
  it.reviewedBy = STATUS === 'pending' ? null : reviewer;
  it.reviewedAt = STATUS === 'pending' ? null : now;
  changed++;
}
writeFileSync(PACK, `${JSON.stringify(pack, null, 2)}\n`);
console.log(`Updated ${changed} item(s) to ${STATUS}.`);
