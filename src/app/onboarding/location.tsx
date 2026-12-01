import { router } from 'expo-router';
import { View } from 'react-native';
import { HIJRI_OFFSET_MAX, HIJRI_OFFSET_MIN } from '../../calendar/hijri';
import { useLanguage, useTranslation } from '../../i18n';
import { useMizan } from '../../store';
import { useTheme } from '../../theme';
import { Card, SegmentedControl, Stepper, Text } from '../../ui';
import { LocationPicker } from '../../features/onboarding/components/LocationPicker';
import { OnboardingFrame } from '../../features/onboarding/components/OnboardingFrame';
import { PrayerMethodPicker } from '../../features/onboarding/components/PrayerMethodPicker';
import { useOnboardingDraft } from '../../features/onboarding/DraftContext';
import { formatOffset, hijriPreview, isSuggestedMethod, suggestedCountry } from '../../features/onboarding/draft';
import { STEP_ROUTES } from '../../features/onboarding/steps';
import { useOnboardingStrings } from '../../features/onboarding/useOnboardingStrings';

type MonthMode = 'gregorian' | 'hijri';

/** Step 2: place (device or city), prayer method and Asr, month jar mode and Hijri adjustment. */
export default function LocationStep() {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const o = useOnboardingStrings();
  const today = useMizan((s) => s.today);
  const { draft, dispatch } = useOnboardingDraft();
  const next = () => router.push(STEP_ROUTES.habits);

  return (
    <OnboardingFrame
      step="location"
      title={t('onboarding.location.title')}
      body={t('onboarding.location.body')}
      primary={{ label: t('common.continue'), onPress: next }}
      secondary={draft.place ? undefined : { label: o('setLaterAction'), onPress: next, testID: 'location-skip' }}
      footerNote={draft.place ? null : o('skipLocationNote')}
    >
      <LocationPicker place={draft.place} onChange={(place) => dispatch({ type: 'setPlace', place })} />

      <PrayerMethodPicker
        method={draft.calcMethod}
        asr={draft.asrMethod}
        onMethod={(method) => dispatch({ type: 'setMethod', method })}
        onAsr={(asr) => dispatch({ type: 'setAsr', asr })}
        suggestedFor={isSuggestedMethod(draft) ? suggestedCountry(draft) : null}
      />

      <Card padding="lg">
        <View style={{ gap: theme.spacing.md }}>
          <View style={{ gap: theme.spacing.xs }}>
            <Text variant="subheading" accessibilityRole="header">
              {t('onboarding.calendar.title')}
            </Text>
            <Text variant="caption" tone="muted">
              {t('onboarding.calendar.body')}
            </Text>
          </View>
          <SegmentedControl<MonthMode>
            segments={[
              { value: 'gregorian', label: t('onboarding.calendar.gregorian') },
              { value: 'hijri', label: t('onboarding.calendar.hijri') },
            ]}
            value={draft.monthMode}
            onChange={(mode) => dispatch({ type: 'setMonthMode', mode })}
            accessibilityLabel={o('monthSection')}
            testID="month-mode"
          />
          <Text variant="caption" tone="muted">
            {draft.monthMode === 'hijri' ? t('onboarding.calendar.hijriHint') : t('onboarding.calendar.gregorianHint')}
          </Text>

          <View style={{ gap: theme.spacing.xs }}>
            <Text variant="label" tone="muted">
              {t('onboarding.calendar.offset')}
            </Text>
            <Stepper
              value={draft.hijriOffset}
              min={HIJRI_OFFSET_MIN}
              max={HIJRI_OFFSET_MAX}
              onChange={(offset) => dispatch({ type: 'setHijriOffset', offset })}
              format={(v) => (v === 0 ? o('offsetNone') : o('offsetValue', { value: formatOffset(v) }))}
              accessibilityLabel={t('onboarding.calendar.offset')}
              testID="hijri-offset"
            />
            <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
              {t('onboarding.calendar.offsetHint', { date: hijriPreview(today, draft.hijriOffset, lang) })}
            </Text>
          </View>
        </View>
      </Card>
    </OnboardingFrame>
  );
}
