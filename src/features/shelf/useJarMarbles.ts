import { useMemo } from 'react';
import type { Marble } from '../../engine/types';
import type { Positions } from '../../jar/plan';
import { getBoundMizanStore, useMizan } from '../../store';
import { shelfJarMarbles } from './jarCache';

/** Saved marble positions for a jar as the `Positions` map MiniJar takes. Never throws. */
export function positionsFor(periodKey: string): Positions {
  try {
    const rows = getBoundMizanStore().getState().loadMarblePositions(periodKey);
    const out: Positions = {};
    for (const r of rows) out[r.marbleId] = { x: r.x, y: r.y };
    return out;
  } catch {
    return {};
  }
}

/**
 * A jar's marbles, rebuilt from logs (so tawbah made after the seal shows as
 * pearl), plus the positions saved when it was last on screen. The niche
 * re-renders only when this jar's marbles change (see `shelfJarMarbles`), so
 * logging today leaves every sealed jar, its positions and its picture alone.
 */
export function useJarMarbles(
  periodKey: string,
  mode: 'gregorian' | 'hijri',
): { marbles: Marble[]; positions: Positions } {
  const marbles = useMizan((s) => shelfJarMarbles(periodKey, mode, s));
  // Positions change only when the jar is on the home screen, where marbles
  // drop: re-read them when this jar's marbles change, not on every log.
  const positions = useMemo(() => {
    void marbles;
    return positionsFor(periodKey);
  }, [periodKey, marbles]);
  return { marbles, positions };
}
