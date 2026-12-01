/**
 * <JarView/>: the month jar, the heart of the app.
 *
 * Layers, back to front: mihrab niche, back of the glass, settled marbles
 * (one cached picture, rasterised to a bitmap for big months), marbles fading
 * in, tawbah transformations, marbles in flight (re-recorded each frame),
 * front of the glass with haze, then cork and label.
 *
 * New marbles drop from the neck and are simulated with matter-js (see
 * physics.ts); once they rest they freeze into the cached layer and their
 * positions are reported through onPositionsSettled so the jar looks the
 * same on every open. Reduced motion skips physics and fades marbles in at
 * their packed positions.
 */
import {
  Canvas,
  Group,
  Image,
  Picture,
  Skia,
  type SkImage,
  type SkPicture,
} from '@shopify/react-native-skia';
import {
  type Ref,
  type RefObject,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { type GestureResponderEvent, PixelRatio, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Marble, MarbleKind } from '../../engine/types';
import { SCENE, TIMING } from '../constants';
import { SEAL_CUE, TAWBAH_CUE, landingCue } from '../feedbackCues';
import { fitContain, unfit } from '../geometry';
import { type Disc, packDiscs } from '../packing';
import { JarPhysics } from '../physics';
import {
  type Placement,
  type Positions,
  hitTest,
  marbleContentKey,
  planArrivals,
  reconcile,
  roundPositions,
  sanitizePositions,
} from '../plan';
import { marbleRadius } from '../radius';
import { type ColorScheme, type MarbleVisual, sceneColours } from '../styles';
import type { PlacedMarble } from '../placement';
import { discBounds, drawMarble, drawSparkle, marbleVisual, rasterize, recordMarbles } from './draw';
import { JarBack, JarFront, Mihrab } from './JarLayers';
import { SealLayer, useLabelFont } from './SealLayer';
import { TawbahMarble } from './TawbahMarble';
import { type JarFeedback, useJarFeedback } from './useJarFeedback';

/** Imperative controls, via `ref`. */
export interface JarViewHandle {
  /** Plays the month-seal animation; resolves when the label has finished writing. */
  playSealAnimation(): Promise<void>;
  /** Current settled positions (design units), for saving on demand. */
  getPositions(): Positions;
}

export interface JarViewProps {
  /** Every marble in this month's jar, from the engine's buildJar(). */
  marbles: readonly Marble[];
  /** Haze step from the engine's hazeLevel(), 0 (clear) to 5. */
  haze?: number;
  /** Positions saved from an earlier onPositionsSettled, keyed by marble id. */
  savedPositions?: Readonly<Positions> | null;
  /** Called (rounded, all current marbles) whenever new marbles have come to rest or were removed. */
  onPositionsSettled?: (positions: Positions) => void;
  /** Tap on a marble. The jar screen opens the tawbah sheet for slipped marbles. */
  onMarblePress?: (marble: Marble) => void;
  /** No physics, sparkles or glow: marbles fade in at their packed places. */
  reducedMotion?: boolean;
  soundsEnabled?: boolean;
  hapticsEnabled?: boolean;
  colorScheme?: ColorScheme;
  /** Size of the view in dp; the scene is contain-fitted and centred. */
  width: number;
  height: number;
  /** Text on the cork label, e.g. "Rajab 1448". Shown when sealed. */
  label?: string;
  /** Cork and label in place. A false-to-true change while mounted plays the seal animation (see animateSeal). */
  sealed?: boolean;
  /** Whether `sealed` turning true animates. Default true. */
  animateSeal?: boolean;
  /** Fires when the seal animation has finished. */
  onSealAnimationEnd?: () => void;
  /** Draw the mihrab niche behind the jar. Default true. */
  showArch?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
  ref?: Ref<JarViewHandle>;
}

/** Marbles smaller than this radius on screen (dp) skip the etched glyph. */
const GLYPH_MIN_PX = 4.5;
/** Rasterise the settled layer once it holds this many marbles. */
const RASTER_MIN = 80;
/** While marbles fall, re-bake the settled layer at most this often (ms). */
const BAKE_INTERVAL = 120;
/** Extra tap tolerance around small marbles, in dp. */
const TAP_SLOP_PX = 8;

interface World {
  positions: Map<string, Placement>;
  kinds: Map<string, MarbleKind>;
  physics: JarPhysics | null;
  /** Marbles frozen since the last bake; drawn by the active layer until baked. */
  unbaked: Set<string>;
  sparkles: { x: number; y: number; r: number; start: number }[];
  /** Positions changed since the last report. */
  dirty: boolean;
}

interface Live {
  byId: Map<string, Marble>;
  radii: Map<string, number>;
  scheme: ColorScheme;
  reducedMotion: boolean;
  glyphMinR: number;
  saved: Readonly<Positions> | null | undefined;
  onPositionsSettled?: (p: Positions) => void;
}

/** Holds the per-frame picture of marbles in flight; only this tiny component re-renders each frame. */
function ActiveLayer({ bind }: { bind: RefObject<((p: SkPicture | null) => void) | null> }) {
  const [picture, setPicture] = useState<SkPicture | null>(null);
  useLayoutEffect(() => {
    bind.current = setPicture;
    return () => {
      bind.current = null;
    };
  }, [bind]);
  return picture ? <Picture picture={picture} /> : null;
}

/** Fades a batch of packed marbles in, then hands them to the settled layer. */
function FadeLayer({ picture, token, onDone }: { picture: SkPicture; token: number; onDone: (token: number) => void }) {
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.value = 0;
    opacity.value = withTiming(1, { duration: TIMING.fadeIn }, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(onDone, token);
    });
    // Restart only for a new batch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  return (
    <Group opacity={opacity}>
      <Picture picture={picture} />
    </Group>
  );
}

