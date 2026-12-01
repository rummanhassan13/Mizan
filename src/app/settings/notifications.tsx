import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import { useLanguage, useTranslation } from '../../i18n';
import {
  canScheduleExactAlarms,
  getNotificationPermission,
  openExactAlarmSettings,
  requestNotificationPermission,
} from '../../notifications';
import { useMizanActions, useSettings } from '../../store';
import type { SettingsPatch } from '../../store';
import { useTheme } from '../../theme';
import { Button, Header, ListItem, ListSection, Screen, Stepper, Text, TimePicker, Toggle } from '../../ui';
import { Notice } from '../../features/settings/components/Notice';
import { goBackToSettings } from '../../features/settings/navigation';
import { anyReminderOn, quietHoursEmpty, SUNNAH_KEYS } from '../../features/settings/notifications';
import { HEADS_UP_OPTIONS } from '../../features/settings/options';
import { refreshRemindersSoon } from '../../features/settings/sync';
import { useSettingsStrings } from '../../features/settings/useSettingsStrings';
import { openExternal } from '../../security/externalScreen';

type Permission = 'granted' | 'denied' | 'blocked' | 'undetermined' | 'unknown';

/** Reads the notification permission and (Android) exact-alarm access. Never rejects. */
async function readStatus(): Promise<{ permission: Permission; exact: boolean }> {
  const [permission, exact] = await Promise.all([
    getNotificationPermission().catch((): Permission => 'unknown'),
    Platform.OS === 'android' ? canScheduleExactAlarms().catch(() => true) : Promise.resolve(true),
  ]);
  return { permission, exact };
}

/** Reminders: prayer adhan and heads-up, check-ins, habit reminders, quiet hours, Sunnah and Ramadan nudges. */
export default function NotificationSettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const s = useSettingsStrings();
  const settings = useSettings();
  const { setSettings } = useMizanActions();
  const n = settings.notifications;
  const [permission, setPermission] = useState<Permission>('unknown');
  const [exact, setExact] = useState(true);

  // Re-check when coming back from system settings. Results land in a promise
  // callback (never synchronously in the effect) and are dropped after unmount.
  useEffect(() => {
    let alive = true;
    const check = () => {
      void readStatus().then((st) => {
        if (!alive) return;
        setPermission(st.permission);
        setExact(st.exact);
      });
    };
    check();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') check();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const ask = async () => {
    try {
      setPermission(await requestNotificationPermission(lang));
    } catch {
      setPermission('unknown');
    }
    refreshRemindersSoon();
  };

  const save = (patch: NonNullable<SettingsPatch['notifications']>, turningOn = false) => {
    setSettings({ notifications: patch });
    if (turningOn && permission === 'undetermined') void ask();
    else refreshRemindersSoon();
  };

  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void, testID: string, hint?: string) => (
    <Toggle key={testID} label={label} hint={hint} value={value} onValueChange={onChange} testID={testID} />
  );

  const remindersOn = anyReminderOn(n);
  const maxHeadsUp = HEADS_UP_OPTIONS[HEADS_UP_OPTIONS.length - 1];

  return (
    <Screen header={<Header title={s('remindersTitle')} onBack={goBackToSettings} size="compact" />} testID="notification-settings">
      {remindersOn && permission === 'blocked' ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Notice icon="bell">{s('permissionOff')}</Notice>
          <Button label={s('openSystemSettings')} variant="secondary" onPress={() => void openExternal(() => Linking.openSettings())} testID="notif-open-settings" />
        </View>
      ) : remindersOn && (permission === 'denied' || permission === 'undetermined') ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Notice icon="bell">{s('permissionAsk')}</Notice>
          <Button label={t('onboarding.notificationsPermission.allow')} onPress={() => void ask()} testID="notif-allow" />
        </View>
      ) : null}

      <ListSection title={s('prayerSection')}>
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xs }}>
          {toggle(t('settings.prayerReminders'), n.prayerReminders, (v) => save({ prayerReminders: v }, v), 'notif-prayer')}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 56 }}>
            <Text variant="body" style={{ flex: 1 }}>
              {t('settings.headsUp')}
            </Text>
            <Stepper
              value={n.prayerHeadsUpMin}
              onChange={(v) => save({ prayerHeadsUpMin: v }, v > 0)}
              min={0}
              max={maxHeadsUp}
              step={5}
              format={(v) => (v === 0 ? t('settings.headsUpOff') : s('headsUpValue', { count: v }))}
              accessibilityLabel={t('settings.headsUp')}
              compact
              testID="notif-headsup"
            />
          </View>
          {toggle(t('settings.checkIns'), n.checkIns, (v) => save({ checkIns: v }, v), 'notif-checkins')}
        </View>
      </ListSection>

      {Platform.OS === 'android' && !exact && (n.prayerReminders || n.prayerHeadsUpMin > 0) ? (
        <ListSection>
          <ListItem
            icon="clock"
            title={s('exactAlarms')}
            subtitle={s('exactAlarmsHint')}
            onPress={() => void openExactAlarmSettings()}
            testID="notif-exact"
          />
        </ListSection>
      ) : null}

      <ListSection title={s('habitsSection')} footer={t('settings.habitRemindersHint')}>
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xs }}>
          {toggle(t('settings.habitReminders'), n.habitReminders, (v) => save({ habitReminders: v }, v), 'notif-habits')}
        </View>
      </ListSection>

      <ListSection title={t('settings.quietHours')} footer={t('settings.quietHoursHint')}>
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xs, gap: theme.spacing.sm }}>
          {toggle(t('settings.quietHours'), n.quietHours.enabled, (v) => save({ quietHours: { enabled: v } }), 'notif-quiet')}
          {n.quietHours.enabled ? (
            <View style={{ gap: theme.spacing.md, paddingBottom: theme.spacing.sm }}>
              <TimePicker
                label={t('settings.quietStart')}
                value={n.quietHours.start}
                onChange={(v) => save({ quietHours: { start: v } })}
                testID="notif-quiet-start"
              />
              <TimePicker
                label={t('settings.quietEnd')}
                value={n.quietHours.end}
                onChange={(v) => save({ quietHours: { end: v } })}
                testID="notif-quiet-end"
              />
              {quietHoursEmpty(n.quietHours) ? (
                <Text variant="caption" tone="muted">
                  {s('quietHoursEmpty')}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </ListSection>

      <ListSection title={t('settings.sections.sunnah')} footer={s('sunnahIntro')}>
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xs }}>
          {SUNNAH_KEYS.map((key) =>
            toggle(t(`settings.sunnah.${key}`), n.sunnah[key], (v) => save({ sunnah: { [key]: v } }, v), `notif-sunnah-${key}`),
          )}
        </View>
      </ListSection>

      <ListSection title={s('ramadanSection')}>
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xs }}>
          {toggle(t('settings.ramadanCountdown'), n.ramadanCountdown, (v) => save({ ramadanCountdown: v }, v), 'notif-ramadan')}
        </View>
      </ListSection>

      <Text variant="caption" tone="muted">
        {t('onboarding.battery.body')}
      </Text>
    </Screen>
  );
}
