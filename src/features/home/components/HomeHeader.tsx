import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import {
  formatGregorian,
  formatHijri,
  offsetForConfirmedRamadan,
  periodLabel,
  ramadanCountdown,
  toHijri,
} from '../../../calendar/hijri';
import { addDays } from '../../../engine/dates';
import type { LocalDate, Period } from '../../../engine/types';
import { prayerLabel, useLanguage } from '../../../i18n';
import { locationFrom, nextPrayerCountdown, prayerSettingsFrom } from '../../../prayer';
import { useMizanActions, useSettings } from '../../../store';
import { useTheme } from '../../../theme';
import { Badge, Button, PressableScale, Sheet, Text } from '../../../ui';
import { isFriday, nextTickDelay, ramadanChip } from '../header';
import { useHomeStrings } from '../useHomeStrings';

export interface HomeHeaderProps {
  today: LocalDate;
  period: Period;
}

/**
 * Hijri and Gregorian dates (both, always), the month jar's name, the next
 * prayer with a live countdown (hidden without a location) and the Ramadan
 * chip with its "Confirm first day" action.
 */
export function HomeHeader({ today, period }: HomeHeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const settings = useSettings();
  const offset = settings.hijriOffset;
  const hijri = useMemo(() => toHijri(today, offset), [today, offset]);

  const dates = t('jar.dates', { hijri: formatHijri(hijri, lang), gregorian: formatGregorian(today, lang) });
  const title = periodLabel(period.key, period.mode, lang);

  return (
    <View style={{ gap: theme.spacing.sm, paddingTop: theme.spacing.sm }}>
      <View>
        <Text variant="overline" tone="muted" accessibilityLabel={dates}>
          {dates}
        </Text>
        <Text variant="title" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
          {title}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, alignItems: 'center' }}>
        <NextPrayer today={today} />
        <RamadanChipView today={today} offset={offset} hijriYear={hijri.year} />
      </View>
    </View>
  );
}

function NextPrayer({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const settings = useSettings();
  const { lat, lng } = settings;
  const prayerSettings = useMemo(() => prayerSettingsFrom(settings), [settings]);
  const [now, setNow] = useState(() => new Date());

  const next = useMemo(() => {
    const location = locationFrom({ lat, lng });
    if (!location) return null;
    try {
      return nextPrayerCountdown(location, today, now, prayerSettings, lang);
    } catch {
      return null;
    }
  }, [lat, lng, today, now, prayerSettings, lang]);

  const remaining = next?.countdown.totalMs ?? null;
  useEffect(() => {
    if (remaining == null) return;
    const timer = setTimeout(() => setNow(new Date()), nextTickDelay(remaining));
    return () => clearTimeout(timer);
  }, [remaining, now]);

  if (!next) return null;
  const name = prayerLabel(next.name, lang, { friday: isFriday(today) && next.name === 'dhuhr' });
  const label = t('jar.nextPrayer', { prayer: name, time: next.label });
  return <Badge label={label} icon="clock" tone="neutral" accessibilityLabel={label} />;
}

function RamadanChipView({ today, offset, hijriYear }: { today: LocalDate; offset: number; hijriYear: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const hs = useHomeStrings();
  const settings = useSettings();
  const { setSettings } = useMizanActions();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [justConfirmed, setJustConfirmed] = useState(false);

  const countdown = useMemo(() => ramadanCountdown(today, offset), [today, offset]);
  // Both answers live in settings, so they are backed up and wiped with everything else.
  const chip = ramadanChip({
    countdown,
    confirmed: settings.ramadanConfirmedYear === hijriYear,
    dismissedToday: settings.ramadanPromptDismissedOn === today,
  });

  if (chip.kind === 'hidden') return null;

  const confirm = (firstDay: LocalDate) => {
    setSettings({ hijriOffset: offsetForConfirmedRamadan(firstDay), ramadanConfirmedYear: hijriYear });
    setSheetOpen(false);
    setJustConfirmed(true);
  };
  const notYet = () => {
    setSettings({ ramadanPromptDismissedOn: today });
    setSheetOpen(false);
  };

  const main =
    chip.kind === 'countdown'
      ? t('jar.ramadanChip', { count: chip.days })
      : chip.kind === 'today'
        ? t('jar.ramadanToday')
        : t('jar.ramadanDay', { day: chip.day });
  const expected = chip.expected ? t('jar.ramadanExpected') : null;
  const a11y = [main, expected].filter(Boolean).join('. ');
  const offerConfirm = chip.kind !== 'countdown' && chip.offerConfirm;

  return (
    <View style={{ gap: theme.spacing.xxs, flexShrink: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
        <Badge label={main} icon="moon" tone={chip.prominent ? 'accent' : 'neutral'} solid={chip.kind !== 'countdown'} accessibilityLabel={a11y} />
        {offerConfirm ? (
          <PressableScale
            onPress={() => setSheetOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={hs('ramadanConfirmAction')}
            accessibilityHint={t('jar.confirmRamadanBody')}
            hitSlop={10}
          >
            <Text variant="caption" tone="accent" style={{ textDecorationLine: 'underline' }}>
              {hs('ramadanConfirmAction')}
            </Text>
          </PressableScale>
        ) : null}
      </View>
      {expected ? (
        <Text variant="caption" tone="faint" importantForAccessibility="no">
          {expected}
        </Text>
      ) : null}
      {justConfirmed ? (
        <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
          {hs('ramadanConfirmed')}
        </Text>
      ) : null}
      <Sheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title={t('jar.confirmRamadanTitle')}>
        <View style={{ gap: theme.spacing.md }}>
          <Text variant="body" tone="muted">
            {t('jar.confirmRamadanBody')}
          </Text>
          <Button label={t('jar.confirmRamadanYes')} onPress={() => confirm(today)} fullWidth />
          <Button label={hs('ramadanBeganYesterday')} variant="secondary" onPress={() => confirm(addDays(today, -1))} fullWidth />
          <Button label={t('jar.confirmRamadanNo')} variant="ghost" onPress={notYet} fullWidth />
        </View>
      </Sheet>
    </View>
  );
}
