import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  type RefreshControlProps,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import type { ReactElement } from 'react';
import { useTheme } from '../theme/ThemeProvider';
import { GUTTER } from '../theme/tokens';
import { PatternBackground } from './PatternBackground';

export interface ScreenProps {
  children: ReactNode;
  /** Scrollable content (default true). Set false for screens that manage their own layout (the jar). */
  scroll?: boolean;
  /** Fixed content above the scroll area (e.g. a Header). */
  header?: ReactNode;
  /** Fixed content pinned to the bottom (e.g. a primary button). */
  footer?: ReactNode;
  /** Side gutter + vertical spacing around content (default true). */
  padded?: boolean;
  /** Safe-area edges to pad (default all four). */
  edges?: readonly Edge[];
  /** Faint geometric lattice (default true). */
  pattern?: boolean;
  /** Crescent and stars in dark mode (default true). */
  sky?: boolean;
  /** Lift content above the keyboard (forms). */
  keyboardAvoiding?: boolean;
  /** Gap between direct children of the content (default `lg`). */
  gap?: number;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: ReactElement<RefreshControlProps>;
  scrollProps?: Omit<ScrollViewProps, 'contentContainerStyle' | 'refreshControl' | 'children'>;
  testID?: string;
}

/**
 * Every screen's frame: safe-area padding, the parchment / night-sky
 * background with its faint eight-point-star lattice, an optional fixed
 * header and footer, and scrolling content with the standard gutter.
 * Requires a SafeAreaProvider above it (Expo Router provides one).
 */
export function Screen({
  children,
  scroll = true,
  header,
  footer,
  padded = true,
  edges = ['top', 'bottom', 'left', 'right'],
  pattern = true,
  sky = true,
  keyboardAvoiding = false,
  gap,
  contentContainerStyle,
  refreshControl,
  scrollProps,
  testID,
}: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const has = (e: Edge) => edges.includes(e);
  const pad = padded ? GUTTER : 0;
  const content: ViewStyle = {
    paddingHorizontal: pad,
    paddingVertical: padded ? theme.spacing.md : 0,
    gap: gap ?? theme.spacing.lg,
  };

  const body = scroll ? (
    <ScrollView
      {...scrollProps}
      style={{ flex: 1 }}
      contentContainerStyle={[content, { flexGrow: 1 }, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1 }, content, contentContainerStyle]}>{children}</View>
  );

  const inner = (
    <View
      style={{
        flex: 1,
        paddingTop: has('top') ? insets.top : 0,
        paddingBottom: has('bottom') ? insets.bottom : 0,
        paddingLeft: has('left') ? insets.left : 0,
        paddingRight: has('right') ? insets.right : 0,
      }}
    >
      {header ? <View style={{ paddingHorizontal: pad }}>{header}</View> : null}
      {body}
      {footer ? <View style={{ paddingHorizontal: pad, paddingVertical: theme.spacing.md, gap: theme.spacing.sm }}>{footer}</View> : null}
    </View>
  );

  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <PatternBackground pattern={pattern} sky={sky} />
      {keyboardAvoiding ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          {inner}
        </KeyboardAvoidingView>
      ) : (
        inner
      )}
    </View>
  );
}
