/**
 * Instant UI sounds on the Web Audio API.
 *
 * Why not <audio>: every HTMLAudioElement buffers on its own, `play()` is
 * scheduled asynchronously, rewinding with `currentTime = 0` can drop a play
 * when presses come quickly, and MP3 encoder padding adds silent lead-in.
 *
 * Here each sound is fetched and decoded once per page into an AudioBuffer
 * (decoding runs on an OfflineAudioContext, so it needs no user gesture and
 * logs no autoplay warnings). Leading silence is measured and skipped. Every
 * play is a fresh AudioBufferSourceNode on one shared, "interactive"-latency
 * AudioContext: polyphonic, sample-accurate, a few ms from call to speaker.
 */

export type SfxName =
  | "click"
  | "switch"
  | "flutter"
  | "chime"
  | "twist"
  | "snap"
  | "beep"
  | "boot"
  | "wake";

/** sounds shipped as files; the rest are synthesised below */
const SOURCES: Partial<Record<SfxName, string>> = {
  click: "/sfx/click.mp3",
  switch: "/sfx/switch.mp3",
};

type Loaded = { buffer: AudioBuffer; offset: number };

const buffers = new Map<SfxName, Loaded>();
let warming: Promise<void> | null = null;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

type AudioCtor = typeof AudioContext;
function audioCtor(): AudioCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & { webkitAudioContext?: AudioCtor };
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

/** First sample louder than -60 dBFS, minus a few samples of headroom. */
function leadIn(buffer: AudioBuffer) {
  const data = buffer.getChannelData(0);
  const limit = Math.min(data.length, Math.round(buffer.sampleRate * 0.12));
  for (let i = 0; i < limit; i++) {
    if (Math.abs(data[i]) > 0.001) return Math.max(0, i - 8) / buffer.sampleRate;
  }
  return 0;
}

/**
 * A pigeon taking off: band-passed noise gated by a wingbeat that starts
 * fast (~14 Hz) and slows as the bird climbs away, with a soft decay.
 * Generated once, deterministic, no network.
 */
function makeFlutter(): AudioBuffer | null {
  if (typeof AudioBuffer === "undefined") return null;
  const sr = 44100;
  const len = Math.round(sr * 0.46);
  let buffer: AudioBuffer;
  try {
    buffer = new AudioBuffer({ length: len, sampleRate: sr, numberOfChannels: 1 });
  } catch {
    return null;
  }
  const d = buffer.getChannelData(0);
  let seed = 1234567;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  // band-pass as the difference of two one-pole low-passes (~380 Hz .. 2.8 kHz)
  const aHi = 1 - Math.exp((-2 * Math.PI * 2800) / sr);
  const aLo = 1 - Math.exp((-2 * Math.PI * 380) / sr);
  let hi = 0;
  let lo = 0;
  let phase = 0;
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const n = noise();
    hi += aHi * (n - hi);
    lo += aLo * (n - lo);
    const band = hi - lo;
    const rate = 14 - 6 * Math.min(1, t / 0.4); // wingbeats slow as it climbs
    phase += (2 * Math.PI * rate) / sr;
    const beat = Math.pow(Math.max(0, Math.sin(phase)), 2.5);
    const env = (1 - Math.exp(-t * 90)) * Math.exp(-t * 5.2);
    const v = band * (0.25 + 0.75 * beat) * env;
    d[i] = v;
    if (Math.abs(v) > peak) peak = Math.abs(v);
  }
  // normalise to -9 dBFS and fade the last 20 ms to zero
  const gain = peak > 0 ? 0.355 / peak : 1;
  const fade = Math.round(sr * 0.02);
  for (let i = 0; i < len; i++) {
    d[i] *= gain * (i > len - fade ? (len - i) / fade : 1);
  }
  return buffer;
}

/**
 * A small bell arpeggio for something finished: four rising notes, each a
 * sine with a quieter octave above it, struck 70 ms apart and left to ring.
 */
