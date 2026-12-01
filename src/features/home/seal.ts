/**
 * Month-end sequence on the jar screen, as a small pure state machine:
 *
 *   idle --detected--> sealing --sealed--> sliding --slid--> invite --dismiss--> idle
 *
 * `sealing`: the old jar is on screen and its cork + label animation plays.
 * `sliding`: the sealed jar slides away towards the shelf.
 * `invite`: the fresh jar is back and a card invites the user to the review.
 * The screen calls acknowledgeSealed() on entering `invite`.
 */

export interface SealedJarRef {
  periodKey: string;
  periodType: 'gregorian' | 'hijri';
  /** English label from the store ("Rajab 1448"); localise from periodKey. */
  label: string;
}

export type SealState =
  | { phase: 'idle' }
  | { phase: 'sealing'; jar: SealedJarRef }
  | { phase: 'sliding'; jar: SealedJarRef }
  | { phase: 'invite'; jar: SealedJarRef };

export type SealEvent =
  | { type: 'detected'; jars: readonly SealedJarRef[] }
  /**
   * The store's current just-sealed list. A jar can leave it without being
   * acknowledged (a Hijri offset change reopens or discards it); a ceremony
   * still playing for such a jar is cancelled.
   */
  | { type: 'withdrawn'; jars: readonly SealedJarRef[] }
  | { type: 'sealed' }
  | { type: 'slid' }
  | { type: 'dismiss' };

export const IDLE: SealState = { phase: 'idle' };

/**
 * The jar to animate when several were sealed at once (the app was closed for
 * a few months): the most recent one. The others are already on the shelf.
 */
export function latestSealed(jars: readonly SealedJarRef[]): SealedJarRef | null {
  if (jars.length === 0) return null;
  return [...jars].sort((a, b) => (a.periodKey < b.periodKey ? -1 : a.periodKey > b.periodKey ? 1 : 0))[jars.length - 1];
}

export function sealReducer(state: SealState, event: SealEvent): SealState {
  switch (event.type) {
    case 'detected': {
      // Never interrupt an animation that is already playing.
      if (state.phase === 'sealing' || state.phase === 'sliding') return state;
      const jar = latestSealed(event.jars);
      if (!jar) return state;
      if (state.phase === 'invite' && state.jar.periodKey === jar.periodKey) return state;
      return { phase: 'sealing', jar };
    }
    case 'withdrawn': {
      if (state.phase !== 'sealing' && state.phase !== 'sliding') return state;
      const still = event.jars.some((j) => j.periodKey === state.jar.periodKey && j.periodType === state.jar.periodType);
      return still ? state : IDLE;
    }
    case 'sealed':
      return state.phase === 'sealing' ? { phase: 'sliding', jar: state.jar } : state;
    case 'slid':
      return state.phase === 'sliding' ? { phase: 'invite', jar: state.jar } : state;
    case 'dismiss':
      return state.phase === 'invite' ? IDLE : state;
  }
}

/** Initial state on mount: start sealing straight away so the new jar never flashes first. */
export function initialSealState(justSealed: readonly SealedJarRef[]): SealState {
  return sealReducer(IDLE, { type: 'detected', jars: justSealed });
}

/** Whether the current (fresh) jar is shown. */
export function showsCurrentJar(state: SealState): state is Extract<SealState, { phase: 'idle' | 'invite' }> {
  return state.phase === 'idle' || state.phase === 'invite';
}

/** Route for the month review of a sealed jar. */
export function reviewHref(periodKey: string): string {
  return `/review/${encodeURIComponent(periodKey)}`;
}
