import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { motion } from '../theme/tokens';
import { useReducedMotionPref } from './feedback';

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  /** Style of the animated outer wrapper (layout, margins, flex). */
  style?: StyleProp<ViewStyle>;
  /** Style of the inner Pressable (padding, background, border). */
  contentStyle?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  /** Scale while pressed (default 0.96). */
  pressedScale?: number;
  /** Force reduced motion on/off; defaults to the app + system setting. */
  reducedMotion?: boolean;
}

/**
 * A Pressable that springs down slightly while pressed (Reanimated). Under
 * reduced motion it dims instead of moving.
 */
export function PressableScale({
  children,
  style,
  contentStyle,
  pressedScale = motion.pressScale,
  reducedMotion,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableScaleProps) {
  const reduced = useReducedMotionPref(reducedMotion);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[style, animated]}>
      <Pressable
        {...rest}
        disabled={disabled}
        onPressIn={(e) => {
          if (reduced) opacity.value = withTiming(0.7, { duration: motion.durationFast });
          else scale.value = withSpring(pressedScale, motion.spring);
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          if (reduced) opacity.value = withTiming(1, { duration: motion.durationFast });
          else scale.value = withSpring(1, motion.spring);
          onPressOut?.(e);
        }}
        style={contentStyle}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
