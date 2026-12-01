import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { categoryName, useLanguage, useTranslation } from '../i18n';
import { useHabits, useMizan, useMizanActions, useSettings, useSoftCap } from '../store';
import { useTheme } from '../theme';
import { Button, Card, EmptyState, Header, ListSection, Screen, Text } from '../ui';
import { HabitRow } from '../features/habits/components/HabitRow';
import { PresetPickerSheet } from '../features/habits/components/PresetPickerSheet';
import {
  archivedHabits,
  groupActiveHabits,
  isRamadanSeason,
  moveAvailability,
  moveHabit,
  presetSections,
} from '../features/habits/manage';
import { syncRemindersSoon } from '../features/habits/sync';
import { useHabitStrings } from '../features/habits/useHabitStrings';

/** Manage habits: grouped by category, reorder, archive/restore, add new or from presets. */
export default function HabitsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const s = useHabitStrings();
  const all = useHabits({ includeArchived: true });
  const softCap = useSoftCap();
  const settings = useSettings();
  const today = useMizan((st) => st.today);
  const actions = useMizanActions();
  const [presetsOpen, setPresetsOpen] = useState(false);

  const groups = useMemo(() => groupActiveHabits(all), [all]);
  const archived = useMemo(() => archivedHabits(all), [all]);
  const ramadanSeason = isRamadanSeason(today, settings.hijriOffset);
  const sections = useMemo(() => presetSections(all, ramadanSeason), [all, ramadanSeason]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const edit = (id: string) => router.push({ pathname: '/habit/[id]', params: { id } });
  const move = (id: string, direction: -1 | 1) => {
    const order = moveHabit(all, id, direction);
    if (order) actions.reorderHabits(order);
  };

  return (
    <Screen
      header={
        <Header
          title={s('manageTitle')}
          subtitle={s('activeCount', { active: softCap.active, cap: softCap.cap })}
          onBack={back}
          actions={[{ icon: 'plus', accessibilityLabel: s('newHabit'), onPress: () => router.push('/habit/new'), testID: 'habits-add' }]}
        />
      }
    >
      <Text variant="callout" tone="muted">
        {s('manageSubtitle')}
      </Text>

      {softCap.over ? (
        <Card tone="accent" padding="md">
          <Text variant="callout">{t('jar.overCap')}</Text>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        <Button label={s('newHabit')} icon="plus" onPress={() => router.push('/habit/new')} testID="habits-new" />
        <Button label={s('fromPresets')} variant="secondary" icon="sparkle" onPress={() => setPresetsOpen(true)} testID="habits-presets" />
      </View>

      {groups.length === 0 ? (
        <EmptyState title={s('emptyTitle')} body={s('emptyBody')} actionLabel={s('fromPresets')} onAction={() => setPresetsOpen(true)} />
      ) : null}

      {groups.map((g) => (
        <ListSection key={g.categoryKey} title={categoryName(g.categoryKey, lang)}>
          {g.habits.map((h) => {
            const can = moveAvailability(all, h.id);
            return (
              <HabitRow
                key={h.id}
                habit={h}
                onEdit={() => edit(h.id)}
                onMoveUp={() => move(h.id, -1)}
                onMoveDown={() => move(h.id, 1)}
                canMoveUp={can.up}
                canMoveDown={can.down}
                onArchive={() => {
                  actions.archiveHabit(h.id);
                  syncRemindersSoon();
                }}
                testID={`habit-row-${h.id}`}
              />
            );
          })}
        </ListSection>
      ))}

      {archived.length > 0 ? (
        <ListSection title={s('archivedSection')}>
          {archived.map((h) => (
            <HabitRow
              key={h.id}
              habit={h}
              onEdit={() => edit(h.id)}
              onRestore={() => {
                actions.restoreHabit(h.id);
                syncRemindersSoon();
              }}
              testID={`habit-row-${h.id}`}
            />
          ))}
        </ListSection>
      ) : null}

      <PresetPickerSheet
        visible={presetsOpen}
        onClose={() => setPresetsOpen(false)}
        sections={sections}
        onPick={(preset) => {
          setPresetsOpen(false);
          router.push({ pathname: '/habit/new', params: { presetKey: preset.key } });
        }}
      />
    </Screen>
  );
}
