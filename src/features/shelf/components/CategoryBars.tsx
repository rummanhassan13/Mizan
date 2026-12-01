import { View } from 'react-native';
import { categoryName, useLanguage } from '../../../i18n';
import { useTheme } from '../../../theme';
import { Icon, Text } from '../../../ui';
import type { CategoryBar } from '../review';
import { useShelfStrings } from '../useShelfStrings';

/**
 * Marbles by category as thin glass-coloured bars, each with the category's
 * etched symbol so colour is never the only signal. No axes, no gridlines.
 */
export function CategoryBars({ bars }: { bars: readonly CategoryBar[] }) {
  const theme = useTheme();
  const lang = useLanguage();
  const ss = useShelfStrings();

  if (bars.length === 0) {
    return (
      <Text variant="body" tone="muted">
        {ss('noMarbles')}
      </Text>
    );
  }

  return (
    <View style={{ gap: theme.spacing.md }}>
      {bars.map((b) => {
        const colours = theme.colors.category[b.key];
        const name = categoryName(b.key, lang);
        return (
          <View
            key={b.key}
            accessible
            accessibilityLabel={ss('categoryA11y', { category: name, count: b.count })}
            style={{ gap: theme.spacing.xs }}
            testID={`review-bar-${b.key}`}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
              <Icon name={`category:${b.key}`} size={18} color={colours.text} />
              <Text variant="label" style={{ flex: 1 }} numberOfLines={2}>
                {name}
              </Text>
              <Text variant="numeric" style={{ color: colours.text }}>
                {String(b.count)}
              </Text>
            </View>
            <View style={{ height: 8, borderRadius: theme.radii.pill, backgroundColor: colours.soft, overflow: 'hidden' }}>
              <View
                style={{
                  width: `${Math.max(4, Math.round(b.ratio * 100))}%`,
                  height: '100%',
                  borderRadius: theme.radii.pill,
                  backgroundColor: colours.base,
                }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}
