import { Stack } from 'expo-router';
import { useTheme } from '../../theme';
import { OnboardingDraftProvider } from '../../features/onboarding/DraftContext';

/**
 * Onboarding: four steps (welcome, location and calendar, habits, reminders)
 * sharing one in-memory draft. Nothing is saved as onboarded until the last step.
 */
export default function OnboardingLayout() {
  const theme = useTheme();
  return (
    <OnboardingDraftProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: theme.reducedMotion ? 'fade' : 'slide_from_right',
        }}
      />
    </OnboardingDraftProvider>
  );
}
