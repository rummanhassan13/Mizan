import { Pressable, View } from 'react-native';
import { useTranslation } from '../../../i18n';
import { useTheme } from '../../../theme';
import { MIN_TOUCH } from '../../../theme/tokens';
import { Icon, Text, tapHaptic } from '../../../ui';

export interface Option<T extends string | number> {
  value: T;
  label: string;
  description?: string;
}

export interface OptionListProps<T extends string | number> {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Names the group for screen readers ("Calculation method"). */
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * A single-choice list (radio group) inside a settings card: full-width rows
 * with a title, an optional description and a check on the chosen one.
 */
export function OptionList<T extends string | number>({ options, value, onChange, accessibilityLabel, testID }: OptionListProps<T>) {
  const theme = useTheme();
  const { t } = useTranslation();
  const c = theme.colors;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{ backgroundColor: c.surface, borderRadius: theme.radii.lg, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}
    >
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            testID={testID ? `${testID}-${o.value}` : undefined}
            onPress={() => {
              if (selected) return;
              tapHaptic(theme.haptics);
              onChange(o.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            accessibilityLabel={[o.label, o.description, selected ? t('common.selected') : null].filter(Boolean).join(', ')}
            android_ripple={{ color: c.border }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.md,
              minHeight: MIN_TOUCH + 8,
              paddingVertical: theme.spacing.sm,
              paddingHorizontal: theme.spacing.lg,
              backgroundColor: pressed ? c.surfaceSunken : selected ? c.accentSoft : 'transparent',
              borderTopWidth: i === 0 ? 0 : 1,
              borderTopColor: c.border,
            })}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant={selected ? 'bodyStrong' : 'body'}>{o.label}</Text>
              {o.description ? (
                <Text variant="caption" tone="muted">
                  {o.description}
                </Text>
              ) : null}
            </View>
            <View style={{ width: 24, alignItems: 'center' }}>{selected ? <Icon name="check" color={c.accentText} /> : null}</View>
          </Pressable>
        );
      })}
    </View>
  );
}
