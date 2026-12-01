import { View } from 'react-native';
import type { PresetHabit } from '../../../data/presets';
import { categoryName, presetName, useLanguage, useTranslation } from '../../../i18n';
import { useTheme } from '../../../theme';
import { Card, Chip, Sheet, Text } from '../../../ui';
import type { PresetSection } from '../manage';
import { useHabitStrings } from '../useHabitStrings';

export interface PresetPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  sections: readonly PresetSection[];
  onPick: (preset: PresetHabit) => void;
}

/** Preset habits by category, Ramadan presets highlighted in season. Added presets are disabled. */
export function PresetPickerSheet({ visible, onClose, sections, onPick }: PresetPickerSheetProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const s = useHabitStrings();
  return (
    <Sheet visible={visible} onClose={onClose} title={s('presetsTitle')} subtitle={s('presetsSubtitle')} testID="preset-sheet">
      <View style={{ gap: theme.spacing.lg }}>
        {sections.map((section) => {
          const title = section.key === 'ramadan' ? t('onboarding.habits.ramadanSection') : categoryName(section.key, lang);
          const body = (
            <View style={{ gap: theme.spacing.sm }}>
              <Text variant="subheading" accessibilityRole="header">
                {title}
              </Text>
              {section.highlighted ? (
                <Text variant="caption" tone="accent">
                  {s('ramadanNear')}
                </Text>
              ) : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
                {section.items.map(({ preset, added }) => {
                  const label = presetName(preset.key, lang) ?? preset.name;
                  const kind = preset.kind === 'bad' ? ` · ${t('habitEditor.kindBad')}` : '';
                  return (
                    <Chip
                      key={preset.key}
                      label={`${label}${kind}`}
                      category={preset.categoryKey}
                      icon={added ? 'check' : 'plus'}
                      disabled={added}
                      onPress={() => onPick(preset)}
                      accessibilityLabel={added ? `${label}. ${s('alreadyAdded')}` : `${t('common.add')} ${label}`}
                      testID={`preset-${preset.key}`}
                    />
                  );
                })}
              </View>
            </View>
          );
          return section.highlighted ? (
            <Card key={section.key} tone="accent" padding="md">
              {body}
            </Card>
          ) : (
            <View key={section.key}>{body}</View>
          );
        })}
      </View>
    </Sheet>
  );
}
