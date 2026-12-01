/**
 * Geometry of the jar and its mihrab arch, in design units (see constants.ts).
 *
 * Pure numbers and SVG path strings only, so physics, packing and tests share
 * the exact outline the renderer draws.
 */
import { JAR_CX, JAR_H, JAR_W, SCENE } from './constants';

export interface Point {
  x: number;
  y: number;
}

interface OutlineParams {
  neckHalf: number;
  neckTop: number;
  neckBottom: number;
  shoulderBottom: number;
  bodyHalf: number;
  bottom: number;
  cornerR: number;
}

/** Glass thickness in design units. */
export const GLASS_THICKNESS = 7;

const OUTER: OutlineParams = {
  neckHalf: 62,
  neckTop: 12,
  neckBottom: 54,
  shoulderBottom: 132,
  bodyHalf: 140,
  bottom: JAR_H,
  cornerR: 46,
};

const INNER: OutlineParams = {
  neckHalf: OUTER.neckHalf - GLASS_THICKNESS,
  neckTop: 0,
  neckBottom: OUTER.neckBottom + 4,
  shoulderBottom: OUTER.shoulderBottom + 6,
  bodyHalf: OUTER.bodyHalf - GLASS_THICKNESS,
  bottom: OUTER.bottom - GLASS_THICKNESS,
  cornerR: OUTER.cornerR - GLASS_THICKNESS,
};

const SHOULDER_SAMPLES = 24;
const CORNER_SAMPLES = 12;
/** Shoulder parameter where the S-curve stops being concave; below it the outline is convex. */
const SHOULDER_SPLIT = 0.5;

function cubic(p0: Point, c1: Point, c2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * p0.x + b * c1.x + c * c2.x + d * p3.x, y: a * p0.y + b * c1.y + c * c2.y + d * p3.y };
}

function shoulderPoint(p: OutlineParams, t: number): Point {
  const dy = p.shoulderBottom - p.neckBottom;
  return cubic(
    { x: JAR_CX + p.neckHalf, y: p.neckBottom },
    { x: JAR_CX + p.neckHalf, y: p.neckBottom + 0.45 * dy },
    { x: JAR_CX + p.bodyHalf, y: p.shoulderBottom - 0.55 * dy },
    { x: JAR_CX + p.bodyHalf, y: p.shoulderBottom },
    t,
  );
}

/** Right half of an outline from the top of the neck down to the bottom centre. */
function rightHalf(p: OutlineParams, fromShoulderT = 0): Point[] {
  const pts: Point[] = [];
  if (fromShoulderT === 0) {
    pts.push({ x: JAR_CX + p.neckHalf, y: p.neckTop });
  }
  const first = Math.round(fromShoulderT * SHOULDER_SAMPLES);
  for (let i = first; i <= SHOULDER_SAMPLES; i++) pts.push(shoulderPoint(p, i / SHOULDER_SAMPLES));
  const cornerCx = JAR_CX + p.bodyHalf - p.cornerR;
  const cornerCy = p.bottom - p.cornerR;
  for (let i = 0; i <= CORNER_SAMPLES; i++) {
    const a = (i / CORNER_SAMPLES) * (Math.PI / 2);
    pts.push({ x: cornerCx + p.cornerR * Math.cos(a), y: cornerCy + p.cornerR * Math.sin(a) });
  }
  pts.push({ x: JAR_CX, y: p.bottom });
  return dedupe(pts);
}

function dedupe(pts: Point[]): Point[] {
  return pts.filter((q, i) => i === 0 || Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) > 1e-6);
}

/** Mirrors a right half into a full outline: down the right side, back up the left. */
function mirror(right: Point[]): Point[] {
  const left = right
    .slice(0, -1)
    .reverse()
    .map((q) => ({ x: 2 * JAR_CX - q.x, y: q.y }));
  return [...right, ...left];
}

