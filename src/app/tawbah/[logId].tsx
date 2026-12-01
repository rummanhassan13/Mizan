import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { tawbahDua } from '../../content';
import { ContentBlock } from '../../features/home/components/ContentBlock';
import { emitHomeEvent } from '../../features/home/homeEvents';
import { logIdParam, TAWBAH_STEPS, tawbahStatus } from '../../features/home/tawbah';
import { useHomeStrings } from '../../features/home/useHomeStrings';
import { useMizan, useMizanActions } from '../../store';
import { useTheme } from '../../theme';
import { Button, Card, EmptyState, Header, Text, Screen, impactHaptic } from '../../ui';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * The tawbah sheet: four short steps, a referenced dua from the content pack
 * and one confirm button. No limit, and no reward beyond the clear marble.
 */
export default function TawbahSheet() {
  const theme = useTheme();
  const { t } = useTranslation();
  const hs = useHomeStrings();
  const params = useLocalSearchParams<{ logId?: string | string[] }>();
  const logId = logIdParam(params.logId);
  const log = useMizan((s) => (logId ? s.logs.find((l) => l.id === logId) ?? null : null));
  const { makeTawbah } = useMizanActions();
  const [confirming, setConfirming] = useState(false);
  const dua = useMemo(() => {
    try {
      return tawbahDua();
    } catch {
      return null;
    }
  }, []);

  const status = tawbahStatus(log);

  const confirm = () => {
    if (!logId || confirming) return;
    setConfirming(true);
    try {
      makeTawbah(logId);
      impactHaptic(theme.haptics);
      emitHomeEvent({ type: 'tawbah', logId });
    } catch {
      // Already repented or no longer a slip: going back is still right.
    }
    goBack();
  };

  const header = (
    <Header
      title={t('tawbah.title')}
      size="compact"
      actions={[{ icon: 'close', accessibilityLabel: t('common.close'), onPress: goBack, testID: 'tawbah-close' }]}
    />
  );

  if (status !== 'open' && !confirming) {
    const repented = status === 'repented';
    return (
      <Screen header={header} testID="tawbah-screen">
        <EmptyState
          icon={repented ? 'sparkle' : 'info'}
          title={hs(repented ? 'tawbahRepentedTitle' : 'tawbahMissingTitle')}
          body={hs(repented ? 'tawbahRepentedBody' : 'tawbahMissingBody')}
          actionLabel={hs('tawbahBackHome')}
          onAction={goBack}
        />
      </Screen>
    );
  }

  return (
    <Screen
      header={header}
      testID="tawbah-screen"
      footer={
        <>
          <Button
            label={t('tawbah.confirm')}
            onPress={confirm}
            loading={confirming}
            disabled={confirming}
            accessibilityHint={t('tawbah.confirmHint')}
            fullWidth
            size="lg"
            testID="tawbah-confirm"
          />
          <Text variant="caption" tone="muted" align="center">
            {t('tawbah.confirmHint')}
          </Text>
        </>
      }
    >
      <Text variant="subheading" style={{ fontFamily: theme.fonts.heading }}>
        {t('tawbah.intro')}
      </Text>

      <View style={{ gap: theme.spacing.md }}>
        <Text variant="overline" tone="muted" accessibilityRole="header">
          {t('tawbah.stepsHeading')}
        </Text>
        {TAWBAH_STEPS.map((step, i) => (
          <View
            key={step}
            style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'flex-start' }}
            accessible
            accessibilityLabel={`${i + 1}. ${t(`tawbah.steps.${step}.title`)}. ${t(`tawbah.steps.${step}.body`)}`}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: theme.colors.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text variant="label" tone="accent" style={{ fontFamily: theme.fonts.numericStrong }}>
                {String(i + 1)}
              </Text>
            </View>
            <View style={{ flex: 1, gap: theme.spacing.xxs }}>
              <Text variant="bodyStrong">{t(`tawbah.steps.${step}.title`)}</Text>
              <Text variant="body" tone="muted">
                {t(`tawbah.steps.${step}.body`)}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View style={{ gap: theme.spacing.sm }}>
        <Text variant="overline" tone="muted" accessibilityRole="header">
          {t('tawbah.duaHeading')}
        </Text>
        <Card tone="raised">
          {dua ? (
            <ContentBlock item={dua} testID="tawbah-dua" />
          ) : (
            <Text variant="body" tone="muted">
              {t('tawbah.duaUnavailable')}
            </Text>
          )}
        </Card>
      </View>

      <View style={{ gap: theme.spacing.xs, paddingBottom: theme.spacing.md }}>
        <Text variant="callout" align="center" style={{ fontFamily: theme.fonts.heading }}>
          {t('tawbah.noLimit')}
        </Text>
        <Text variant="caption" tone="faint" align="center">
          {t('tawbah.private')}
        </Text>
      </View>
    </Screen>
  );
}
