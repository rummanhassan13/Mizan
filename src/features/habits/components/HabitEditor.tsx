import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Alert, View } from 'react-native';
import { formatGregorian } from '../../../calendar/hijri';
import type { HabitRecord } from '../../../db/types';
import { useLanguage, useTranslation, weekdayName } from '../../../i18n';
import { HabitValidationError, useMizanActions, useSettings, useSoftCap } from '../../../store';
import { useTheme } from '../../../theme';
import {
  Badge,
  Button,
  Card,
  Chip,
  Header,
  Screen,
  SegmentedControl,
  Stepper,
  Text,
  TextField,
  Toggle,
} from '../../../ui';
import {
  canChangeKind,
  canDelete,
  formToInput,
  formToPatch,
  hasErrors,
  NAME_MAX,
  NIYYAH_MAX,
  showBuildOptions,
  showExcuseToggle,
  TARGET_MAX,
  TARGET_MIN,
  toggleWeekday,
  UNIT_MAX,
  validateHabitForm,
  type FormErrors,
  type HabitForm,
  type ScheduleType,
  type SunnahRule,
} from '../form';
import { syncRemindersSoon } from '../sync';
import { useHabitStrings } from '../useHabitStrings';
import { CategoryPicker } from './CategoryPicker';
import { ReminderEditor } from './ReminderEditor';

export interface HabitEditorProps {
  /** Starting form (empty, from a preset, or from the habit being edited). */
  initial: HabitForm;
  /** The habit being edited; omit for a new habit. */
  habit?: HabitRecord | null;
  /** The edited habit has logs: kind is locked and delete becomes archive. */
  hasLogs?: boolean;
}

/** Sunday-first, like the engine's weekday numbers. */
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/habits');
}

