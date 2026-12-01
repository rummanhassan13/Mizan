import { useLanguage } from '../../i18n';
import { settingsString, type SettingsStringKey, type StringVars } from './strings';

type Lookup = (key: SettingsStringKey | 'lockAfterMinutes', vars?: StringVars) => string;

/** Reactive lookup of the settings feature's own strings in the current UI language. */
export function useSettingsStrings(): Lookup {
  const language = useLanguage();
  return (key, vars) => settingsString(language, key, vars);
}
