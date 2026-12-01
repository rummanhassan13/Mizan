import { MIN_PASSPHRASE_LENGTH } from '../../security/backupCrypto';

/**
 * A rough, friendly strength hint for backup passphrases. It is a nudge, not a
 * gate: anything of at least 8 characters is accepted.
 */

export type PassphraseLevel = 'too_short' | 'weak' | 'fair' | 'strong';

export interface PassphraseStrength {
  level: PassphraseLevel;
  /** 0 (too short) … 3 (strong), for a small meter. */
  score: 0 | 1 | 2 | 3;
  /** Approximate entropy in bits (for tests and tuning). */
  bits: number;
}

const COMMON = [
  'password',
  'passphrase',
  'qwerty',
  'letmein',
  'iloveyou',
  'bismillah',
  'mashallah',
  'subhanallah',
  'alhamdulillah',
  'allahuakbar',
  'mizan',
  'admin',
  'welcome',
  'pakistan',
];

const SEQUENCES = ['0123456789', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

function poolSize(s: string): number {
  let pool = 0;
  if (/[a-z]/.test(s)) pool += 26;
  if (/[A-Z]/.test(s)) pool += 26;
  if (/[0-9]/.test(s)) pool += 10;
  if (/[ ]/.test(s)) pool += 1;
  if (/[!-/:-@[-`{-~]/.test(s)) pool += 32;
  if (/[^\u0000-\u007f]/.test(s)) pool += 60;
  return Math.max(pool, 1);
}

/** Length after collapsing runs ("aaaa" → "a") and sequences ("1234" → "1"). */
function effectiveLength(s: string): number {
  const lower = s.toLowerCase();
  let length = 0;
  for (let i = 0; i < lower.length; i++) {
    const prev = lower[i - 1];
    const c = lower[i];
    if (prev === c) continue;
    if (prev && SEQUENCES.some((seq) => seq.includes(prev + c) || seq.includes(c + prev))) continue;
    length++;
  }
  return length;
}

export function passphraseStrength(passphrase: string): PassphraseStrength {
  const p = passphrase.normalize('NFKC');
  const chars = [...p];
  if (chars.length < MIN_PASSPHRASE_LENGTH) return { level: 'too_short', score: 0, bits: 0 };
  const lowered = p.toLowerCase().replace(/[^a-z]/g, '');
  const unique = new Set(chars).size;
  let bits = effectiveLength(p) * Math.log2(poolSize(p));
  if (COMMON.some((w) => lowered.includes(w))) bits = Math.min(bits, 30);
  if (unique <= 3) bits = Math.min(bits, 20);
  const words = p.trim().split(/\s+/).filter((w) => w.length >= 3).length;
  if (words >= 4) bits = Math.max(bits, 60);
  bits = Math.round(bits);
  if (bits >= 60) return { level: 'strong', score: 3, bits };
  if (bits >= 40) return { level: 'fair', score: 2, bits };
  return { level: 'weak', score: 1, bits };
}

export type PassphraseFormIssue = 'too_short' | 'mismatch' | null;

/** What's stopping an export: a short passphrase or a confirmation that doesn't match. */
export function exportFormIssue(passphrase: string, confirm: string): PassphraseFormIssue {
  if ([...passphrase.normalize('NFKC')].length < MIN_PASSPHRASE_LENGTH) return 'too_short';
  if (passphrase.normalize('NFKC') !== confirm.normalize('NFKC')) return 'mismatch';
  return null;
}
