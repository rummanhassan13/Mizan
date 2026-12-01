import { useLanguage } from '../../i18n';
import { habitString, type HabitStringKey, type StringVars } from './strings';

/** Reactive lookup of the habit feature's own strings in the current UI language. */
export function useHabitStrings(): (key: HabitStringKey, vars?: StringVars) => string {
  const language = useLanguage();
  return (key, vars) => habitString(language, key, vars);
}
