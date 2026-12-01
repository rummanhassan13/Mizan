import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ramadanCountdown } from '../../../calendar/hijri';
import { dailyItem } from '../../../content';
import type { LocalDate } from '../../../engine/types';
import { useHabits, useSettings } from '../../../store';
import { useTheme } from '../../../theme';
import { Card, Icon, Text } from '../../../ui';
import { itemTypeKey, userCategories } from '../daily';
import { useHomeStrings } from '../useHomeStrings';

/** Today's ayah or hadith as a one-line teaser: type and reference; tap opens /daily. */
export function DailyTeaser({ today }: { today: LocalDate }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const hs = useHomeStrings();
  const habits = useHabits();
  const { hijriOffset } = useSettings();
  const categories = useMemo(() => userCategories(habits), [habits]);
  const item = useMemo(() => {
    try {
      return dailyItem(today, categories, { ramadan: ramadanCountdown(today, hijriOffset).inRamadan });
    } catch {
      return null;
    }
  }, [today, categories, hijriOffset]);

  if (!item) return null;
  const type = t(itemTypeKey(item));
  return (
    <Card
      onPress={() => router.push('/daily')}
      accessibilityLabel={`${t('jar.dailyCard')}. ${type}, ${item.citation}`}
      accessibilityHint={hs('dailyOpen')}
      padding="md"
      testID="home-daily-teaser"
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        <Icon name="sparkle" size={22} color={theme.colors.accentText} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="label">{t('jar.dailyCard')}</Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {`${type} · ${item.citation}`}
          </Text>
        </View>
        <Icon name="chevron" size={18} color={theme.colors.textFaint} />
      </View>
    </Card>
  );
}
