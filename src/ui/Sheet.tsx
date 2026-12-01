import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { sheetShadow } from '../theme/tokens';
import { useReducedMotionPref } from './feedback';
import { Icon } from './Icon';
import { Text } from './Text';

export interface SheetProps {
  visible: boolean;
  /** Called on backdrop tap, the close button and Android back. */
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Pinned under the scrolling content (e.g. a confirm button). */
  footer?: ReactNode;
  /** Let the content scroll (default true). */
  scroll?: boolean;
  /** Tapping the backdrop closes the sheet (default true). */
  dismissable?: boolean;
  /** Max height as a fraction of the screen (default 0.9). */
  maxHeightRatio?: number;
  reducedMotion?: boolean;
  testID?: string;
}

/**
 * A calm bottom sheet built on React Native's Modal: arched top, drag
 * handle, optional title, scrollable body and a pinned footer. Slides up,
 * or fades under reduced motion. Respects the bottom safe area.
 */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  scroll = true,
  dismissable = true,
  maxHeightRatio = 0.9,
  reducedMotion,
  testID,
}: SheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref(reducedMotion);
  const c = theme.colors;

  const Body = scroll ? ScrollView : View;
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? 'fade' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
      testID={testID}
    >
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundColor: c.overlay }}
          onPress={dismissable ? onClose : undefined}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          importantForAccessibility={dismissable ? 'yes' : 'no'}
        />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View
            accessibilityViewIsModal
            style={[
              {
                maxHeight: `${Math.round(maxHeightRatio * 100)}%`,
                backgroundColor: c.surfaceRaised,
                borderTopLeftRadius: theme.radii.arch,
                borderTopRightRadius: theme.radii.arch,
                paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
              },
              sheetShadow(theme.scheme),
            ]}
          >
            <View style={{ alignItems: 'center', paddingTop: theme.spacing.sm }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: c.borderStrong }} />
            </View>
            {title ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  paddingHorizontal: theme.spacing.xl,
                  paddingTop: theme.spacing.md,
                  gap: theme.spacing.md,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text variant="heading" accessibilityRole="header">
                    {title}
                  </Text>
                  {subtitle ? (
                    <Text variant="caption" tone="muted">
                      {subtitle}
                    </Text>
                  ) : null}
                </View>
                <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.close')}>
                  <Icon name="close" color={c.textMuted} />
                </Pressable>
              </View>
            ) : null}
            <Body
              style={{ flexGrow: 0 }}
              contentContainerStyle={scroll ? { padding: theme.spacing.xl, gap: theme.spacing.lg } : undefined}
              keyboardShouldPersistTaps={scroll ? 'handled' : undefined}
            >
              {scroll ? children : <View style={{ padding: theme.spacing.xl, gap: theme.spacing.lg }}>{children}</View>}
            </Body>
            {footer ? <View style={{ paddingHorizontal: theme.spacing.xl, gap: theme.spacing.sm }}>{footer}</View> : null}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
