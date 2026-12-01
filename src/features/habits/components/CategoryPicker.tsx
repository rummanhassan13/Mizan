import { View } from 'react-native';
import type { CategoryKey } from '../../../engine/types';
import { categoryName, RESOURCES, useLanguage } from '../../../i18n';
import { useTheme } from '../../../theme';
import { Chip, Text } from '../../../ui';
import { CATEGORY_ORDER } from '../form';
import { useHabitStrings } from '../useHabitStrings';

export interface CategoryPickerProps {
  value: CategoryKey;
  onChange: (key: CategoryKey) => void;
  testID?: string;
}

/** The four categories as tinted chips with their etched glyphs, plus a one-line gloss of the chosen one. */
export function CategoryPicker({ value, onChange, testID }: CategoryPickerProps) {
  const theme = useTheme();
  const lang = useLanguage();
  const s = useHabitStrings();
  const gloss = RESOURCES[lang].categories[value];
  return (
    <View style={{ gap: theme.spacing.sm }} testID={testID}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }} accessibilityRole="radiogroup">
        {CATEGORY_ORDER.map((key) => (
          <Chip
            key={key}
            label={categoryName(key, lang)}
            category={key}
            icon={`category:${key}`}
            selected={value === key}
            onPress={() => onChange(key)}
            accessibilityLabel={s('categoryA11y', { name: `${categoryName(key, lang)}, ${RESOURCES[lang].categories[key].short}` })}
            testID={testID ? `${testID}-${key}` : undefined}
          />
        ))}
      </View>
      <Text variant="caption" tone="muted">
        {gloss.short}. {gloss.description}
      </Text>
    </View>
  );
}
