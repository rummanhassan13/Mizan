import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { mercyItem } from '../../../content';
import { useTheme } from '../../../theme';
import { Button, Card, IconButton, Text } from '../../../ui';
import { useHomeStrings } from '../useHomeStrings';
import { ContentBlock } from './ContentBlock';

export interface AfterSlipCardProps {
  logId: string;
  onMakeTawbah: () => void;
  onDismiss: () => void;
}

/**
 * Shown inline under a chip right after a slip: one mercy item from the
 * content pack (hope, never a warning) and a gentle way to tawbah.
 */
export function AfterSlipCard({ logId, onMakeTawbah, onDismiss }: AfterSlipCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const hs = useHomeStrings();
  const item = useMemo(() => {
    try {
      return mercyItem(logId);
    } catch {
      return null;
    }
  }, [logId]);

  return (
    <Card tone="sunken" padding="md" testID="home-after-slip">
      <View style={{ gap: theme.spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
          <Text variant="label" tone="muted" style={{ flex: 1 }}>
            {hs('afterSlipHeading')}
          </Text>
          <IconButton icon="close" size={18} accessibilityLabel={t('common.close')} onPress={onDismiss} />
        </View>
        {item ? <ContentBlock item={item} compact /> : (
          <Text variant="callout" tone="muted">
            {t('tawbah.noLimit')}
          </Text>
        )}
        <Button
          label={t('jar.makeTawbah')}
          variant="secondary"
          size="sm"
          onPress={onMakeTawbah}
          accessibilityHint={t('tawbah.confirmHint')}
          style={{ alignSelf: 'flex-start' }}
        />
      </View>
    </Card>
  );
}
