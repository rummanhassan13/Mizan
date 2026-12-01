import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { SpacingKey } from '../theme/tokens';

export interface DividerProps {
  /** Indent from the start edge (e.g. to line up with row text after an icon). */
  inset?: number;
  /** Vertical space around the line. */
  spacing?: SpacingKey;
  vertical?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A hairline separator, RTL-safe (indents from the start edge). */
export function Divider({ inset = 0, spacing = 'none', vertical, style }: DividerProps) {
  const theme = useTheme();
  const gap = theme.spacing[spacing];
  return (
    <View
      importantForAccessibility="no"
      style={[
        vertical
          ? { width: 1, alignSelf: 'stretch', marginHorizontal: gap, backgroundColor: theme.colors.border }
          : { height: 1, marginStart: inset, marginVertical: gap, backgroundColor: theme.colors.border },
        style,
      ]}
    />
  );
}