/** The frame loop and world bookkeeping, built once per JarView and driven through refs. */
function createController(
  world: World,
  live: RefObject<Live>,
  feedback: JarFeedback,
  bake: () => void,
  activeSetter: RefObject<((p: SkPicture | null) => void) | null>,
) {
  let raf: number | null = null;
  let lastFrame = 0;
  let lastBake = 0;

  const radiusOf = (id: string) => live.current.radii.get(id) ?? 0;

  const settle = (id: string, x: number, y: number) => {
    world.positions.set(id, { x, y });
    const r = radiusOf(id);
    if (world.physics && r > 0) world.physics.addObstacle(id, x, y, r);
    world.dirty = true;
  };

  const placedDiscs = (): Disc[] => {
    const out: Disc[] = [];
    for (const [id, p] of world.positions) {
      const r = radiusOf(id);
      if (r > 0) out.push({ id, x: p.x, y: p.y, r });
    }
    return out;
  };

  /** Packs marbles deterministically and settles them; returns their ids. */
  const pack = (marbles: readonly Marble[]): string[] => {
    const discs = packDiscs(
      placedDiscs(),
      marbles.map((m) => ({ id: m.id, r: radiusOf(m.id) })),
    );
    for (const d of discs) settle(d.id, d.x, d.y);
    return discs.map((d) => d.id);
  };

  const ensurePhysics = (): JarPhysics => {
    if (!world.physics) {
      const p = new JarPhysics();
      for (const [id, pos] of world.positions) {
        const r = radiusOf(id);
        if (r > 0) p.addObstacle(id, pos.x, pos.y, r);
      }
      world.physics = p;
    }
    return world.physics;
  };

  const report = () => {
    if (!world.dirty) return;
    world.dirty = false;
    const out: Positions = {};
    for (const id of live.current.byId.keys()) {
      const p = world.positions.get(id);
      if (p) out[id] = p;
    }
    live.current.onPositionsSettled?.(roundPositions(out));
  };

  const drawActive = (now: number) => {
    const set = activeSetter.current;
    if (!set) return;
    const L = live.current;
    const bodies = world.physics?.activeBodies() ?? [];
    if (!bodies.length && !world.sparkles.length && !world.unbaked.size) {
      set(null);
      return;
    }
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(-200, -400, 700, 1000));
    for (const id of world.unbaked) {
      const m = L.byId.get(id);
      const p = world.positions.get(id);
      if (!m || !p) continue;
      drawMarble(canvas, p.x, p.y, radiusOf(id), marbleVisual(m, L.scheme), m.categoryKey, {
        glyph: radiusOf(id) >= L.glyphMinR,
      });
    }
    for (const b of bodies) {
      const m = L.byId.get(b.id);
      if (!m) continue;
      drawMarble(canvas, b.x, b.y, b.r, marbleVisual(m, L.scheme), m.categoryKey, {
        glyph: b.r >= L.glyphMinR,
        angle: b.angle,
      });
    }
    for (const s of world.sparkles) drawSparkle(canvas, s.x, s.y, s.r, (now - s.start) / TIMING.sparkle);
    set(recorder.finishRecordingAsPicture());
  };

  const tick = (now: number) => {
    raf = null;
    const L = live.current;
    const dt = lastFrame ? Math.min(50, now - lastFrame) : 1000 / 60;
    lastFrame = now;
    const phys = world.physics;
    if (phys && !phys.idle) {
      const ev = phys.advance(dt);
      for (const l of ev.landed) {
        if (!L.byId.has(l.id)) continue;
        feedback.play(landingCue(l.kind, l.id, l.speed));
        if (l.kind === 'gold' && !L.reducedMotion) {
          world.sparkles.push({ x: l.x, y: l.y, r: radiusOf(l.id), start: now });
        }
      }
      const escaped: Marble[] = [];
      for (const f of ev.frozen) {
        const m = L.byId.get(f.id);
        if (!m) {
          phys.removeObstacle(f.id);
          continue;
        }
        if (f.escaped) escaped.push(m);
        else {
          settle(f.id, f.x, f.y);
          world.unbaked.add(f.id);
        }
      }
      if (escaped.length) for (const id of pack(escaped)) world.unbaked.add(id);
    }
    world.sparkles = world.sparkles.filter((s) => now - s.start < TIMING.sparkle);
    const busy = (!!world.physics && !world.physics.idle) || world.sparkles.length > 0;
    if (world.unbaked.size && (!busy || now - lastBake > BAKE_INTERVAL)) {
      lastBake = now;
      bake();
    }
    drawActive(now);
    if (busy) raf = requestAnimationFrame(tick);
    else {
      lastFrame = 0;
      report();
    }
  };

  return {
    settle,
    pack,
    ensurePhysics,
    report,
    drawActive,
    /** True while the frame loop is running. */
    get running() {
      return raf !== null;
    },
    start() {
      if (raf === null) raf = requestAnimationFrame(tick);
    },
    stop() {
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
      lastFrame = 0;
    },
    dispose() {
      this.stop();
      world.physics?.dispose();
      world.physics = null;
    },
  };
}

