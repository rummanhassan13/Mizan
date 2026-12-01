/**
 * Plays the jar's sounds (expo-audio) and haptic taps (expo-haptics).
 * Players are created lazily on the first sound and released on unmount.
 * Every call is best-effort: a failing audio or haptics module never breaks
 * the jar.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef } from 'react';
import { type FeedbackCue, type JarHaptic, type JarSound, Throttle } from '../feedbackCues';

/* eslint-disable @typescript-eslint/no-require-imports */
const SOURCES: Record<JarSound, number> = {
  clink1: require('../../../assets/sounds/clink-1.wav'),
  clink2: require('../../../assets/sounds/clink-2.wav'),
  clink3: require('../../../assets/sounds/clink-3.wav'),
  clinkDull: require('../../../assets/sounds/clink-dull.wav'),
  chime: require('../../../assets/sounds/chime.wav'),
  drop: require('../../../assets/sounds/drop.wav'),
  cork: require('../../../assets/sounds/cork.wav'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

/** Players per sound, so two quick landings can overlap instead of cutting each other off. */
const POOL = 2;

let audioModeSet = false;

/**
 * Short UI sounds should mix with other audio and stay quiet when the phone
 * is on silent. Applied once, the first time the jar plays a sound.
 */
function ensureAudioMode() {
  if (audioModeSet) return;
  audioModeSet = true;
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
}

function haptic(kind: JarHaptic) {
  const run = () => {
    switch (kind) {
      case 'light':
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      case 'medium':
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      case 'rigid':
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
      case 'soft':
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
      case 'success':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case 'none':
        return Promise.resolve();
    }
  };
  try {
    run().catch(() => {});
  } catch {
    // Haptics unavailable (simulator, web): ignore.
  }
}

export interface JarFeedbackOptions {
  soundsEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface JarFeedback {
  /** Plays a cue now (throttled so a burst of landings stays gentle). */
  play(cue: FeedbackCue): void;
}

/** Sound and haptic feedback for the jar, honouring the user's settings. */
export function useJarFeedback({ soundsEnabled, hapticsEnabled }: JarFeedbackOptions): JarFeedback {
  const players = useRef(new Map<JarSound, { list: AudioPlayer[]; next: number }>());
  const soundThrottle = useRef(new Throttle(45));
  const hapticThrottle = useRef(new Throttle(70));
  const settings = useRef({ soundsEnabled, hapticsEnabled });
  settings.current = { soundsEnabled, hapticsEnabled };

  useEffect(() => {
    const map = players.current;
    return () => {
      for (const { list } of map.values()) {
        for (const p of list) {
          try {
            p.remove();
          } catch {
            // already released
          }
        }
      }
      map.clear();
    };
  }, []);

  const playSound = useCallback((sound: JarSound, volume: number) => {
    try {
      ensureAudioMode();
      let entry = players.current.get(sound);
      if (!entry) {
        entry = { list: Array.from({ length: POOL }, () => createAudioPlayer(SOURCES[sound])), next: 0 };
        players.current.set(sound, entry);
      }
      const player = entry.list[entry.next];
      entry.next = (entry.next + 1) % entry.list.length;
      player.volume = Math.max(0, Math.min(1, volume));
      player.seekTo(0).catch(() => {});
      player.play();
    } catch {
      // Audio unavailable: stay silent.
    }
  }, []);

  const play = useCallback(
    (cue: FeedbackCue) => {
      const now = Date.now();
      const { soundsEnabled: snd, hapticsEnabled: hap } = settings.current;
      if (snd && cue.sounds.length && soundThrottle.current.allow(now)) {
        for (const s of cue.sounds) playSound(s.sound, s.volume);
      }
      if (hap && cue.haptic !== 'none' && hapticThrottle.current.allow(now)) haptic(cue.haptic);
    },
    [playSound],
  );

  return useRef<JarFeedback>({ play: (cue) => play(cue) }).current;
}
