import { View } from 'react-native';
import { useLanguage, useTranslation } from '../../../i18n';
import { formatPrayerTime, PRAYERS, prayerName, prayerTimesFor, type Location, type PrayerSettings } from '../../../prayer';
import { useTheme } from '../../../theme';
import { Text } from '../../../ui';
import type { LocalDate } from '../../../engine/types';
import { useSettingsStrings } from '../useSettingsStrings';

export interface PrayerPreviewProps {
  location: Location | null;
  date: LocalDate;
  settings: PrayerSettings;
}

/** Today's five prayer times (and sunrise) for the given settings. */
export function PrayerPreview({ location, date, settings }: PrayerPreviewProps) {
  const theme = useTheme();
  const lang = useLanguage();
  const { t } = useTranslation();
  const s = useSettingsStrings();
  if (!location) {
    return (
      <Text variant="callout" tone="muted">
        {s('previewNoLocation')}
      </Text>
    );
  }
  let times: ReturnType<typeof prayerTimesFor> | null = null;
  try {
    times = prayerTimesFor(location, date, settings);
  } catch {
    times = null;
  }
  if (!times) return null;
  const rows: ('fajr' | 'sunrise' | (typeof PRAYERS)[number])[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  return (
    <View accessibilityLabel={s('previewTitle')} style={{ gap: theme.spacing.xs }} testID="prayer-preview">
      {rows.map((p) => {
        const time = times[p];
        const label = p === 'sunrise' ? t('prayers.sunrise') : prayerName(p, lang);
        const value = Number.isNaN(time.getTime()) ? '—' : formatPrayerTime(time);
        return (
          <View
            key={p}
            accessible
            accessibilityLabel={`${label}, ${value}`}
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: theme.spacing.xxs }}
          >
            <Text variant={p === 'sunrise' ? 'callout' : 'body'} tone={p === 'sunrise' ? 'muted' : 'default'}>
              {label}
            </Text>
            <Text variant="numeric" tone={p === 'sunrise' ? 'muted' : 'default'}>
              {value}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
