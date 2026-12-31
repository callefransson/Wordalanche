/** Small synthesised sounds, so the game needs no audio files. */
let ctx: AudioContext | null = null;
export const sound = { on: true };
export function wake() { try { ctx ??= new AudioContext(); void ctx.resume(); } catch { ctx = null; } }
export function tone(freq: number, length = 0.12, type: OscillatorType = "triangle", volume = 0.12, delay = 0, slide = 1) {
  if (!sound.on || !ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + length);
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + length);
}
