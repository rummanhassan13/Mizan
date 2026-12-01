import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useLanguage, useTranslation } from '../../i18n';
import type { ExcusedPeriodRecord } from '../../store';
import { useExcusedPeriods, useMizanActions, useToday } from '../../store';
import { useTheme } from '../../theme';
import { Badge, Button, Card, Header, IconButton, ListSection, Screen, SegmentedControl, Text, TextField } from '../../ui';
import { Notice } from '../../features/settings/components/Notice';
import { cleanReason, periodDates, periodLength, resumableToday, splitExcused } from '../../features/settings/excused';
import { goBackToSettings } from '../../features/settings/navigation';
import { refreshRemindersSoon } from '../../features/settings/sync';
import { useSettingsStrings } from '../../features/settings/useSettingsStrings';

type Scope = ExcusedPeriodRecord['scope'];

/**
 * Excused days: a private pause for menstruation and postnatal bleeding,
 * illness or travel. Streaks don't break, nothing drops, reminders pause.
 */
export default function ExcusedSettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const s = useSettingsStrings();
  const today = useToday();
  const periods = useExcusedPeriods();
  const { startExcused, endExcused, updateExcused, deleteExcused } = useMizanActions();
  const [scope, setScope] = useState<Scope>('all');
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const { open, endingToday, past } = splitExcused(periods, today);
  const scopeLabel = (sc: Scope) => (sc === 'all' ? t('settings.excused.scopeAll') : t('settings.excused.scopeSalahFasting'));

  const start = () => {
    const cleaned = cleanReason(reason);
    // A period of this kind ended earlier today: starting again resumes it
    // (a new one would overlap today, and the store keeps the existing one).
    const ended = resumableToday(periods, scope, today);
    if (ended) {
      updateExcused(ended.id, { end: null, reason: cleaned ?? ended.reason });
      setStatus(s('excusedResumed'));
    } else {
      startExcused({ scope, reason: cleaned });
      setStatus(null);
    }
    setReason('');
    refreshRemindersSoon();
  };

  const resume = (id: string) => {
    updateExcused(id, { end: null });
    setStatus(s('excusedResumed'));
    refreshRemindersSoon();
  };

  const end = (id: string) => {
    endExcused(id);
    setStatus(s('excusedEnded'));
    refreshRemindersSoon();
  };

  const remove = (p: ExcusedPeriodRecord) => {
    Alert.alert(s('excusedDeleteTitle'), s('excusedDeleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          deleteExcused(p.id);
          refreshRemindersSoon();
        },
      },
    ]);
  };

  const rangeText = (p: ExcusedPeriodRecord) => {
    const d = periodDates(p, lang);
    return d.end ? t('settings.excused.range', { start: d.start, end: d.end }) : t('settings.excused.activeSince', { date: d.start });
  };

  return (
    <Screen header={<Header title={t('settings.excused.title')} onBack={goBackToSettings} size="compact" />} keyboardAvoiding testID="excused-settings">
      <Text variant="callout">{t('settings.excused.description')}</Text>
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="callout" tone="muted">
          {s('excusedStreaks')}
        </Text>
        <Text variant="callout" tone="muted">
          {s('excusedReminders')}
        </Text>
      </View>

      {open.map((p) => (
        <Card key={p.id} tone="accent" padding="lg" testID={`excused-open-${p.id}`}>
          <View style={{ gap: theme.spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
              <Badge label={t('settings.excused.ongoing')} tone="accent" icon="moon" />
              <Text variant="caption" tone="muted">
                {s('excusedLength', { count: periodLength(p, today) })}
              </Text>
            </View>
            <Text variant="bodyStrong">{rangeText(p)}</Text>
            <Text variant="callout">{s('excusedPausing', { scope: scopeLabel(p.scope) })}</Text>
            {p.reason ? (
              <Text variant="callout" tone="muted">
                {t('settings.excused.reason')}: {p.reason}
              </Text>
            ) : null}
            <Button label={t('settings.excused.end')} onPress={() => end(p.id)} testID="excused-end" />
          </View>
        </Card>
      ))}

      {endingToday.map((p) => (
        <Card key={p.id} tone="raised" padding="lg" testID={`excused-ending-${p.id}`}>
          <View style={{ gap: theme.spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
              <Badge label={s('excusedEndsToday')} icon="moon" />
              <Text variant="caption" tone="muted">
                {s('excusedLength', { count: periodLength(p, today) })}
              </Text>
            </View>
            <Text variant="bodyStrong">{rangeText(p)}</Text>
            <Text variant="callout">{s('excusedPausing', { scope: scopeLabel(p.scope) })}</Text>
            <Text variant="callout" tone="muted">
              {s('excusedEndsTodayNote')}
            </Text>
            {p.reason ? (
              <Text variant="callout" tone="muted">
                {t('settings.excused.reason')}: {p.reason}
              </Text>
            ) : null}
            <Button label={s('excusedResume')} variant="secondary" icon="moon" onPress={() => resume(p.id)} testID="excused-resume" />
          </View>
        </Card>
      ))}

      {status ? (
        <Notice icon="check" live testID="excused-status">
          {status}
        </Notice>
      ) : null}

      {open.length === 0 ? (
        <ListSection title={t('settings.excused.start')}>
          <View style={{ padding: theme.spacing.lg, gap: theme.spacing.md }}>
            <View style={{ gap: theme.spacing.xs }}>
              <Text variant="label">{t('settings.excused.scope')}</Text>
              <SegmentedControl<Scope>
                segments={[
                  { value: 'all', label: t('settings.excused.scopeAll') },
                  { value: 'salah_fasting', label: t('settings.excused.scopeSalahFasting') },
                ]}
                value={scope}
                onChange={setScope}
                accessibilityLabel={t('settings.excused.scope')}
                testID="excused-scope"
              />
              {scope === 'salah_fasting' ? (
                <Text variant="caption" tone="muted">
                  {t('settings.excused.scopeSalahFastingHint')}
                </Text>
              ) : null}
            </View>
            <TextField
              label={`${t('settings.excused.reason')} (${t('common.optional')})`}
              value={reason}
              onChangeText={setReason}
              placeholder={t('settings.excused.reasonPlaceholder')}
              hint={t('settings.excused.reasonPrivate')}
              maxLength={120}
              testID="excused-reason"
            />
            <Button label={t('settings.excused.start')} icon="moon" onPress={start} testID="excused-start" />
          </View>
        </ListSection>
      ) : null}

      <Notice icon="lock">{s('excusedPrivate')}</Notice>

      <ListSection title={t('settings.excused.history')}>
        {past.length === 0 ? (
          <View style={{ padding: theme.spacing.lg }}>
            <Text variant="callout" tone="muted">
              {t('settings.excused.none')}
            </Text>
          </View>
        ) : (
          past.map((p, i) => (
            <View
              key={p.id}
              testID={`excused-past-${p.id}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.spacing.md,
                paddingStart: theme.spacing.lg,
                paddingEnd: theme.spacing.xs,
                paddingVertical: theme.spacing.sm,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: theme.colors.border,
              }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="body">{rangeText(p)}</Text>
                <Text variant="caption" tone="muted">
                  {[scopeLabel(p.scope), p.reason].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <IconButton
                icon="trash"
                accessibilityLabel={`${t('settings.excused.deletePeriod')}: ${rangeText(p)}`}
                onPress={() => remove(p)}
                color={theme.colors.textMuted}
                testID={`excused-delete-${p.id}`}
              />
            </View>
          ))
        )}
      </ListSection>
    </Screen>
  );
}
