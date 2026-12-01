import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';
import { displayText, reportIssueLink, type ContentItem } from '../../../content';
import { useLanguage } from '../../../i18n';
import { useTheme } from '../../../theme';
import { Badge, PressableScale, Text } from '../../../ui';
import { useHomeStrings } from '../useHomeStrings';
import { openExternal } from '../../../security/externalScreen';

export interface ContentBlockProps {
  item: ContentItem;
  /** Smaller type for inline use (the mercy card after a slip). */
  compact?: boolean;
  /** Show who reviewed the item (daily card). */
  showReviewer?: boolean;
  testID?: string;
}

/**
 * One content-pack item exactly as the pack gives it: Arabic in Amiri, the
 * translation for the UI language (English fallback), the citation, the
 * grading, the translator and a "report an issue" link. This component never
 * shortens or rewrites religious text.
 */
export function ContentBlock({ item, compact, showReviewer, testID }: ContentBlockProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const hs = useHomeStrings();
  const d = displayText(item, lang);
  const translationIsUrdu = d.translationLanguage === 'ur';

  const openReport = () => {
    void openExternal(() => Linking.openURL(reportIssueLink(item.id)));
  };

  return (
    <View style={{ gap: compact ? theme.spacing.sm : theme.spacing.md }} testID={testID}>
      {item.reviewStatus !== 'approved' ? (
        <Badge label={hs('awaitingReview')} tone="neutral" icon="info" style={{ alignSelf: 'flex-start' }} />
      ) : null}
      <Text
        variant="arabic"
        selectable
        style={compact ? { fontSize: theme.type.arabic.fontSize * 0.85, lineHeight: theme.type.arabic.lineHeight * 0.85 } : undefined}
      >
        {d.arabic}
      </Text>
      <Text
        variant={translationIsUrdu ? 'urdu' : compact ? 'callout' : 'body'}
        selectable
        style={translationIsUrdu ? undefined : { writingDirection: 'ltr' }}
      >
        {d.translation}
      </Text>
      <View style={{ gap: theme.spacing.xxs }}>
        <Text variant="label" tone="accent">
          {d.citation}
        </Text>
        {d.grading ? (
          <Text variant="caption" tone="muted">
            {t('dailyCard.grading', { grading: d.grading })}
          </Text>
        ) : null}
        <Text variant="caption" tone="muted">
          {`${t('dailyCard.translation')}: ${d.translator}`}
        </Text>
        {showReviewer && item.reviewedBy ? (
          <Text variant="caption" tone="faint">
            {t('dailyCard.reviewedBy', { name: item.reviewedBy })}
          </Text>
        ) : null}
      </View>
      <PressableScale
        onPress={openReport}
        accessibilityRole="link"
        accessibilityLabel={`${t('dailyCard.reportIssue')}: ${d.citation}`}
        hitSlop={8}
        style={{ alignSelf: 'flex-start' }}
      >
        <Text variant="caption" tone="faint" style={{ textDecorationLine: 'underline' }}>
          {t('dailyCard.reportIssue')}
        </Text>
      </PressableScale>
    </View>
  );
}