/** Signed area (shoelace); positive when the points run clockwise on screen (y down). */
export function signedArea(poly: readonly Point[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}

export const polygonArea = (poly: readonly Point[]) => Math.abs(signedArea(poly));

/** A convex polygon prepared for "where can a disc of radius r sit?" queries. */
export interface ConvexRegion {
  points: Point[];
  /** Each edge as a point on it plus its unit inward normal. */
  edges: { ax: number; ay: number; nx: number; ny: number }[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Builds a ConvexRegion; the points must describe a convex polygon in either winding. */
export function makeRegion(points: Point[]): ConvexRegion {
  const sign = signedArea(points) > 0 ? 1 : -1;
  const edges = points.map((a, i) => {
    const b = points[(i + 1) % points.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // For a clockwise (screen) polygon the inside is to the right of each edge: (-dy, dx).
    return { ax: a.x, ay: a.y, nx: (sign * -dy) / len, ny: (sign * dx) / len };
  });
  const xs = points.map((q) => q.x);
  const ys = points.map((q) => q.y);
  return {
    points,
    edges,
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

/**
 * The vertical range of centres at which a disc of radius `r` fits inside the
 * region at horizontal position `x` (the region shrunk by r), or null if none.
 * `hi` is the floor: the lowest a resting disc can sit there.
 */
export function verticalInterval(region: ConvexRegion, x: number, r: number): { lo: number; hi: number } | null {
  let lo = -Infinity;
  let hi = Infinity;
  for (const e of region.edges) {
    const k = r - e.nx * (x - e.ax);
    if (e.ny > 1e-9) lo = Math.max(lo, e.ay + k / e.ny);
    else if (e.ny < -1e-9) hi = Math.min(hi, e.ay + k / e.ny);
    else if (k > 1e-9) return null;
  }
  return lo <= hi ? { lo, hi } : null;
}

/** True when a disc fits entirely inside the region. */
export function regionContainsDisc(region: ConvexRegion, x: number, y: number, r: number): boolean {
  return region.edges.every((e) => e.nx * (x - e.ax) + e.ny * (y - e.ay) >= r - 1e-6);
}

export interface JarShape {
  /** Outer glass outline (closed polygon, neck top to base and back). */
  outer: Point[];
  /** Inner glass outline (closed polygon). Physics walls follow this. */
  inner: Point[];
  /** Inner outline as an open chain from the top right, down and round to the top left (no lid). */
  innerChain: Point[];
  /** Convex inner region below the shoulder: what "full" means. */
  body: ConvexRegion;
  /** The neck column extended down to the base, so overflow can stack in the neck. */
  neckColumn: ConvexRegion;
  /** Area of `body`: the jar's fillable area. Marble sizes are fractions of this. */
  fillableArea: number;
  /** Y of the fill line (top of the convex body region). */
  fillLineY: number;
  neck: { left: number; right: number; top: number; bottom: number };
  innerBottom: number;
  /** The lip at the top of the jar. */
  rim: { x: number; y: number; width: number; height: number; r: number };
  outerPath: string;
  innerPath: string;
}

/** SVG path for a closed polygon. */
export function polygonPath(points: readonly Point[]): string {
  return (
    points.map((q, i) => `${i === 0 ? 'M' : 'L'}${round(q.x)} ${round(q.y)}`).join(' ') + ' Z'
  );
}

const round = (v: number) => Math.round(v * 100) / 100;

function buildJarShape(): JarShape {
  const outer = mirror(rightHalf(OUTER));
  const innerRight = rightHalf(INNER);
  const inner = mirror(innerRight);
  const bodyPoints = mirror(rightHalf(INNER, SHOULDER_SPLIT));
  const body = makeRegion(bodyPoints);
  const nl = JAR_CX - INNER.neckHalf;
  const nr = JAR_CX + INNER.neckHalf;
  const neckColumn = makeRegion([
    { x: nl, y: INNER.neckTop },
    { x: nr, y: INNER.neckTop },
    { x: nr, y: INNER.bottom },
    { x: nl, y: INNER.bottom },
  ]);
  return {
    outer,
    inner,
    innerChain: inner,
    body,
    neckColumn,
    fillableArea: polygonArea(bodyPoints),
    fillLineY: body.minY,
    neck: { left: nl, right: nr, top: INNER.neckTop, bottom: INNER.neckBottom },
    innerBottom: INNER.bottom,
    rim: { x: JAR_CX - OUTER.neckHalf - 8, y: 0, width: 2 * (OUTER.neckHalf + 8), height: OUTER.neckTop + 2, r: 6 },
    outerPath: polygonPath(outer),
    innerPath: polygonPath(inner),
  };
}

/** The one jar shape every module uses. */
export const JAR_SHAPE: JarShape = buildJarShape();

/** True when a disc sits fully inside the jar's usable inner space. */
export function jarContainsDisc(x: number, y: number, r: number, shape: JarShape = JAR_SHAPE): boolean {
  return regionContainsDisc(shape.body, x, y, r) || regionContainsDisc(shape.neckColumn, x, y, r);
}

/** Uniform scale and offset that fit content of one size into a box, centred. */
export interface Fit {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Contain-fit: the content keeps its aspect ratio and is centred in the box. */
export function fitContain(contentW: number, contentH: number, boxW: number, boxH: number): Fit {
  const scale = Math.max(0, Math.min(boxW / contentW, boxH / contentH));
  return { scale, offsetX: (boxW - contentW * scale) / 2, offsetY: (boxH - contentH * scale) / 2 };
}

/** Maps a point in the view (pixels) back to the content's design units. */
export function unfit(fit: Fit, px: number, py: number): Point {
  const s = fit.scale || 1;
  return { x: (px - fit.offsetX) / s, y: (py - fit.offsetY) / s };
}

/**
 * Pointed (two-centred) mihrab arch: straight jambs from `bottom` up to the
 * springing line, then two arcs meeting at the apex.
 */
export function archPath(left: number, right: number, springY: number, apexY: number, bottom: number): string {
  const half = (right - left) / 2;
  const h = springY - apexY;
  const r = (half * half + h * h) / (2 * half);
  const mid = left + half;
  const R = round(r);
  return [
    `M${round(left)} ${round(bottom)}`,
    `L${round(left)} ${round(springY)}`,
    `A${R} ${R} 0 0 1 ${round(mid)} ${round(apexY)}`,
    `A${R} ${R} 0 0 1 ${round(right)} ${round(springY)}`,
    `L${round(right)} ${round(bottom)}`,
    'Z',
  ].join(' ');
}

/** The arch frame and niche drawn behind the jar, in scene units. */
export const MIHRAB = {
  outer: archPath(6, SCENE.width - 6, 214, 8, SCENE.height),
  inner: archPath(18, SCENE.width - 18, 220, 26, SCENE.height),
  apex: { x: SCENE.width / 2, y: 46 },
  floorY: SCENE.jarY + JAR_H,
} as const;

/** Box used to fit a lone jar (MiniJar): the jar plus room for the cork above the rim. */
export const MINI_BOX = { x: -6, y: -26, width: JAR_W + 12, height: JAR_H + 30 } as const;
