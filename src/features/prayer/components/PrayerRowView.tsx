import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { prayerLabel, useLanguage } from '../../../i18n';
import { formatPrayerTime } from '../../../prayer';
import { useTheme } from '../../../theme';
import { MIN_TOUCH } from '../../../theme/tokens';
import { Badge, Icon, PressableScale, Text } from '../../../ui';
import { signedMinutes, type PrayerRow } from '../rows';
import { usePrayerStrings } from '../usePrayerStrings';

export interface PrayerRowViewProps {
  row: PrayerRow;
  onPress?: (row: PrayerRow) => void;
  onUndo?: (row: PrayerRow) => void;
}

/**
 * One prayer: a pip (gold and ticked once prayed), its name, "Now" / "Next"
 * marks, any masjid adjustment, and the time. The next prayer is lit softly.
 * Unlogged prayers carry no warning colour: nothing here scolds.
 */
export function PrayerRowView({ row, onPress, onUndo }: PrayerRowViewProps) {
  const theme = useTheme();
  const c = theme.colors;
  const { t } = useTranslation();
  const lang = useLanguage();
  const ps = usePrayerStrings();
  const name = prayerLabel(row.name, lang, { friday: row.jumuah });
  const time = formatPrayerTime(row.time);
  const upcoming = row.state === 'upcoming';

  const a11yLabel = row.logged
    ? ps('rowA11yLogged', { prayer: name, time })
    : upcoming
      ? ps('rowA11yUpcoming', { prayer: name, time })
      : ps('rowA11yNotLogged', { prayer: name, time });
  const marks = [row.state === 'current' ? t('prayer.now') : null, row.isNext ? t('prayer.next') : null].filter(Boolean);
  const fullLabel = [a11yLabel, ...marks].join('. ');

  const pip = (
    <View
      style={{
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: row.logged ? c.accent : 'transparent',
        borderWidth: row.logged ? 0 : 1.5,
        borderColor: upcoming ? c.border : c.borderStrong,
      }}
    >
      {row.logged ? <Icon name="check" size={16} color={c.textOnAccent} strokeWidth={2.4} /> : null}
    </View>
  );

  const content = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        minHeight: MIN_TOUCH + 8,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: theme.spacing.sm,
        borderRadius: theme.radii.lg,
        borderWidth: 1,
        borderColor: row.isNext ? c.accent : 'transparent',
        backgroundColor: row.isNext ? c.accentSoft : 'transparent',
      }}
    >
      {pip}
      <View style={{ flex: 1, minWidth: 0, gap: theme.spacing.xxs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          <Text variant="subheading" tone={upcoming && !row.isNext ? 'muted' : 'default'} style={{ fontFamily: theme.fonts.heading }}>
            {name}
          </Text>
          {row.state === 'current' ? <Badge label={t('prayer.now')} tone="success" /> : null}
          {row.isNext ? <Badge label={t('prayer.next')} tone="accent" solid /> : null}
        </View>
        {row.logged || row.adjustment !== 0 ? (
          <Text variant="caption" tone="muted">
            {[row.logged ? t('prayer.logged') : null, row.adjustment !== 0 ? t('prayer.adjusted', { minutes: signedMinutes(row.adjustment) }) : null]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        ) : null}
      </View>
      <Text variant="numeric" tone={upcoming && !row.isNext ? 'muted' : 'default'} style={{ writingDirection: 'ltr' }}>
        {time}
      </Text>
    </View>
  );

  const tappable = row.action === 'log' || row.action === 'logThrough';
  const undoable = row.action === 'undo';
  if (!tappable && !undoable) {
    return (
      <View accessible accessibilityLabel={fullLabel} testID={`prayer-row-${row.name}`}>
        {content}
      </View>
    );
  }

  return (
    <PressableScale
      onPress={tappable ? () => onPress?.(row) : undefined}
      onLongPress={undoable ? () => onUndo?.(row) : undefined}
      accessibilityRole="button"
      accessibilityLabel={fullLabel}
      accessibilityHint={tappable ? `${t('prayer.markPrayed', { prayer: name })}. ${ps('rowHintLog')}` : ps('rowHintUndo')}
      accessibilityState={{ checked: row.logged }}
      accessibilityActions={undoable ? [{ name: 'longpress', label: t('prayer.unmarkPrayed', { prayer: name }) }] : undefined}
      onAccessibilityAction={(e) => {
        if (undoable && e.nativeEvent.actionName === 'longpress') onUndo?.(row);
      }}
      testID={`prayer-row-${row.name}`}
    >
      {content}
    </PressableScale>
  );
}

/** Sunrise, shown quietly between Fajr and Dhuhr: the end of Fajr's time. */
export function SunriseRow({ time }: { time: Date }) {
  const theme = useTheme();
  const lang = useLanguage();
  const label = prayerLabel('sunrise', lang);
  const text = formatPrayerTime(time);
  return (
    <View
      accessible
      accessibilityLabel={`${label}, ${text}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.xxs }}
      testID="prayer-sunrise"
    >
      <View style={{ width: 26, alignItems: 'center' }}>
        <Icon name="sun" size={16} color={theme.colors.textFaint} />
      </View>
      <Text variant="caption" tone="faint" style={{ flex: 1 }}>
        {label}
      </Text>
      <Text variant="caption" tone="faint" style={{ writingDirection: 'ltr' }}>
        {text}
      </Text>
    </View>
  );
}
