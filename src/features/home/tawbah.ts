/**
 * Pure state for the tawbah sheet (/tawbah/[logId]).
 */

export interface TawbahLog {
  id: string;
  type: 'done' | 'intended' | 'resisted' | 'slipped';
  undoneAt?: string | null;
  repentedAt?: string | null;
}

/**
 * - `open`: a slipped, not undone log without tawbah: show the steps and confirm.
 * - `repented`: tawbah already made: a kind message, no button.
 * - `missing`: unknown id, undone or not a slip: a kind message, no button.
 */
export type TawbahStatus = 'open' | 'repented' | 'missing';

export function tawbahStatus(log: TawbahLog | null | undefined): TawbahStatus {
  if (!log || log.type !== 'slipped' || log.undoneAt) return 'missing';
  return log.repentedAt ? 'repented' : 'open';
}

/** The route param may arrive as a string, an array (repeated param) or nothing. */
export function logIdParam(param: string | string[] | undefined): string | null {
  const v = Array.isArray(param) ? param[0] : param;
  if (!v) return null;
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

/** The four steps, in order, keyed as in the i18n `tawbah.steps` group. */
export const TAWBAH_STEPS = ['stop', 'regret', 'resolve', 'restore'] as const;
export type TawbahStep = (typeof TAWBAH_STEPS)[number];
