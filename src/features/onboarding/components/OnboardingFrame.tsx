import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslation } from '../../../i18n';
import { useTheme } from '../../../theme';
import { Button, IconButton, Screen, Text } from '../../../ui';
import { ONBOARDING_STEPS, previousStep, STEP_TOTAL, stepNumber, type OnboardingStep } from '../steps';

export interface FrameAction {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
}

export interface OnboardingFrameProps {
  step: OnboardingStep;
  title: string;
  body?: string;
  children?: ReactNode;
  primary?: FrameAction;
  secondary?: FrameAction;
  /** Note shown above the buttons (e.g. why Continue is disabled). */
  footerNote?: string | null;
  showBack?: boolean;
}

/** Step frame: back button, four-segment progress, title and body, and the pinned Continue button. */
export function OnboardingFrame({ step, title, body, children, primary, secondary, footerNote, showBack = true }: OnboardingFrameProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const current = stepNumber(step);
  const canGoBack = showBack && previousStep(step) !== null;
  const stepLabel = t('onboarding.stepOf', { current, total: STEP_TOTAL });

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, minHeight: 48 }}>
      {canGoBack ? (
        <IconButton icon="back" accessibilityLabel={t('common.back')} onPress={() => router.back()} testID="onboarding-back" />
      ) : (
        <View style={{ width: 8 }} />
      )}
      <View
        style={{ flex: 1, flexDirection: 'row', gap: theme.spacing.xs }}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={stepLabel}
        accessibilityValue={{ min: 1, max: STEP_TOTAL, now: current }}
      >
        {ONBOARDING_STEPS.map((s, i) => (
          <View
            key={s}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              backgroundColor: i < current ? theme.colors.accent : theme.colors.border,
            }}
          />
        ))}
      </View>
      <Text variant="caption" tone="muted" importantForAccessibility="no">
        {stepLabel}
      </Text>
    </View>
  );

  const footer =
    primary || secondary ? (
      <>
        {footerNote ? (
          <Text variant="caption" tone="muted" align="center" accessibilityLiveRegion="polite">
            {footerNote}
          </Text>
        ) : null}
        {primary ? (
          <Button
            label={primary.label}
            onPress={primary.onPress}
            disabled={primary.disabled}
            loading={primary.loading}
            size="lg"
            fullWidth
            testID={primary.testID ?? 'onboarding-continue'}
          />
        ) : null}
        {secondary ? (
          <Button
            label={secondary.label}
            onPress={secondary.onPress}
            disabled={secondary.disabled}
            variant="ghost"
            fullWidth
            testID={secondary.testID ?? 'onboarding-secondary'}
          />
        ) : null}
      </>
    ) : undefined;

  return (
    <Screen header={header} footer={footer} keyboardAvoiding>
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {body ? (
          <Text variant="body" tone="muted">
            {body}
          </Text>
        ) : null}
      </View>
      {children}
    </Screen>
  );
}
