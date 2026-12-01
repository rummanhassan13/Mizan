/**
 * Jar size on the home screen: as wide as the content column allows (with
 * the 16dp gutter), in the jar scene's 360:560 proportion, and never taller
 * than about 55% of the window so the first chips peek above the fold.
 */

const SCENE_RATIO = 560 / 360;
const GUTTER = 16;
const MAX_WIDTH = 460;
const MAX_HEIGHT_SHARE = 0.55;
const MIN_SIZE = 120;

export function homeLayout(windowWidth: number, windowHeight: number): { jarWidth: number; jarHeight: number } {
  const width = Math.max(MIN_SIZE, Math.min(windowWidth - GUTTER * 2, MAX_WIDTH));
  const height = Math.max(MIN_SIZE, Math.min(width * SCENE_RATIO, windowHeight * MAX_HEIGHT_SHARE));
  return { jarWidth: Math.round(width), jarHeight: Math.round(height) };
}