function makeChime(): AudioBuffer | null {
  if (typeof AudioBuffer === "undefined") return null;
  const sr = 44100;
  const len = Math.round(sr * 1.4);
  let buffer: AudioBuffer;
  try {
    buffer = new AudioBuffer({ length: len, sampleRate: sr, numberOfChannels: 1 });
  } catch {
    return null;
  }
  const d = buffer.getChannelData(0);
  const notes = [1046.5, 1318.5, 1568, 2093]; // C6 E6 G6 C7
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    let v = 0;
    notes.forEach((f, n) => {
      const at = t - n * 0.07;
      if (at < 0) return;
      const env = (1 - Math.exp(-at * 400)) * Math.exp(-at * (3.2 + n * 0.4));
      v += (Math.sin(2 * Math.PI * f * at) + 0.28 * Math.sin(2 * Math.PI * f * 2.01 * at)) * env;
    });
    d[i] = v;
    if (Math.abs(v) > peak) peak = Math.abs(v);
  }
  const gain = peak > 0 ? 0.3 / peak : 1;
  const fade = Math.round(sr * 0.05);
  for (let i = 0; i < len; i++) d[i] *= gain * (i > len - fade ? (len - i) / fade : 1);
  return buffer;
}

/** Renders `seconds` of sound from a sample function, normalised to `peakTo` with a 10 ms fade out. */
function synth(seconds: number, sample: (t: number, noise: () => number) => number, peakTo = 0.32): AudioBuffer | null {
  if (typeof AudioBuffer === "undefined") return null;
  const sr = 44100;
  const len = Math.round(sr * seconds);
  let buffer: AudioBuffer;
  try {
    buffer = new AudioBuffer({ length: len, sampleRate: sr, numberOfChannels: 1 });
  } catch {
    return null;
  }
  const d = buffer.getChannelData(0);
  let seed = 98765;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const v = sample(i / sr, noise);
    d[i] = v;
    if (Math.abs(v) > peak) peak = Math.abs(v);
  }
  const gain = peak > 0 ? peakTo / peak : 1;
  const fade = Math.round(sr * 0.01);
  for (let i = 0; i < len; i++) d[i] *= gain * (i > len - fade ? (len - i) / fade : 1);
  return buffer;
}

/** a one-pole filter pair, for shaping noise into a band */
function band(lowHz: number, highHz: number) {
  const aHi = 1 - Math.exp((-2 * Math.PI * highHz) / 44100);
  const aLo = 1 - Math.exp((-2 * Math.PI * lowHz) / 44100);
  let hi = 0;
  let lo = 0;
  return (x: number) => {
    hi += aHi * (x - hi);
    lo += aLo * (x - lo);
    return hi - lo;
  };
}

const TAU = 2 * Math.PI;

/** the carry desk's sounds, all made here rather than downloaded */
function makeCarry(): Partial<Record<SfxName, AudioBuffer | null>> {
  // a cube layer turning, as a speedcube does: one soft, quick, dry tick
  const twistBand = band(1800, 5200);
  const twist = synth(0.045, (t, n) => twistBand(n()) * Math.min(1, t * 2500) * Math.exp(-t * 150), 0.16);

  // a magnetic lid: a sharp tick and a short, low thunk
  const snapBand = band(2500, 9000);
  const snap = synth(0.16, (t, n) => {
    const tick = snapBand(n()) * Math.exp(-t * 420);
    const thunk = Math.sin(TAU * (150 - t * 260) * t) * Math.exp(-t * 34) * 0.9;
    return tick + thunk;
  });

  // a Casio's two short beeps: a softened square wave around 4 kHz
  const beep = synth(0.26, (t) => {
    const on = (t < 0.07 || (t > 0.13 && t < 0.2)) ? 1 : 0;
    const local = t < 0.1 ? t : t - 0.13;
    const env = on * Math.min(1, local * 600) * Math.min(1, (0.07 - local) * 600);
    const f = 4096;
    return (Math.sin(TAU * f * t) + Math.sin(TAU * 3 * f * t) / 3) * env * 0.6;
  }, 0.12);

  // a laptop starting up: one warm, full major chord, struck softly and left to ring
  const chord = [92.5, 138.59, 185, 233.08, 277.18, 369.99]; // F#2 C#3 F#3 A#3 C#4 F#4
  const boot = synth(2.8, (t) => {
    const env = Math.min(1, t * 45) * Math.exp(-t * 1.25);
    let v = 0;
    chord.forEach((f, i) => {
      const weight = 1 - i * 0.09;
      // two voices a few cents apart, for the body of a real instrument
      for (const d of [0.9985, 1.0015]) {
        const p = TAU * f * d * t;
        v += weight * (Math.sin(p) + 0.42 * Math.sin(2 * p) * Math.exp(-t * 2.2) + 0.16 * Math.sin(3 * p) * Math.exp(-t * 3.5));
      }
    });
    return v * env;
  }, 0.3);

  // a phone waking: three soft glassy notes, rising quickly
  const notes = [659.25, 987.77, 1318.51]; // E5 B5 E6
  const wake = synth(1.3, (t) => {
    let v = 0;
    notes.forEach((f, i) => {
      const at = t - i * 0.085;
      if (at < 0) return;
      const env = Math.min(1, at * 260) * Math.exp(-at * (3.6 + i * 0.5));
      v += (Math.sin(TAU * f * at) + 0.22 * Math.sin(TAU * f * 3.98 * at) * Math.exp(-at * 18)) * env;
    });
    return v;
  }, 0.24);

  return { twist, snap, beep, boot, wake };
}

