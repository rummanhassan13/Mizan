import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { DEFAULT_ISSUES_URL, getContentPack } from '../../content';
import { useLanguage, useTranslation, type AppLanguage } from '../../i18n';
import { methodSummary, prayerSettingsFrom } from '../../prayer';
import { useExcusedPeriods, useMizanActions, useSettings, useToday } from '../../store';
import type { MonthMode } from '../../calendar/hijri';
import type { ThemePreference } from '../../store';
import { useTheme } from '../../theme';
import { Header, ListItem, ListSection, Screen, SegmentedControl, Stepper, Text, TextField, Toggle } from '../../ui';
import { contentReviewSummary, versionLabel } from '../../features/settings/about';
import { excusedStatus } from '../../features/settings/excused';
import { placeSummary } from '../../features/settings/location';
import { anyReminderOn, sunnahOnCount } from '../../features/settings/notifications';
import { hijriPreview, OFFSET_RANGE, signOf } from '../../features/settings/offset';
import { refreshRemindersSoon } from '../../features/settings/sync';
import { useLanguageSwitch } from '../../features/settings/useLanguageSwitch';
import { useLockStatus } from '../../features/settings/useLockStatus';
import { useSettingsStrings } from '../../features/settings/useSettingsStrings';
import { leavingForExternalScreen } from '../../security/externalScreen';

