import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage, useTranslation } from '../../i18n';
import { useTheme } from '../../theme';
import { Button, Icon, PatternBackground, Text } from '../../ui';
import { pinRetryInMs, resetPinAttempts, verifyPin } from '../appLock';
import { authenticateWithBiometrics, getBiometricStatus } from '../biometrics';
import { formatWait, lockString, pinFailureMessage } from '../strings';
import { PinPad } from './PinPad';

export interface LockScreenProps {
  onUnlocked: () => void;
  /** The user opted in to biometric unlock. */
  biometrics: boolean;
  /** When given, "Forgot PIN?" offers to delete all data (double-confirmed). */
  onDeleteEverything?: () => Promise<void>;
  testID?: string;
}

/**
 * The calm lock screen: the geometric background, PIN pad,
 * optional biometric key, and gentle retry/back-off messages.
 */
export function LockScreen({ onUnlocked, biometrics, onDeleteEverything, testID = 'lock-screen' }: LockScreenProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const insets = useSafeAreaInsets();
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [canBiometric, setCanBiometric] = useState(false);
  const prompted = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Resume a back-off that was running before the app closed.
  useEffect(() => {
    void pinRetryInMs().then((ms) => {
      if (mounted.current && ms > 0) setLockedUntil(Date.now() + ms);
    });
  }, []);

  // Tick once a second while waiting.
  useEffect(() => {
    if (lockedUntil == null) return;
    const id = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= lockedUntil) {
        setLockedUntil(null);
        setMessage(null);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [lockedUntil]);

  const tryBiometric = useCallback(async () => {
    const r = await authenticateWithBiometrics({
      promptMessage: t('settings.appLock.biometricPrompt'),
      cancelLabel: t('settings.appLock.usePin'),
    });
    if (!mounted.current) return;
    if (r.success) {
      await resetPinAttempts();
      onUnlocked();
    } else if (!['user_cancel', 'system_cancel', 'app_cancel', 'user_fallback'].includes(r.error)) {
      setMessage(lockString(lang, 'biometricFailed'));
    }
  }, [lang, onUnlocked, t]);

  useEffect(() => {
    if (!biometrics) return;
    void getBiometricStatus().then((s) => {
      if (!mounted.current) return;
      setCanBiometric(s.available);
      if (s.available && !prompted.current) {
        prompted.current = true;
        void tryBiometric();
      }
    });
  }, [biometrics, tryBiometric]);

  const waiting = lockedUntil != null && lockedUntil > now;

  const submit = async () => {
    if (busy || waiting) return;
    setBusy(true);
    try {
      const r = await verifyPin(pin);
      if (!mounted.current) return;
      if (r.ok || r.reason === 'not_set') {
        setPin('');
        setMessage(null);
        onUnlocked();
        return;
      }
      setPin('');
      setMessage(pinFailureMessage(lang, r));
      if (r.retryInMs > 0) {
        const n = Date.now();
        setNow(n);
        setLockedUntil(n + r.retryInMs);
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const forgot = () => {
    if (!onDeleteEverything) return;
    Alert.alert(lockString(lang, 'forgotTitle'), lockString(lang, 'forgotBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: lockString(lang, 'forgotAction'),
        style: 'destructive',
        onPress: () =>
          Alert.alert(lockString(lang, 'forgotConfirmTitle'), lockString(lang, 'forgotConfirmBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('settings.deleteAll.action'),
              style: 'destructive',
              onPress: async () => {
                try {
                  await onDeleteEverything();
                  onUnlocked();
                } catch {
                  setMessage(lockString(lang, 'deleteFailed'));
                }
              },
            },
          ]),
      },
    ]);
  };

  const shownMessage = waiting && lockedUntil != null
    ? lockString(lang, 'waitFor', { time: formatWait(lockedUntil - now, lang) })
    : message;

  return (
    <View
      testID={testID}
      style={{
        flex: 1,
        backgroundColor: theme.colors.background,
        paddingTop: insets.top + theme.spacing.xl,
        paddingBottom: insets.bottom + theme.spacing.lg,
        paddingHorizontal: theme.spacing.lg,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.xl,
      }}
      accessibilityViewIsModal
    >
      <PatternBackground />
      <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
        <Icon name="lock" size={30} color={theme.colors.accentText} />
        <Text variant="title" align="center" accessibilityRole="header">
          {t('settings.appLock.lockedTitle')}
        </Text>
        <Text variant="callout" tone="muted" align="center">
          {t('settings.appLock.enterPin')}
        </Text>
      </View>

      <PinPad
        value={pin}
        onChange={(v) => {
          setPin(v);
          if (!waiting) setMessage(null);
        }}
        onSubmit={() => void submit()}
        submitLabel={t('settings.appLock.unlock')}
        disabled={waiting}
        busy={busy}
        extraKey={
          biometrics && canBiometric
            ? { icon: 'sparkle', accessibilityLabel: lockString(lang, 'useBiometric'), onPress: () => void tryBiometric() }
            : undefined
        }
        testID={`${testID}-pad`}
      />

      <Text variant="callout" tone={waiting ? 'muted' : 'default'} align="center" accessibilityLiveRegion="polite" style={{ minHeight: 44 }}>
        {shownMessage ?? ''}
      </Text>

      {onDeleteEverything ? (
        <Button label={lockString(lang, 'forgot')} variant="ghost" size="sm" onPress={forgot} testID={`${testID}-forgot`} />
      ) : null}
    </View>
  );
}
