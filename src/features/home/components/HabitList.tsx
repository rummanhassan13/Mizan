import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { LocalDate } from '../../../engine/types';
import { categoryName, habitDisplayName, prayerLabel, useLanguage } from '../../../i18n';
import { isFriday } from '../../common';
import {
  getBoundMizanStore,
  selectCurrentJar,
  useChipGroups,
  useMizanActions,
  type HabitChip as ChipData,
} from '../../../store';
import { useTheme } from '../../../theme';
import { Button, HabitChip, Icon, Sheet, Text, impactHaptic } from '../../../ui';
import {
  afterSlipVisible,
  chipSheetOptions,
  longPressAction,
  tawbahHref,
  tawbahTarget,
  type AfterSlip,
} from '../chipActions';
import type { LogEvent } from '../lines';
import { logChipDone } from '../salahChip';
import { refreshRemindersSoon } from '../reminders';
import { useHomeStrings } from '../useHomeStrings';
import { AfterSlipCard } from './AfterSlipCard';

export interface HabitListProps {
  today: LocalDate;
  /** A log happened: the screen picks the motivation line. */
  onEvent: (event: LogEvent) => void;
}

/** Today's habit chips grouped by category, with undo, "I intended" and the after-slip card. */
export function HabitList({ today, onEvent }: HabitListProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const hs = useHomeStrings();
  const groups = useChipGroups();
  const actions = useMizanActions();
  const [afterSlip, setAfterSlip] = useState<AfterSlip | null>(null);
  const [sheetChip, setSheetChip] = useState<ChipData | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const jarNow = () => selectCurrentJar(getBoundMizanStore().getState());

  /** Runs a store action; a refused log (archived habit, wrong kind) is ignored quietly. */
  const run = <T,>(fn: () => T): T | null => {
    try {
      const out = fn();
      refreshRemindersSoon();
      return out;
    } catch {
      return null;
    }
  };

  const logDone = (chip: ChipData) => {
    const before = jarNow().fill;
    // Salah logs a specific prayer (see salahChipPrayer); the status line says which.
    const o = run(() => logChipDone(actions, getBoundMizanStore().getState(), chip.habit, new Date()));
    if (!o) return;
    const prayer = o.log.prayer;
    setStatus(prayer ? hs('salahLogged', { prayer: prayerLabel(prayer, lang, { friday: isFriday(o.log.localDate) }) }) : null);
    onEvent({
      type: 'done',
      goldEarned: o.goldEarned,
      habitName: habitDisplayName(chip.habit, lang),
      streak: o.chip.streak,
      previousFill: before,
      fill: jarNow().fill,
    });
  };

  const logResisted = (chip: ChipData) => {
    const o = run(() => actions.logResisted(chip.habit.id));
    if (!o) return;
    setStatus(null);
    const state = getBoundMizanStore().getState();
    onEvent({
      type: 'resisted',
      logs: state.logs,
      haze: jarNow().haze,
      gold: o.goldEarned ? { habitName: habitDisplayName(chip.habit, lang), streak: o.chip.streak } : null,
    });
  };

  const logSlipped = (chip: ChipData) => {
    const o = run(() => actions.logSlipped(chip.habit.id));
    if (!o) return;
    setStatus(null);
    setAfterSlip({ habitId: chip.habit.id, logId: o.log.id, date: o.log.localDate });
    onEvent({ type: 'slipped', haze: jarNow().haze });
  };

  const onLongPress = (chip: ChipData) => {
    if (longPressAction(chip) === 'undo') {
      const undone = run(() => actions.undoToday(chip.habit.id));
      if (undone) {
        impactHaptic(theme.haptics);
        setStatus(hs('undone'));
      }
      return;
    }
    setSheetChip(chip);
  };

  const markIntended = (chip: ChipData) => {
    setSheetChip(null);
    if (run(() => actions.logIntended(chip.habit.id))) {
      impactHaptic(theme.haptics);
      onEvent({ type: 'intended' });
    }
  };

  const openTawbah = (logId: string | null) => {
    if (logId) router.push(tawbahHref(logId));
  };

  const sheetOptions = sheetChip ? chipSheetOptions(sheetChip) : null;

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <Text variant="caption" tone="faint">
        {hs('chipsHint')}
      </Text>
      {status ? (
        <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
          {status}
        </Text>
      ) : null}
      {groups.map((group) => (
        <View key={group.category.key} style={{ gap: theme.spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
            <Icon name={`category:${group.category.key}`} size={16} color={theme.colors.category[group.category.key].text} />
            <Text variant="overline" color={theme.colors.category[group.category.key].text} accessibilityRole="header">
              {categoryName(group.category.key, lang)}
            </Text>
          </View>
          {group.chips.map((chip) => (
            <View key={chip.habit.id} style={{ gap: theme.spacing.xs }}>
              <HabitChip
                testID={`chip-${chip.habit.id}`}
                name={habitDisplayName(chip.habit, lang)}
                categoryKey={chip.habit.categoryKey}
                shade={chip.habit.shade}
                kind={chip.habit.kind}
                units={chip.units}
                target={chip.target}
                marblePerUnit={chip.habit.marblePerUnit}
                done={chip.met}
                intended={chip.intended}
                excused={chip.excused}
                scheduled={chip.scheduled}
                resisted={chip.resisted}
                slipped={chip.slipped}
                streak={chip.streak}
                tawbahPending={chip.unrepentedSlipLogIds.length > 0}
                onPress={() => logDone(chip)}
                onResisted={() => logResisted(chip)}
                onSlipped={() => logSlipped(chip)}
                onLongPress={() => onLongPress(chip)}
                {...(longPressAction(chip) === 'sheet'
                  ? { longPressLabel: hs('chipMoreLabel'), longPressHint: hs('chipMoreHint') }
                  : null)}
                onMakeTawbah={() => openTawbah(tawbahTarget(chip))}
                reducedMotion={theme.reducedMotion}
              />
              {afterSlipVisible(afterSlip, chip, today) && afterSlip ? (
                <AfterSlipCard
                  logId={afterSlip.logId}
                  onMakeTawbah={() => openTawbah(afterSlip.logId)}
                  onDismiss={() => setAfterSlip(null)}
                />
              ) : null}
            </View>
          ))}
        </View>
      ))}

      <Sheet
        visible={sheetChip != null}
        onClose={() => setSheetChip(null)}
        title={sheetChip ? habitDisplayName(sheetChip.habit, lang) : undefined}
        reducedMotion={theme.reducedMotion}
      >
        {sheetChip && sheetOptions ? (
          <View style={{ gap: theme.spacing.md }}>
            {sheetOptions.niyyah ? (
              <View style={{ gap: theme.spacing.xxs }}>
                <Text variant="label" tone="muted">
                  {hs('niyyah')}
                </Text>
                <Text variant="body" style={{ fontStyle: 'italic' }}>
                  {sheetOptions.niyyah}
                </Text>
              </View>
            ) : null}
            {sheetOptions.intended ? (
              <View style={{ gap: theme.spacing.xs }}>
                <Button label={t('chip.intended')} onPress={() => markIntended(sheetChip)} fullWidth />
                <Text variant="caption" tone="muted">
                  {hs('intendedHint')}
                </Text>
              </View>
            ) : null}
            <Button
              label={hs('editHabit')}
              variant="secondary"
              icon="edit"
              fullWidth
              onPress={() => {
                const id = sheetChip.habit.id;
                setSheetChip(null);
                router.push(`/habit/${encodeURIComponent(id)}`);
              }}
            />
            <Button label={t('common.close')} variant="ghost" fullWidth onPress={() => setSheetChip(null)} />
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}
