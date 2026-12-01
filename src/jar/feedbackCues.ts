/**
 * Which sound and haptic go with which moment. Pure, so the choices can be
 * tested; the hook in render/useJarFeedback.ts plays them.
 */
import type { MarbleKind } from '../engine/types';
import { hashString } from './hash';

export type JarSound = 'clink1' | 'clink2' | 'clink3' | 'clinkDull' | 'chime' | 'drop' | 'cork';
export type JarHaptic = 'light' | 'medium' | 'rigid' | 'soft' | 'success' | 'none';

export interface FeedbackCue {
  /** Sounds to play together (a gold marble clinks and chimes). */
  sounds: { sound: JarSound; volume: number }[];
  haptic: JarHaptic;
}

const CLINKS: JarSound[] = ['clink1', 'clink2', 'clink3'];

/** Impact speed (design units per step) mapped to a gentle volume range. */
export function impactVolume(speed: number): number {
  const v = Number.isFinite(speed) ? speed : 0;
  return Math.max(0.25, Math.min(1, 0.25 + v / 5));
}

/** The cue for a marble landing. Slips get a duller clink and a heavier tap; gold adds a quiet chime. */
export function landingCue(kind: MarbleKind, id: string, speed: number): FeedbackCue {
  const volume = impactVolume(speed);
  switch (kind) {
    case 'slipped':
      return { sounds: [{ sound: 'clinkDull', volume: volume * 0.8 }], haptic: 'medium' };
    case 'gold':
      return {
        sounds: [
          { sound: CLINKS[hashString(id) % CLINKS.length], volume },
          { sound: 'chime', volume: 0.6 },
        ],
        haptic: 'rigid',
      };
    case 'intended':
      return { sounds: [{ sound: 'drop', volume: volume * 0.6 }], haptic: 'soft' };
    case 'moon':
      return { sounds: [{ sound: 'clink1', volume: volume * 0.7 }, { sound: 'chime', volume: 0.4 }], haptic: 'light' };
    default:
      return { sounds: [{ sound: CLINKS[hashString(id) % CLINKS.length], volume }], haptic: 'light' };
  }
}

/** The cue when a marble starts turning to pearl: a soft water drop, a gentle success tap. */
export const TAWBAH_CUE: FeedbackCue = { sounds: [{ sound: 'drop', volume: 0.7 }], haptic: 'soft' };
/** The cue when the cork presses into the neck at month end. */
export const SEAL_CUE: FeedbackCue = { sounds: [{ sound: 'cork', volume: 0.8 }], haptic: 'medium' };

/** Lets an action through at most once per `minMs`, so a burst of landings doesn't buzz or clip. */
export class Throttle {
  private last = -Infinity;
  constructor(private readonly minMs: number) {}
  allow(now: number): boolean {
    if (now - this.last < this.minMs) return false;
    this.last = now;
    return true;
  }
}
