import { router, useLocalSearchParams } from 'expo-router';
import { useLanguage, useTranslation } from '../../i18n';
import { useHabit, useMizan } from '../../store';
import { EmptyState, Header, Screen } from '../../ui';
import { formFromHabit } from '../../features/habits/form';
import { stringParam } from '../../features/habits/manage';
import { HabitEditor } from '../../features/habits/components/HabitEditor';
import { useHabitStrings } from '../../features/habits/useHabitStrings';

/** Edit an existing habit. Param: `id`. */
export default function EditHabitScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = stringParam(params.id);
  const habit = useHabit(id);
  const hasLogs = useMizan((s) => (id ? s.logs.some((l) => l.habitId === id) : false));
  const lang = useLanguage();
  const { t } = useTranslation();
  const s = useHabitStrings();

  if (!habit) {
    const back = () => (router.canGoBack() ? router.back() : router.replace('/habits'));
    return (
      <Screen header={<Header size="compact" title={t('habitEditor.titleEdit')} onBack={back} />}>
        <EmptyState
          title={s('notFoundTitle')}
          body={s('notFoundBody')}
          actionLabel={s('backToHabits')}
          onAction={() => router.replace('/habits')}
        />
      </Screen>
    );
  }
  // key: a different habit id starts a fresh form; the form keeps its own state while editing.
  return <HabitEditor key={habit.id} initial={formFromHabit(habit, lang)} habit={habit} hasLogs={hasLogs} />;
}
