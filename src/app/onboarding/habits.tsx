import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from '../../i18n';
import { useHabits, useMizan } from '../../store';
import { Card, Text } from '../../ui';
import { isRamadanSeason } from '../../features/habits/manage';
import { OnboardingFrame } from '../../features/onboarding/components/OnboardingFrame';
import { PresetPicker } from '../../features/onboarding/components/PresetPicker';
import { useOnboardingDraft } from '../../features/onboarding/DraftContext';
import { canContinue } from '../../features/onboarding/draft';
import { onboardingPresetSections, selectionCount } from '../../features/onboarding/presets';
import { STEP_ROUTES } from '../../features/onboarding/steps';
import { useOnboardingStrings } from '../../features/onboarding/useOnboardingStrings';

/** Step 3: choose a few preset habits. Sensible defaults are preselected; more than 12 gets a gentle note. */
export default function HabitsStep() {
  const { t } = useTranslation();
  const o = useOnboardingStrings();
  const { draft, dispatch } = useOnboardingDraft();
  const existing = useHabits();
  const today = useMizan((s) => s.today);
  const ramadanSeason = isRamadanSeason(today, draft.hijriOffset);
  const sections = useMemo(() => onboardingPresetSections(ramadanSeason, existing), [ramadanSeason, existing]);
  const count = selectionCount(draft.presetKeys, existing);
  const ok = canContinue(draft, 'habits') || count.active > 0;

  return (
    <OnboardingFrame
      step="habits"
      title={t('onboarding.habits.title')}
      body={t('onboarding.habits.body')}
      primary={{ label: t('common.continue'), onPress: () => router.push(STEP_ROUTES.reminders), disabled: !ok }}
      footerNote={ok ? t('onboarding.habits.selected', { count: count.active }) : o('chooseOne')}
    >
      {count.over ? (
        <Card tone="accent" padding="md">
          <Text variant="callout" accessibilityLiveRegion="polite">
            {t('onboarding.habits.overCap')}
          </Text>
        </Card>
      ) : null}
      <PresetPicker sections={sections} selected={draft.presetKeys} onToggle={(key) => dispatch({ type: 'togglePreset', key })} />
      <Text variant="caption" tone="muted">
        {o('customLater')}
      </Text>
    </OnboardingFrame>
  );
}
