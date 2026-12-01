import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { periodLabel } from '../../../calendar/hijri';
import type { MarblePosition } from '../../../db/types';
import { habitDisplayName, useLanguage, useTranslation } from '../../../i18n';
import { JarView, type Positions } from '../../../jar';
import { getBoundMizanStore, useCurrentJar, useHabitChips, useMizanActions, useSettings } from '../../../store';
import { useTheme } from '../../../theme';
import { Button, HabitChip, Screen, Text } from '../../../ui';
import { syncRemindersSoon } from '../../habits/sync';
import { logChipDone } from '../../home/salahChip';
import { finaleChips } from '../finale';
import { useOnboardingStrings } from '../useOnboardingStrings';

function toPositions(rows: readonly MarblePosition[]): Positions {
  const out: Positions = {};
  for (const r of rows) out[r.marbleId] = { x: r.x, y: r.y };
  return out;
}

function toRows(p: Positions): MarblePosition[] {
  return Object.entries(p).map(([marbleId, { x, y }]) => ({ marbleId, x, y, angle: 0 }));
}

export interface JarFinaleProps {
  onDone: () => void;
}

/**
 * The end of onboarding: the new, empty jar and the habits just chosen. The
 * user taps a habit (or "Resisted" on a bad one) to drop their own first
 * marble: a real log, never a fake one.
 */
export function JarFinale({ onDone }: JarFinaleProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const o = useOnboardingStrings();
  const settings = useSettings();
  const jar = useCurrentJar();
  const chips = useHabitChips();
  const actions = useMizanActions();
  const { width } = useWindowDimensions();
  const [saved] = useState(() => toPositions(actions.loadMarblePositions(jar.period.key)));

  const jarWidth = Math.min(width - 32, 340);
  const jarHeight = Math.round(jarWidth * 1.25);
  const today = finaleChips(chips);
  const dropped = jar.marbles.length > 0;
  // Nothing left to tap (only paused habits): going to the jar is the way on.
  const goPrimary = dropped || today.length === 0;

  /** Logs a real first marble; a refused log (archived, wrong kind) is ignored to keep the moment calm. */
  const run = (fn: () => unknown) => {
    try {
      fn();
      syncRemindersSoon();
    } catch {
      // Cannot happen for the habits just added.
    }
  };

  return (
    <Screen
      footer={<Button label={o('goToJar')} onPress={onDone} size="lg" fullWidth variant={goPrimary ? 'primary' : 'secondary'} testID="onboarding-go-to-jar" />}
    >
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="title" accessibilityRole="header">
          {o('readyTitle')}
        </Text>
        <Text variant="body" tone="muted" accessibilityLiveRegion="polite">
          {dropped ? o('readyFirstDropped') : today.length > 0 ? t('onboarding.habits.firstMarble') : o('readyNothingToTap')}
        </Text>
      </View>

      <View style={{ alignItems: 'center' }}>
        <JarView
          key={jar.period.key}
          marbles={jar.marbles}
          haze={jar.haze}
          savedPositions={saved}
          onPositionsSettled={(p) => {
            try {
              actions.saveMarblePositions(jar.period.key, toRows(p));
            } catch {
              // The jar row is created by completeOnboarding; positions are display-only.
            }
          }}
          reducedMotion={theme.reducedMotion}
          soundsEnabled={settings.sounds}
          hapticsEnabled={settings.haptics}
          colorScheme={theme.scheme}
          width={jarWidth}
          height={jarHeight}
          accessibilityLabel={t('jar.jarA11y', {
            label: periodLabel(jar.period.key, jar.period.mode, lang),
            percent: Math.round(Math.min(1, jar.fill) * 100),
            count: jar.marbles.length,
          })}
        />
      </View>

      <View style={{ gap: theme.spacing.sm }}>
        {today.map((c) => (
          <HabitChip
            key={c.habit.id}
            name={habitDisplayName(c.habit, lang)}
            categoryKey={c.habit.categoryKey}
            shade={c.habit.shade}
            kind={c.habit.kind}
            units={c.units}
            target={c.target}
            marblePerUnit={c.habit.marblePerUnit}
            done={c.met}
            intended={c.intended}
            scheduled={c.scheduled}
            resisted={c.resisted}
            slipped={c.slipped}
            streak={c.streak}
            reducedMotion={theme.reducedMotion}
            onPress={() => run(() => logChipDone(actions, getBoundMizanStore().getState(), c.habit, new Date()))}
            onResisted={() => run(() => actions.logResisted(c.habit.id))}
            onSlipped={() => run(() => actions.logSlipped(c.habit.id))}
            onLongPress={c.canUndo ? () => run(() => actions.undoToday(c.habit.id)) : undefined}
            testID={`finale-chip-${c.habit.presetKey ?? c.habit.id}`}
          />
        ))}
      </View>
    </Screen>
  );
}
