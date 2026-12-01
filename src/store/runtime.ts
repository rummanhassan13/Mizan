import { randomUUID } from 'expo-crypto';
import { getRepository } from '../db/client';
import { createMizanStore } from './createStore';
import { bindMizanStore } from './hooks';
import type { MizanStore } from './types';

/**
 * The app's single store over the SQLite repository (native only).
 * Separate from createStore.ts so tests never load expo-sqlite or expo-crypto.
 */

let store: MizanStore | null = null;

/**
 * Opens and migrates the database, loads everything, seals finished months
 * and binds the store for the hooks. Synchronous and idempotent: call it at
 * the top of the root layout, and from headless tasks before reading state.
 */
export function initMizanStore(): MizanStore {
  if (store) return store;
  const s = createMizanStore({ repo: getRepository(), newId: randomUUID });
  s.getState().init();
  bindMizanStore(s);
  store = s;
  return s;
}

/** The app's store, initialising it on first use. */
export function getMizanStore(): MizanStore {
  return initMizanStore();
}
