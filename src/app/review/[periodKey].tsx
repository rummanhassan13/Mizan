import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { periodLabel } from '../../calendar/hijri';
import { MonthReviewView } from '../../features/shelf/components/MonthReviewView';
import { reviewKeyParam } from '../../features/shelf/review';
import { useShelfStrings } from '../../features/shelf/useShelfStrings';
import { useLanguage } from '../../i18n';
import { useMizan } from '../../store';
import { useTheme } from '../../theme';
import { EmptyState, Header, Screen } from '../../ui';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/shelf');
}

/** Month review for a sealed (or the open) jar: /review/2026-12 or /review/1448-07. */
export default function MonthReviewScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const ss = useShelfStrings();
  const params = useLocalSearchParams<{ periodKey?: string | string[] }>();
  const periodKey = reviewKeyParam(params.periodKey);
  const mode = useMizan((s) =>
    periodKey ? (s.jars.find((j) => j.periodKey === periodKey)?.periodType ?? s.settings.monthMode) : s.settings.monthMode,
  );

  const header = (
    <Header
      onBack={goBack}
      size="compact"
      title={periodKey ? periodLabel(periodKey, mode, lang) : undefined}
      subtitle={t('review.subtitle')}
      subtitlePosition="above"
    />
  );

  return (
    <Screen header={header} gap={theme.spacing.lg} testID="review-screen">
      {periodKey ? (
        <MonthReviewView periodKey={periodKey} />
      ) : (
        <EmptyState icon="shelf" title={ss('invalidTitle')} body={ss('invalidBody')} actionLabel={ss('backToShelf')} onAction={goBack} />
      )}
    </Screen>
  );
}
