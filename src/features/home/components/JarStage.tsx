import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, View } from 'react-native';
import { periodLabel } from '../../../calendar/hijri';
import type { Marble } from '../../../engine/types';
import { useLanguage } from '../../../i18n';
import { JarView, type JarViewHandle, type Positions } from '../../../jar';
import {
  getBoundMizanStore,
  useCurrentJar,
  useJustSealed,
  useMizanActions,
  useMonthReview,
  useSettings,
} from '../../../store';
import { useTheme } from '../../../theme';
import { Button, Card, Text, useReducedMotionPref } from '../../../ui';
import { tawbahHref } from '../chipActions';
import { samePositions, toPositionMap, toStoredPositions, type PositionMap } from '../positions';
import {
  initialSealState,
  reviewHref,
  sealReducer,
  showsCurrentJar,
  type SealedJarRef,
} from '../seal';
import { useHomeStrings } from '../useHomeStrings';
import { useScreenVisible } from '../visibility';

export interface JarStageProps {
  width: number;
  height: number;
}

/**
 * The jar in its mihrab arch, plus the month-end sequence: the old jar is
 * corked and labelled, slides away to the shelf, the fresh jar appears and a
 * card invites the user to the month review. The old jar waits, unsealed,
 * until the jar screen can actually be seen (its tab focused, the app in the
 * foreground), so the moment never plays behind another tab or while away.
 */
export function JarStage({ width, height }: JarStageProps) {
  const theme = useTheme();
  const lang = useLanguage();
  const justSealed = useJustSealed();
  const { acknowledgeSealed } = useMizanActions();
  const [seal, dispatch] = useReducer(sealReducer, justSealed, initialSealState);
  const visible = useScreenVisible();
  const onSealed = useCallback(() => dispatch({ type: 'sealed' }), []);
  const onSlid = useCallback(() => dispatch({ type: 'slid' }), []);

  useEffect(() => {
    // Cancel a ceremony whose jar left the list unacknowledged (Hijri offset
    // change), then start one for whatever is newly sealed.
    dispatch({ type: 'withdrawn', jars: justSealed });
    if (justSealed.length > 0) dispatch({ type: 'detected', jars: justSealed });
  }, [justSealed]);

  useEffect(() => {
    if (seal.phase === 'invite') acknowledgeSealed();
  }, [seal.phase, acknowledgeSealed]);

  const label = (jar: SealedJarRef) => periodLabel(jar.periodKey, jar.periodType, lang);

  return (
    <View style={{ gap: theme.spacing.md }}>
      <View style={{ width, height, alignSelf: 'center' }}>
        {showsCurrentJar(seal) ? (
          <CurrentJar width={width} height={height} />
        ) : (
          <SealingJar
            key={seal.jar.periodKey}
            jar={seal.jar}
            label={label(seal.jar)}
            width={width}
            height={height}
            sliding={seal.phase === 'sliding'}
            visible={visible}
            onSealed={onSealed}
            onSlid={onSlid}
          />
        )}
      </View>
      {seal.phase === 'invite' ? (
        <SealedInvite
          label={label(seal.jar)}
          onOpen={() => {
            dispatch({ type: 'dismiss' });
            router.push(reviewHref(seal.jar.periodKey));
          }}
          onDismiss={() => dispatch({ type: 'dismiss' })}
        />
      ) : null}
    </View>
  );
}

