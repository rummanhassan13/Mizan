import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../theme';
import { Icon, type IconName } from '../../ui';

/**
 * Four tabs: the jar, prayer times, the "Sent ahead" shelf and settings.
 * Every tab screen draws its own header, so the navigator's is hidden. The
 * tab bar follows the layout direction, so it mirrors by itself in Urdu.
 */
export default function TabsLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { colors, fonts } = theme;

  const icon =
    (name: IconName) =>
    ({ color, focused }: { color: unknown; focused: boolean }) => (
      <Icon
        name={name}
        size={24}
        color={typeof color === 'string' ? color : focused ? colors.accentText : colors.textMuted}
        strokeWidth={focused ? 2.2 : 1.8}
      />
    );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 12 },
        tabBarAllowFontScaling: true,
        sceneStyle: { backgroundColor: colors.background },
        animation: theme.reducedMotion ? 'none' : 'fade',
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('jar.title'), tabBarIcon: icon('jar') }} />
      <Tabs.Screen name="prayer" options={{ title: t('prayer.title'), tabBarIcon: icon('moon') }} />
      <Tabs.Screen name="shelf" options={{ title: t('shelf.title'), tabBarIcon: icon('shelf') }} />
      <Tabs.Screen name="settings" options={{ title: t('settings.title'), tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
