import { router } from 'expo-router';
import { View } from 'react-native';
import { useLanguage, useTranslation } from '../../i18n';
import {
  asrOptions,
  highLatitudeOptions,
  locationFrom,
  methodOptions,
  PRAYERS,
  prayerName,
  prayerSettingsFrom,
  type AsrMethod,
  type CalcMethod,
  type HighLatitudeRuleKey,
} from '../../prayer';
import { useMizanActions, useSettings, useToday } from '../../store';
import { useTheme } from '../../theme';
import { Button, Card, Header, ListSection, Screen, Stepper, Text } from '../../ui';
import { OptionList } from '../../features/settings/components/OptionList';
import { PrayerPreview } from '../../features/settings/components/PrayerPreview';
import { goBackToSettings } from '../../features/settings/navigation';
import { adjustedPrayers, adjustmentParts, ADJUSTMENT_RANGE } from '../../features/settings/options';
import { refreshRemindersSoon } from '../../features/settings/sync';
import { useSettingsStrings } from '../../features/settings/useSettingsStrings';

/** Prayer time settings: method, Asr, high-latitude rule and per-prayer minutes, with a live preview. */
export default function PrayerSettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const s = useSettingsStrings();
  const settings = useSettings();
  const today = useToday();
  const { setSettings } = useMizanActions();

  const save = (patch: Parameters<typeof setSettings>[0]) => {
    setSettings(patch);
    refreshRemindersSoon();
  };

  const location = locationFrom(settings);
  const prayerSettings = prayerSettingsFrom(settings);
  const adjusted = adjustedPrayers(settings.prayerAdjustments);

  return (
    <Screen header={<Header title={s('prayerSettingsLink')} onBack={goBackToSettings} size="compact" />} testID="prayer-settings">
      <Card tone="raised" padding="lg">
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="subheading" accessibilityRole="header">
            {s('previewTitle')}
          </Text>
          <PrayerPreview location={location} date={today} settings={prayerSettings} />
          {!location ? (
            <Button label={t('prayer.setLocation')} variant="secondary" icon="location" onPress={() => router.push('/settings/location')} testID="prayer-set-location" />
          ) : null}
        </View>
      </Card>

      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="overline" tone="muted" accessibilityRole="header">
          {t('settings.calcMethod')}
        </Text>
        <Text variant="caption" tone="muted">
          {s('methodChoiceNote')}
        </Text>
        <OptionList<CalcMethod>
          options={methodOptions(lang).map((m) => ({ value: m.key, label: m.name, description: [m.region, m.detail].filter(Boolean).join(' · ') }))}
          value={settings.calcMethod}
          onChange={(v) => save({ calcMethod: v })}
          accessibilityLabel={t('settings.calcMethod')}
          testID="prayer-method"
        />
      </View>

      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="overline" tone="muted" accessibilityRole="header">
          {t('settings.asrMethod')}
        </Text>
        <OptionList<AsrMethod>
          options={asrOptions(lang).map((o) => ({ value: o.key, label: o.label, description: o.description }))}
          value={settings.asrMethod}
          onChange={(v) => save({ asrMethod: v })}
          accessibilityLabel={t('settings.asrMethod')}
          testID="prayer-asr"
        />
      </View>

      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="overline" tone="muted" accessibilityRole="header">
          {t('settings.highLatRule')}
        </Text>
        <Text variant="caption" tone="muted">
          {s('highLatHintLong')}
        </Text>
        <OptionList<HighLatitudeRuleKey>
          options={highLatitudeOptions(lang).map((o) => ({ value: o.key, label: o.label, description: o.description }))}
          value={settings.highLatRule}
          onChange={(v) => save({ highLatRule: v })}
          accessibilityLabel={t('settings.highLatRule')}
          testID="prayer-highlat"
        />
      </View>

      <ListSection title={t('settings.adjustments')} footer={t('settings.adjustmentsHint')}>
        {PRAYERS.map((p) => {
          const value = settings.prayerAdjustments[p] ?? 0;
          const label = prayerName(p, lang);
          return (
            <View
              key={p}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.spacing.md,
                paddingHorizontal: theme.spacing.lg,
                paddingVertical: theme.spacing.sm,
                minHeight: 56,
              }}
            >
              <Text variant="body" style={{ flex: 1 }}>
                {label}
              </Text>
              <Stepper
                value={value}
                onChange={(v) => save({ prayerAdjustments: { [p]: v } })}
                min={ADJUSTMENT_RANGE.min}
                max={ADJUSTMENT_RANGE.max}
                format={(v) => t('settings.adjustmentValue', adjustmentParts(v))}
                accessibilityLabel={s('adjustFor', { prayer: label })}
                compact
                testID={`prayer-adjust-${p}`}
              />
            </View>
          );
        })}
      </ListSection>
      {adjusted.length > 0 ? (
        <Button
          label={s('resetAdjustments')}
          variant="ghost"
          onPress={() => save({ prayerAdjustments: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 } })}
          testID="prayer-reset-adjustments"
        />
      ) : null}
    </Screen>
  );
}
