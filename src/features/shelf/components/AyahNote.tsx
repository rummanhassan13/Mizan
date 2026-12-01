import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';
import { displayText, getContentItem, reportIssueLink } from '../../../content';
import { useLanguage } from '../../../i18n';
import { useTheme } from '../../../theme';
import { Badge, Card, PressableScale, Text } from '../../../ui';
import { useShelfStrings } from '../useShelfStrings';
import { openExternal } from '../../../security/externalScreen';

/** The shelf echoes 59:18; its text comes only from the reviewed content pack. */
export const SHELF_AYAH_ID = 'quran-59-18';

/**
 * The ayah behind "Sent ahead", exactly as the content pack gives it, with
 * its citation and a "report an issue" link. Renders nothing when the item
 * is not visible in this build (e.g. awaiting review in production).
 */
export function AyahNote({ itemId = SHELF_AYAH_ID }: { itemId?: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const ss = useShelfStrings();
  const item = useMemo(() => {
    try {
      return getContentItem(itemId);
    } catch {
      return null;
    }
  }, [itemId]);
  if (!item) return null;

  const d = displayText(item, lang);
  const urdu = d.translationLanguage === 'ur';
  const openReport = () => {
    void openExternal(() => Linking.openURL(reportIssueLink(item.id)));
  };

  return (
    <Card tone="sunken" padding="md" testID="shelf-ayah">
      <View style={{ gap: theme.spacing.sm }}>
        {item.reviewStatus !== 'approved' ? (
          <Badge label={ss('awaitingReview')} tone="neutral" icon="info" style={{ alignSelf: 'flex-start' }} />
        ) : null}
        <Text
          variant="arabic"
          selectable
          style={{ fontSize: theme.type.arabic.fontSize * 0.85, lineHeight: theme.type.arabic.lineHeight * 0.85 }}
        >
          {d.arabic}
        </Text>
        <Text variant={urdu ? 'urdu' : 'callout'} tone="muted" selectable style={urdu ? undefined : { writingDirection: 'ltr' }}>
          {d.translation}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.sm }}>
          <View style={{ flexShrink: 1 }}>
            <Text variant="label" tone="accent">
              {d.citation}
            </Text>
            <Text variant="caption" tone="faint">
              {`${t('dailyCard.translation')}: ${d.translator}`}
            </Text>
          </View>
          <PressableScale
            onPress={openReport}
            accessibilityRole="link"
            accessibilityLabel={`${t('dailyCard.reportIssue')}: ${d.citation}`}
            hitSlop={12}
          >
            <Text variant="caption" tone="faint" style={{ textDecorationLine: 'underline' }}>
              {t('dailyCard.reportIssue')}
            </Text>
          </PressableScale>
        </View>
      </View>
    </Card>
  );
}
