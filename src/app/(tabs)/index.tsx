import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { ramadanCountdown, toHijri } from '../../calendar/hijri';
import { homeLayout } from '../../features/home/layout';
import { DailyTeaser } from '../../features/home/components/DailyTeaser';
import { HabitList } from '../../features/home/components/HabitList';
import { HomeHeader } from '../../features/home/components/HomeHeader';
import { JarStage } from '../../features/home/components/JarStage';
import { onHomeEvent } from '../../features/home/homeEvents';
import { homeOpeningLine, lineForEvent, pickHomeLine, type DatedLine, type LogEvent } from '../../features/home/lines';
import { refreshRemindersSoon } from '../../features/home/reminders';
import { useHomeStrings } from '../../features/home/useHomeStrings';
import { useLanguage } from '../../i18n';
import {
  getBoundMizanStore,
  selectCurrentJar,
  useCurrentJar,
  useHabits,
  useOpenExcused,
  useSettings,
  useToday,
} from '../../store';
import { useTheme } from '../../theme';
import { Button, Card, EmptyState, Screen, Text } from '../../ui';

/**
 * The jar screen: the heart of the app. Dates and next prayer, the month jar
 * in its arch, one motivation line, today's reminder and the habit chips.
 */
export default function JarHome() {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const hs = useHomeStrings();
  const today = useToday();
  const settings = useSettings();
  const current = useCurrentJar();
  const habits = useHabits();
  const openExcused = useOpenExcused();
  const window = useWindowDimensions();
  const { jarWidth, jarHeight } = homeLayout(window.width, window.height);

  const [eventLine, setEventLine] = useState<DatedLine | null>(null);

  const onEvent = useCallback(
    (event: LogEvent) => {
      const line = lineForEvent(event, lang, today);
      if (line) setEventLine({ date: today, line });
    },
    [lang, today],
  );

  // Tawbah made on the sheet: the jar plays the pearl by itself; add a mercy line.
  useEffect(
    () =>
      onHomeEvent((e) => {
        if (e.type !== 'tawbah') return;
        refreshRemindersSoon();
        onEvent({ type: 'tawbah', haze: selectCurrentJar(getBoundMizanStore().getState()).haze });
      }),
    [onEvent],
  );

  const opening = useMemo(() => {
    const offset = settings.hijriOffset;
    return homeOpeningLine({
      language: lang,
      today,
      fill: current.fill,
      periodDays: current.period.days,
      marbleCount: current.marbles.length,
      hijri: toHijri(today, offset),
      ramadan: ramadanCountdown(today, offset),
    });
  }, [lang, today, current.fill, current.period.days, current.marbles.length, settings.hijriOffset]);

  const hasHabits = habits.length > 0;
  const line =
    hasHabits && current.marbles.length === 0 && !(eventLine && eventLine.date === today)
      ? t('jar.emptyJar')
      : pickHomeLine(eventLine, opening, today).text;

  return (
    <Screen edges={['top', 'left', 'right']} gap={theme.spacing.lg} testID="home-screen">
      <HomeHeader today={today} period={current.period} />

      {openExcused.length > 0 ? (
        <Card tone="sunken" padding="md">
          <Text variant="caption" tone="muted">
            {t('jar.excusedBanner')}
          </Text>
        </Card>
      ) : null}

      <View style={{ gap: theme.spacing.sm }}>
        <JarStage width={jarWidth} height={jarHeight} />
        <Text
          variant="callout"
          tone="muted"
          align="center"
          accessibilityLiveRegion="polite"
          style={{ fontFamily: theme.fonts.heading, paddingHorizontal: theme.spacing.lg }}
          testID="home-motivation"
        >
          {line}
        </Text>
      </View>

      <DailyTeaser today={today} />

      {hasHabits ? (
        <HabitList today={today} onEvent={onEvent} />
      ) : (
        <EmptyState
          icon="plus"
          title={t('jar.noHabitsTitle')}
          body={t('jar.noHabitsBody')}
          actionLabel={t('jar.addHabit')}
          onAction={() => router.push('/habit/new')}
        />
      )}

      {hasHabits ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: theme.spacing.sm, paddingBottom: theme.spacing.lg }}>
          <Button label={hs('manageHabits')} variant="ghost" icon="edit" onPress={() => router.push('/habits')} />
          <Button label={t('jar.addHabit')} variant="ghost" icon="plus" onPress={() => router.push('/habit/new')} />
        </View>
      ) : null}
    </Screen>
  );
}
