import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { AyahNote } from '../../features/shelf/components/AyahNote';
import { ShelfBoard } from '../../features/shelf/components/ShelfBoard';
import { buildShelfSections, shelfIsEmpty } from '../../features/shelf/layout';
import { useCurrentJar, useShelf, useToday } from '../../store';
import { GUTTER, useTheme } from '../../theme';
import { EmptyState, Header, Screen, Text } from '../../ui';

/**
 * "Sent ahead": sealed jars in carved, arched niches, twelve a year, newest
 * year first. The open jar waits in its own month's niche. Tapping a jar
 * opens its month review.
 */
export default function ShelfScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  useToday();
  const shelf = useShelf();
  const current = useCurrentJar();
  const { width } = useWindowDimensions();
  const boardWidth = Math.max(0, Math.min(width, 640) - GUTTER * 2);

  const currentKey = current.period.key;
  const currentMode = current.period.mode;
  const hasOpenJar = current.jar != null;
  const sections = useMemo(
    () => buildShelfSections(shelf, hasOpenJar ? { periodKey: currentKey, mode: currentMode } : null),
    [shelf, hasOpenJar, currentKey, currentMode],
  );
  const empty = shelfIsEmpty(shelf);
  const open = (periodKey: string) => router.push(`/review/${periodKey}`);

  return (
    <Screen edges={['top', 'left', 'right']} gap={theme.spacing.lg} testID="shelf-screen">
      <Header title={t('shelf.title')} subtitle={t('shelf.subtitle')} />
      <AyahNote />

      {empty ? <EmptyState icon="shelf" title={t('shelf.emptyTitle')} body={t('shelf.emptyBody')} /> : null}

      {sections.map((section) => (
        <View key={`${section.mode}-${section.year}`} style={{ gap: theme.spacing.sm, alignItems: 'center' }}>
          <Text variant="heading" accessibilityRole="header" style={{ alignSelf: 'stretch' }}>
            {section.mode === 'hijri'
              ? t('shelf.yearHijri', { year: section.year })
              : t('shelf.year', { year: section.year })}
          </Text>
          <ShelfBoard section={section} width={boardWidth} onOpen={open} testID={`shelf-${section.mode}-${section.year}`} />
        </View>
      ))}
      <View style={{ height: theme.spacing.lg }} />
    </Screen>
  );
}
