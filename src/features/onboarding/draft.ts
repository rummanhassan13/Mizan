import { clampOffset, type MonthMode } from '../../calendar/hijri';
import type { Settings, SettingsPatch } from '../../db/types';
import type { AppLanguage } from '../../i18n/rtl';
import { settingsPatchForPlace, type Place } from '../../location/place';
import { defaultSettingsForCountry, type CalcMethod, type PrayerSettings } from '../../prayer/times';
import type { OnboardingInput } from '../../store/types';
import { defaultPresetSelection, orderPresetKeys, togglePresetKey } from './presets';
import type { OnboardingStep } from './steps';

/**
 * Everything the user chooses during onboarding, held in memory until the
 * last step hands it to `completeOnboarding`. A pure reducer, so the flow
 * can be tested without screens.
 */

export type AsrMethod = PrayerSettings['asr'];

export interface OnboardingDraft {
  name: string;
  language: AppLanguage;
  place: Place | null;
  calcMethod: CalcMethod;
  asrMethod: AsrMethod;
  /** The user picked a method themselves: a new place no longer changes it. */
  methodChosen: boolean;
  asrChosen: boolean;
  monthMode: MonthMode;
  hijriOffset: number;
  presetKeys: string[];
}

export type DraftAction =
  | { type: 'setName'; name: string }
  | { type: 'setLanguage'; language: AppLanguage }
  | { type: 'setPlace'; place: Place | null }
  | { type: 'setMethod'; method: CalcMethod }
  | { type: 'setAsr'; asr: AsrMethod }
  | { type: 'setMonthMode'; mode: MonthMode }
  | { type: 'setHijriOffset'; offset: number }
  | { type: 'togglePreset'; key: string }
  | { type: 'setPresets'; keys: readonly string[] };

export interface DraftSeed {
  /** Settings already saved (e.g. the language and name kept across an RTL restart). */
  settings?: Partial<Pick<Settings, 'name' | 'language' | 'monthMode' | 'hijriOffset' | 'calcMethod' | 'asrMethod' | 'countryCode'>>;
  language?: AppLanguage;
  inRamadan?: boolean;
}

export function initialDraft(seed: DraftSeed = {}): OnboardingDraft {
  const s = seed.settings ?? {};
  const d = defaultSettingsForCountry(s.countryCode ?? null);
  return {
    name: s.name ?? '',
    language: seed.language ?? s.language ?? 'en',
    place: null,
    calcMethod: s.calcMethod ?? d.method,
    asrMethod: s.asrMethod ?? d.asr,
    methodChosen: false,
    asrChosen: false,
    monthMode: s.monthMode ?? 'gregorian',
    hijriOffset: clampOffset(s.hijriOffset ?? 0),
    presetKeys: defaultPresetSelection({ inRamadan: seed.inRamadan }),
  };
}

export function draftReducer(draft: OnboardingDraft, action: DraftAction): OnboardingDraft {
  switch (action.type) {
    case 'setName':
      return { ...draft, name: action.name.slice(0, 40) };
    case 'setLanguage':
      return { ...draft, language: action.language };
    case 'setPlace': {
      const next = { ...draft, place: action.place };
      if (action.place?.countryCode) {
        const d = defaultSettingsForCountry(action.place.countryCode);
        if (!draft.methodChosen) next.calcMethod = d.method;
        if (!draft.asrChosen) next.asrMethod = d.asr;
      }
      return next;
    }
    case 'setMethod':
      return { ...draft, calcMethod: action.method, methodChosen: true };
    case 'setAsr':
      return { ...draft, asrMethod: action.asr, asrChosen: true };
    case 'setMonthMode':
      return { ...draft, monthMode: action.mode };
    case 'setHijriOffset':
      return { ...draft, hijriOffset: clampOffset(Math.round(action.offset)) };
    case 'togglePreset':
      return { ...draft, presetKeys: togglePresetKey(draft.presetKeys, action.key) };
    case 'setPresets':
      return { ...draft, presetKeys: orderPresetKeys(action.keys) };
    default:
      return draft;
  }
}

/** Whether the step's Continue button is enabled. Location is optional; habits need at least one. */
export function canContinue(draft: OnboardingDraft, step: OnboardingStep): boolean {
  if (step === 'habits') return draft.presetKeys.length > 0;
  return true;
}

/** The country whose defaults the method suggestion came from, if any. */
export function suggestedCountry(draft: OnboardingDraft): string | null {
  return draft.place?.countryCode ?? null;
}

/** True when the method shown is the default for the chosen place's country. */
export function isSuggestedMethod(draft: OnboardingDraft): boolean {
  const cc = suggestedCountry(draft);
  return !!cc && defaultSettingsForCountry(cc).method === draft.calcMethod;
}

/** "+1", "0", "−2" for the offset stepper. */
export function formatOffset(offset: number): string {
  if (offset > 0) return `+${offset}`;
  if (offset < 0) return `−${Math.abs(offset)}`;
  return '0';
}

/** Settings saved early (before completion) so they survive an RTL restart. */
export function earlySettingsPatch(draft: OnboardingDraft): SettingsPatch {
  return { name: draft.name.trim(), language: draft.language };
}

/** What `completeOnboarding` receives. */
export function completionInput(draft: OnboardingDraft): OnboardingInput {
  const settings: SettingsPatch = {
    name: draft.name.trim(),
    language: draft.language,
    monthMode: draft.monthMode,
    hijriOffset: clampOffset(draft.hijriOffset),
    calcMethod: draft.calcMethod,
    asrMethod: draft.asrMethod,
    ...(draft.place ? settingsPatchForPlace(draft.place) : {}),
  };
  return { presetKeys: orderPresetKeys(draft.presetKeys), settings };
}

export { hijriPreview } from '../common';
