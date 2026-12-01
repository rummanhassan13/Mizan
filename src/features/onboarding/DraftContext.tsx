import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from 'react';
import { useLanguage } from '../../i18n';
import { useMizan, useSettings } from '../../store';
import { isRamadan } from '../habits/manage';
import { draftReducer, initialDraft, type DraftAction, type OnboardingDraft } from './draft';

interface DraftContextValue {
  draft: OnboardingDraft;
  dispatch: Dispatch<DraftAction>;
}

const DraftContext = createContext<DraftContextValue | null>(null);

/**
 * Holds the onboarding choices across the four step screens. Seeded from
 * saved settings, so a name and language kept before an RTL restart come back.
 */
export function OnboardingDraftProvider({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const today = useMizan((s) => s.today);
  const language = useLanguage();
  const [draft, dispatch] = useReducer(draftReducer, undefined, () =>
    initialDraft({ settings, language, inRamadan: isRamadan(today, settings.hijriOffset) }),
  );
  return <DraftContext.Provider value={{ draft, dispatch }}>{children}</DraftContext.Provider>;
}

export function useOnboardingDraft(): DraftContextValue {
  const value = useContext(DraftContext);
  if (!value) throw new Error('useOnboardingDraft must be used inside OnboardingDraftProvider (src/app/onboarding/_layout.tsx).');
  return value;
}
