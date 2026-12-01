import { router } from 'expo-router';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, View } from 'react-native';
import { formatGregorian, formatHijri, toHijri } from '../../calendar/hijri';
import { PRESETS } from '../../data/presets';
import { NextPrayerCard } from '../../features/prayer/components/NextPrayerCard';
import { PrayerRowView, SunriseRow } from '../../features/prayer/components/PrayerRowView';
import { refreshPrayerRemindersSoon } from '../../features/prayer/reminders';
import { nextTickDelay, placeText, prayerRows, type PrayerRow } from '../../features/prayer/rows';
import { usePrayerStrings } from '../../features/prayer/usePrayerStrings';
import { useLanguage } from '../../i18n';
import { countryName } from '../../location/countries';
import {
  asrLabel,
  findSalahHabit,
  locationFrom,
  methodName,
  prayerLogsOn,
  prayerSettingsFrom,
  todaysPrayers,
} from '../../prayer';
import { getBoundMizanStore, presetInput, useHabitChips, useHabits, useMizan, useMizanActions, useSettings, useToday } from '../../store';
import { useTheme } from '../../theme';
import { Button, Card, EmptyState, Header, ListItem, Screen, Text, impactHaptic, tapHaptic } from '../../ui';

/**
 * Prayer times: today's five prayers with their logged state (each salah log
 * says which prayer it was for), the next prayer with a live countdown,
 * sunrise, both dates, the place, and the calculation and Asr methods always
 * on show. Tapping a prayer logs that prayer; long-pressing a prayed one
 * undoes that prayer.
 */
