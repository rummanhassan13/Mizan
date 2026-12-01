import { router } from 'expo-router';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, View } from 'react-native';
import { formatGregorian, formatHijri, toHijri } from '../../calendar/hijri';
import { PRESETS } from '../../data/presets';
import { NextPrayerCard } from '../../features/prayer/components/NextPrayerCard';
import { PrayerRowView, SunriseRow } from '../../features/prayer/components/PrayerRowView';
import { refreshPrayerRemindersSoon } from '../../features/prayer/reminders';
import { canUndoLastPrayer, nextTickDelay, placeText, prayerRows, prayersToMark, type PrayerRow } from '../../features/prayer/rows';
import { joinNames, markThroughLabel } from '../../features/prayer/strings';
import { usePrayerStrings } from '../../features/prayer/usePrayerStrings';
import { prayerLabel, useLanguage } from '../../i18n';
import { countryName } from '../../location/countries';
import {
  asrLabel,
  findSalahHabit,
  locationFrom,
  methodName,
  prayerSettingsFrom,
  salahUnitsOn,
  todaysPrayers,
} from '../../prayer';
import { presetInput, useHabitChips, useHabits, useMizan, useMizanActions, useSettings, useToday } from '../../store';
import { useTheme } from '../../theme';
import { Button, Card, EmptyState, Header, ListItem, Screen, Sheet, Text, impactHaptic, tapHaptic } from '../../ui';

/**
 * Prayer times: today's five prayers with their logged state (salah units in
 * order), the next prayer with a live countdown, sunrise, both dates, the
 * place, and the calculation and Asr methods always on show.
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
  const { logDone, undoToday, addHabit, restoreHabit } = useMizanActions();

  const salah = findSalahHabit(habits);
  const archivedSalah = salah ? null : (habits.find((h) => h.presetKey === 'salah' && h.archivedOn) ?? null);
  const units = salah ? salahUnitsOn(logs, salah.id, today) : 0;
  const canUndoLast = salah ? canUndoLastPrayer(logs, salah.id, today) : false;
  const excused = salah ? (chips.find((c) => c.habit.id === salah.id)?.excused ?? false) : false;

  const { lat, lng } = settings;
  const location = useMemo(() => locationFrom({ lat, lng }), [lat, lng]);
  const prayerSettings = useMemo(() => prayerSettingsFrom(settings), [settings]);
  const [now, setNow] = useState(() => new Date());

  const day = useMemo(() => {
    if (!location) return null;
    try {
      return todaysPrayers(location, today, prayerSettings, units, now);
    } catch {
      return null;
    }
  }, [location, today, prayerSettings, units, now]);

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
  useEffect(() => setNow(new Date()), [today]);

  const rows = useMemo(
    () =>
      day
        ? prayerRows(day, { hasSalah: !!salah, canUndoLast, adjustments: settings.prayerAdjustments, date: today })
        : [],
    [day, salah, canUndoLast, settings.prayerAdjustments, today],
  );

  const [confirm, setConfirm] = useState<PrayerRow | null>(null);

  const log = (count: number) => {
    if (!salah) return;
    try {
      for (let i = 0; i < count; i++) logDone(salah.id, 1);
      impactHaptic(theme.haptics);
      refreshPrayerRemindersSoon();
    } catch {
      // The habit changed underneath us (archived elsewhere); the screen re-renders from the store.
    }
  };
  const onRowPress = (row: PrayerRow) => {
    if (row.action === 'log') log(1);
    else if (row.action === 'logThrough') setConfirm(row);
  };
  const onUndo = () => {
    if (!salah) return;
    if (undoToday(salah.id)) {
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

  const confirmNames = confirm
    ? prayersToMark(rows, confirm.name).map((n) => prayerLabel(n, lang, { friday: confirm.jumuah && n === 'dhuhr' }))
    : [];
  const confirmName = confirm ? prayerLabel(confirm.name, lang, { friday: confirm.jumuah }) : '';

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

      <Sheet
        visible={confirm != null}
        onClose={() => setConfirm(null)}
        title={ps('inOrderTitle', { prayer: confirmName })}
        testID="prayer-confirm"
      >
        <View style={{ gap: theme.spacing.md }}>
          <Text variant="body">
            {ps('inOrderBody', { prayer: confirmName, earlier: joinNames(confirmNames.slice(0, -1), lang) })}
          </Text>
          <Button
            label={markThroughLabel(confirmNames.length, lang)}
            fullWidth
            onPress={() => {
              const n = confirm?.unitsToLog ?? 0;
              setConfirm(null);
              log(n);
            }}
            testID="prayer-confirm-all"
          />
          <Button
            label={ps('markOne')}
            variant="secondary"
            fullWidth
            onPress={() => {
              setConfirm(null);
              log(1);
            }}
            testID="prayer-confirm-one"
          />
          <Button label={t('common.cancel')} variant="ghost" fullWidth onPress={() => setConfirm(null)} />
        </View>
      </Sheet>
    </Screen>
  );
}
