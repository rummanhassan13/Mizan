import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, View } from 'react-native';
import { ramadanCountdown } from '../calendar/hijri';
import { dailyItem } from '../content';
import { ContentBlock } from '../features/home/components/ContentBlock';
import { dailyShareContent, itemTypeKey, userCategories } from '../features/home/daily';
import { useHomeStrings } from '../features/home/useHomeStrings';
import { useLanguage } from '../i18n';
import { useHabits, useSettings, useToday } from '../store';
import { Badge, Button, Card, EmptyState, Header, Screen, Text } from '../ui';
import { openExternal } from '../security/externalScreen';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * Today's reminder: an ayah or hadith matched to the user's categories, with
 * Arabic, translation, reference, grading, translator, share and report.
 */
export default function DailyCard() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const hs = useHomeStrings();
  const today = useToday();
  const habits = useHabits();
  const { hijriOffset } = useSettings();
  const categories = useMemo(() => userCategories(habits), [habits]);
  const item = useMemo(() => {
    try {
      return dailyItem(today, categories, { ramadan: ramadanCountdown(today, hijriOffset).inRamadan });
    } catch {
      return null;
    }
  }, [today, categories, hijriOffset]);

  const share = () => {
    if (!item) return;
    void openExternal(() => Share.share(dailyShareContent(item, lang)));
  };

  const header = (
    <Header
      title={t('dailyCard.title')}
      size="compact"
      actions={[{ icon: 'close', accessibilityLabel: t('common.close'), onPress: goBack, testID: 'daily-close' }]}
    />
  );

  if (!item) {
    return (
      <Screen header={header} testID="daily-screen">
        <EmptyState icon="sparkle" title={t('dailyCard.title')} body={t('dailyCard.unavailable')} />
      </Screen>
    );
  }

  return (
    <Screen
      header={header}
      testID="daily-screen"
      footer={
        <>
          <Button label={t('dailyCard.share')} icon="share" variant="secondary" onPress={share} fullWidth testID="daily-share" />
          <Text variant="caption" tone="faint" align="center">
            {hs('dailyShareNote')}
          </Text>
        </>
      }
    >
      <View style={{ flexDirection: 'row' }}>
        <Badge label={t(itemTypeKey(item))} tone="accent" icon="sparkle" />
      </View>
      <Card tone="raised" padding="xl">
        <ContentBlock item={item} showReviewer testID="daily-content" />
      </Card>
    </Screen>
  );
}