export default function PrayerScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const ps = usePrayerStrings();
  const today = useToday();
  const settings = useSettings();
  const habits = useHabits({ includeArchived: true });
  const logs = useMizan((s) => s.logs);
  const chips = useHabitChips();
  const { logPrayer, undoPrayer, addHabit, restoreHabit } = useMizanActions();

  const salah = findSalahHabit(habits);
  const salahId = salah?.id ?? null;
  const archivedSalah = salah ? null : (habits.find((h) => h.presetKey === 'salah' && h.archivedOn) ?? null);
  const logged = useMemo(() => (salahId ? prayerLogsOn(logs, salahId, today) : 0), [logs, salahId, today]);
  const excused = salah ? (chips.find((c) => c.habit.id === salah.id)?.excused ?? false) : false;

  const { lat, lng } = settings;
  const location = useMemo(() => locationFrom({ lat, lng }), [lat, lng]);
  const prayerSettings = useMemo(() => prayerSettingsFrom(settings), [settings]);
  const [now, setNow] = useState(() => new Date());

  const day = useMemo(() => {
    if (!location) return null;
    try {
      return todaysPrayers(location, today, prayerSettings, logged, now);
    } catch {
      return null;
    }
  }, [location, today, prayerSettings, logged, now]);

  // Tick when the countdown label changes; refresh on return to the app.
  const remaining = day ? Math.max(0, day.next.time.getTime() - now.getTime()) : null;
  useEffect(() => {
    if (remaining == null) return;
    const timer = setTimeout(() => setNow(new Date()), nextTickDelay(remaining));
    return () => clearTimeout(timer);
  }, [remaining, now]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setNow(new Date());
    });
    return () => sub.remove();
  }, []);
  // A new day (midnight, or the store catching up after a resume): re-read the clock.
  useEffect(
    () =>
      getBoundMizanStore().subscribe((s, prev) => {
        if (s.today !== prev.today) setNow(new Date());
      }),
    [],
  );

  const rows = useMemo(
    () => (day ? prayerRows(day, { hasSalah: !!salah, adjustments: settings.prayerAdjustments, date: today }) : []),
    [day, salah, settings.prayerAdjustments, today],
  );

  const onRowPress = (row: PrayerRow) => {
    if (!salah || row.action !== 'log') return;
    try {
      if (logPrayer(salah.id, row.name)) {
        impactHaptic(theme.haptics);
        refreshPrayerRemindersSoon();
      }
    } catch {
      // The habit changed underneath us (archived elsewhere); the screen re-renders from the store.
    }
  };
  const onUndo = (row: PrayerRow) => {
    if (!salah || row.action !== 'undo') return;
    if (undoPrayer(salah.id, row.name)) {
      tapHaptic(theme.haptics);
      refreshPrayerRemindersSoon();
    }
  };
  const addSalah = () => {
    try {
      if (archivedSalah) restoreHabit(archivedSalah.id);
      else {
        const preset = PRESETS.find((p) => p.key === 'salah');
        if (preset) addHabit(presetInput(preset));
      }
      refreshPrayerRemindersSoon();
    } catch {
      router.push('/habit/new');
    }
  };

  const hijri = toHijri(today, settings.hijriOffset);
  const dates = t('jar.dates', { hijri: formatHijri(hijri, lang), gregorian: formatGregorian(today, lang) });
  const place = placeText(settings, settings.countryCode ? countryName(settings.countryCode, lang) : null);

  const header = (
    <Header
      title={t('prayer.title')}
      subtitle={dates}
      subtitlePosition="above"
      actions={[{ icon: 'settings', accessibilityLabel: t('prayer.settingsLink'), onPress: () => router.push('/settings/prayer'), testID: 'prayer-settings' }]}
    />
  );

  return (
    <Screen header={header} edges={['top', 'left', 'right']} gap={theme.spacing.lg} testID="prayer-screen">
      {!location ? (
        <EmptyState
          icon="location"
          title={t('prayer.noLocationTitle')}
          body={t('prayer.noLocationBody')}
          actionLabel={t('prayer.setLocation')}
          onAction={() => router.push('/settings/location')}
        />
      ) : !day ? (
        <Card tone="sunken">
          <Text variant="body" tone="muted">
            {ps('timesUnavailable')}
          </Text>
        </Card>
      ) : (
        <>
          <NextPrayerCard next={day.next} now={now} date={today} />

          {excused ? (
            <Card tone="sunken" padding="md">
              <Text variant="caption" tone="muted">
                {ps('excusedNote')}
              </Text>
            </Card>
          ) : null}

          <Card padding="sm" testID="prayer-list">
            <View style={{ gap: theme.spacing.xxs }}>
              {rows.map((row) => (
                <Fragment key={row.name}>
                  <PrayerRowView row={row} onPress={onRowPress} onUndo={onUndo} />
                  {row.name === 'fajr' ? <SunriseRow time={day.sunrise} /> : null}
                </Fragment>
              ))}
            </View>
          </Card>

          {salah ? (
            <Text variant="caption" tone="faint" align="center">
              {ps('logHint')}
            </Text>
          ) : (
            <Card tone="raised" testID="prayer-no-salah">
              <View style={{ gap: theme.spacing.sm }}>
                <Text variant="subheading">{ps('noSalahTitle')}</Text>
                <Text variant="body" tone="muted">
                  {ps('noSalahBody')}
                </Text>
                <Button
                  label={archivedSalah ? ps('restoreSalah') : ps('addSalah')}
                  icon="plus"
                  variant="secondary"
                  onPress={addSalah}
                  testID="prayer-add-salah"
                />
              </View>
            </Card>
          )}
        </>
      )}

      <Card padding="sm">
        <View>
          {place ? (
            <ListItem
              icon="location"
              title={t('prayer.location', { place })}
              chevron
              onPress={() => router.push('/settings/location')}
              testID="prayer-location"
            />
          ) : null}
          <ListItem
            icon="moon"
            title={t('prayer.method', { method: methodName(settings.calcMethod, lang) })}
            subtitle={t('prayer.asrMethod', { asr: asrLabel(settings.asrMethod, lang) })}
            chevron
            onPress={() => router.push('/settings/prayer')}
            accessibilityHint={t('prayer.settingsLink')}
            testID="prayer-method"
          />
        </View>
      </Card>
      <Text variant="caption" tone="faint" align="center" style={{ paddingBottom: theme.spacing.lg }}>
        {`${t('prayer.differenceNote')} ${ps('localTimeNote')}`}
      </Text>

    </Screen>
  );
}
