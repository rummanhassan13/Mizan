import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, Text as RNText, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setupNotifications } from '../boot/notifications';
import { useAppLifecycle } from '../boot/useAppLifecycle';
import { useNotificationRouting } from '../boot/useNotificationRouting';
import { BOOT_ERROR_COPY } from '../features/boot/errorCopy';
import { deleteAppData } from '../features/settings/wipeAll';
import { changeLanguage, currentLanguage, initI18n } from '../i18n';
import { registerNotificationRefreshTask } from '../notifications';
import { LockGate } from '../security';
import { initMizanStore, useSettings, type MizanStore } from '../store';
import { FONT, palette, ThemeProvider, useAppFonts, useTheme } from '../theme';

// Keep the splash up until fonts are in (not awaited, per expo-splash-screen).
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Open the database, load state, seal finished months and bind the hooks,
// then start i18n in the saved language, all before the first render.
let store: MizanStore | null = null;
let bootError: unknown = null;
try {
  store = initMizanStore();
  initI18n(store.getState().settings.language);
} catch (e) {
  bootError = e;
  initI18n('en');
}

// Foreground presentation and the background refresh task (also set up in
// the entry file, so a headless background run finds it). Idempotent.
setupNotifications();

export default function RootLayout() {
  const fonts = useAppFonts();
  const fontsDone = fonts.loaded || fonts.error != null;

  useEffect(() => {
    if (fontsDone) SplashScreen.hide();
  }, [fontsDone]);

  if (!fontsDone) return null;
  if (!store) return <BootError error={bootError} fontsLoaded={fonts.loaded} />;
  return <App store={store} />;
}

function App({ store: s }: { store: MizanStore }) {
  const settings = useSettings();
  useAppLifecycle(s);

  // Keep i18n in step when the language changes underneath the screens
  // (backup restore, delete everything). Screens that switch language call
  // changeLanguage themselves and offer the RTL restart.
  useEffect(() => {
    if (currentLanguage() !== settings.language) void changeLanguage(settings.language).catch(() => undefined);
  }, [settings.language]);

  // Keep the periodic background re-plan registered once the app is set up
  // (idempotent; also covers permission granted later from Settings).
  useEffect(() => {
    if (settings.onboarded) void registerNotificationRefreshTask().catch(() => false);
  }, [settings.onboarded]);

  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        <ThemeProvider
          preference={settings.theme}
          language={settings.language}
          reducedMotion={settings.reducedMotion}
          haptics={settings.haptics}
        >
          <LockGate onDeleteEverything={deleteAppData}>
            <RootStack onboarded={settings.onboarded} />
          </LockGate>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Every route except onboarding needs a finished onboarding; until then they
 * redirect to /onboarding. Onboarding itself stays reachable after
 * `completeOnboarding()`, so its last step can show the new jar and the
 * first marble before it replaces itself with the tabs.
 */
function RootStack({ onboarded }: { onboarded: boolean }) {
  const theme = useTheme();
  useNotificationRouting(onboarded);
  const card = { headerShown: false } as const;
  const modal = { headerShown: false, presentation: 'modal' } as const;

  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: theme.reducedMotion ? 'fade' : 'default',
        }}
      >
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Protected guard={onboarded} redirectTo="/onboarding">
          <Stack.Screen name="(tabs)" options={card} />
          <Stack.Screen name="habits" options={card} />
          <Stack.Screen name="habit/new" options={modal} />
          <Stack.Screen name="habit/[id]" options={modal} />
          <Stack.Screen name="tawbah/[logId]" options={modal} />
          <Stack.Screen name="daily" options={modal} />
          <Stack.Screen name="review/[periodKey]" options={card} />
          <Stack.Screen name="settings/location" options={card} />
          <Stack.Screen name="settings/prayer" options={card} />
          <Stack.Screen name="settings/notifications" options={card} />
          <Stack.Screen name="settings/excused" options={card} />
          <Stack.Screen name="settings/lock" options={card} />
          <Stack.Screen name="settings/backup" options={card} />
          <Stack.Screen name="settings/privacy" options={card} />
          <Stack.Screen name="settings/delete" options={card} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

/**
 * Shown when the database cannot be opened (for example a backup from a newer
 * app version left a newer schema). No providers are available here, so it
 * uses plain React Native views. The saved language lives in the database, so
 * the message is shown in every language the app speaks.
 */
function BootError({ error, fontsLoaded }: { error: unknown; fontsLoaded: boolean }) {
  const detail = error instanceof Error ? error.message : String(error ?? '');
  return (
    <View style={styles.error}>
      <StatusBar style="light" />
      {BOOT_ERROR_COPY.map((copy) => {
        const rtl = copy.language === 'ur';
        // Nastaliq only when the fonts loaded; it carries its own weight, so no fontWeight.
        const title = rtl ? [styles.urdu, fontsLoaded ? { fontFamily: FONT.urduSemiBold, fontWeight: 'normal' as const } : null] : null;
        const body = rtl ? [styles.urdu, fontsLoaded ? { fontFamily: FONT.urdu } : null] : null;
        return (
          <View key={copy.language} style={styles.errorBlock}>
            <RNText style={[styles.errorTitle, title]} accessibilityRole="header">
              {copy.title}
            </RNText>
            <RNText style={[styles.errorBody, body]}>{copy.body}</RNText>
          </View>
        );
      })}
      {detail ? <RNText style={styles.errorDetail}>{detail}</RNText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  error: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 24,
    backgroundColor: palette.nightTeal,
  },
  errorBlock: { gap: 12 },
  errorTitle: { color: palette.parchment, fontSize: 22, fontWeight: '600' },
  errorBody: { color: palette.parchment, fontSize: 16, lineHeight: 22 },
  errorDetail: { color: palette.lanternGold, fontSize: 13 },
  // Right to left, with extra line height so Nastaliq's stacked letters don't clip.
  urdu: { writingDirection: 'rtl', textAlign: 'right', lineHeight: 40 },
});
