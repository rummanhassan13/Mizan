import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View, type AppStateStatus } from 'react-native';
import { useLanguage } from '../i18n';
import { useTheme } from '../theme';
import { Icon } from '../ui';
import { getLockSettings, isLockEnabled } from './appLock';
import { LockScreen } from './components/LockScreen';
import { INITIAL_LOCK_STATE, isAppSuspended, lockReducer, onLockConfigChange } from './lockController';
import { DEFAULT_LOCK_SETTINGS, type LockSettings } from './lockPolicy';
import { lockString } from './strings';
import { AppUncoveredContext } from './uncovered';
import { deleteEverything } from './wipe';

export interface LockGateProps {
  children: ReactNode;
  /**
   * Wipes all app data (store + notifications); when given, the lock screen's
   * "Forgot PIN?" offers it behind a double confirmation. The gate wipes the
   * security keys itself afterwards.
   */
  onDeleteEverything?: () => Promise<void>;
}

interface Config {
  enabled: boolean;
  settings: LockSettings;
}

/** Reads the lock configuration; fails open if secure storage is unreadable. */
async function readLockConfig(): Promise<Config> {
  try {
    const [enabled, settings] = await Promise.all([isLockEnabled(), getLockSettings()]);
    return { enabled, settings };
  } catch {
    // Secure storage unreadable: fail open rather than shut the user out of their own data.
    return { enabled: false, settings: DEFAULT_LOCK_SETTINGS };
  }
}

/**
 * Locks the app behind the PIN when one is set: on a cold start, and when
 * coming back from the background after the chosen timeout. While the app is
 * in the background (or still checking), a plain cover hides the content from
 * the app switcher. Children stay mounted underneath, so navigation state
 * survives a lock, but they are hidden from screen readers while locked,
 * and `useAppUncovered()` reads false for them.
 */
export function LockGate({ children, onDeleteEverything }: LockGateProps) {
  const theme = useTheme();
  const lang = useLanguage();
  const [state, dispatch] = useReducer(lockReducer, INITIAL_LOCK_STATE);
  const [config, setConfig] = useState<Config | null>(null);
  const [covered, setCovered] = useState(false);
  const configRef = useRef<Config | null>(null);
  const firstLoad = useRef(true);

  const apply = useCallback((next: Config) => {
    configRef.current = next;
    setConfig(next);
    dispatch({ type: 'configured', enabled: next.enabled, coldStart: firstLoad.current });
    firstLoad.current = false;
  }, []);

  useEffect(() => {
    let alive = true;
    let latest = 0;
    const load = () => {
      const seq = ++latest;
      void readLockConfig().then((next) => {
        // Ignore a read that a newer one (or unmount) has overtaken.
        if (alive && seq === latest) apply(next);
      });
    };
    load();
    const unsubscribe = onLockConfigChange(load);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [apply]);

  useEffect(() => {
    const onChange = (status: AppStateStatus) => {
      const cfg = configRef.current;
      if (status === 'background') {
        dispatch({ type: 'background', now: Date.now(), suspended: isAppSuspended() });
        if (cfg?.enabled) setCovered(true);
      } else if (status === 'inactive') {
        // iOS app switcher: hide content, but don't start the lock clock.
        if (cfg?.enabled && !isAppSuspended()) setCovered(true);
      } else if (status === 'active') {
        dispatch({
          type: 'foreground',
          now: Date.now(),
          enabled: cfg?.enabled ?? false,
          timeoutMs: cfg?.settings.timeoutMs ?? DEFAULT_LOCK_SETTINGS.timeoutMs,
        });
        setCovered(false);
      }
    };
    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, []);

  const unlock = useCallback(() => dispatch({ type: 'unlock' }), []);

  const wipe = onDeleteEverything
    ? async () => {
        await onDeleteEverything();
        await deleteEverything();
      }
    : undefined;

  const checking = config == null;
  const locked = !checking && config.enabled && state.locked;
  const hidden = checking || locked || covered;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View
        style={{ flex: 1 }}
        importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={hidden}
      >
        {/* Screens use this (useAppUncovered) to hold moments, like the month-end seal, until they can be seen. */}
        <AppUncoveredContext value={!hidden}>{children}</AppUncoveredContext>
      </View>
      {locked ? (
        <View style={StyleSheet.absoluteFill}>
          <LockScreen onUnlocked={unlock} biometrics={config.settings.biometrics} onDeleteEverything={wipe} />
        </View>
      ) : hidden ? (
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' }]}
          accessible
          accessibilityLabel={lockString(lang, 'coverLabel')}
          testID="lock-cover"
        >
          <Icon name="lock" size={28} color={theme.colors.textFaint} />
        </View>
      ) : null}
    </View>
  );
}
