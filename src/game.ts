import { Dictionary, LETTERS, VOWELS, randomLetter, wordValue } from "./words.js";

export const COLS = 7, ROWS = 9;
export const PRICE = { bomb: 30, freeze: 40, swap: 25 } as const;
export type Power = keyof typeof PRICE;
/** y counts rows from the floor, so a settled tile's y equals its index in the column. */
export interface Tile { id: number; ch: string; y: number; v: number }
export interface Falling { tile: Tile; col: number }
export type GameEvent =
  | { type: "word"; word: string; points: number; coins: number; combo: number; cells: Cell[] }
  | { type: "wrong"; word: string; tiles: Tile[] }
  | { type: "blast"; cells: Cell[]; col: number; row: number }
  | { type: "land" } | { type: "freeze" } | { type: "level"; level: number } | { type: "over" };
export interface Cell { col: number; row: number; ch: string }
export interface Saved {
  cols: string[][]; score: number; coins: number; words: number; best: string; bestPts: number;
}

const COMBO_TIME = 7, FREEZE_TIME = 10, WORDS_PER_LEVEL = 8;

/** All rules live here, with no drawing, so the game can be tested without a screen. */
export class Game {
  cols: Tile[][] = Array.from({ length: COLS }, () => []);
  falling: Falling[] = [];
  path: Tile[] = [];
  score = 0; coins = 0; words = 0; combo = 0; comboLeft = 0; frozen = 0;
  bestWord = ""; bestPoints = 0; over = false;
  private wait = 1.5;
  private ids = 0;

  constructor(private dict: Dictionary, private emit: (e: GameEvent) => void = () => {},
              private rnd: () => number = Math.random, saved?: Saved) {
    if (saved) {
      saved.cols.forEach((c, x) => c.forEach((ch, y) => this.cols[x].push(this.make(ch, y))));
      this.score = saved.score; this.coins = saved.coins; this.words = saved.words;
      this.bestWord = saved.best; this.bestPoints = saved.bestPts;
      return;
    }
    do {
      for (let x = 0; x < COLS; x++) {
        this.cols[x] = [];
        for (let y = 0; y < 3; y++) this.cols[x].push(this.make(this.balanced(), y + ROWS + x * 0.4));
      }
    } while (!dict.find(this.letters()));
  }

  save(): Saved {
    return { cols: this.letters(), score: this.score, coins: this.coins, words: this.words, best: this.bestWord, bestPts: this.bestPoints };
  }
  get level() { return 1 + Math.floor(this.words / WORDS_PER_LEVEL); }
  /** Seconds between two drops. */
  get pace() { return Math.max(0.85, 2.5 * 0.91 ** (this.level - 1)); }
  get word() { return this.path.map(t => t.ch).join(""); }
  get valid() { return this.path.length > 2 && this.dict.has(this.word); }
  letters() { return this.cols.map(c => c.map(t => t.ch)); }

  tick(dt: number) {
    if (this.over) return;
    for (const c of this.cols) c.forEach((t, i) => {
      if (t.y > i) { t.v += 45 * dt; t.y = Math.max(i, t.y - t.v * dt); }
      if (t.y <= i) { t.y = i; t.v = 0; }
    });
    if (this.comboLeft > 0 && (this.comboLeft -= dt) <= 0) this.combo = 0;
    if (this.frozen > 0) { this.frozen = Math.max(0, this.frozen - dt); return; }

    const speed = 3 + this.level * 0.2;
    for (const f of [...this.falling]) {
      f.tile.y -= speed * dt;
      const c = this.cols[f.col];
      if (f.tile.y > c.length) continue;
      f.tile.y = c.length; f.tile.v = 0;
      c.push(f.tile);
      this.falling.splice(this.falling.indexOf(f), 1);
      this.emit({ type: "land" });
      if (c.length >= ROWS) { this.over = true; this.path = []; this.emit({ type: "over" }); return; }
    }
    // A nearly empty board refills faster, so there is always something to do.
    const sparse = this.cols.reduce((s, c) => s + c.length, 0) + this.falling.length < 16;
    if ((this.wait -= dt * (sparse ? 3 : 1)) <= 0) { this.wait = this.pace; this.drop(); }
  }

