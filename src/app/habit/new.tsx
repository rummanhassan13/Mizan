import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useLanguage } from '../../i18n';
import { emptyForm, formFromPreset } from '../../features/habits/form';
import { categoryParam, findPreset, stringParam } from '../../features/habits/manage';
import { HabitEditor } from '../../features/habits/components/HabitEditor';

/**
 * New habit. Optional params: `presetKey` (start from a preset),
 * `categoryKey` and `kind` ('good' | 'bad') to prefill a blank habit.
 */
export default function NewHabitScreen() {
  const params = useLocalSearchParams<{ presetKey?: string; categoryKey?: string; kind?: string }>();
  const lang = useLanguage();
  const [initial] = useState(() => {
    const preset = findPreset(stringParam(params.presetKey));
    if (preset) return formFromPreset(preset, lang);
    return emptyForm(categoryParam(params.categoryKey), stringParam(params.kind) === 'bad' ? 'bad' : 'good');
  });
  return <HabitEditor initial={initial} />;
}
