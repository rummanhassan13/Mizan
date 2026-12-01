import * as LocalAuthentication from 'expo-local-authentication';

/** What the device offers for biometric unlock. */
export interface BiometricStatus {
  /** The device has a fingerprint, face or iris sensor. */
  hasHardware: boolean;
  /** At least one biometric is enrolled in the system settings. */
  isEnrolled: boolean;
  /** Both of the above: biometric unlock can be offered. */
  available: boolean;
  kinds: BiometricKind[];
}

export type BiometricKind = 'fingerprint' | 'face' | 'iris';

const KIND: Record<number, BiometricKind> = {
  [LocalAuthentication.AuthenticationType.FINGERPRINT]: 'fingerprint',
  [LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION]: 'face',
  [LocalAuthentication.AuthenticationType.IRIS]: 'iris',
};

/** Checks hardware and enrolment; never throws (reports "unavailable" instead). */
export async function getBiometricStatus(): Promise<BiometricStatus> {
  try {
    const [hasHardware, isEnrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    const kinds = types.map((t) => KIND[t]).filter((k): k is BiometricKind => k != null);
    return { hasHardware, isEnrolled, available: hasHardware && isEnrolled, kinds };
  } catch {
    return { hasHardware: false, isEnrolled: false, available: false, kinds: [] };
  }
}

export interface BiometricPrompt {
  /** Title of the system prompt, e.g. "Unlock Mizan". */
  promptMessage: string;
  cancelLabel?: string;
}

export type BiometricResult = { success: true } | { success: false; error: string };

/**
 * Shows the system biometric prompt. The device-passcode fallback is off,
 * because the in-app PIN is the fallback.
 */
export async function authenticateWithBiometrics(prompt: BiometricPrompt): Promise<BiometricResult> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: prompt.promptMessage,
      cancelLabel: prompt.cancelLabel,
      disableDeviceFallback: true,
      fallbackLabel: '',
    });
    return result.success ? { success: true } : { success: false, error: result.error };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : 'unknown' };
  }
}
