/**
 * Imperative Skia drawing of marbles, used to record pictures: the frozen
 * layer (every settled marble, recorded once per change), the active layer
 * (bodies in flight, re-recorded each frame) and MiniJar.
 *
 * Each marble is drawn in unit space (translate + scale by its radius) with
 * paints cached per look, so a month of 450 marbles records quickly and
 * replays as a handful of gradient circles each, with no blurs.
 */
import {
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  type SkCanvas,
  type SkImage,
  type SkPaint,
  type SkPath,
  type SkPicture,
  type SkSurface,
} from '@shopify/react-native-skia';
import type { CategoryKey, Marble } from '../../engine/types';
import { rgba } from '../colour';
import type { PlacedMarble } from '../placement';
import { CATEGORY_GLYPHS } from '../glyphs';
import { GLYPH_SCALE, type ColorScheme, type MarbleVisual, visualFor, visualKey } from '../styles';

interface MarblePaints {
  body: SkPaint;
  caustic: SkPaint;
  highlight: SkPaint;
  edge: SkPaint;
  glyph: SkPaint;
  innerGlow: SkPaint | null;
  outerGlow: SkPaint | null;
}

const paintCache = new Map<string, MarblePaints>();
const visualCache = new Map<string, MarbleVisual>();
let glyphPaths: Record<CategoryKey, SkPath> | null = null;
let sparklePath: SkPath | null = null;

const MAX_CACHED_PAINTS = 256;

function radial(cx: number, cy: number, r: number, colors: string[], pos: number[] | null): SkPaint {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setShader(
    Skia.Shader.MakeRadialGradient({ x: cx, y: cy }, r, colors.map((c) => Skia.Color(c)), pos, TileMode.Clamp),
  );
  return p;
}

const keyCache = new WeakMap<MarbleVisual, string>();

function paintsFor(v: MarbleVisual): MarblePaints {
  let key = keyCache.get(v);
  if (key === undefined) {
    key = visualKey(v);
    keyCache.set(v, key);
  }
  const hit = paintCache.get(key);
  if (hit) return hit;
  const body = radial(-0.32, -0.38, 1.42, [rgba(v.light, v.alpha), rgba(v.base, v.alpha), rgba(v.dark, v.alpha)], [0, 0.55, 1]);
  const caustic = radial(0.22, 0.46, 0.62, [rgba(v.light, 0.55 * v.caustic), rgba(v.light, 0)], null);
  const highlight = radial(-0.36, -0.44, 0.5, [rgba('#ffffff', 0.92 * v.highlight), rgba('#ffffff', 0)], [0, 1]);
  const edge = Skia.Paint();
  edge.setAntiAlias(true);
  edge.setStyle(PaintStyle.Stroke);
  edge.setStrokeWidth(0.05);
  edge.setColor(Skia.Color(rgba(v.dark, v.edge)));
  const glyph = Skia.Paint();
  glyph.setAntiAlias(true);
  glyph.setStyle(PaintStyle.Stroke);
  glyph.setStrokeWidth(0.16);
  glyph.setStrokeJoin(StrokeJoin.Round);
  glyph.setStrokeCap(StrokeCap.Round);
  glyph.setColor(Skia.Color(rgba(v.glyphColor, v.glyphAlpha)));
  const innerGlow = v.glow > 0.01 ? radial(0, 0, 0.95, [rgba('#fffaf0', 0.95 * v.glow), rgba('#fffaf0', 0)], null) : null;
  const outerGlow = v.glow > 0.01 ? radial(0, 0, 1.7, [rgba('#fff6e0', 0.55 * v.glow), rgba('#fff6e0', 0)], [0.5, 1]) : null;
  const paints = { body, caustic, highlight, edge, glyph, innerGlow, outerGlow };
  if (paintCache.size >= MAX_CACHED_PAINTS) paintCache.clear();
  paintCache.set(key, paints);
  return paints;
}

function glyphFor(category: CategoryKey): SkPath | null {
  if (!glyphPaths) {
    const make = (d: string) => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
    glyphPaths = {
      huquq_allah: make(CATEGORY_GLYPHS.huquq_allah),
      huquq_ibad: make(CATEGORY_GLYPHS.huquq_ibad),
      body: make(CATEGORY_GLYPHS.body),
      ilm: make(CATEGORY_GLYPHS.ilm),
    };
  }
  return glyphPaths[category];
}

/** The cached look of an engine marble. */
export function marbleVisual(m: Marble, scheme: ColorScheme): MarbleVisual {
  const key = `${m.kind}|${m.categoryKey}|${m.shade}|${scheme}`;
  let v = visualCache.get(key);
  if (!v) {
    v = visualFor(m.kind, m.categoryKey, m.shade, scheme);
    visualCache.set(key, v);
  }
  return v;
}

export interface DrawMarbleOptions {
  /** Draw the etched category symbol (skip when the marble is only a few pixels). */
  glyph: boolean;
  /** Rotation of the etched symbol in radians (the body rolls; the light does not). */
  angle?: number;
}

