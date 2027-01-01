import type { Alphabet } from "../src/alphabet.js";
import { stage } from "../src/stages.js";
import { hash, wordScore } from "../src/words.js";

/** One found word: the word, its combo, and when it was found in tenths of a second of play. */
export type Entry = [string, number, number];
export interface Verdict { score: number; stage: number; words: number; best: string; bestPoints: number }

export function lookup(data: ArrayBuffer): (word: string) => boolean {
  const list = new Uint32Array(data);
  return word => {
    const h = hash(word);
    let a = 0, b = list.length - 1;
    while (a <= b) { const m = (a + b) >> 1; if (list[m] === h) return true; if (list[m] < h) a = m + 1; else b = m - 1; }
    return false;
  };
}

/** Plays the round again from its words. Returns the real score, or null if it could not have happened. */
export function verify(log: unknown, has: (w: string) => boolean, abc: Alphabet): Verdict | null {
  if (!Array.isArray(log) || !log.length || log.length > 4000) return null;
  const r: Verdict = { score: 0, stage: 1, words: 0, best: "", bestPoints: 0 };
  let found = 0, last = 0, combo = 0, letters = 24; // the opening board, plus a little slack
  for (const e of log as unknown[]) {
    if (!Array.isArray(e) || e.length !== 3) return null;
    const [word, c, t] = e as Entry, rules = stage(r.stage);
    if (typeof word !== "string" || word.length < 3 || word.length > 10 || [...word].some(l => !Object.hasOwn(abc.value, l)) || !has(word)) return null;
    if (!Number.isInteger(c) || !Number.isInteger(t) || t < last) return null;
    const gap = (t - last) / 10;
    if (r.words && gap < 0.3) return null; // faster than a finger can swipe
    if (c !== 1 && !(r.words && c === Math.min(5, combo + 1) && gap <= 7.2)) return null;
    letters += gap * 3 / rules.pace + 0.2 - word.length; // three times the pace is the fastest refill
    if (letters < 0) return null;
    const points = wordScore(word, c, abc);
    r.score += points; r.words++;
    if (points > r.bestPoints) { r.bestPoints = points; r.best = word; }
    if (++found >= rules.goal) { r.stage++; found = 0; }
    last = t; combo = c;
  }
  return r;
}
