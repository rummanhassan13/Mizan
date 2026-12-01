import { View } from 'react-native';
import type { HabitReminder } from '../../../db/types';
import type { QuietHoursPrefs } from '../../../notifications/types';
import { prayerLabel, useLanguage, useTranslation } from '../../../i18n';
import { PRAYERS } from '../../../prayer/times';
import { useTheme } from '../../../theme';
import { Button, Card, Chip, IconButton, SegmentedControl, Stepper, Text, TimePicker } from '../../../ui';
import {
  canAddReminder,
  clampReminderOffset,
  defaultClockReminder,
  formatReminder,
  MAX_REMINDERS,
  REMINDER_OFFSET_MAX,
  REMINDER_OFFSET_MIN,
  REMINDER_OFFSET_STEP,
  reminderInQuietHours,
  removeReminder,
  replaceReminder,
  switchReminderKind,
} from '../reminders';
import { useHabitStrings } from '../useHabitStrings';

export interface ReminderEditorProps {
  reminders: HabitReminder[];
  onChange: (next: HabitReminder[]) => void;
  /** Indexes that repeat an earlier reminder (shown as an error on that row). */
  duplicates?: readonly number[];
  /** A habit being left: reassure that its name stays off the lock screen. */
  isBadHabit?: boolean;
  /** The user's quiet hours: a clock-time reminder inside them gets a note (it won't be sent). */
  quietHours?: QuietHoursPrefs | null;
  testID?: string;
}

/**
 * Zero or more reminders: each a clock time or "N min before/after a prayer".
 */
export function ReminderEditor({ reminders, onChange, duplicates = [], isBadHabit, quietHours, testID }: ReminderEditorProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const s = useHabitStrings();

  return (
    <View style={{ gap: theme.spacing.md }} testID={testID}>
      {reminders.length === 0 ? (
        <Text variant="callout" tone="muted">
          {t('habitEditor.noReminders')}
        </Text>
      ) : null}
      {reminders.map((r, i) => {
        const isDup = duplicates.includes(i);
        const summary = formatReminder(r, lang);
        return (
          <Card key={i} tone="sunken" padding="md" testID={testID ? `${testID}-row-${i}` : undefined}>
            <View style={{ gap: theme.spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{summary}</Text>
                </View>
                <IconButton
                  icon="trash"
                  accessibilityLabel={`${t('habitEditor.removeReminder')}: ${summary}`}
                  onPress={() => onChange(removeReminder(reminders, i))}
                  testID={testID ? `${testID}-remove-${i}` : undefined}
                />
              </View>
              <SegmentedControl<HabitReminder['kind']>
                segments={[
                  { value: 'clock', label: t('habitEditor.reminderClock') },
                  { value: 'prayer', label: t('habitEditor.reminderPrayer') },
                ]}
                value={r.kind}
                onChange={(kind) => onChange(switchReminderKind(reminders, i, kind))}
                accessibilityLabel={t('habitEditor.reminders')}
              />
              {r.kind === 'clock' ? (
                <TimePicker
                  label={s('reminderTime')}
                  value={r.time}
                  onChange={(time) => onChange(replaceReminder(reminders, i, { kind: 'clock', time }))}
                />
              ) : (
                <View style={{ gap: theme.spacing.sm }}>
                  <Text variant="label" tone="muted">
                    {s('reminderPrayerLabel')}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
                    {PRAYERS.map((p) => (
                      <Chip
                        key={p}
                        label={prayerLabel(p, lang)}
                        selected={r.prayer === p}
                        onPress={() => onChange(replaceReminder(reminders, i, { ...r, prayer: p }))}
                      />
                    ))}
                  </View>
                  <Text variant="label" tone="muted">
                    {s('reminderOffsetLabel')}
                  </Text>
                  <Stepper
                    value={r.offsetMin}
                    min={REMINDER_OFFSET_MIN}
                    max={REMINDER_OFFSET_MAX}
                    step={REMINDER_OFFSET_STEP}
                    format={(v) =>
                      v === 0
                        ? s('reminderAtPrayerExactly')
                        : s('reminderOffsetValue', { value: v > 0 ? `+${v}` : `−${Math.abs(v)}` })
                    }
                    onChange={(v) =>
                      onChange(replaceReminder(reminders, i, { ...r, offsetMin: clampReminderOffset(v) }))
                    }
                    accessibilityLabel={s('reminderOffsetLabel')}
                  />
                </View>
              )}
              {isDup ? (
                <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
                  {s('duplicateReminder')}
                </Text>
              ) : null}
              {!isDup && reminderInQuietHours(r, quietHours) ? (
                <Text
                  variant="caption"
                  tone="muted"
                  accessibilityLiveRegion="polite"
                  testID={testID ? `${testID}-quiet-${i}` : undefined}
                >
                  {s('reminderQuietNote')}
                </Text>
              ) : null}
            </View>
          </Card>
        );
      })}
      <Button
        label={t('habitEditor.addReminder')}
        icon="plus"
        variant="secondary"
        size="sm"
        disabled={!canAddReminder(reminders)}
        onPress={() => onChange([...reminders, defaultClockReminder(reminders)])}
        accessibilityHint={canAddReminder(reminders) ? undefined : s('remindersMax', { max: MAX_REMINDERS })}
        testID={testID ? `${testID}-add` : undefined}
      />
      <Text variant="caption" tone="muted">
        {t('habitEditor.remindersHint')}
        {isBadHabit ? ` ${s('reminderBadNote')}` : ''}
      </Text>
    </View>
  );
}
