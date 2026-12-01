import { useTranslation } from 'react-i18next';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { CategoryKey } from '../engine/types';
import { shadeColour } from '../theme/palette';
import { useTheme } from '../theme/ThemeProvider';
import { withAlpha } from '../theme/tokens';
import { impactHaptic, tapHaptic } from './feedback';
import { Icon } from './Icon';
import { chipVariant, pips } from './logic/controls';
import { PressableScale } from './PressableScale';
import { ProgressRing } from './ProgressRing';
import { Text } from './Text';

export interface HabitChipProps {
  /** Display name (already translated for presets; see `habitDisplayName`). */
  name: string;
  categoryKey: CategoryKey;
  /** Shade index in the category family (marble colour). */
  shade?: number;
  kind: 'good' | 'bad';
  /** Units logged today and the daily target (1 for simple habits, 5 for salah). */
  units: number;
  target: number;
  /** Salah-style habit: one pip and one marble per unit. */
  marblePerUnit?: boolean;
  /** Good: target reached today. Bad: resisted and not slipped. */
  done: boolean;
  /** Marked "I intended but missed" today. */
  intended?: boolean;
  /** Paused by an excused period (still loggable). */
  excused?: boolean;
  /** False when today isn't a scheduled day (still loggable). */
  scheduled?: boolean;
  /** Bad habits: today's counts. */
  resisted?: number;
  slipped?: number;
  /** Current streak; shown from 3 days. */
  streak?: number;
  /** A slip today without tawbah: shows a quiet "Make tawbah" link. */
  tawbahPending?: boolean;
  /** Good habits: one tap logs (adds one unit). */
  onPress?: () => void;
  /** Bad habits. */
  onResisted?: () => void;
  onSlipped?: () => void;
  /** Long-press undoes today's latest log (unless the screen gives it another job). */
  onLongPress?: () => void;
  /** Screen-reader name of the long-press action; defaults to "Undo". */
  longPressLabel?: string;
  /** Screen-reader hint for the long-press; defaults to the undo hint. */
  longPressHint?: string;
  onMakeTawbah?: () => void;
  disabled?: boolean;
  reducedMotion?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * The one-tap habit chip under the jar, tinted with its category colour.
 * - simple good habit: tap to log, check when done
 * - count habit: progress ring with today's count
 * - salah: five pips, one per prayer
 * - bad habit: two buttons, Resisted and Slipped
 * Long-press undoes today's log. Springy press via Reanimated; dims instead
 * under reduced motion. Colour is never the only signal: each chip carries
 * its category's etched glyph and text states.
 */
export function HabitChip(props: HabitChipProps) {
  const {
    name,
    categoryKey,
    shade = 0,
    kind,
    units,
    target,
    marblePerUnit,
    done,
    intended,
    excused,
    scheduled = true,
    resisted = 0,
    slipped = 0,
    streak = 0,
    tawbahPending,
    onPress,
    onResisted,
    onSlipped,
    onLongPress,
    longPressLabel,
    longPressHint,
    onMakeTawbah,
    disabled,
    reducedMotion,
    style,
    testID,
  } = props;
  const theme = useTheme();
  const { t } = useTranslation();
  const c = theme.colors;
  const cat = c.category[categoryKey];
  const marble = shadeColour(categoryKey, shade);
  const variant = chipVariant({ kind, target, marblePerUnit });

  const caption = excused
    ? t('chip.paused')
    : !scheduled
      ? t('chip.notToday')
      : variant === 'bad'
        ? [resisted ? t('chip.resistedCount', { count: resisted }) : null, slipped ? t('chip.slippedCount', { count: slipped }) : null]
            .filter(Boolean)
            .join(' · ') || null
        : variant === 'salah'
          ? t('chip.salahProgress', { count: Math.min(units, 5) })
          : variant === 'count'
            ? t('chip.progress', { units, target })
            : intended && !done
              ? t('chip.intended')
              : null;
  const streakText = streak >= 3 ? t('chip.streak', { count: streak }) : null;

  const container: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    minHeight: 60,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: done ? withAlpha(marble, theme.isDark ? 0.28 : 0.16) : cat.soft,
    borderWidth: 1.5,
    borderColor: done ? marble : 'transparent',
    opacity: disabled ? 0.5 : excused ? 0.7 : 1,
  };

