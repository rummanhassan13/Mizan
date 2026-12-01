/**
 * Pure geometry for the background artwork: a faint eight-point-star / girih
 * lattice, a thin crescent and a seeded star field. Geometry and light only;
 * no images of living beings.
 */

const f = (v: number) => (Math.round(v * 100) / 100).toString();

/**
 * Outline of an eight-point star (two overlapping squares, the khatam) of
 * outer radius `r` centred on (cx, cy), as an SVG path.
 */
export function eightPointStarPath(cx: number, cy: number, r: number): string {
  const inner = (r * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8);
  const parts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const rad = i % 2 === 0 ? r : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 8;
    parts.push(`${i === 0 ? 'M' : 'L'}${f(cx + rad * Math.cos(a))} ${f(cy + rad * Math.sin(a))}`);
  }
  return `${parts.join(' ')}Z`;
}

/**
 * One girih tile of side `size` with its top-left corner at (x, y): a star
 * at the centre and one at each corner (shared with neighbouring tiles),
 * joined by straight lines between their diagonal points, so tiles repeat
 * into a continuous lattice.
 */
export function girihTilePath(x: number, y: number, size: number): string {
  const r = size * 0.3;
  const cx = x + size / 2;
  const cy = y + size / 2;
  const out = [eightPointStarPath(cx, cy, r)];
  // Corner star only at the tile's own top-left; neighbours draw the others.
  out.push(eightPointStarPath(x, y, r));
  // Lines from the centre star's diagonal tips to the four corner stars' facing tips.
  const d = r * Math.SQRT1_2;
  const corners: [number, number, number, number][] = [
    [-1, -1, x, y],
    [1, -1, x + size, y],
    [1, 1, x + size, y + size],
    [-1, 1, x, y + size],
  ];
  for (const [sx, sy, kx, ky] of corners) {
    out.push(`M${f(cx + sx * d)} ${f(cy + sy * d)}L${f(kx - sx * d)} ${f(ky - sy * d)}`);
  }
  return out.join('');
}

/**
 * The whole lattice for an area, as one path (drawn once, stroked thin at
 * about 5% opacity). Tiles start one tile outside the area so corner stars
 * along the edges are complete.
 */
export function patternPath(width: number, height: number, tile = 72): string {
  if (width <= 0 || height <= 0 || tile <= 0) return '';
  const parts: string[] = [];
  for (let y = 0; y <= height + tile; y += tile) {
    for (let x = 0; x <= width + tile; x += tile) parts.push(girihTilePath(x, y, tile));
  }
  return parts.join('');
}

/**
 * A thin crescent of radius `r` centred on (cx, cy), opening to the right.
 * `thickness` (0..1) is how much of the disc remains lit.
 */
export function crescentPath(cx: number, cy: number, r: number, thickness = 0.32): string {
  const d = Math.max(0.05, Math.min(1.9, thickness * 2)) * r;
  const ix = cx + d / 2;
  const h = Math.sqrt(Math.max(0, r * r - (d / 2) * (d / 2)));
  const top = `${f(ix)} ${f(cy - h)}`;
  const bottom = `${f(ix)} ${f(cy + h)}`;
  return `M${top}A${f(r)} ${f(r)} 0 1 0 ${bottom}A${f(r)} ${f(r)} 0 0 1 ${top}Z`;
}

export interface SkyStar {
  x: number;
  y: number;
  r: number;
  opacity: number;
}

/** Small deterministic PRNG (mulberry32) so the sky looks the same on every open. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Faint stars scattered over the upper part of the screen (`band` of the
 * height), denser near the top.
 */
export function starField(width: number, height: number, count = 36, seed = 1448, band = 0.55): SkyStar[] {
  const rand = seededRandom(seed);
  const stars: SkyStar[] = [];
  for (let i = 0; i < count; i++) {
    const y = height * band * rand() ** 1.4;
    stars.push({
      x: rand() * width,
      y,
      r: 0.5 + rand() * 0.9,
      opacity: 0.18 + rand() * 0.4,
    });
  }
  return stars;
}
