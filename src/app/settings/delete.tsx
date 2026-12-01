import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from '../../i18n';
import { useTheme } from '../../theme';
import { Button, Card, Header, Icon, Screen, Text, TextField } from '../../ui';
import { confirmWordMatches } from '../../features/settings/about';
import { Notice } from '../../features/settings/components/Notice';
import { goBackToSettings } from '../../features/settings/navigation';
import { useSettingsStrings } from '../../features/settings/useSettingsStrings';
import { deleteAllData } from '../../features/settings/wipeAll';

/**
 * Delete everything, with a double confirmation: an alert, then typing the
 * confirmation word. Wipes the database, reminders and security keys, then
 * starts onboarding again.
 */
export default function DeleteEverythingScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const s = useSettingsStrings();
  const [step, setStep] = useState<'explain' | 'type'>('explain');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const word = t('settings.deleteAll.confirmWord');
  const matches = confirmWordMatches(typed, word);

  const firstConfirm = () => {
    Alert.alert(t('settings.deleteAll.confirmTitle'), t('settings.deleteAll.confirmBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: s('deleteContinue'), style: 'destructive', onPress: () => setStep('type') },
    ]);
  };

  const wipe = async () => {
    if (!matches || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAllData();
      router.replace('/onboarding');
    } catch {
      setError(s('deleteFailed'));
      setBusy(false);
    }
  };

  const items = [s('deleteItemHabits'), s('deleteItemJars'), s('deleteItemSettings')];

  return (
    <Screen header={<Header title={t('settings.deleteAll.title')} onBack={goBackToSettings} size="compact" />} keyboardAvoiding testID="delete-settings">
      <Card tone="raised" padding="lg">
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="bodyStrong">{s('deleteWhat')}</Text>
          {items.map((item) => (
            <View key={item} style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center' }}>
              <Icon name="trash" size={18} color={theme.colors.textMuted} />
              <Text variant="callout" style={{ flex: 1 }}>
                {item}
              </Text>
            </View>
          ))}
          <Text variant="callout" tone="muted">
            {t('settings.deleteAll.confirmBody')}
          </Text>
        </View>
      </Card>

      <Button label={s('deleteBackupFirst')} variant="secondary" icon="backup" onPress={() => router.push('/settings/backup')} testID="delete-backup-first" />

      {step === 'explain' ? (
        <Button label={t('settings.deleteAll.action')} variant="danger" icon="trash" onPress={firstConfirm} testID="delete-start" />
      ) : (
        <View style={{ gap: theme.spacing.md }}>
          <TextField
            label={t('settings.deleteAll.confirmTypeLabel')}
            value={typed}
            onChangeText={setTyped}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            editable={!busy}
            testID="delete-type"
          />
          <Button
            label={busy ? s('deleting') : s('deleteFinal')}
            variant="danger"
            icon="trash"
            onPress={() => void wipe()}
            loading={busy}
            disabled={!matches || busy}
            testID="delete-final"
          />
          <Button label={t('common.cancel')} variant="ghost" onPress={goBackToSettings} disabled={busy} testID="delete-cancel" />
        </View>
      )}

      {error ? (
        <Notice live testID="delete-error">
          {error}
        </Notice>
      ) : null}
    </Screen>
  );
}