  const indicator = (() => {
    if (variant === 'count') {
      return (
        <ProgressRing progress={target > 0 ? units / target : 0} size={34} strokeWidth={3} color={marble} trackColor={withAlpha(marble, 0.25)}>
          {done ? (
            <Icon name="check" size={16} color={cat.text} />
          ) : (
            <Text variant="caption" tone="default" style={{ fontFamily: theme.fonts.numericStrong }} color={cat.text}>
              {units}
            </Text>
          )}
        </ProgressRing>
      );
    }
    const filled = variant === 'single' && (done || intended);
    return (
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: filled ? marble : 'transparent',
          opacity: filled && intended && !done ? 0.5 : 1,
          borderWidth: filled ? 0 : 1.5,
          borderColor: withAlpha(marble, 0.6),
        }}
      >
        {variant === 'single' && done ? (
          <Icon name="check" size={18} color={cat.on} />
        ) : (
          <Icon name={`category:${categoryKey}`} size={18} color={filled ? cat.on : cat.text} strokeWidth={2} />
        )}
      </View>
    );
  })();

  const body = (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text variant="callout" numberOfLines={2}>
        {name}
      </Text>
      {variant === 'salah' ? (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {pips(Math.min(units, 5)).map((on, i) => (
            <View
              key={i}
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: on ? marble : 'transparent',
                borderWidth: 1.5,
                borderColor: withAlpha(marble, on ? 1 : 0.55),
              }}
            />
          ))}
        </View>
      ) : null}
      {caption || streakText ? (
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {[caption, streakText].filter(Boolean).join(' · ')}
        </Text>
      ) : null}
      {tawbahPending && onMakeTawbah ? (
        <PressableScale onPress={onMakeTawbah} accessibilityRole="link" hitSlop={8} style={{ alignSelf: 'flex-start', marginTop: 2 }} reducedMotion={reducedMotion}>
          <Text variant="caption" tone="accent">
            {t('jar.makeTawbah')}
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );

  const lpLabel = longPressLabel ?? t('common.undo');
  const lpHint = longPressHint ?? t('chip.a11yHintUndo');

  const stateLabel = done ? t('chip.a11yDone') : t('chip.a11yNotDone');
  const a11yExtra = [caption, streakText].filter(Boolean).join('. ');

  if (variant === 'bad') {
    return (
      <PressableScale
        testID={testID}
        style={style}
        contentStyle={container}
        onLongPress={onLongPress}
        disabled={disabled}
        reducedMotion={reducedMotion}
        pressedScale={0.99}
        accessibilityLabel={t('chip.a11yBad', { name, resisted, slipped })}
        accessibilityHint={onLongPress ? lpHint : undefined}
        accessibilityActions={onLongPress ? [{ name: 'longpress', label: lpLabel }] : undefined}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'longpress') onLongPress?.();
        }}
      >
        {indicator}
        {body}
        <View style={{ gap: theme.spacing.xs }}>
          <MiniButton
            label={t('chip.resisted')}
            a11yLabel={t('chip.a11yResisted', { name })}
            bg={theme.isDark ? withAlpha(c.crystal, 0.16) : c.surfaceRaised}
            fg={c.text}
            border={withAlpha(c.crystal, theme.isDark ? 0.5 : 0)}
            disabled={disabled}
            reducedMotion={reducedMotion}
            onPress={() => {
              impactHaptic(theme.haptics);
              onResisted?.();
            }}
            testID={testID ? `${testID}-resisted` : undefined}
          />
          <MiniButton
            label={t('chip.slipped')}
            a11yLabel={t('chip.a11ySlipped', { name })}
            bg="transparent"
            fg={c.danger}
            border={withAlpha(c.danger, 0.55)}
            disabled={disabled}
            reducedMotion={reducedMotion}
            onPress={() => {
              tapHaptic(theme.haptics);
              onSlipped?.();
            }}
            testID={testID ? `${testID}-slipped` : undefined}
          />
        </View>
      </PressableScale>
    );
  }

  return (
    <PressableScale
      testID={testID}
      style={style}
      contentStyle={container}
      onPress={() => {
        impactHaptic(theme.haptics);
        onPress?.();
      }}
      onLongPress={onLongPress}
      delayLongPress={450}
      disabled={disabled}
      reducedMotion={reducedMotion}
      accessibilityRole="button"
      accessibilityState={{ checked: done, disabled }}
      accessibilityLabel={`${t('chip.a11yGood', { name, state: stateLabel })}${a11yExtra ? ` ${a11yExtra}.` : ''}`}
      accessibilityHint={onLongPress ? lpHint : undefined}
      accessibilityActions={onLongPress ? [{ name: 'activate' }, { name: 'longpress', label: lpLabel }] : undefined}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'activate') onPress?.();
        if (e.nativeEvent.actionName === 'longpress') onLongPress?.();
      }}
    >
      {indicator}
      {body}
    </PressableScale>
  );
}

function MiniButton(props: {
  label: string;
  a11yLabel: string;
  bg: string;
  fg: string;
  border: string;
  onPress: () => void;
  disabled?: boolean;
  reducedMotion?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <PressableScale
      testID={props.testID}
      onPress={props.onPress}
      disabled={props.disabled}
      reducedMotion={props.reducedMotion}
      accessibilityRole="button"
      accessibilityLabel={props.a11yLabel}
      hitSlop={6}
      contentStyle={{
        minHeight: 36,
        minWidth: 84,
        paddingHorizontal: theme.spacing.sm,
        borderRadius: theme.radii.pill,
        backgroundColor: props.bg,
        borderWidth: 1,
        borderColor: props.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="label" color={props.fg} numberOfLines={1}>
        {props.label}
      </Text>
    </PressableScale>
  );
}