/** Fetch + decode every sound once. Safe to call repeatedly. */
export function warmSfx() {
  if (warming || typeof window === "undefined") return warming;
  const Offline = window.OfflineAudioContext ?? (window as Window & { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!Offline) return null;
  const decoder = new Offline(1, 1, 44100);
  const flutter = makeFlutter();
  if (flutter) buffers.set("flutter", { buffer: flutter, offset: 0 });
  const chime = makeChime();
  if (chime) buffers.set("chime", { buffer: chime, offset: 0 });
  for (const [name, buffer] of Object.entries(makeCarry())) {
    if (buffer) buffers.set(name as SfxName, { buffer, offset: 0 });
  }
  warming = Promise.all(
    (Object.keys(SOURCES) as SfxName[]).map(async (name) => {
      const res = await fetch(SOURCES[name]!);
      if (!res.ok) throw new Error(`sfx ${name}: ${res.status}`);
      const bytes = await res.arrayBuffer();
      const buffer = await decoder.decodeAudioData(bytes);
      buffers.set(name, { buffer, offset: leadIn(buffer) });
    }),
  ).then(
    () => undefined,
    () => {
      warming = null; // allow a retry on the next interaction
    },
  );
  return warming;
}

function context() {
  if (ctx) return ctx;
  const Ctor = audioCtor();
  if (!Ctor) return null;
  ctx = new Ctor({ latencyHint: "interactive" });
  master = ctx.createGain();
  master.connect(ctx.destination);
  return ctx;
}

/**
 * Browsers keep audio locked until the first gesture. Create/resume the
 * context on the earliest one (pointerdown fires before click), so the very
 * first click is already instant.
 */
function unlock() {
  const c = context();
  if (c && c.state !== "running") c.resume().catch(() => {});
  warmSfx();
}

if (typeof window !== "undefined") {
  const opts = { capture: true, passive: true } as const;
  window.addEventListener("pointerdown", unlock, opts);
  window.addEventListener("keydown", unlock, opts);
  window.addEventListener("touchstart", unlock, opts);
  // decode early, off the critical path
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
  if (idle) idle(() => warmSfx());
  else setTimeout(() => warmSfx(), 1200);
}

/** Play a UI sound right now, optionally faster or slower. No-ops until audio is unlocked and decoded. */
export function playSfx(name: SfxName, volume = 1, rate = 1) {
  const c = context();
  if (!c || !master) return;
  if (c.state !== "running") c.resume().catch(() => {});
  const loaded = buffers.get(name);
  if (!loaded) {
    warmSfx();
    return;
  }
  const src = c.createBufferSource();
  src.buffer = loaded.buffer;
  if (rate !== 1) src.playbackRate.value = rate;
  if (volume === 1) {
    src.connect(master);
  } else {
    const g = c.createGain();
    g.gain.value = volume;
    src.connect(g);
    g.connect(master);
  }
  src.start(0, loaded.offset);
}
