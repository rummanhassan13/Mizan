import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { changeLanguage, layoutNeedsRestart, restartApp, useTranslation, type AppLanguage } from '../../i18n';
import { useMizanActions } from '../../store';
import { useTheme } from '../../theme';
import { Button, Card, SegmentedControl, Text, TextField } from '../../ui';
import { OnboardingFrame } from '../../features/onboarding/components/OnboardingFrame';
import { useOnboardingDraft } from '../../features/onboarding/DraftContext';
import { earlySettingsPatch } from '../../features/onboarding/draft';
import { STEP_ROUTES } from '../../features/onboarding/steps';
import { useOnboardingStrings } from '../../features/onboarding/useOnboardingStrings';

type RestartState = 'none' | 'offer' | 'later' | 'failed';

/** Step 1: welcome, name, language, and the note that the jar is a mirror, not a measure. */
export default function WelcomeStep() {
  const { t } = useTranslation();
  const theme = useTheme();
  const o = useOnboardingStrings();
  const { draft, dispatch } = useOnboardingDraft();
  const { setSettings } = useMizanActions();
  // Offered straight away when the layout direction doesn't match the language
  // yet: after "Delete everything" or "Forgot PIN" from Urdu, settings reset to
  // English but the app is still laid out right to left until it restarts.
  const [restart, setRestart] = useState<RestartState>(() => (layoutNeedsRestart(draft.language) ? 'offer' : 'none'));

  const chooseLanguage = async (language: AppLanguage) => {
    if (language === draft.language) return;
    dispatch({ type: 'setLanguage', language });
    // Saved now so the choice (and the name) survive the layout restart.
    setSettings(earlySettingsPatch({ ...draft, language }));
    const result = await changeLanguage(language);
    setRestart(result.needsRestart ? 'offer' : 'none');
  };

  const restartNow = async () => {
    setSettings(earlySettingsPatch(draft));
    const ok = await restartApp();
    if (!ok) setRestart('failed');
  };

  const next = () => {
    setSettings(earlySettingsPatch(draft));
    router.push(STEP_ROUTES.location);
  };

  return (
    <OnboardingFrame
      step="welcome"
      title={t('onboarding.welcome.title')}
      body={t('onboarding.welcome.body')}
      primary={{ label: t('common.continue'), onPress: next }}
    >
      <TextField
        label={t('onboarding.welcome.name')}
        placeholder={t('onboarding.welcome.namePlaceholder')}
        value={draft.name}
        onChangeText={(name) => dispatch({ type: 'setName', name })}
        autoCapitalize="words"
        autoComplete="given-name"
        returnKeyType="done"
        maxLength={40}
        testID="onboarding-name"
      />

      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="label" tone="muted">
          {t('onboarding.welcome.language')}
        </Text>
        <SegmentedControl<AppLanguage>
          segments={[
            { value: 'en', label: t('settings.languageEnglish'), accessibilityLabel: 'English' },
            { value: 'ur', label: t('settings.languageUrdu'), accessibilityLabel: 'اردو، Urdu' },
          ]}
          value={draft.language}
          onChange={(l) => void chooseLanguage(l)}
          accessibilityLabel={t('onboarding.welcome.language')}
          testID="onboarding-language"
        />
      </View>

      {restart !== 'none' ? (
        <Card tone="raised" padding="lg">
          <View style={{ gap: theme.spacing.sm }} accessibilityLiveRegion="polite">
            <Text variant="subheading">{t('common.restart.title')}</Text>
            <Text variant="callout" tone="muted">
              {draft.language === 'ur' ? o('urduRtlNote') : t('common.restart.body')}
            </Text>
            {restart === 'offer' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                <Button label={t('common.restart.action')} size="sm" onPress={() => void restartNow()} testID="onboarding-restart" />
                <Button label={t('common.restart.later')} size="sm" variant="ghost" onPress={() => setRestart('later')} />
              </View>
            ) : (
              <Text variant="caption" tone="muted">
                {restart === 'failed' ? o('restartFailed') : o('restartedLater')}
              </Text>
            )}
          </View>
        </Card>
      ) : null}

      <Card tone="accent" padding="lg">
        <Text variant="callout">{t('onboarding.welcome.mirrorNote')}</Text>
      </Card>
    </OnboardingFrame>
  );
}