function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: string }) {
  const theme = useTheme();
  return (
    <Card padding="lg">
      <View style={{ gap: theme.spacing.sm }}>
        <Text variant="subheading" accessibilityRole="header">
          {title}
        </Text>
        {children}
        {hint ? (
          <Text variant="caption" tone="muted">
            {hint}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

/**
 * The habit editor, shared by /habit/new and /habit/[id]. Holds the form in
 * local state, validates with the pure rules in ../form, and writes through
 * the store. Never blocks on the soft cap; only a gentle note.
 */
export function HabitEditor({ initial, habit, hasLogs = false }: HabitEditorProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const s = useHabitStrings();
  const actions = useMizanActions();
  const softCap = useSoftCap();
  const [form, setForm] = useState<HabitForm>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const editing = !!habit;
  const archived = !!habit?.archivedOn;
  const quietHours = useSettings().notifications.quietHours;

  const errors: FormErrors = useMemo(() => validateHabitForm(form), [form]);
  const visible: FormErrors = showErrors ? errors : { duplicateReminderIndexes: errors.duplicateReminderIndexes, reminders: errors.reminders };
  const kindLocked = editing && !canChangeKind(hasLogs);
  const build = showBuildOptions(form);
  // Adding a new active habit (or restoring one) beyond 12: a gentle note, never a block.
  const wouldExceedCap = !editing && softCap.active + 1 > softCap.cap;

  const update = (patch: Partial<HabitForm>) => {
    setSaveError(null);
    setForm((f) => ({ ...f, ...patch }));
  };

  const nameError =
    visible.name === 'nameRequired'
      ? t('habitEditor.nameRequired')
      : visible.name === 'nameTooLong'
        ? s('nameTooLong', { max: NAME_MAX })
        : null;

  // The store's messages are English; show the user's language instead.
  const validationText = (e: HabitValidationError): string => {
    switch (e.code) {
      case 'name_required':
        return t('habitEditor.nameRequired');
      case 'no_days':
        return t('habitEditor.chooseDays');
      case 'count_min':
        return s('targetMin');
      case 'kind_locked':
        return s('kindLocked', { kind: s(habit?.kind === 'bad' ? 'kindLockedLeave' : 'kindLockedBuild') });
    }
  };

  const save = () => {
    if (hasErrors(errors)) {
      setShowErrors(true);
      setSaveError(s('fixErrors'));
      return;
    }
    try {
      if (habit) actions.updateHabit(habit.id, formToPatch(form, lang));
      else actions.addHabit(formToInput(form, lang));
      syncRemindersSoon();
      leave();
    } catch (e) {
      setSaveError(e instanceof HabitValidationError ? validationText(e) : t('common.somethingWrong'));
    }
  };

  const archive = () => {
    if (!habit) return;
    Alert.alert(t('habitEditor.archiveTitle'), t('habitEditor.archiveBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('habitEditor.archive'),
        onPress: () => {
          actions.archiveHabit(habit.id);
          syncRemindersSoon();
          leave();
        },
      },
    ]);
  };

  const restore = () => {
    if (!habit) return;
    actions.restoreHabit(habit.id);
    syncRemindersSoon();
  };

  const remove = () => {
    if (!habit) return;
    Alert.alert(s('deleteTitle'), s('deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          actions.deleteHabit(habit.id);
          syncRemindersSoon();
          leave();
        },
      },
    ]);
  };

  return (
    <Screen
      keyboardAvoiding
      header={
        <Header
          size="compact"
          title={editing ? t('habitEditor.titleEdit') : t('habitEditor.titleNew')}
          onBack={leave}
        />
      }
      footer={
        <>
          {saveError ? (
            <Text variant="callout" tone="danger" accessibilityLiveRegion="polite" testID="habit-save-error">
              {saveError}
            </Text>
          ) : null}
          <Button label={t('common.save')} onPress={save} fullWidth size="lg" testID="habit-save" />
        </>
      }
    >
      {form.presetKey ? (
        <Text variant="caption" tone="muted">
          {t('habitEditor.presetNote')}
        </Text>
      ) : null}
      {archived && habit?.archivedOn ? <Badge label={s('archivedOn', { date: formatGregorian(habit.archivedOn, lang) })} tone="neutral" /> : null}

      <TextField
        label={t('habitEditor.name')}
        placeholder={t('habitEditor.namePlaceholder')}
        value={form.name}
        onChangeText={(name) => update({ name })}
        error={nameError}
        maxLength={NAME_MAX + 10}
        returnKeyType="done"
        testID="habit-name"
      />

      <Section title={t('habitEditor.category')}>
        <CategoryPicker value={form.categoryKey} onChange={(categoryKey) => update({ categoryKey })} testID="habit-category" />
      </Section>

      <Section
        title={t('habitEditor.kind')}
        hint={
          kindLocked
            ? s('kindLocked', { kind: form.kind === 'good' ? s('kindLockedBuild') : s('kindLockedLeave') })
            : form.kind === 'good'
              ? t('habitEditor.kindGoodHint')
              : t('habitEditor.kindBadHint')
        }
      >
        <SegmentedControl<'good' | 'bad'>
          segments={[
            { value: 'good', label: t('habitEditor.kindGood') },
            { value: 'bad', label: t('habitEditor.kindBad') },
          ]}
          value={form.kind}
          onChange={(kind) => update({ kind })}
          disabled={kindLocked}
          accessibilityLabel={t('habitEditor.kind')}
          testID="habit-kind"
        />
      </Section>

      <Section title={t('habitEditor.niyyah')} hint={t('habitEditor.niyyahHint')}>
        <TextField
          placeholder={t('habitEditor.niyyahPlaceholder')}
          accessibilityLabel={t('habitEditor.niyyah')}
          value={form.niyyah}
          onChangeText={(niyyah) => update({ niyyah })}
          multiline
          maxLength={NIYYAH_MAX}
          testID="habit-niyyah"
        />
      </Section>

      {/* Schedule, target and marble-per-unit edits apply from today; past days keep their rules. */}
      <Section
        title={t('habitEditor.schedule')}
        hint={build ? (editing && hasLogs ? s('rulesFromToday') : undefined) : s('badScheduleNote')}
      >
        {build ? (
          <View style={{ gap: theme.spacing.sm }}>
            <SegmentedControl<ScheduleType>
              segments={[
                { value: 'daily', label: t('habitEditor.scheduleDaily') },
                { value: 'weekdays', label: t('habitEditor.scheduleWeekdays') },
                { value: 'sunnah', label: t('habitEditor.scheduleSunnah') },
              ]}
              value={form.scheduleType}
              onChange={(scheduleType) => update({ scheduleType })}
              accessibilityLabel={t('habitEditor.schedule')}
              testID="habit-schedule"
            />
            {form.scheduleType === 'weekdays' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
                {WEEKDAYS.map((d) => (
                  <Chip
                    key={d}
                    label={weekdayName(d, lang, 'short')}
                    accessibilityLabel={weekdayName(d, lang, 'long')}
                    selected={form.weekdays.includes(d)}
                    onPress={() => update({ weekdays: toggleWeekday(form.weekdays, d) })}
                    testID={`habit-day-${d}`}
                  />
                ))}
              </View>
            ) : null}
            {form.scheduleType === 'sunnah' ? (
              <View style={{ gap: theme.spacing.xs }}>
                {(['mon_thu', 'white_days'] as SunnahRule[]).map((rule) => (
                  <Chip
                    key={rule}
                    label={rule === 'mon_thu' ? t('habitEditor.sunnahMonThu') : t('habitEditor.sunnahWhiteDays')}
                    selected={form.sunnahRule === rule}
                    onPress={() => update({ sunnahRule: rule })}
                  />
                ))}
              </View>
            ) : null}
            {visible.weekdays ? (
              <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
                {t('habitEditor.chooseDays')}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Section>

      {build ? (
        <Section title={t('habitEditor.target')} hint={form.hasTarget ? t('habitEditor.targetHint') : undefined}>
          <Toggle
            label={t('habitEditor.targetToggle')}
            value={form.hasTarget}
            onValueChange={(hasTarget) => update({ hasTarget, targetCount: hasTarget ? Math.max(2, form.targetCount) : form.targetCount })}
            testID="habit-target-toggle"
          />
          {form.hasTarget ? (
            <View style={{ gap: theme.spacing.sm }}>
              <Stepper
                value={form.targetCount}
                min={TARGET_MIN}
                max={TARGET_MAX}
                onChange={(targetCount) => update({ targetCount })}
                accessibilityLabel={t('habitEditor.target')}
                testID="habit-target"
              />
              <TextField
                label={t('habitEditor.unit')}
                placeholder={t('habitEditor.unitPlaceholder')}
                value={form.unit}
                onChangeText={(unit) => update({ unit })}
                maxLength={UNIT_MAX}
                hint={s('unitHint')}
              />
              {visible.target ? (
                <Text variant="caption" tone="danger">
                  {s('targetMin')}
                </Text>
              ) : null}
            </View>
          ) : null}
        </Section>
      ) : null}

      <Section title={t('habitEditor.reminders')}>
        <ReminderEditor
          reminders={form.reminders}
          onChange={(reminders) => update({ reminders })}
          duplicates={visible.duplicateReminderIndexes}
          isBadHabit={form.kind === 'bad'}
          quietHours={quietHours}
          testID="habit-reminders"
        />
      </Section>

      {showExcuseToggle(form) ? (
        <Card padding="lg">
          <Toggle
            label={t('habitEditor.excuseGroup')}
            hint={t('habitEditor.excuseGroupHint')}
            value={form.excuseGroup}
            onValueChange={(excuseGroup) => update({ excuseGroup })}
            testID="habit-excuse"
          />
        </Card>
      ) : null}

      {wouldExceedCap ? (
        <Card tone="accent" padding="md">
          <Text variant="callout">{s('softCapNote', { count: softCap.active + 1 })}</Text>
        </Card>
      ) : null}

      {habit ? (
        <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.md }}>
          {archived ? (
            <Button label={t('habitEditor.unarchive')} variant="secondary" icon="restore" onPress={restore} fullWidth />
          ) : (
            <Button label={t('habitEditor.archive')} variant="secondary" onPress={archive} fullWidth testID="habit-archive" />
          )}
          {canDelete(hasLogs) ? (
            <Button label={s('deleteHabit')} variant="danger" icon="trash" onPress={remove} fullWidth testID="habit-delete" />
          ) : (
            <Text variant="caption" tone="muted">
              {s('archiveInstead')}
            </Text>
          )}
        </View>
      ) : null}
    </Screen>
  );
}
