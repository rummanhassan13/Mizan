import { useEffect, useReducer, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLanguage, useTranslation } from '../../i18n';
import {
  authenticateWithBiometrics,
  clearPin,
  getBiometricStatus,
  PinPad,
  pinFailureMessage,
  setPin,
  updateLockSettings,
  verifyPin,
  type BiometricStatus,
} from '../../security';
import { useMizanActions } from '../../store';
import { useTheme } from '../../theme';
import { Badge, Button, Card, Header, ListSection, Screen, Text, Toggle } from '../../ui';
import { Notice } from '../../features/settings/components/Notice';
import { OptionList } from '../../features/settings/components/OptionList';
import { goBackToSettings } from '../../features/settings/navigation';
import { LOCK_TIMEOUTS, timeoutMinutes } from '../../features/settings/options';
import { pinFlowReducer, pinToSave, startPinFlow, type PinFlowMode, type PinFlowState } from '../../features/settings/pinFlow';
import { useLockStatus } from '../../features/settings/useLockStatus';
import { useSettingsStrings } from '../../features/settings/useSettingsStrings';

type FlowAction = Parameters<typeof pinFlowReducer>[1] | { type: 'start'; mode: PinFlowMode; hasPin: boolean } | { type: 'cancel' };

function flowReducer(state: PinFlowState | null, action: FlowAction): PinFlowState | null {
  if (action.type === 'start') return startPinFlow(action.mode, action.hasPin);
  if (action.type === 'cancel') return null;
  return state ? pinFlowReducer(state, action) : null;
}