function CurrentJar({ width, height }: { width: number; height: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const settings = useSettings();
  const current = useCurrentJar();
  const { saveMarblePositions, loadMarblePositions } = useMizanActions();
  const key = current.period.key;
  const hasJarRow = current.jar != null;

  // Loaded once per month, before the jar first renders, so marbles keep their places.
  const stored = useMemo(() => {
    try {
      return loadMarblePositions(key);
    } catch {
      return [];
    }
  }, [key, loadMarblePositions]);
  const saved = useMemo(() => toPositionMap(stored), [stored]);
  const lastSaved = useRef<PositionMap>(saved);
  useEffect(() => {
    lastSaved.current = saved;
  }, [saved]);

  const onSettled = useCallback(
    (positions: Positions) => {
      if (!hasJarRow || samePositions(positions, lastSaved.current)) return;
      try {
        saveMarblePositions(key, toStoredPositions(positions, stored));
        lastSaved.current = positions;
      } catch {
        // Positions are display-only; the jar packs the same way without them.
      }
    },
    [hasJarRow, key, saveMarblePositions, stored],
  );

  const onMarblePress = useCallback((m: Marble) => {
    if (m.kind === 'slipped' && m.logId) router.push(tawbahHref(m.logId));
  }, []);

  const label = periodLabel(key, current.period.mode, lang);
  const percent = Math.round(Math.min(1, current.fill) * 100);
  const a11y = [
    t('jar.jarA11y', { label, percent, count: current.marbles.length }),
    current.haze > 0 ? t('jar.hazeA11y') : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <JarView
      key={key}
      marbles={current.marbles}
      haze={current.haze}
      savedPositions={saved}
      onPositionsSettled={onSettled}
      onMarblePress={onMarblePress}
      reducedMotion={theme.reducedMotion || settings.reducedMotion}
      soundsEnabled={settings.sounds}
      hapticsEnabled={settings.haptics}
      colorScheme={theme.scheme}
      width={width}
      height={height}
      label={label}
      sealed={false}
      accessibilityLabel={a11y}
      testID="home-jar"
    />
  );
}

interface SealingJarProps {
  jar: SealedJarRef;
  label: string;
  width: number;
  height: number;
  sliding: boolean;
  /** The screen can be seen; the cork and label wait for it. */
  visible: boolean;
  onSealed: () => void;
  onSlid: () => void;
}

/** Safety net: move on even if an animation never reports back. */
const SEAL_TIMEOUT_MS = 7000;

function SealingJar({ jar, label, width, height, sliding, visible, onSealed, onSlid }: SealingJarProps) {
  const theme = useTheme();
  const settings = useSettings();
  const hs = useHomeStrings();
  const reduced = useReducedMotionPref(settings.reducedMotion);
  const review = useMonthReview(jar.periodKey);
  const ref = useRef<JarViewHandle>(null);
  const [progress] = useState(() => new Animated.Value(0));

  const positions = useMemo(() => {
    try {
      return toPositionMap(getBoundMizanStore().getState().loadMarblePositions(jar.periodKey));
    } catch {
      return {};
    }
  }, [jar.periodKey]);

  // Armed the first time the jar is seen; once started, the sequence runs to
  // its end even if the screen is left (the fallback still moves it on).
  const [armed, setArmed] = useState(visible);
  if (visible && !armed) setArmed(true);

  // Cork and label.
  useEffect(() => {
    if (!armed) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onSealed();
    };
    const start = setTimeout(() => {
      const p = ref.current?.playSealAnimation();
      if (p) p.then(finish, finish);
      else finish();
    }, reduced ? 100 : 500);
    const fallback = setTimeout(finish, SEAL_TIMEOUT_MS);
    return () => {
      done = true;
      clearTimeout(start);
      clearTimeout(fallback);
    };
    // Runs once per sealed jar, once armed (the callbacks are stable dispatchers).
  }, [jar.periodKey, armed, reduced, onSealed]);

  // Slide to the shelf (towards the end edge), or a quiet fade under reduced motion.
  useEffect(() => {
    if (!sliding) return;
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: reduced ? 300 : 800,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start(() => onSlid());
    return () => anim.stop();
  }, [sliding, progress, reduced, onSlid]);

  const direction = theme.isRTL ? -1 : 1;
  const style = {
    flex: 1,
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: reduced
      ? []
      : [
          { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, direction * width * 0.9] }) },
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] }) },
        ],
  };

  return (
    <Animated.View style={style} accessibilityLiveRegion="polite" accessibilityLabel={hs('sealedA11y', { label })}>
      <JarView
        ref={ref}
        key={jar.periodKey}
        marbles={review.marbles}
        savedPositions={positions}
        reducedMotion={reduced}
        soundsEnabled={settings.sounds}
        hapticsEnabled={settings.haptics}
        colorScheme={theme.scheme}
        width={width}
        height={height}
        label={label}
        sealed={false}
      />
    </Animated.View>
  );
}

function SealedInvite({ label, onOpen, onDismiss }: { label: string; onOpen: () => void; onDismiss: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Card tone="accent" testID="home-sealed-invite">
      <View style={{ gap: theme.spacing.sm }} accessibilityLiveRegion="polite">
        <Text variant="heading" accessibilityRole="header">
          {t('jar.sealedTitle', { label })}
        </Text>
        <Text variant="body" tone="muted">
          {t('jar.sealedBody')}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginTop: theme.spacing.xs }}>
          <Button label={t('jar.openReview')} onPress={onOpen} icon="shelf" />
          <Button label={t('common.notNow')} variant="ghost" onPress={onDismiss} />
        </View>
      </View>
    </Card>
  );
}
