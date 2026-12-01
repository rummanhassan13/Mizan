import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../theme';
import { Icon, type IconName } from '../../ui';

interface TabIconProps {
  name: IconName;
  color: unknown;
  focused: boolean;
}

/** A tab's icon: the navigator's tint when it gives one, else the theme's. */
function TabIcon({ name, color, focused }: TabIconProps) {
  const { colors } = useTheme();
  return (
    <Icon
      name={name}
      size={24}
      color={typeof color === 'string' ? color : focused ? colors.accentText : colors.textMuted}
      strokeWidth={focused ? 2.2 : 1.8}
    />
  );
}

/**
 * Four tabs: the jar, prayer times, the "Sent ahead" shelf and settings.
 * Every tab screen draws its own header, so the navigator's is hidden. The
 * tab bar follows the layout direction, so it mirrors by itself in Urdu.
 */
export default function TabsLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { colors, fonts } = theme;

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
      <Tabs.Screen name="index" options={{ title: t('jar.title'), tabBarIcon: (p) => <TabIcon name="jar" {...p} /> }} />
      <Tabs.Screen name="prayer" options={{ title: t('prayer.title'), tabBarIcon: (p) => <TabIcon name="moon" {...p} /> }} />
      <Tabs.Screen name="shelf" options={{ title: t('shelf.title'), tabBarIcon: (p) => <TabIcon name="shelf" {...p} /> }} />
      <Tabs.Screen name="settings" options={{ title: t('settings.title'), tabBarIcon: (p) => <TabIcon name="settings" {...p} /> }} />
    </Tabs>
  );
}