/** App lock: set, change or remove the PIN; biometric unlock; how soon it locks again. */
export default function LockSettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const s = useSettingsStrings();
  const { setSettings } = useMizanActions();
  const lock = useLockStatus();
  const [flow, dispatch] = useReducer(flowReducer, null);
  const [pin, setPinValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [bio, setBio] = useState<BiometricStatus | null>(null);
  const finished = useRef<PinFlowState | null>(null);

  useEffect(() => {
    void getBiometricStatus().then(setBio);
  }, []);

  // Finish the flow once it reaches 'done'.
  useEffect(() => {
    if (flow?.step !== 'done' || finished.current === flow) return;
    finished.current = flow;
    const toSave = pinToSave(flow);
    void (async () => {
      setBusy(true);
      try {
        if (flow.mode === 'remove') {
          await clearPin();
          setSettings({ appLockEnabled: false, appLockBiometric: false });
          setStatus(s('lockRemoved'));
        } else if (toSave) {
          await setPin(toSave);
          setSettings({ appLockEnabled: true });
          setStatus(s('lockSaved'));
        }
        dispatch({ type: 'cancel' });
      } catch {
        setMessage(s('lockError'));
      } finally {
        setBusy(false);
        setPinValue('');
      }
    })();
  }, [flow, s, setSettings]);

  const begin = (mode: PinFlowMode) => {
    setStatus(null);
    setMessage(null);
    setPinValue('');
    dispatch({ type: 'start', mode, hasPin: lock.enabled });
  };

  const submit = async () => {
    if (!flow) return;
    const value = pin;
    setPinValue('');
    setMessage(null);
    if (flow.step === 'verify') {
      setBusy(true);
      try {
        const r = await verifyPin(value);
        if (r.ok) dispatch({ type: 'verified' });
        else setMessage(r.reason === 'not_set' ? null : pinFailureMessage(lang, r));
        if (!r.ok && r.reason === 'not_set') dispatch({ type: 'start', mode: flow.mode === 'remove' ? 'set' : flow.mode, hasPin: false });
      } finally {
        setBusy(false);
      }
    } else if (flow.step === 'enter') {
      dispatch({ type: 'entered', pin: value });
    } else if (flow.step === 'confirm') {
      dispatch({ type: 'confirmed', pin: value });
    }
  };

  const setBiometrics = async (on: boolean) => {
    if (on) {
      const r = await authenticateWithBiometrics({ promptMessage: t('settings.appLock.biometricPrompt'), cancelLabel: t('common.cancel') });
      if (!r.success) {
        setStatus(s('lockBiometricFailed'));
        return;
      }
    }
    await updateLockSettings({ biometrics: on });
    setSettings({ appLockBiometric: on });
    setStatus(null);
  };

  const flowTitle = !flow
    ? ''
    : flow.step === 'verify'
      ? s('lockVerify')
      : flow.step === 'enter'
        ? t('settings.appLock.newPin')
        : t('settings.appLock.confirmPin');
  const flowError = flow?.error === 'mismatch' ? t('settings.appLock.pinMismatch') : flow?.error === 'invalid' ? s('lockInvalid') : null;
  const submitLabel = !flow ? '' : flow.step === 'confirm' ? t('common.save') : flow.step === 'verify' && flow.mode === 'remove' ? t('common.confirm') : t('common.next');

  const timeoutLabel = (ms: number) => {
    const m = timeoutMinutes(ms);
    return m === 0 ? s('lockImmediately') : s('lockAfterMinutes', { count: m });
  };

  return (
    <Screen header={<Header title={t('settings.appLock.title')} onBack={goBackToSettings} size="compact" />} testID="lock-settings">
      <Card tone="raised" padding="lg">
        <View style={{ gap: theme.spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
            <Badge label={lock.enabled ? t('common.on') : t('common.off')} tone={lock.enabled ? 'accent' : 'neutral'} icon="lock" />
            <Text variant="bodyStrong" accessibilityLiveRegion="polite" testID="lock-status">
              {lock.enabled ? s('lockOnStatus') : s('lockOffStatus')}
            </Text>
          </View>
          <Text variant="callout" tone="muted">
            {t('settings.appLock.hint')}
          </Text>
        </View>
      </Card>

      {status ? (
        <Notice icon="check" live testID="lock-message">
          {status}
        </Notice>
      ) : null}

      {flow && flow.step !== 'done' ? (
        <Card tone="surface" padding="lg" testID="lock-flow">
          <View style={{ gap: theme.spacing.lg, alignItems: 'center' }}>
            <Text variant="heading" align="center" accessibilityRole="header" accessibilityLiveRegion="polite">
              {flowTitle}
            </Text>
            <PinPad value={pin} onChange={setPinValue} onSubmit={() => void submit()} submitLabel={submitLabel} busy={busy} testID="lock-pad" />
            {message || flowError ? (
              <Text variant="callout" tone="danger" align="center" accessibilityLiveRegion="assertive">
                {message ?? flowError}
              </Text>
            ) : null}
            <Button label={t('common.cancel')} variant="ghost" onPress={() => dispatch({ type: 'cancel' })} testID="lock-cancel" />
          </View>
        </Card>
      ) : lock.loaded ? (
        <View style={{ gap: theme.spacing.sm }}>
          {lock.enabled ? (
            <>
              <Button label={t('settings.appLock.changePin')} variant="secondary" icon="edit" onPress={() => begin('change')} testID="lock-change" />
              <Button label={s('lockTurnOff')} variant="ghost" onPress={() => begin('remove')} testID="lock-remove" />
            </>
          ) : (
            <Button label={t('settings.appLock.setPin')} icon="lock" onPress={() => begin('set')} testID="lock-set" />
          )}
        </View>
      ) : null}

      {lock.enabled && !flow ? (
        <>
          <ListSection title={t('settings.appLock.biometric')}>
            <View style={{ paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xs }}>
              {bio?.available ? (
                <Toggle
                  label={t('settings.appLock.biometric')}
                  value={lock.settings.biometrics}
                  onValueChange={(v) => void setBiometrics(v)}
                  testID="lock-biometric"
                />
              ) : (
                <Text variant="callout" tone="muted" style={{ paddingVertical: theme.spacing.sm }}>
                  {t('settings.appLock.biometricUnavailable')}
                </Text>
              )}
            </View>
          </ListSection>

          <View style={{ gap: theme.spacing.xs }}>
            <Text variant="overline" tone="muted" accessibilityRole="header">
              {s('lockTimeout')}
            </Text>
            <OptionList<number>
              options={LOCK_TIMEOUTS.map((ms) => ({ value: ms, label: timeoutLabel(ms) }))}
              value={lock.settings.timeoutMs}
              onChange={(ms) => void updateLockSettings({ timeoutMs: ms })}
              accessibilityLabel={s('lockTimeout')}
              testID="lock-timeout"
            />
          </View>

          <Text variant="caption" tone="muted">
            {t('settings.appLock.forgotPin')}
          </Text>
        </>
      ) : null}

      {!lock.enabled && !flow ? (
        <Text variant="caption" tone="muted">
          {s('lockNeedsPin')}
        </Text>
      ) : null}

      <Text variant="caption" tone="muted">
        {s('lockPinPrivacy')}
      </Text>
    </Screen>
  );
}
