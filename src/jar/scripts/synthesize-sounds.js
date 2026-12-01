#!/usr/bin/env node
/**
 * Synthesises the jar's natural sounds into assets/sounds/*.wav.
 * Glass clinks, a dull clink for slips, a quiet chime, a water drop and a
 * cork press. No music and no samples: each sound is a few decaying
 * partials and filtered noise, rendered deterministically (seeded noise), so
 * running this again produces identical files.
 *
 *   node src/jar/scripts/synthesize-sounds.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RATE = 44100;
const OUT_DIR = path.resolve(__dirname, '../../../assets/sounds');

/** Small deterministic PRNG (mulberry32), so output is reproducible. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const buffer = (seconds) => new Float64Array(Math.round(seconds * RATE));

/** Adds a decaying sine partial: frequency (Hz), amplitude, decay time constant (s). */
function partial(buf, { freq, amp, decay, attack = 0.001, phase = 0, glide = 0, glideTime = 0.04, start = 0 }) {
  const s0 = Math.round(start * RATE);
  let ph = phase;
  for (let i = s0; i < buf.length; i++) {
    const t = (i - s0) / RATE;
    const f = freq * (1 + glide * (1 - Math.exp(-t / glideTime)));
    ph += (2 * Math.PI * f) / RATE;
    const env = Math.min(1, t / attack) * Math.exp(-t / decay);
    if (env < 1e-6 && t > attack) break;
    buf[i] += amp * env * Math.sin(ph);
  }
}

/** Adds a burst of one-pole low-passed noise (a strike transient or a thump). */
function noise(buf, { amp, decay, cutoff, seed, start = 0, highpass = 0 }) {
  const rand = rng(seed);
  const a = Math.exp((-2 * Math.PI * cutoff) / RATE);
  const h = highpass ? Math.exp((-2 * Math.PI * highpass) / RATE) : 0;
  let lp = 0;
  let hpPrev = 0;
  let hpOut = 0;
  const s0 = Math.round(start * RATE);
  for (let i = s0; i < buf.length; i++) {
    const t = (i - s0) / RATE;
    const env = Math.exp(-t / decay);
    if (env < 1e-5) break;
    lp = (1 - a) * (rand() * 2 - 1) + a * lp;
    let v = lp;
    if (highpass) {
      hpOut = h * (hpOut + v - hpPrev);
      hpPrev = v;
      v = hpOut;
    }
    buf[i] += amp * env * v;
  }
}

/** Scales to a peak level (dBFS) and fades the tail to silence to avoid a click. */
function finish(buf, peakDb) {
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const gain = peak > 0 ? Math.pow(10, peakDb / 20) / peak : 0;
  const fade = Math.min(buf.length, Math.round(0.03 * RATE));
  for (let i = 0; i < buf.length; i++) {
    const tail = i >= buf.length - fade ? (buf.length - i) / fade : 1;
    buf[i] *= gain * tail;
  }
  return buf;
}

/** 16-bit PCM mono WAV. */
function wav(buf) {
  const data = Buffer.alloc(buf.length * 2);
  for (let i = 0; i < buf.length; i++) {
    const v = Math.max(-1, Math.min(1, buf[i]));
    data.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/**
 * A small glass marble striking glass: inharmonic partials (ratios of a
 * free bar / small shell) with fast, frequency-dependent decay, plus a tiny
 * bright strike transient. Two slightly detuned copies of the fundamental
 * give the shimmer of real glass.
 */
function glassClink(f0, seed) {
  const buf = buffer(0.6);
  const ratios = [1, 2.32, 4.25, 6.63];
  const amps = [1, 0.55, 0.3, 0.16];
  const decays = [0.16, 0.09, 0.05, 0.03];
  ratios.forEach((r, i) => partial(buf, { freq: f0 * r, amp: amps[i], decay: decays[i], phase: i }));
  partial(buf, { freq: f0 * 1.004, amp: 0.35, decay: 0.12, phase: 2 });
  noise(buf, { amp: 0.5, decay: 0.002, cutoff: 9000, highpass: 2500, seed });
  return finish(buf, -4);
}

/** A slip landing: a duller, lower knock with little ring. */
function dullClink() {
  const buf = buffer(0.35);
  partial(buf, { freq: 820, amp: 0.6, decay: 0.05 });
  partial(buf, { freq: 820 * 2.32, amp: 0.2, decay: 0.025, phase: 1 });
  partial(buf, { freq: 170, amp: 0.8, decay: 0.045, attack: 0.002 });
  noise(buf, { amp: 0.5, decay: 0.006, cutoff: 1800, seed: 11 });
  return finish(buf, -7);
}

/** A quiet bell-like chime for gold marbles: soft attack, long gentle decay. */
function chime() {
  const buf = buffer(1.8);
  const f0 = 1318.5;
  const ratios = [1, 2.76, 5.4, 8.93];
  const amps = [1, 0.4, 0.18, 0.08];
  const decays = [0.7, 0.35, 0.18, 0.09];
  ratios.forEach((r, i) => partial(buf, { freq: f0 * r, amp: amps[i], decay: decays[i], attack: 0.006, phase: i * 0.7 }));
  partial(buf, { freq: f0 * 1.0035, amp: 0.45, decay: 0.6, attack: 0.006 });
  // A second, softer strike a moment later, a fifth above, like a small bell settling.
  partial(buf, { freq: f0 * 1.5, amp: 0.25, decay: 0.4, attack: 0.01, start: 0.09 });
  return finish(buf, -12);
}

/** A soft water drop: a resonant bubble whose pitch rises quickly, with a tiny splash. */
function waterDrop() {
  const buf = buffer(0.32);
  partial(buf, { freq: 520, amp: 1, decay: 0.05, attack: 0.002, glide: 1.6, glideTime: 0.03 });
  partial(buf, { freq: 1100, amp: 0.15, decay: 0.02, attack: 0.002, glide: 0.8, glideTime: 0.02 });
  noise(buf, { amp: 0.12, decay: 0.01, cutoff: 5000, highpass: 1200, seed: 23 });
  return finish(buf, -8);
}

/** A cork pressed into a glass neck: a soft, woody thump. */
function corkPress() {
  const buf = buffer(0.28);
  noise(buf, { amp: 1, decay: 0.03, cutoff: 700, seed: 31 });
  partial(buf, { freq: 190, amp: 0.7, decay: 0.04, attack: 0.003 });
  partial(buf, { freq: 410, amp: 0.25, decay: 0.02, attack: 0.002 });
  return finish(buf, -8);
}

const SOUNDS = {
  'clink-1.wav': () => glassClink(2480, 1),
  'clink-2.wav': () => glassClink(2790, 2),
  'clink-3.wav': () => glassClink(3150, 3),
  'clink-dull.wav': dullClink,
  'chime.wav': chime,
  'drop.wav': waterDrop,
  'cork.wav': corkPress,
};

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, make] of Object.entries(SOUNDS)) {
    const file = path.join(OUT_DIR, name);
    fs.writeFileSync(file, wav(make()));
    process.stdout.write(`wrote ${path.relative(process.cwd(), file)}\n`);
  }
}

main();
