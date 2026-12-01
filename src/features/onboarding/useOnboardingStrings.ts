import { useLanguage } from '../../i18n';
import type { StringVars } from '../habits/strings';
import { onboardingString, type OnboardingStringKey } from './strings';

/** Reactive lookup of onboarding's own strings in the current UI language. */
export function useOnboardingStrings(): (key: OnboardingStringKey, vars?: StringVars) => string {
  const language = useLanguage();
  return (key, vars) => onboardingString(language, key, vars);
}
