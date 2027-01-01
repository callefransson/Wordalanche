import type { Alphabet } from "./alphabet.js";

export function randomLetter(abc: Alphabet, rnd: () => number, kind?: "vowel" | "consonant", spice = 0): string {
  const weight = (l: string) => abc.freq[l] * (abc.value[l] > 2 ? 1 + spice : 1);
  const pool = abc.letters.filter(l => !kind || abc.vowels.includes(l) === (kind === "vowel"));
  let r = rnd() * pool.reduce((s, l) => s + weight(l), 0);
  for (const l of pool) if ((r -= weight(l)) <= 0) return l;
  return pool[0];
}

/** Longer words multiply the letter sum. Two-letter words are worth nothing. */
const MULT = [0, 0, 0, 1, 2, 3, 5, 8, 12, 16, 20];
export function wordValue(word: string, abc: Alphabet): number {
  let sum = 0;
  for (const c of word) sum += abc.value[c] ?? 0;
  return sum * (MULT[word.length] ?? 20);
}

/** Points for a word, with its combo. The server uses the same sum to check scores. */
export function wordScore(word: string, combo: number, abc: Alphabet): number {
  return Math.round(wordValue(word, abc) * 10 * (1 + (combo - 1) * 0.5));
}
/** FNV-1a, for the packed word list on the server. */
export function hash(word: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

type Node = { end?: boolean; next: Record<string, Node> };

export class Dictionary {
  private all: Set<string>;
  private root: Node = { next: {} };
  /** `common` is the well-known subset, used to make sure there is always something to find. */
  constructor(all: string[], private common: string[], public abc: Alphabet) {
    this.all = new Set(all);
    for (const w of common) {
      let n = this.root;
      for (const c of w) n = n.next[c] ??= { next: {} };
      n.end = true;
    }
  }
  /** A well-known word of a given length, among the `known` most common ones. */
  pick(rnd: () => number, from: number, to: number, known: number): string {
    const pool = this.common.slice(0, known).filter(w => w.length >= from && w.length <= to);
    return pool[Math.floor(rnd() * pool.length)] ?? "";
  }
  has(word: string) { return this.all.has(word); }

  /** Finds a well-known word of at least `min` letters on the board (columns of letters, bottom first). */
  find(cols: string[][], min = 3): [number, number][] | null {
    const used = cols.map(c => c.map(() => false));
    const path: [number, number][] = [];
    const walk = (x: number, y: number, node: Node): boolean => {
      const n = node.next[cols[x]?.[y]];
      if (!n || used[x][y]) return false;
      used[x][y] = true;
      path.push([x, y]);
      if (n.end && path.length >= min) return true;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
        if ((dx || dy) && walk(x + dx, y + dy, n)) return true;
      used[x][y] = false;
      path.pop();
      return false;
    };
    for (let x = 0; x < cols.length; x++) for (let y = 0; y < cols[x].length; y++)
      if (walk(x, y, this.root)) return path;
    return null;
  }

  /** The best word to point out: longer is better, but a path that is easy to follow counts more than a clever one. */
  suggest(cols: string[][], column = -1): [number, number][] | null {
    const used = cols.map(c => c.map(() => false)), path: [number, number][] = [];
    let best: [number, number][] | null = null, top = -Infinity;
    const rate = () => {
      let turns = 0, crossings = 0;
      for (let i = 2; i < path.length; i++) {
        const [a, b, c] = [path[i - 2], path[i - 1], path[i]];
        if (b[0] - a[0] !== c[0] - b[0] || b[1] - a[1] !== c[1] - b[1]) turns++;
      }
      // Two diagonals through the same corner cross each other when their midpoints meet.
      const mids = path.slice(1).map((p, i) => `${p[0] + path[i][0]},${p[1] + path[i][1]}`);
      crossings = mids.length - new Set(mids).size;
      return Math.min(path.length, 6) * 2 - turns * 1.2 - crossings * 5 + (path.some(p => p[0] === column) ? 3 : 0);
    };
    const walk = (x: number, y: number, node: Node) => {
      const n = node.next[cols[x]?.[y]];
      if (!n || used[x][y]) return;
      used[x][y] = true; path.push([x, y]);
      if (n.end && path.length > 2) { const r = rate(); if (r > top) { top = r; best = [...path]; } }
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) walk(x + dx, y + dy, n);
      used[x][y] = false; path.pop();
    };
    for (let x = 0; x < cols.length; x++) for (let y = 0; y < cols[x].length; y++) walk(x, y, this.root);
    return best;
  }
}
