import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Marble } from '../../engine/types';
import type { Positions } from '../../jar/plan';
import { cachedPeriod, getBoundMizanStore, jarFor, useMizan, type MizanState } from '../../store';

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
 * pearl), plus the positions saved when it was last on screen.
 */
export function useJarMarbles(
  periodKey: string,
  mode: 'gregorian' | 'hijri',
): { marbles: Marble[]; positions: Positions } {
  const d = useMizan(
    useShallow((s: MizanState) => ({
      habits: s.habits,
      logs: s.logs,
      excused: s.excused,
      settings: s.settings,
      today: s.today,
    })),
  );
  const marbles = useMemo(() => {
    try {
      const period = cachedPeriod(periodKey, mode, d.settings.hijriOffset);
      return jarFor(d, period, d.today).marbles;
    } catch {
      return [];
    }
  }, [d, periodKey, mode]);
  // Positions change only when the jar is on the home screen; re-read when the marbles do.
  const positions = useMemo(() => {
    void marbles;
    return positionsFor(periodKey);
  }, [periodKey, marbles]);
  return { marbles, positions };
}
