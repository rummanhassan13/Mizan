import { router } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Platform, useWindowDimensions, View, type ListRenderItem } from 'react-native';
import { AyahNote } from '../../features/shelf/components/AyahNote';
import { ShelfBoard } from '../../features/shelf/components/ShelfBoard';
import { buildShelfSections, shelfIsEmpty, type ShelfSection } from '../../features/shelf/layout';
import { useCurrentJar, useShelf, useToday } from '../../store';
import { GUTTER, useTheme } from '../../theme';
import { EmptyState, Header, Screen, Text } from '../../ui';

const sectionKey = (section: ShelfSection) => `${section.mode}-${section.year}`;

/**
 * "Sent ahead": sealed jars in carved, arched niches, twelve a year, newest
 * year first. The open jar waits in its own month's niche. Tapping a jar
 * opens its month review. Years are list rows, so boards far off screen are
 * unmounted and the shelf stays light as the years add up.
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

  const renderYear: ListRenderItem<ShelfSection> = useCallback(
    ({ item: section }) => (
      <View style={{ gap: theme.spacing.sm, alignItems: 'center' }}>
        <Text variant="heading" accessibilityRole="header" style={{ alignSelf: 'stretch' }}>
          {section.mode === 'hijri' ? t('shelf.yearHijri', { year: section.year }) : t('shelf.year', { year: section.year })}
        </Text>
        <ShelfBoard
          section={section}
          width={boardWidth}
          onOpen={(periodKey) => router.push(`/review/${periodKey}`)}
          testID={`shelf-${sectionKey(section)}`}
        />
      </View>
    ),
    [theme.spacing.sm, t, boardWidth],
  );

  return (
    <Screen edges={['top', 'left', 'right']} scroll={false} padded={false} testID="shelf-screen">
      <FlatList
        data={sections}
        keyExtractor={sectionKey}
        renderItem={renderYear}
        ListHeaderComponent={
          <View style={{ gap: theme.spacing.lg }}>
            <Header title={t('shelf.title')} subtitle={t('shelf.subtitle')} />
            <AyahNote />
            {empty ? <EmptyState icon="shelf" title={t('shelf.emptyTitle')} body={t('shelf.emptyBody')} /> : null}
          </View>
        }
        ListFooterComponent={<View style={{ height: theme.spacing.lg }} />}
        contentContainerStyle={{ paddingHorizontal: GUTTER, paddingVertical: theme.spacing.md, gap: theme.spacing.lg }}
        // A year's board is tall: keep a couple of years around the viewport mounted.
        initialNumToRender={2}
        maxToRenderPerBatch={1}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        style={{ flex: 1 }}
      />
    </Screen>
  );
}
