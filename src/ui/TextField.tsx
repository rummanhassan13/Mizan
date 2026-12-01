import { useState, type Ref } from 'react';
import { TextInput, View, type StyleProp, type TextInputInstance, type TextInputProps, type ViewStyle } from 'react-native';
import { maxFontScaleFor } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { MIN_TOUCH } from '../theme/tokens';
import { Text } from './Text';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  /** Helper text under the field. */
  hint?: string;
  /** Error text; replaces the hint and marks the field invalid. */
  error?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
  /** React 19 ref-as-prop: focus the input from a parent. */
  ref?: Ref<TextInputInstance>;
}

/**
 * Labelled text input in the theme's sunken style. Uses the UI language's
 * font (Nastaliq in Urdu) and the matching writing direction, so typing
 * Urdu flows right to left even before an RTL restart.
 */
export function TextField({
  label,
  hint,
  error,
  containerStyle,
  multiline,
  onFocus,
  onBlur,
  editable = true,
  accessibilityLabel,
  ref,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const c = theme.colors;
  const [focused, setFocused] = useState(false);
  const token = theme.type.body;
  return (
    <View style={[{ gap: theme.spacing.xs }, containerStyle]}>
      {label ? (
        <Text variant="label" tone="muted" importantForAccessibility="no">
          {label}
        </Text>
      ) : null}
      <TextInput
        ref={ref}
        {...rest}
        editable={editable}
        multiline={multiline}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={error ?? hint}
        aria-invalid={!!error}
        placeholderTextColor={c.textFaint}
        selectionColor={c.accent}
        cursorColor={c.accentText}
        maxFontSizeMultiplier={maxFontScaleFor('body')}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={{
          fontFamily: token.fontFamily,
          fontSize: token.fontSize,
          // Nastaliq needs extra vertical room inside inputs.
          minHeight: multiline ? 96 : Math.max(MIN_TOUCH, token.lineHeight + 12),
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          color: c.text,
          writingDirection: theme.textDirection,
          backgroundColor: c.surfaceSunken,
          borderRadius: theme.radii.md,
          borderWidth: 1.5,
          borderColor: error ? c.danger : focused ? c.accent : 'transparent',
          opacity: editable ? 1 : 0.6,
        }}
      />
      {error || hint ? (
        <Text variant="caption" tone={error ? 'danger' : 'muted'} accessibilityLiveRegion={error ? 'polite' : 'none'}>
          {error ?? hint}
        </Text>
      ) : null}
    </View>
  );
}
