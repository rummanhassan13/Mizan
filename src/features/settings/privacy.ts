import type { IconName } from '../../ui/Icon';
import type { SettingsStringKey } from './strings';

export interface PrivacyPoint {
  key: SettingsStringKey;
  icon: IconName;
}

/**
 * The plain-language privacy policy, point by point, in reading order. Each
 * point states what this version of the app actually does; change the copy
 * here whenever data handling changes.
 */
export const PRIVACY_POLICY_POINTS: readonly PrivacyPoint[] = [
  { key: 'privacyPolicyAccount', icon: 'info' },
  { key: 'privacyPolicyStorage', icon: 'lock' },
  { key: 'privacyPolicyNoAnalytics', icon: 'check' },
  { key: 'privacyPolicyLocation', icon: 'location' },
  { key: 'privacyPolicyReminders', icon: 'bell' },
  { key: 'privacyPolicySharing', icon: 'share' },
  { key: 'privacyPolicyBackups', icon: 'backup' },
  { key: 'privacyPolicyReport', icon: 'info' },
  { key: 'privacyPolicyDelete', icon: 'trash' },
];
