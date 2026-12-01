/**
 * The jar: Skia + matter-js rendering of a month of marbles.
 *
 * Components: JarView (the live jar), MiniJar (static shelf jar).
 * Pure helpers are exported too, for screens, share cards and tests.
 */
export { JarView, type JarViewHandle, type JarViewProps } from './render/JarView';
export { MiniJar, type MiniJarProps } from './render/MiniJar';

export { type Placement, type Positions, hitTest, roundPositions, sanitizePositions } from './plan';
export { placeMarbles, type PlacedMarble } from './placement';
export { marbleRadius } from './radius';
export { type ColorScheme, type MarbleVisual, visualFor } from './styles';
export { CATEGORY_GLYPHS } from './glyphs';
export { JAR_H, JAR_W, MAX_ACTIVE, SCENE } from './constants';
export { JAR_SHAPE } from './geometry';