/** Draws one marble of radius r centred at (x, y). */
export function drawMarble(
  canvas: SkCanvas,
  x: number,
  y: number,
  r: number,
  visual: MarbleVisual,
  category: CategoryKey,
  opts: DrawMarbleOptions,
) {
  const p = paintsFor(visual);
  canvas.save();
  canvas.translate(x, y);
  canvas.scale(r, r);
  if (p.outerGlow) canvas.drawCircle(0, 0, 1.7, p.outerGlow);
  canvas.drawCircle(0, 0, 1, p.body);
  canvas.drawCircle(0, 0, 1, p.caustic);
  if (opts.glyph) {
    const path = glyphFor(category);
    if (path) {
      canvas.save();
      if (opts.angle) canvas.rotate((opts.angle * 180) / Math.PI, 0, 0);
      canvas.scale(GLYPH_SCALE, GLYPH_SCALE);
      canvas.drawPath(path, p.glyph);
      canvas.restore();
    }
  }
  if (p.innerGlow) canvas.drawCircle(0, 0, 1, p.innerGlow);
  canvas.drawCircle(0, 0, 1, p.highlight);
  canvas.drawCircle(0, 0, 0.975, p.edge);
  canvas.restore();
}

let sparklePaint: SkPaint | null = null;

/** A four-point glint around a gold marble; `t` runs 0..1 over its life. */
export function drawSparkle(canvas: SkCanvas, x: number, y: number, r: number, t: number) {
  if (!sparklePath) {
    sparklePath =
      Skia.Path.MakeFromSVGString('M0 -1 Q0.12 -0.12 1 0 Q0.12 0.12 0 1 Q-0.12 0.12 -1 0 Q-0.12 -0.12 0 -1 Z') ??
      Skia.Path.Make();
  }
  if (!sparklePaint) {
    sparklePaint = Skia.Paint();
    sparklePaint.setAntiAlias(true);
  }
  const k = Math.max(0, Math.min(1, t));
  const fade = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75;
  sparklePaint.setColor(Skia.Color(rgba('#fff4cf', 0.95 * fade)));
  const glints = [
    { dx: -0.7, dy: -0.85, s: 0.55 },
    { dx: 0.95, dy: -0.35, s: 0.4 },
    { dx: 0.2, dy: 0.95, s: 0.3 },
  ];
  for (const g of glints) {
    canvas.save();
    canvas.translate(x + g.dx * r, y + g.dy * r);
    canvas.rotate(k * 40, 0, 0);
    const s = r * g.s * (0.5 + 0.7 * k);
    canvas.scale(s, s);
    canvas.drawPath(sparklePath, sparklePaint);
    canvas.restore();
  }
}

/** A picture with nothing in it, for layers that currently have nothing to show. */
export function emptyPicture(): SkPicture {
  const recorder = Skia.PictureRecorder();
  recorder.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  const pic = recorder.finishRecordingAsPicture();
  recorder.dispose?.();
  return pic;
}

/** Records marbles into a picture; glyphs are drawn when a marble is at least `glyphMinR` units across. */
export function recordMarbles(items: readonly PlacedMarble[], scheme: ColorScheme, glyphMinR: number): SkPicture {
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(Skia.XYWHRect(-200, -400, 700, 1000));
  for (const it of items) {
    drawMarble(canvas, it.x, it.y, it.r, marbleVisual(it.marble, scheme), it.marble.categoryKey, {
      glyph: it.r >= glyphMinR,
    });
  }
  const pic = recorder.finishRecordingAsPicture();
  recorder.dispose?.();
  return pic;
}

/** Bounds (design units) of a set of discs, padded; null when empty. */
export function discBounds(items: readonly { x: number; y: number; r: number }[], pad = 4) {
  if (!items.length) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const d of items) {
    x0 = Math.min(x0, d.x - d.r);
    y0 = Math.min(y0, d.y - d.r);
    x1 = Math.max(x1, d.x + d.r);
    y1 = Math.max(y1, d.y + d.r);
  }
  return { x: x0 - pad, y: y0 - pad, width: x1 - x0 + 2 * pad, height: y1 - y0 + 2 * pad };
}

/**
 * Rasterises a picture region into a CPU-backed image at `pixelsPerUnit`,
 * so a full jar redraws as one bitmap while marbles fall. Returns null if
 * an offscreen surface is not available; callers then draw the picture.
 */
export function rasterize(
  picture: SkPicture,
  bounds: { x: number; y: number; width: number; height: number },
  pixelsPerUnit: number,
): SkImage | null {
  let surface: SkSurface | null = null;
  try {
    const w = Math.ceil(bounds.width * pixelsPerUnit);
    const h = Math.ceil(bounds.height * pixelsPerUnit);
    if (w <= 0 || h <= 0 || w > 4096 || h > 4096) return null;
    surface = Skia.Surface.MakeOffscreen(w, h);
    if (!surface) return null;
    const canvas = surface.getCanvas();
    canvas.scale(pixelsPerUnit, pixelsPerUnit);
    canvas.translate(-bounds.x, -bounds.y);
    canvas.drawPicture(picture);
    surface.flush();
    // The CPU copy owns its pixels, so the GPU snapshot and surface can go now.
    const snapshot = surface.makeImageSnapshot();
    const image = snapshot.makeNonTextureImage();
    snapshot.dispose();
    return image;
  } catch {
    return null;
  } finally {
    surface?.dispose();
  }
}
