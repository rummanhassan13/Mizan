import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { formatGregorian, periodLabel } from '../../../calendar/hijri';
import { habitDisplayName, useLanguage } from '../../../i18n';
import { MiniJar } from '../../../jar';
import { useMonthReview } from '../../../store';
import { useTheme } from '../../../theme';
import { Card, Divider, Icon, PressableScale, Text } from '../../../ui';
import { localDateOf, openSlipLogIds, reviewNumbers } from '../review';
import { goldLine, slipLine } from '../strings';
import { positionsFor } from '../useJarMarbles';
import { useShelfStrings } from '../useShelfStrings';
import { CategoryBars } from './CategoryBars';

const PROMPTS = ['helped', 'hardest', 'carry'] as const;

/**
 * A month in review: the jar, one calm line, marbles by category, the most
 * consistent habit, gentle counts, a private line about slips and tawbah,
 * three muhasabah questions and the reminder that the jar is a mirror.
 */
export function MonthReviewView({ periodKey }: { periodKey: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const ss = useShelfStrings();
  const review = useMonthReview(periodKey);
  const n = useMemo(() => reviewNumbers(review.summary), [review.summary]);
  // Re-read saved positions whenever the marbles change (the home jar saves them).
  const marbles = review.marbles;
  const positions = useMemo(() => {
    void marbles;
    return positionsFor(periodKey);
  }, [periodKey, marbles]);

  const label = periodLabel(periodKey, review.period.mode, lang);
  const sealedDate = review.jar?.sealedAt ? localDateOf(review.jar.sealedAt) : null;
  const best = review.bestHabit;
  const bestStats = best ? review.habits.find((h) => h.habit.id === best.id) : undefined;
  const openSlips = openSlipLogIds(review.marbles);
  const counts: { key: string; text: string; color: string }[] = [];
  if (n.resisted > 0) counts.push({ key: 'resisted', text: t('review.resisted', { count: n.resisted }), color: theme.colors.crystal });
  if (n.tawbah > 0) counts.push({ key: 'tawbah', text: t('review.tawbah', { count: n.tawbah }), color: theme.colors.pearl });
  if (n.gold > 0) counts.push({ key: 'gold', text: goldLine(n.gold, lang), color: theme.colors.accent });

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
        <MiniJar
          marbles={review.marbles}
          positions={positions}
          width={170}
          height={220}
          colorScheme={theme.scheme}
          sealed={!!review.jar?.sealedAt}
          label={label}
          accessibilityLabel={ss('reviewJarA11y', { label, count: review.marbles.length })}
        />
        <Text variant="caption" tone="muted" align="center">
          {sealedDate ? t('review.sealedOn', { date: formatGregorian(sealedDate, lang) }) : t('review.stillOpen')}
        </Text>
        <Text
          variant="callout"
          align="center"
          style={{ fontFamily: theme.fonts.heading, paddingHorizontal: theme.spacing.lg }}
          testID="review-calm"
        >
          {ss(n.calm)}
        </Text>
      </View>

      <Card>
        <View style={{ gap: theme.spacing.md }}>
          <Text variant="subheading" accessibilityRole="header">
            {t('review.byCategory')}
          </Text>
          <CategoryBars bars={n.bars} />
          <Divider />
          <Text variant="body" tone="muted" testID="review-fill">
            {t('review.fill', { percent: n.percent })}
          </Text>
        </View>
      </Card>

      <Card>
        <View style={{ gap: theme.spacing.xs }}>
          <Text variant="subheading" accessibilityRole="header">
            {t('review.bestHabit')}
          </Text>
          {best ? (
            <>
              <Text variant="bodyStrong" testID="review-best">
                {habitDisplayName(best, lang)}
              </Text>
              {bestStats ? (
                <Text variant="caption" tone="muted">
                  {t('review.bestHabitDetail', { met: bestStats.met, expected: bestStats.expected })}
                </Text>
              ) : null}
            </>
          ) : (
            <Text variant="body" tone="muted">
              {t('review.noBestHabit')}
            </Text>
          )}
        </View>
      </Card>

      {counts.length > 0 ? (
        <Card>
          <View style={{ gap: theme.spacing.sm }}>
            {counts.map((c) => (
              <View key={c.key} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }} testID={`review-count-${c.key}`}>
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: c.color,
                    borderWidth: 1,
                    borderColor: theme.colors.borderStrong,
                  }}
                />
                <Text variant="body" style={{ flex: 1 }}>
                  {c.text}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      {n.slips ? (
        <Card tone="sunken" testID="review-slips">
          <View style={{ gap: theme.spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
              <Icon name="lock" size={16} color={theme.colors.textMuted} />
              <Text variant="caption" tone="muted" style={{ flex: 1 }}>
                {ss('slipsPrivate')}
              </Text>
            </View>
            <Text variant="body">{slipLine(n.slips, lang)}</Text>
            {openSlips.length > 0 ? (
              <PressableScale
                onPress={() => router.push(`/tawbah/${openSlips[openSlips.length - 1]}`)}
                accessibilityRole="button"
                accessibilityLabel={t('jar.makeTawbah')}
                hitSlop={8}
                style={{ alignSelf: 'flex-start' }}
                testID="review-make-tawbah"
              >
                <Text variant="label" tone="accent" style={{ textDecorationLine: 'underline' }}>
                  {t('jar.makeTawbah')}
                </Text>
              </PressableScale>
            ) : null}
          </View>
        </Card>
      ) : null}

      <Card tone="raised">
        <View style={{ gap: theme.spacing.md }}>
          <View style={{ gap: theme.spacing.xxs }}>
            <Text variant="subheading" accessibilityRole="header">
              {t('review.muhasabahHeading')}
            </Text>
            <Text variant="caption" tone="muted">
              {t('review.muhasabahIntro')}
            </Text>
          </View>
          {PROMPTS.map((p, i) => (
            <View key={p} style={{ flexDirection: 'row', gap: theme.spacing.sm }} testID={`review-prompt-${p}`}>
              <Text variant="label" tone="accent" style={{ minWidth: 18 }}>
                {String(i + 1)}
              </Text>
              <Text variant="body" style={{ flex: 1, fontFamily: theme.fonts.heading }}>
                {t(`review.prompts.${p}`)}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Text variant="caption" tone="muted" align="center" style={{ paddingHorizontal: theme.spacing.lg }} testID="review-mirror">
        {t('review.mirrorNote')}
      </Text>
    </View>
  );
}
