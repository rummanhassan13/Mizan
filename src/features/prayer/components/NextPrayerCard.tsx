import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { prayerLabel, useLanguage } from '../../../i18n';
import { countdownTo, formatCountdown, formatPrayerTime, type TodayPrayers } from '../../../prayer';
import { useTheme } from '../../../theme';
import { Card, Icon, Text } from '../../../ui';
import { isFriday } from '../rows';
import { usePrayerStrings } from '../usePrayerStrings';

/** The next prayer and a live countdown, lit in lantern gold. */
export function NextPrayerCard({ next, now, date }: { next: TodayPrayers['next']; now: Date; date: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const ps = usePrayerStrings();
  const name = prayerLabel(next.name, lang, { friday: !next.tomorrow && next.name === 'dhuhr' && isFriday(date) });
  const left = formatCountdown(countdownTo(next.time, now).totalMs, lang);
  const at = formatPrayerTime(next.time);
  const main = next.tomorrow ? ps('nextInTomorrow', { prayer: name, time: left }) : t('jar.nextPrayer', { prayer: name, time: left });
  const sub = ps('nextAt', { time: at });

  return (
    <Card tone="accent" padding="lg" testID="prayer-next">
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}
        accessible
        accessibilityLabel={`${main}, ${sub}`}
        accessibilityLiveRegion="polite"
      >
        <Icon name="clock" size={26} color={theme.colors.accentText} />
        <View style={{ flex: 1, gap: theme.spacing.xxs }}>
          <Text variant="overline" tone="accent">
            {t('prayer.next')}
          </Text>
          <Text variant="heading" testID="prayer-next-label">
            {main}
          </Text>
          <Text variant="caption" tone="muted" style={{ writingDirection: lang === 'ur' ? 'rtl' : 'ltr' }}>
            {sub}
          </Text>
        </View>
      </View>
    </Card>
  );
}