/** Settings tab: every preference, with deeper pages for prayer, reminders, excused days, lock, backup and delete. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const s = useSettingsStrings();
  const settings = useSettings();
  const today = useToday();
  const { setSettings } = useMizanActions();
  const excused = excusedStatus(useExcusedPeriods(), today);
  const lock = useLockStatus();
  const switchLanguage = useLanguageSwitch();
  const [name, setName] = useState(settings.name);
  // Follow a name changed elsewhere (backup restore), adjusting during render.
  const [savedName, setSavedName] = useState(settings.name);
  if (savedName !== settings.name) {
    setSavedName(settings.name);
    setName(settings.name);
  }

  const hijriToday = hijriPreview(today, settings.hijriOffset, lang);
  const place = placeSummary(settings, lang);
  const method = methodSummary(prayerSettingsFrom(settings), lang);
  const review = useMemo(() => contentReviewSummary(getContentPack().items), []);
  const n = settings.notifications;
  const remindersValue = anyReminderOn(n)
    ? s('remindersOn', {
        count: [n.prayerReminders, n.prayerHeadsUpMin > 0, n.checkIns, n.habitReminders, n.ramadanCountdown].filter(Boolean).length + sunnahOnCount(n),
      })
    : s('remindersAllOff');

  const saveName = () => {
    const trimmed = name.trim().slice(0, 40);
    if (trimmed !== settings.name) setSettings({ name: trimmed });
  };

  const openLink = async (url: string) => {
    try {
      leavingForExternalScreen();
      await Linking.openURL(url);
    } catch {
      Alert.alert(t('common.reportIssue'), s('linkFailed'));
    }
  };

  const go = (path: Href) => () => router.push(path);

  return (
    <Screen header={<Header title={t('settings.title')} />} keyboardAvoiding testID="settings-screen">
      <ListSection title={t('settings.sections.profile')}>
        <View style={{ padding: theme.spacing.lg, gap: theme.spacing.md }}>
          <TextField
            label={t('settings.name')}
            value={name}
            onChangeText={setName}
            onEndEditing={saveName}
            onBlur={saveName}
            placeholder={t('onboarding.welcome.namePlaceholder')}
            hint={s('nameHint')}
            maxLength={40}
            autoComplete="off"
            returnKeyType="done"
            testID="settings-name"
          />
          <View style={{ gap: theme.spacing.xs }}>
            <Text variant="label">{t('settings.language')}</Text>
            <SegmentedControl<AppLanguage>
              segments={[
                { value: 'en', label: t('settings.languageEnglish') },
                { value: 'ur', label: t('settings.languageUrdu') },
              ]}
              value={settings.language}
              onChange={(v) => void switchLanguage(v)}
              accessibilityLabel={t('settings.language')}
              testID="settings-language"
            />
            <Text variant="caption" tone="muted">
              {s('languageRestartNote')}
            </Text>
          </View>
        </View>
      </ListSection>

      <ListSection title={t('settings.sections.appearance')}>
        <View style={{ padding: theme.spacing.lg, gap: theme.spacing.xs }}>
          <Text variant="label">{t('settings.theme')}</Text>
          <SegmentedControl<ThemePreference>
            segments={[
              { value: 'system', label: t('settings.themeSystem') },
              { value: 'light', label: t('settings.themeLight') },
              { value: 'dark', label: t('settings.themeDark') },
            ]}
            value={settings.theme}
            onChange={(v) => setSettings({ theme: v })}
            accessibilityLabel={t('settings.theme')}
            testID="settings-theme"
          />
        </View>
      </ListSection>

      <ListSection title={t('settings.sections.calendar')}>
        <View style={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}>
          <View style={{ gap: theme.spacing.xs }}>
            <Text variant="label">{t('settings.monthMode')}</Text>
            <SegmentedControl<MonthMode>
              segments={[
                { value: 'gregorian', label: t('settings.monthGregorian') },
                { value: 'hijri', label: t('settings.monthHijri') },
              ]}
              value={settings.monthMode}
              onChange={(v) => setSettings({ monthMode: v })}
              accessibilityLabel={t('settings.monthMode')}
              testID="settings-month-mode"
            />
            <Text variant="caption" tone="muted">
              {t('settings.monthModeHint')}
            </Text>
          </View>
          <View style={{ gap: theme.spacing.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
              <Text variant="label" style={{ flex: 1 }}>
                {t('settings.hijriOffset')}
              </Text>
              <Stepper
                value={settings.hijriOffset}
                onChange={(v) => {
                  setSettings({ hijriOffset: v });
                  refreshRemindersSoon();
                }}
                min={OFFSET_RANGE.min}
                max={OFFSET_RANGE.max}
                format={(v) => `${signOf(v)}${t('settings.hijriOffsetValue', { count: Math.abs(v) })}`}
                accessibilityLabel={t('settings.hijriOffset')}
                compact
                testID="settings-hijri-offset"
              />
            </View>
            <Text variant="callout" tone="muted" accessibilityLiveRegion="polite" testID="settings-hijri-preview">
              {t('settings.hijriOffsetHint', { date: hijriToday })}
            </Text>
          </View>
        </View>
      </ListSection>

      <ListSection title={t('settings.sections.prayer')}>
        <ListItem
          icon="location"
          title={t('settings.location')}
          value={place ?? t('settings.locationNotSet')}
          onPress={go('/settings/location')}
          testID="settings-location"
        />
        <ListItem
          icon="clock"
          title={s('prayerSettingsLink')}
          subtitle={method}
          onPress={go('/settings/prayer')}
          testID="settings-prayer"
        />
      </ListSection>

      <ListSection title={t('settings.sections.notifications')}>
        <ListItem icon="bell" title={s('remindersLink')} value={remindersValue} onPress={go('/settings/notifications')} testID="settings-notifications" />
        <ListItem icon="moon" title={t('settings.excused.title')} value={excused === 'on' ? s('excusedOnNow') : excused === 'endsToday' ? s('excusedEndsTodayValue') : t('common.off')} onPress={go('/settings/excused')} testID="settings-excused" />
        <ListItem icon="sparkle" title={s('habitsLink')} subtitle={s('habitsLinkHint')} onPress={go('/habits')} testID="settings-habits" />
      </ListSection>

      <ListSection title={t('settings.sections.feedback')}>
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xs }}>
          <Toggle label={t('settings.sounds')} value={settings.sounds} onValueChange={(v) => setSettings({ sounds: v })} testID="settings-sounds" />
          <Toggle label={t('settings.haptics')} value={settings.haptics} onValueChange={(v) => setSettings({ haptics: v })} testID="settings-haptics" />
          <Toggle
            label={t('settings.reducedMotion')}
            hint={t('settings.reducedMotionHint')}
            value={settings.reducedMotion}
            onValueChange={(v) => setSettings({ reducedMotion: v })}
            testID="settings-reduced-motion"
          />
        </View>
      </ListSection>

      <ListSection title={t('settings.sections.privacy')} footer={s('privacyMore')}>
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md }}>
          <Text variant="callout">{t('settings.privacyNote')}</Text>
        </View>
        <ListItem
          icon="lock"
          title={t('settings.appLock.title')}
          subtitle={t('settings.appLock.hint')}
          value={lock.loaded ? (lock.enabled ? t('common.on') : t('common.off')) : undefined}
          onPress={go('/settings/lock')}
          testID="settings-lock"
        />
        <ListItem icon="backup" title={t('settings.backup.title')} subtitle={t('settings.backup.hint')} onPress={go('/settings/backup')} testID="settings-backup" />
        <ListItem
          icon="info"
          title={t('settings.privacyPolicy')}
          subtitle={s('privacyPolicyHint')}
          onPress={go('/settings/privacy')}
          testID="settings-privacy-policy"
        />
      </ListSection>

      <ListSection title={t('settings.sections.data')}>
        <ListItem
          icon="trash"
          title={t('settings.deleteAll.title')}
          subtitle={t('settings.deleteAll.hint')}
          destructive
          onPress={go('/settings/delete')}
          testID="settings-delete"
        />
      </ListSection>

      <ListSection title={t('settings.sections.about')} footer={t('onboarding.welcome.mirrorNote')}>
        <ListItem icon="info" title={t('common.appName')} value={t('settings.version', { version: versionLabel(Constants.expoConfig?.version) })} />
        <ListItem icon="clock" title={s('methodInUse')} subtitle={method} />
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm }}>
          <Text variant="caption" tone="muted" testID="settings-content-review">
            {review.allReviewed ? s('contentReviewed') : s('contentPending', { approved: review.approved, total: review.total })}
          </Text>
        </View>
        <ListItem
          icon="share"
          title={t('common.reportIssue')}
          subtitle={s('reportIssueHint')}
          onPress={() => void openLink(DEFAULT_ISSUES_URL)}
          testID="settings-report"
        />
      </ListSection>
    </Screen>
  );
}
