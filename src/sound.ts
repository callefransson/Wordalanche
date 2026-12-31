/** Every sound is synthesised here, so the game needs no audio files. */
export type Mode = "on" | "always" | "off";
/** iPhones mute web sound in silent mode. Where the browser lets us, "always" plays anyway (and pauses other apps' music). */
const session = (navigator as { audioSession?: { type: string } }).audioSession;
export const MODES: Mode[] = session ? ["on", "always", "off"] : ["on", "off"];
export const sound = { on: true };
export function setMode(m: Mode) {
  sound.on = m !== "off";
  try { if (session) session.type = m === "always" ? "playback" : "ambient"; } catch { /* keep the default */ }
}
let ctx: BaseAudioContext | null = null, out: AudioNode, noise: AudioBuffer;

/** Connects the sounds to a context. Separate from wake() so tests can render them offline. */
export function connect(c: BaseAudioContext) {
  ctx = c;
  const squash = c.createDynamicsCompressor(), master = c.createGain(); // keeps overlapping sounds from distorting
  squash.threshold.value = -14; squash.ratio.value = 6; master.gain.value = 0.85;
  squash.connect(master).connect(c.destination);
  out = squash;
  noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
/** Browsers only allow sound after a touch. */
export function wake() {
  try {
    if (!ctx || ctx.state === "closed") connect(new AudioContext());
    if (ctx!.state !== "running") return (ctx as AudioContext).resume().catch(() => {});
  } catch { ctx = null; }
  return Promise.resolve();
}
const ready = () => sound.on && ctx && (ctx.state === "running" || ctx instanceof OfflineAudioContext);

/** A gain that rises quickly and fades out. */
function envelope(at: number, length: number, volume: number, attack = 0.004) {
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(volume, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  g.connect(out);
  return g;
}
function tone(freq: number, length: number, volume: number, { type = "sine" as OscillatorType, delay = 0, slide = 1, attack = 0.004 } = {}) {
  const t = ctx!.currentTime + delay, o = ctx!.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + length);
  o.connect(envelope(t, length, volume, attack)); o.start(t); o.stop(t + length + 0.02);
}
/** Filtered noise: knocks, wind, crumbling. */
function air(from: number, to: number, length: number, volume: number, { q = 1, delay = 0, attack = 0.004, type = "bandpass" as BiquadFilterType } = {}) {
  const t = ctx!.currentTime + delay, s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter();
  s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
  s.connect(f).connect(envelope(t, length, volume, attack)); s.start(t, Math.random() * 0.8); s.stop(t + length + 0.02);
}
/** A music box note: a clear tone with two fading overtones. */
function bell(freq: number, length: number, volume: number, delay = 0) {
  tone(freq, length, volume, { delay });
  tone(freq * 2.01, length * 0.6, volume * 0.35, { delay });
  tone(freq * 4.1, length * 0.25, volume * 0.18, { delay });
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28]; // pentatonic: any notes sound good together
const note = (step: number, root = 523.25) => root * 2 ** (SCALE[Math.max(0, Math.min(SCALE.length - 1, step))] / 12);

const effects = {
  /** Wooden block landing, a little different every time. */
  land() { const p = 0.88 + Math.random() * 0.28; tone(230 * p, 0.14, 0.6, { slide: 0.6, attack: 0.002 }); tone(680 * p, 0.07, 0.4, { type: "triangle", attack: 0.002 }); air(1500 * p, 700, 0.05, 0.7, { q: 1.2, attack: 0.002 }); },
  /** Each letter added to a word goes one step up. */
  pick(count: number) { tone(note(count - 1, 392), 0.12, 0.24, { type: "triangle" }); },
  /** Longer words play more notes, and each combo step starts higher. */
  word(length: number, combo: number) {
    const n = Math.min(length, 8);
    for (let i = 0; i < n; i++) bell(note(i + combo - 1, 440), 0.5, 0.17, i * 0.06);
    if (length >= 5) for (let i = 0; i < length; i++) tone(2400 + Math.random() * 2600, 0.16, 0.035, { delay: n * 0.06 + i * 0.045 });
    air(900, 350, 0.14, 0.1, { q: 0.8 });
  },
  /** Two-letter words only knock letters loose. */
  clear() { air(1100, 400, 0.16, 0.6); tone(330, 0.14, 0.35, { type: "triangle", slide: 0.8 }); },
  wrong() { tone(233, 0.16, 0.26, { type: "triangle", slide: 0.85 }); tone(185, 0.24, 0.26, { type: "triangle", delay: 0.09, slide: 0.8 }); },
  /** A gust of wind and a fanfare. */
  stage() {
    air(280, 1500, 1.3, 0.16, { q: 0.7, attack: 0.5 });
    [0, 2, 3, 5].forEach((s, i) => bell(note(s), 0.7, 0.17, 0.25 + i * 0.13));
    [3, 5, 7].forEach(s => bell(note(s), 1.3, 0.12, 0.85));
  },
  award() { [5, 7, 8, 10].forEach((s, i) => bell(note(s), 0.7, 0.13, i * 0.08)); },
  /** A flame catching, then a warm rising chord. */
  streak() { air(500, 2200, 0.5, 0.3, { q: 0.6, attack: 0.2 }); [0, 2, 4, 5, 7].forEach((s, i) => bell(note(s, 440), 1, 0.15, 0.2 + i * 0.1)); },
  bomb() { tone(150, 0.6, 0.8, { slide: 0.28 }); air(2600, 200, 0.7, 1.1, { type: "lowpass", q: 0.5 }); air(700, 350, 0.3, 0.9, { q: 0.7 }); for (let i = 0; i < 4; i++) air(900, 400, 0.07, 0.6, { delay: 0.25 + i * 0.09 + Math.random() * 0.05 }); },
  freeze() { [10, 8, 11, 9, 12].forEach((s, i) => tone(note(s, 880), 0.45, 0.06, { delay: i * 0.05 })); air(5000, 7500, 0.6, 0.06, { q: 2, attack: 0.2 }); },
  hint() { bell(note(4), 0.4, 0.12); bell(note(7), 0.6, 0.12, 0.1); },
  shuffle() { for (let i = 0; i < 7; i++) { const p = 0.8 + Math.random() * 0.6; tone(300 * p, 0.05, 0.16, { delay: i * 0.05, slide: 0.7 }); air(1500 * p, 800, 0.03, 0.14, { delay: i * 0.05 }); } },
  plow() { air(320, 1300, 0.85, 0.7, { q: 0.6, attack: 0.15 }); tone(75, 0.7, 0.24, { type: "triangle", slide: 1.3, attack: 0.08 }); },
  /** The pile crumbles and the tune sinks. */
  over() { [5, 4, 2, 0].forEach((s, i) => bell(note(s, 392), 0.9, 0.15, i * 0.2)); air(700, 100, 1.4, 0.3, { type: "lowpass", attack: 0.25 }); },
  /** Two quiet beats while a pile is close to the top. Pitched so that small phone speakers can play it. */
  heart(near: number) {
    for (const [f, delay, v] of [[130, 0, 0.34], [110, 0.19, 0.26]]) {
      tone(f, 0.18, v + near * 0.12, { type: "triangle", delay, slide: 0.65, attack: 0.01 });
      air(420, 260, 0.13, (v + near * 0.12) * 2, { delay, q: 1.2, attack: 0.01 });
    }
  },
};
type Effects = typeof effects;
/** The same effects, silent whenever sound is off or not allowed yet. */
export const sfx = Object.fromEntries(Object.entries(effects).map(([k, f]) => [k, (...a: number[]) => { if (ready()) (f as (...a: number[]) => void)(...a); }])) as Effects;
