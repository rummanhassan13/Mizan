/**
 * Plays the jar's sounds (expo-audio) and haptic taps (expo-haptics).
 * Players are created lazily on the first sound and released on unmount.
 * Every call is best-effort: a failing audio or haptics module never breaks
 * the jar.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useEffect, useLayoutEffect, useState } from 'react';
import { type FeedbackCue, type JarHaptic, type JarSound, Throttle } from '../feedbackCues';

const SOURCES: Record<JarSound, number> = {
  clink1: require('../../../assets/sounds/clink-1.wav'),
  clink2: require('../../../assets/sounds/clink-2.wav'),
  clink3: require('../../../assets/sounds/clink-3.wav'),
  clinkDull: require('../../../assets/sounds/clink-dull.wav'),
  chime: require('../../../assets/sounds/chime.wav'),
  drop: require('../../../assets/sounds/drop.wav'),
  cork: require('../../../assets/sounds/cork.wav'),
};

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

/** A feedback player whose settings can change, built once per jar. */
export interface JarFeedbackController extends JarFeedback {
  setSettings(settings: JarFeedbackOptions): void;
  /** Releases the audio players. */
  dispose(): void;
}

/** Builds the sound and haptic player. Players are created lazily, on the first sound. */
export function createJarFeedback(initial: JarFeedbackOptions): JarFeedbackController {
  const players = new Map<JarSound, { list: AudioPlayer[]; next: number }>();
  const soundThrottle = new Throttle(45);
  const hapticThrottle = new Throttle(70);
  let settings = initial;

  const playSound = (sound: JarSound, volume: number) => {
    try {
      ensureAudioMode();
      let entry = players.get(sound);
      if (!entry) {
        entry = { list: Array.from({ length: POOL }, () => createAudioPlayer(SOURCES[sound])), next: 0 };
        players.set(sound, entry);
      }
      const player = entry.list[entry.next];
      entry.next = (entry.next + 1) % entry.list.length;
      player.volume = Math.max(0, Math.min(1, volume));
      player.seekTo(0).catch(() => {});
      player.play();
    } catch {
      // Audio unavailable: stay silent.
    }
  };

  return {
    play(cue) {
      const now = Date.now();
      if (settings.soundsEnabled && cue.sounds.length && soundThrottle.allow(now)) {
        for (const s of cue.sounds) playSound(s.sound, s.volume);
      }
      if (settings.hapticsEnabled && cue.haptic !== 'none' && hapticThrottle.allow(now)) haptic(cue.haptic);
    },
    setSettings(next) {
      settings = next;
    },
    dispose() {
      for (const { list } of players.values()) {
        for (const p of list) {
          try {
            p.remove();
          } catch {
            // already released
          }
        }
      }
      players.clear();
    },
  };
}

/** Sound and haptic feedback for the jar, honouring the user's settings. The returned object is stable. */
export function useJarFeedback({ soundsEnabled, hapticsEnabled }: JarFeedbackOptions): JarFeedback {
  const [feedback] = useState(() => createJarFeedback({ soundsEnabled, hapticsEnabled }));
  // Layout effect so the settings are current before any passive effect plays a cue.
  useLayoutEffect(() => {
    feedback.setSettings({ soundsEnabled, hapticsEnabled });
  }, [feedback, soundsEnabled, hapticsEnabled]);
  useEffect(() => () => feedback.dispose(), [feedback]);
  return feedback;
}
