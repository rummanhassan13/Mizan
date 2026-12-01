import { isValidPin } from '../../security/pin';

/**
 * The set / change / remove PIN flow as a small pure state machine:
 * verify the current PIN (when one exists), choose a new one, repeat it.
 */

export type PinFlowMode = 'set' | 'change' | 'remove';
export type PinFlowStep = 'verify' | 'enter' | 'confirm' | 'done';
export type PinFlowError = 'mismatch' | 'invalid' | null;

export interface PinFlowState {
  mode: PinFlowMode;
  step: PinFlowStep;
  /** The new PIN typed at the 'enter' step, waiting for confirmation. */
  first: string;
  /** A PIN existed when the flow started (so it began by verifying it). */
  hadPin: boolean;
  error: PinFlowError;
}

export type PinFlowEvent =
  | { type: 'verified' }
  | { type: 'entered'; pin: string }
  | { type: 'confirmed'; pin: string }
  | { type: 'restart' };

export function startPinFlow(mode: PinFlowMode, hasPin: boolean): PinFlowState {
  // Changing or removing always proves the current PIN first; so does "set" over an existing one.
  return { mode, step: hasPin ? 'verify' : 'enter', first: '', error: null, hadPin: hasPin };
}

export function pinFlowReducer(state: PinFlowState, event: PinFlowEvent): PinFlowState {
  switch (event.type) {
    case 'verified':
      if (state.step !== 'verify') return state;
      return { ...state, step: state.mode === 'remove' ? 'done' : 'enter', error: null };
    case 'entered':
      if (state.step !== 'enter') return state;
      if (!isValidPin(event.pin)) return { ...state, error: 'invalid' };
      return { ...state, step: 'confirm', first: event.pin, error: null };
    case 'confirmed':
      if (state.step !== 'confirm') return state;
      if (event.pin !== state.first) return { ...state, step: 'enter', first: '', error: 'mismatch' };
      return { ...state, step: 'done', error: null };
    case 'restart':
      return startPinFlow(state.mode, state.hadPin);
    default:
      return state;
  }
}

/** The PIN to save once the flow is done, or null (remove, or not finished). */
export function pinToSave(state: PinFlowState): string | null {
  return state.step === 'done' && state.mode !== 'remove' ? state.first : null;
}
