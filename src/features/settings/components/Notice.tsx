import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../../theme';
import { Card, Icon, Text, type IconName } from '../../../ui';

export interface NoticeProps {
  children: ReactNode;
  icon?: IconName;
  tone?: 'accent' | 'sunken';
  /** Announce changes (status messages after an action). */
  live?: boolean;
  testID?: string;
}

/** A soft explanatory card: icon at the start edge, one or two short lines. */
export function Notice({ children, icon = 'info', tone = 'sunken', live, testID }: NoticeProps) {
  const theme = useTheme();
  return (
    <Card tone={tone} padding="md" testID={testID}>
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'flex-start' }}>
        <Icon name={icon} size={20} color={theme.colors.accentText} />
        <Text variant="callout" style={{ flex: 1 }} accessibilityLiveRegion={live ? 'polite' : undefined}>
          {children}
        </Text>
      </View>
    </Card>
  );
}