type SealPlay = { key: number; state: 'idle' | 'playing' | 'done' };

export function JarView(props: JarViewProps) {
  const {
    haze = 0,
    savedPositions,
    onPositionsSettled,
    onMarblePress,
    reducedMotion = false,
    soundsEnabled = true,
    hapticsEnabled = true,
    colorScheme = 'light',
    width,
    height,
    label,
    sealed = false,
    animateSeal = true,
    onSealAnimationEnd,
    showArch = true,
    style,
    accessibilityLabel,
    testID,
    ref,
  } = props;

  const fit = useMemo(() => fitContain(SCENE.width, SCENE.height, width, height), [width, height]);
  const colours = useMemo(() => sceneColours(colorScheme), [colorScheme]);
  const feedback = useJarFeedback({ soundsEnabled, hapticsEnabled });
  const font = useLabelFont();

  // Parents often pass a fresh array with the same content; only real changes should re-bake.
  const contentKey = useMemo(() => marbleContentKey(props.marbles), [props.marbles]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const marbles = useMemo(() => props.marbles, [contentKey]);
  const byId = useMemo(() => new Map(marbles.map((m) => [m.id, m])), [marbles]);
  const radii = useMemo(() => new Map(marbles.map((m) => [m.id, marbleRadius(m.size)])), [marbles]);
  const glyphMinR = GLYPH_MIN_PX / Math.max(fit.scale, 0.01);

  const live = useRef<Live>({ byId, radii, scheme: colorScheme, reducedMotion, glyphMinR, saved: savedPositions });
  live.current = {
    byId,
    radii,
    scheme: colorScheme,
    reducedMotion,
    glyphMinR,
    saved: savedPositions,
    onPositionsSettled,
  };

  const worldRef = useRef<World | null>(null);
  if (!worldRef.current) {
    // Seed saved positions during the first render so a reopened jar never flashes empty.
    worldRef.current = {
      positions: new Map(Object.entries(sanitizePositions(savedPositions))),
      kinds: new Map(),
      physics: null,
      unbaked: new Set(),
      sparkles: [],
      dirty: false,
    };
  }
  const world = worldRef.current;

  const [bakeVersion, bake] = useReducer((n: number) => n + 1, 0);
  const [transforming, setTransforming] = useState<Record<string, MarbleVisual>>({});
  const [fade, setFade] = useState<{ ids: string[]; token: number }>({ ids: [], token: 0 });
  const [sealPlay, setSealPlay] = useState<SealPlay>({ key: 0, state: 'idle' });
  const activeSetter = useRef<((p: SkPicture | null) => void) | null>(null);

  const controllerRef = useRef<ReturnType<typeof createController> | null>(null);
  if (!controllerRef.current) controllerRef.current = createController(world, live, feedback, bake, activeSetter);
  const controller = controllerRef.current;

  useEffect(() => () => controller.dispose(), [controller]);

  // Reconcile the marbles we show with the marbles we were given.
  useEffect(() => {
    const saved = sanitizePositions(live.current.saved);
    const phys = world.physics;
    const diff = reconcile(
      world.kinds,
      marbles,
      (id) => world.positions.has(id) || !!phys?.isActive(id) || id in saved,
    );

    for (const m of diff.known) {
      if (world.positions.has(m.id) || phys?.isActive(m.id)) continue;
      const p = saved[m.id];
      world.positions.set(m.id, p);
      const r = marbleRadius(m.size);
      if (phys) phys.addObstacle(m.id, p.x, p.y, r);
    }

    for (const id of diff.removed) {
      world.positions.delete(id);
      world.unbaked.delete(id);
      phys?.removeObstacle(id);
      phys?.cancel(id);
    }
    if (diff.removed.length) world.dirty = true;

    setTransforming((prev) => {
      let next = prev;
      for (const id of Object.keys(prev)) {
        if (byId.get(id)?.kind !== 'tawbah') {
          if (next === prev) next = { ...prev };
          delete next[id];
        }
      }
      for (const id of diff.repented) {
        const m = byId.get(id);
        if (!m) continue;
        if (next === prev) next = { ...prev };
        next[id] = marbleVisual({ ...m, kind: 'slipped' }, colorScheme);
      }
      return next;
    });
    if (diff.repented.length) feedback.play(TAWBAH_CUE);

    const plan = planArrivals(diff.fresh, { reducedMotion, activeNow: phys?.activeCount ?? 0 });
    if (plan.pack.length) {
      const ids = controller.pack(plan.pack);
      setFade((f) => ({ ids: [...f.ids, ...ids], token: f.token + 1 }));
    }
    if (plan.drop.length) {
      const p = controller.ensurePhysics();
      for (const m of plan.drop) p.enqueue({ id: m.id, r: marbleRadius(m.size), kind: m.kind });
      controller.start();
    }

    world.kinds = new Map(marbles.map((m) => [m.id, m.kind]));
    bake();
    if (!controller.running) controller.report();
    // Positions and colours are read through refs; only new marbles or motion settings reconcile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marbles, reducedMotion]);

  // The settled layer: one picture of every resting marble, as a bitmap for big months.
  const frozen = useMemo(() => {
    const exclude = new Set([...Object.keys(transforming), ...fade.ids]);
    const items: PlacedMarble[] = [];
    for (const m of marbles) {
      if (exclude.has(m.id)) continue;
      const p = world.positions.get(m.id);
      if (!p) continue;
      // A slip repented since the last reconcile stays ember until its transformation starts.
      const pendingTawbah = m.kind === 'tawbah' && world.kinds.get(m.id) === 'slipped';
      items.push({
        marble: pendingTawbah ? { ...m, kind: 'slipped' } : m,
        x: p.x,
        y: p.y,
        r: radii.get(m.id) ?? marbleRadius(m.size),
      });
    }
    world.unbaked.clear();
    if (!items.length) return null;
    const picture = recordMarbles(items, colorScheme, glyphMinR);
    let image: SkImage | null = null;
    const bounds = discBounds(items);
    if (items.length >= RASTER_MIN && bounds && fit.scale > 0) {
      image = rasterize(picture, bounds, fit.scale * PixelRatio.get());
    }
    return { picture, image, bounds };
    // bakeVersion is the signal that positions (held in a ref) changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bakeVersion, marbles, radii, transforming, fade.ids, colorScheme, glyphMinR, fit.scale]);

  // After a bake while idle, clear marbles the active layer was still drawing.
  useEffect(() => {
    if (!controller.running) controller.drawActive(0);
  }, [frozen, controller]);

  const fadePicture = useMemo(() => {
    if (!fade.ids.length) return null;
    const items: PlacedMarble[] = [];
    for (const id of fade.ids) {
      const m = byId.get(id);
      const p = world.positions.get(id);
      if (m && p) items.push({ marble: m, x: p.x, y: p.y, r: radii.get(id) ?? marbleRadius(m.size) });
    }
    return items.length ? recordMarbles(items, colorScheme, glyphMinR) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fade, byId, radii, colorScheme, glyphMinR]);

  const onFadeDone = useCallback((token: number) => {
    setFade((f) => (f.token === token ? { ids: [], token } : f));
  }, []);

  const onTawbahDone = useCallback((id: string) => {
    setTransforming((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  // Seal: a false-to-true change of `sealed` animates; the ref method always does.
  const sealResolvers = useRef<(() => void)[]>([]);
  const prevSealed = useRef(sealed);
  useEffect(() => {
    const was = prevSealed.current;
    if (was === sealed) return;
    prevSealed.current = sealed;
    setSealPlay((s) => {
      if (s.state === 'playing') return s;
      if (!was && sealed && animateSeal && s.state === 'idle') return { key: s.key + 1, state: 'playing' };
      return { ...s, state: 'idle' };
    });
  }, [sealed, animateSeal]);

  const onSealEnd = useCallback(() => {
    setSealPlay((s) => ({ ...s, state: 'done' }));
    const resolvers = sealResolvers.current;
    sealResolvers.current = [];
    resolvers.forEach((r) => r());
    onSealAnimationEnd?.();
  }, [onSealAnimationEnd]);

  const onCorkIn = useCallback(() => feedback.play(SEAL_CUE), [feedback]);

  useImperativeHandle(
    ref,
    () => ({
      playSealAnimation: () =>
        new Promise<void>((resolve) => {
          sealResolvers.current.push(resolve);
          setSealPlay((s) => (s.state === 'playing' ? s : { key: s.key + 1, state: 'playing' }));
        }),
      getPositions: () => {
        const out: Positions = {};
        for (const id of live.current.byId.keys()) {
          const p = world.positions.get(id);
          if (p) out[id] = p;
        }
        return roundPositions(out);
      },
    }),
    [world],
  );

  const handlePress = useCallback(
    (e: GestureResponderEvent) => {
      if (!onMarblePress) return;
      const { locationX, locationY } = e.nativeEvent;
      const scene = unfit(fit, locationX, locationY);
      const discs: Disc[] = [];
      for (const m of marbles) {
        const p = world.positions.get(m.id);
        if (p) discs.push({ id: m.id, x: p.x, y: p.y, r: radii.get(m.id) ?? marbleRadius(m.size) });
      }
      const id = hitTest(discs, scene.x - SCENE.jarX, scene.y - SCENE.jarY, TAP_SLOP_PX / Math.max(fit.scale, 0.01));
      const m = id ? byId.get(id) : undefined;
      if (m) onMarblePress(m);
    },
    [onMarblePress, fit, marbles, radii, byId, world],
  );

  const restSealed = sealed || sealPlay.state !== 'idle';

  return (
    <Pressable
      onPress={onMarblePress ? handlePress : undefined}
      disabled={!onMarblePress}
      style={[{ width, height }, style]}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <Canvas style={{ width, height }}>
        <Group transform={[{ translateX: fit.offsetX }, { translateY: fit.offsetY }, { scale: fit.scale }]}>
          {showArch && <Mihrab colours={colours} scheme={colorScheme} />}
          <Group transform={[{ translateX: SCENE.jarX }, { translateY: SCENE.jarY }]}>
            <JarBack colours={colours} />
            {frozen?.image && frozen.bounds ? (
              <Image
                image={frozen.image}
                x={frozen.bounds.x}
                y={frozen.bounds.y}
                width={frozen.bounds.width}
                height={frozen.bounds.height}
                fit="fill"
              />
            ) : frozen ? (
              <Picture picture={frozen.picture} />
            ) : null}
            {fadePicture && <FadeLayer picture={fadePicture} token={fade.token} onDone={onFadeDone} />}
            {Object.entries(transforming).map(([id, from]) => {
              const m = byId.get(id);
              const p = world.positions.get(id);
              if (!m || !p) return null;
              const r = radii.get(id) ?? marbleRadius(m.size);
              return (
                <TawbahMarble
                  key={id}
                  id={id}
                  x={p.x}
                  y={p.y}
                  r={r}
                  from={from}
                  to={marbleVisual(m, colorScheme)}
                  category={m.categoryKey}
                  showGlyph={r >= glyphMinR}
                  reducedMotion={reducedMotion}
                  onDone={onTawbahDone}
                />
              );
            })}
            <ActiveLayer bind={activeSetter} />
            <JarFront colours={colours} haze={haze} />
            {(restSealed || sealPlay.state === 'playing') && (
              <SealLayer
                sealed={restSealed}
                label={label}
                playKey={sealPlay.state === 'playing' ? sealPlay.key : 0}
                reducedMotion={reducedMotion}
                font={font}
                scheme={colorScheme}
                onCorkIn={onCorkIn}
                onEnd={onSealEnd}
              />
            )}
          </Group>
        </Group>
      </Canvas>
    </Pressable>
  );
}
