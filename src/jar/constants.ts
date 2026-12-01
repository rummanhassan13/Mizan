/**
 * Fixed numbers for the jar.
 *
 * Everything inside the jar (outline, physics, packing, saved positions) lives
 * in one fixed "design space" so positions are independent of screen size:
 * a marble saved at (120, 300) sits in the same spot on every phone. The view
 * scales the whole scene uniformly to fit its box.
 */

/** Width of the jar's own box in design units. */
export const JAR_W = 300;
/** Height of the jar's own box in design units (rim at y=0, base at y=JAR_H). */
export const JAR_H = 400;
/** Horizontal centre of the jar. */
export const JAR_CX = JAR_W / 2;

/**
 * The full JarView scene: a mihrab arch with the jar standing inside it.
 * `jarX`/`jarY` place the jar box inside the scene; headroom above the rim
 * shows marbles falling in.
 */
export const SCENE = {
  width: 360,
  height: 560,
  jarX: 30,
  jarY: 136,
} as const;

/**
 * Share of the fillable area that marble discs cover when the jar is "full".
 * Discs settled against curved glass cover a little less than the ~0.8 of
 * ideal random packing; 0.72 was measured with the packer so a perfect month
 * of 30 to 450 marbles reaches the shoulder without spilling into the neck.
 */
export const PACKING = 0.72;
/** Smallest marble radius in design units, so tiny marbles stay visible and tappable. */
export const MIN_RADIUS = 3.2;
/** Largest marble radius: must pass through the neck. */
export const MAX_RADIUS = 46;

/** Most marbles simulated at once. More arrivals than this are packed instead. */
export const MAX_ACTIVE = 40;
/** When arrivals overflow MAX_ACTIVE, the newest few still drop so today's deeds are seen falling. */
export const DROP_TAIL = 3;

/** Fixed physics step (ms). Two steps per 60 Hz frame keeps small marbles from tunnelling. */
export const STEP_MS = 1000 / 120;
/** Steps between two consecutive drops from the neck. */
export const DROP_INTERVAL_STEPS = 16;
/** A body this slow for CALM_STEPS steps is frozen even if matter-js has not put it to sleep. */
export const CALM_SPEED = 0.06;
export const CALM_STEPS = 50;
/** Hard limit on a body's simulated life (steps), after which it is frozen where it is. */
export const MAX_BODY_STEPS = 120 * 8;

/** Durations (ms) of the non-physics animations. */
export const TIMING = {
  tawbah: 2000,
  tawbahReduced: 700,
  fadeIn: 650,
  sparkle: 750,
  corkPress: 750,
  labelUnfold: 380,
  labelWrite: 1300,
  sealReduced: 500,
} as const;

/** Haze steps from the engine (0..5) mapped to frost opacity on the glass. */
export const HAZE_OPACITY = [0, 0.1, 0.17, 0.24, 0.31, 0.38] as const;
