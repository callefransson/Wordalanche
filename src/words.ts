/** Swedish letter values (as in Swedish Scrabble). Q and W are left out: almost no words use them. */
export const VALUE: Record<string, number> = {
  a: 1, b: 3, c: 8, d: 1, e: 1, f: 3, g: 2, h: 3, i: 1, j: 7, k: 3, l: 2, m: 3, n: 1, o: 2,
  p: 4, r: 1, s: 1, t: 1, u: 4, v: 3, x: 8, y: 7, z: 8, å: 4, ä: 4, ö: 4,
};
export const LETTERS = Object.keys(VALUE);
export const VOWELS = "aeiouyåäö";
/** How often each letter turns up, per roughly 100 drops. */
const FREQ: Record<string, number> = {
  a: 10, e: 10, i: 6, o: 5, u: 2.5, y: 1, å: 1.8, ä: 2, ö: 1.7,
  r: 8.5, n: 8, t: 8, s: 6.5, l: 5.5, d: 4.5, k: 4, g: 3.5, m: 3.5, v: 2.3, f: 2, p: 2.2, h: 2, b: 2, j: 0.8, c: 0.5, x: 0.35, z: 0.25,
};

export function randomLetter(rnd: () => number, kind?: "vowel" | "consonant", spice = 0): string {
  const weight = (l: string) => FREQ[l] * (VALUE[l] > 2 ? 1 + spice : 1);
  const pool = LETTERS.filter(l => !kind || VOWELS.includes(l) === (kind === "vowel"));
  let r = rnd() * pool.reduce((s, l) => s + weight(l), 0);
  for (const l of pool) if ((r -= weight(l)) <= 0) return l;
  return pool[0];
}

/** Longer words multiply the letter sum. Two-letter words are worth nothing. */
const MULT = [0, 0, 0, 1, 2, 3, 5, 8, 12, 16, 20];
export function wordValue(word: string): number {
  let sum = 0;
  for (const c of word) sum += VALUE[c] ?? 0;
  return sum * (MULT[word.length] ?? 20);
}

/** Points for a word, with its combo. The server uses the same sum to check scores. */
export function wordScore(word: string, combo: number): number {
  return Math.round(wordValue(word) * 10 * (1 + (combo - 1) * 0.5));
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
  constructor(all: string[], private common: string[]) {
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
}
