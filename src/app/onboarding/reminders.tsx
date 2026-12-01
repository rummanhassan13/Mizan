import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useTranslation } from '../../i18n';
import {
  canScheduleExactAlarms,
  openExactAlarmSettings,
  refreshNotifications,
  registerNotificationRefreshTask,
  requestNotificationPermission,
  type NotificationPermission,
} from '../../notifications';
import { useMizanActions } from '../../store';
import { useTheme } from '../../theme';
import { Button, Card, Text } from '../../ui';
import { JarFinale } from '../../features/onboarding/components/JarFinale';
import { OnboardingFrame } from '../../features/onboarding/components/OnboardingFrame';
import { useOnboardingDraft } from '../../features/onboarding/DraftContext';
import { completionInput } from '../../features/onboarding/draft';
import { useOnboardingStrings } from '../../features/onboarding/useOnboardingStrings';
import { openExternal } from '../../security/externalScreen';

type Phase = 'setup' | 'starting' | 'ready';

/**
 * Step 4: battery-optimisation tips for reliable reminders, the notification
 * permission, then completeOnboarding and the new jar, where the user drops
 * their own first marble.
 */
export default function RemindersStep() {
  const { t } = useTranslation();
  const theme = useTheme();
  const o = useOnboardingStrings();
  const { draft } = useOnboardingDraft();
  const { completeOnboarding } = useMizanActions();
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const [asking, setAsking] = useState(false);
  const [exactOk, setExactOk] = useState(true);
  const [phase, setPhase] = useState<Phase>('setup');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    canScheduleExactAlarms()
      .then((ok) => alive && setExactOk(ok))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const allow = async () => {
    setAsking(true);
    try {
      const p = await requestNotificationPermission(draft.language);
      setPermission(p);
      if (p === 'granted') void registerNotificationRefreshTask();
    } catch {
      setPermission('denied');
    } finally {
      setAsking(false);
    }
  };

  const finish = () => {
    setPhase('starting');
    setError(null);
    try {
      completeOnboarding(completionInput(draft));
      try {
        void refreshNotifications().catch(() => undefined);
      } catch {
        // The root layout sets the refresh source; reminders sync on next open otherwise.
      }
      setPhase('ready');
    } catch {
      setError(o('finishError'));
      setPhase('setup');
    }
  };

  if (phase === 'ready') {
    return <JarFinale onDone={() => router.replace('/(tabs)')} />;
  }

  const permissionNote =
    permission === 'granted'
      ? o('notificationsGranted')
      : permission === 'blocked'
        ? o('notificationsBlocked')
        : permission === 'denied'
          ? o('notificationsDenied')
          : null;

  const tips: [string, string][] = [
    [o('samsungTitle'), o('samsungTip')],
    [o('xiaomiTitle'), o('xiaomiTip')],
    [o('otherTitle'), o('otherTip')],
  ];

  return (
    <OnboardingFrame
      step="reminders"
      title={t('onboarding.battery.title')}
      body={t('onboarding.battery.body')}
      primary={{ label: t('onboarding.habits.finish'), onPress: finish, loading: phase === 'starting', testID: 'onboarding-finish' }}
      footerNote={error ?? (phase === 'starting' ? o('starting') : null)}
    >
      <Card padding="lg">
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="subheading" accessibilityRole="header">
            {t('onboarding.notificationsPermission.title')}
          </Text>
          <Text variant="callout" tone="muted">
            {t('onboarding.notificationsPermission.body')}
          </Text>
          {permission !== 'granted' ? (
            <Button
              label={t('onboarding.notificationsPermission.allow')}
              icon="bell"
              onPress={() => void allow()}
              loading={asking}
              disabled={asking}
              fullWidth
              testID="onboarding-allow-notifications"
            />
          ) : null}
          {permissionNote ? (
            <Text variant="caption" tone={permission === 'granted' ? 'success' : 'muted'} accessibilityLiveRegion="polite">
              {permissionNote}
            </Text>
          ) : null}
          {permission === 'blocked' ? (
            <Button label={o('openPhoneSettings')} variant="ghost" size="sm" onPress={() => void openExternal(() => Linking.openSettings())} />
          ) : null}
        </View>
      </Card>

      {!exactOk ? (
        <Card padding="lg">
          <View style={{ gap: theme.spacing.sm }}>
            <Text variant="subheading" accessibilityRole="header">
              {o('exactAlarmsTitle')}
            </Text>
            <Text variant="callout" tone="muted">
              {o('exactAlarmsBody')}
            </Text>
            <Button
              label={o('exactAlarmsAction')}
              variant="secondary"
              icon="clock"
              onPress={() => {
                void openExactAlarmSettings().then(() => canScheduleExactAlarms().then(setExactOk)).catch(() => undefined);
              }}
            />
          </View>
        </Card>
      ) : null}

      {Platform.OS === 'android' ? (
        <Card padding="lg">
          <View style={{ gap: theme.spacing.md }}>
            <Text variant="subheading" accessibilityRole="header">
              {o('batteryTipsTitle')}
            </Text>
            {tips.map(([title, tip]) => (
              <View key={title} style={{ gap: theme.spacing.xxs }} accessible accessibilityLabel={`${title}. ${tip}`}>
                <Text variant="bodyStrong">{title}</Text>
                <Text variant="callout" tone="muted">
                  {tip}
                </Text>
              </View>
            ))}
            <Button
              label={t('onboarding.battery.openSettings')}
              variant="secondary"
              icon="settings"
              onPress={() => void openExternal(() => Linking.openSettings())}
              testID="onboarding-open-settings"
            />
          </View>
        </Card>
      ) : null}
    </OnboardingFrame>
  );
}
