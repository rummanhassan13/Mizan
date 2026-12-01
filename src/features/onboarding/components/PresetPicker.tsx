import { View } from 'react-native';
import { categoryName, presetName, useLanguage, useTranslation } from '../../../i18n';
import { useTheme } from '../../../theme';
import { Card, Chip, Text } from '../../../ui';
import type { PresetSection } from '../../habits/manage';
import { useOnboardingStrings } from '../useOnboardingStrings';

export interface PresetPickerProps {
  sections: readonly PresetSection[];
  selected: readonly string[];
  onToggle: (key: string) => void;
}

/** Preset chips by category: habits to build first, then habits to leave; Ramadan presets highlighted in season. */
export function PresetPicker({ sections, selected, onToggle }: PresetPickerProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const o = useOnboardingStrings();

  return (
    <View style={{ gap: theme.spacing.lg }}>
      {sections.map((section) => {
        const title = section.key === 'ramadan' ? t('onboarding.habits.ramadanSection') : categoryName(section.key, lang);
        const build = section.items.filter((i) => i.preset.kind === 'good');
        const leave = section.items.filter((i) => i.preset.kind === 'bad');
        const chips = (items: typeof section.items) => (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
            {items.map(({ preset, added }) => {
              const label = presetName(preset.key, lang) ?? preset.name;
              return (
                <Chip
                  key={preset.key}
                  label={label}
                  category={preset.categoryKey}
                  selected={added || selected.includes(preset.key)}
                  disabled={added}
                  onPress={() => onToggle(preset.key)}
                  testID={`onboarding-preset-${preset.key}`}
                />
              );
            })}
          </View>
        );
        const body = (
          <View style={{ gap: theme.spacing.sm }}>
            <Text variant="subheading" accessibilityRole="header">
              {title}
            </Text>
            {section.highlighted ? (
              <Text variant="caption" tone="accent">
                {o('ramadanNear')}
              </Text>
            ) : null}
            {build.length ? chips(build) : null}
            {leave.length ? (
              <>
                <Text variant="label" tone="muted">
                  {t('onboarding.habits.leaveSection')}
                </Text>
                {chips(leave)}
              </>
            ) : null}
          </View>
        );
        return (
          <Card key={section.key} tone={section.highlighted ? 'accent' : 'surface'} padding="md">
            {body}
          </Card>
        );
      })}
    </View>
  );
}
