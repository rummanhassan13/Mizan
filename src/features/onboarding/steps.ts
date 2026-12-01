/**
 * The four onboarding steps, their routes and order. Pure.
 */
export const ONBOARDING_STEPS = ['welcome', 'location', 'habits', 'reminders'] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];
export const STEP_TOTAL = ONBOARDING_STEPS.length;

export const STEP_ROUTES = {
  welcome: '/onboarding',
  location: '/onboarding/location',
  habits: '/onboarding/habits',
  reminders: '/onboarding/reminders',
} as const satisfies Record<OnboardingStep, string>;

/** 1-based position, for "Step 2 of 4". */
export function stepNumber(step: OnboardingStep): number {
  return ONBOARDING_STEPS.indexOf(step) + 1;
}

export function nextStep(step: OnboardingStep): OnboardingStep | null {
  return ONBOARDING_STEPS[ONBOARDING_STEPS.indexOf(step) + 1] ?? null;
}

export function previousStep(step: OnboardingStep): OnboardingStep | null {
  const i = ONBOARDING_STEPS.indexOf(step);
  return i > 0 ? ONBOARDING_STEPS[i - 1] : null;
}

/** Progress from 0 (before step 1) to 1 (on the last step). */
export function stepProgress(step: OnboardingStep): number {
  return stepNumber(step) / STEP_TOTAL;
}
