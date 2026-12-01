import { View } from 'react-native';
import { useTheme } from '../../../theme';
import { Text } from '../../../ui';
import { passphraseStrength } from '../passphrase';
import { useSettingsStrings } from '../useSettingsStrings';

/** Three quiet bars and a word: weak, fair or strong. Hidden until 8 characters. */
export function PassphraseMeter({ passphrase }: { passphrase: string }) {
  const theme = useTheme();
  const s = useSettingsStrings();
  const strength = passphraseStrength(passphrase);
  if (strength.level === 'too_short') return null;
  const word = strength.level === 'strong' ? s('strengthStrong') : strength.level === 'fair' ? s('strengthFair') : s('strengthWeak');
  const color = strength.level === 'strong' ? theme.colors.success : strength.level === 'fair' ? theme.colors.accent : theme.colors.textMuted;
  return (
    <View style={{ gap: theme.spacing.xs }} accessible accessibilityLabel={s('strength', { level: word })} accessibilityLiveRegion="polite" testID="passphrase-meter">
      <View style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
        {[1, 2, 3].map((i) => (
          <View
            key={i}
            style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= strength.score ? color : theme.colors.surfaceSunken }}
          />
        ))}
      </View>
      <Text variant="caption" tone="muted">
        {s('strength', { level: word })}
      </Text>
    </View>
  );
}
