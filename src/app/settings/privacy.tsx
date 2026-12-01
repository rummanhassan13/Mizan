import { View } from 'react-native';
import { useTranslation } from '../../i18n';
import { useTheme } from '../../theme';
import { Card, Header, Icon, Screen, Text } from '../../ui';
import { goBackToSettings } from '../../features/settings/navigation';
import { PRIVACY_POLICY_POINTS } from '../../features/settings/privacy';
import { useSettingsStrings } from '../../features/settings/useSettingsStrings';

/**
 * The privacy policy in plain language, bundled with the app so it reads the
 * same offline and always matches this version's behaviour.
 */
export default function PrivacyPolicyScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const s = useSettingsStrings();

  return (
    <Screen header={<Header title={t('settings.privacyPolicy')} onBack={goBackToSettings} size="compact" />} testID="privacy-policy">
      <Text variant="body">{s('privacyPolicyIntro')}</Text>
      <Card tone="raised" padding="lg">
        <View style={{ gap: theme.spacing.md }}>
          {PRIVACY_POLICY_POINTS.map((point) => (
            <View key={point.key} style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'flex-start' }}>
              <Icon name={point.icon} size={18} color={theme.colors.textMuted} />
              <Text variant="callout" style={{ flex: 1 }}>
                {s(point.key)}
              </Text>
            </View>
          ))}
        </View>
      </Card>
      <Text variant="caption" tone="muted">
        {t('settings.privacyNote')}
      </Text>
    </Screen>
  );
}
