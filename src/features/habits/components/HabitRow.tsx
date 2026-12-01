import { Pressable, View } from 'react-native';
import type { HabitRecord } from '../../../db/types';
import { habitDisplayName, useLanguage } from '../../../i18n';
import { MIN_TOUCH, shadeColour, useTheme } from '../../../theme';
import { Button, Icon, Text } from '../../../ui';
import { habitSummary } from '../manage';
import { useHabitStrings } from '../useHabitStrings';

export interface HabitRowProps {
  habit: HabitRecord;
  onEdit: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onArchive?: () => void;
  onRestore?: () => void;
  testID?: string;
}

function MoveButton({ up, label, onPress, disabled, testID }: { up: boolean; label: string; onPress?: () => void; disabled?: boolean; testID?: string }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={4}
      testID={testID}
      style={({ pressed }) => ({
        width: MIN_TOUCH,
        height: MIN_TOUCH,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radii.pill,
        backgroundColor: pressed ? theme.colors.surfaceSunken : 'transparent',
        opacity: disabled ? 0.3 : 1,
      })}
    >
      <Icon name={up ? 'chevronUp' : 'chevronDown'} size={20} />
    </Pressable>
  );
}

/** One habit in the manage list: tap to edit; move up/down within its category; archive or restore. */
export function HabitRow({ habit, onEdit, onMoveUp, onMoveDown, canMoveUp, canMoveDown, onArchive, onRestore, testID }: HabitRowProps) {
  const theme = useTheme();
  const lang = useLanguage();
  const s = useHabitStrings();
  const name = habitDisplayName(habit, lang);
  const summary = habitSummary(habit, lang);
  const dot = shadeColour(habit.categoryKey, habit.shade);
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.xs,
        paddingVertical: theme.spacing.xs,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
      }}
    >
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${summary}`}
        accessibilityHint={s('editHabit', { name })}
        style={({ pressed }) => ({
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
          minHeight: MIN_TOUCH,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <View
          style={{
            width: 14,
            height: 14,
            borderRadius: 7,
            backgroundColor: habit.kind === 'bad' ? 'transparent' : dot,
            borderWidth: 2,
            borderColor: dot,
          }}
        />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" numberOfLines={2}>
            {name}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {summary}
          </Text>
        </View>
      </Pressable>
      {onMoveUp || onMoveDown ? (
        <>
          <MoveButton up label={s('moveUp', { name })} onPress={onMoveUp} disabled={!canMoveUp} testID={testID ? `${testID}-up` : undefined} />
          <MoveButton up={false} label={s('moveDown', { name })} onPress={onMoveDown} disabled={!canMoveDown} testID={testID ? `${testID}-down` : undefined} />
        </>
      ) : null}
      {onArchive ? (
        <Button label={s('archiveShort')} icon="archive" variant="ghost" size="sm" onPress={onArchive} accessibilityLabel={s('archiveHabit', { name })} testID={testID ? `${testID}-archive` : undefined} />
      ) : null}
      {onRestore ? (
        <Button label={s('restoreShort')} variant="ghost" size="sm" onPress={onRestore} accessibilityLabel={s('restoreHabit', { name })} testID={testID ? `${testID}-restore` : undefined} />
      ) : null}
    </View>
  );
}
