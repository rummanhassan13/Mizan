import { useCallback } from 'react';
import { Alert } from 'react-native';
import { changeLanguage, restartApp, useTranslation, type AppLanguage } from '../../i18n';
import { useMizanActions } from '../../store';
import { settingsString } from './strings';
import { refreshRemindersSoon } from './sync';

/**
 * Saves the language, switches the UI text at once, and when the layout
 * direction must flip (English ↔ Urdu) offers a restart.
 */
export function useLanguageSwitch(): (language: AppLanguage) => Promise<void> {
  const { t } = useTranslation();
  const { setSettings } = useMizanActions();
  return useCallback(
    async (language: AppLanguage) => {
      setSettings({ language });
      const result = await changeLanguage(language);
      refreshRemindersSoon();
      if (!result.needsRestart) return;
      Alert.alert(t('common.restart.title'), t('common.restart.body'), [
        { text: t('common.restart.later'), style: 'cancel' },
        {
          text: t('common.restart.action'),
          onPress: async () => {
            const ok = await restartApp('Language changed');
            if (!ok) Alert.alert(t('common.restart.title'), settingsString(language, 'restartFailed'));
          },
        },
      ]);
    },
    [setSettings, t],
  );
}