  /** Adds a tile to the word, or steps back when the finger returns to the previous one. */
  touch(t: Tile) {
    if (this.over) return;
    const i = this.path.indexOf(t);
    if (i >= 0) { if (i === this.path.length - 2) this.path.pop(); return; }
    const last = this.path[this.path.length - 1];
    if (last && !this.near(last, t)) return;
    if (this.path.length < 10) this.path.push(t);
  }
  near(a: Tile, b: Tile) {
    const p = this.where(a), q = this.where(b);
    return !!p && !!q && Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1;
  }
  where(t: Tile): [number, number] | null {
    for (let x = 0; x < COLS; x++) { const y = this.cols[x].indexOf(t); if (y >= 0) return [x, y]; }
    return null;
  }

  submit() {
    const word = this.word, tiles = this.path;
    if (tiles.length < 2) { this.path = []; return; }
    if (!this.valid) { this.path = []; this.emit({ type: "wrong", word, tiles }); return; }
    const base = wordValue(word), before = this.level;
    this.combo = this.comboLeft > 0 ? Math.min(5, this.combo + 1) : 1;
    this.comboLeft = COMBO_TIME;
    const points = Math.round(base * 10 * (1 + (this.combo - 1) * 0.5));
    const coins = Math.max(2, Math.round(base / 2));
    this.score += points; this.coins += coins; this.words++;
    if (points > this.bestPoints) { this.bestPoints = points; this.bestWord = word; }
    this.emit({ type: "word", word, points, coins, combo: this.combo, cells: this.remove(tiles) });
    if (this.level > before) this.emit({ type: "level", level: this.level });
  }

  can(p: Power) { return !this.over && this.coins >= PRICE[p] && !(p === "freeze" && this.frozen > 0); }
  freeze() {
    if (!this.can("freeze")) return;
    this.coins -= PRICE.freeze; this.frozen = FREEZE_TIME; this.emit({ type: "freeze" });
  }
  bomb(t: Tile) {
    const p = this.where(t);
    if (!p || !this.can("bomb")) return;
    this.coins -= PRICE.bomb;
    const hit = this.cols.flatMap((c, x) => c.filter((_, y) => Math.abs(x - p[0]) <= 1 && Math.abs(y - p[1]) <= 1));
    this.emit({ type: "blast", cells: this.remove(hit), col: p[0], row: p[1] });
  }
  swap(t: Tile, ch: string) {
    if (!this.where(t) || t.ch === ch || !this.can("swap")) return;
    this.coins -= PRICE.swap; t.ch = ch; this.path = [];
  }

  private remove(tiles: Tile[]): Cell[] {
    const cells = tiles.map(t => { const [col, row] = this.where(t)!; return { col, row, ch: t.ch }; });
    const gone = new Set(tiles);
    this.cols = this.cols.map(c => c.filter(t => !gone.has(t)));
    this.path = [];
    return cells;
  }
  private make(ch: string, y: number): Tile { return { id: this.ids++, ch, y, v: 0 }; }

  /** Keeps vowels at a level where words are easy to form. */
  private balanced(): string {
    const all = [...this.letters().flat(), ...this.falling.map(f => f.tile.ch)];
    const share = all.length ? all.filter(c => VOWELS.includes(c)).length / all.length : 0.4;
    return randomLetter(this.rnd, all.length > 5 ? (share < 0.35 ? "vowel" : share > 0.45 ? "consonant" : undefined) : undefined);
  }

  private drop() {
    // Lower columns are likelier, and a column never gets two tiles at once.
    const open = this.cols.map((c, x) => this.falling.some(f => f.col === x) ? 0 : (ROWS - c.length) ** 1.6);
    let r = this.rnd() * open.reduce((a, b) => a + b, 0), col = open.findIndex(w => w > 0);
    if (col < 0) return;
    for (let x = 0; x < COLS; x++) if (open[x] && (r -= open[x]) <= 0) { col = x; break; }
    let ch = this.balanced();
    const board = this.letters();
    if (board.flat().length > 8 && !this.dict.find(board)) [col, ch] = this.rescue(board, open) ?? [col, ch];
    this.falling.push({ tile: this.make(ch, ROWS + 0.3), col });
  }

  /** The board holds no well-known word: look for one letter that creates one. */
  private rescue(board: string[][], open: number[]): [number, string] | null {
    const cols = board.map((_, x) => x).filter(x => open[x] > 0).sort((a, b) => board[a].length - board[b].length);
    for (const x of cols) {
      const start = Math.floor(this.rnd() * LETTERS.length);
      for (let i = 0; i < LETTERS.length; i++) {
        const ch = LETTERS[(start + i) % LETTERS.length];
        const test = board.map((c, j) => j === x ? [...c, ch] : c);
        if (this.dict.find(test)) return [x, ch];
      }
    }
    return null;
  }
}
