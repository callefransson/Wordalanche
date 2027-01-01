import { Dictionary, randomLetter, wordScore, wordValue } from "./words.js";
import { stage } from "./stages.js";

export const COLS = 7, ROWS = 9;
export const PRICE = { bomb: 30, freeze: 40, swap: 25, hint: 15, shuffle: 20, plow: 45 } as const;
export type Power = keyof typeof PRICE;
/** Tools and bonuses unlocked by achievements. None of them changes what a word is worth. */
export interface Perks { tools: Power[]; coins: number; bonus: number; freeze: number; discount: number; blast: number; free: number }
export const NO_PERKS: Perks = { tools: ["bomb", "freeze", "swap"], coins: 0, bonus: 0, freeze: 0, discount: 0, blast: 0, free: 0 };
/** y counts rows from the floor, so a settled tile's y equals its index in the column. */
export interface Tile { id: number; ch: string; y: number; v: number }
export interface Falling { tile: Tile; col: number }
export type GameEvent =
  | { type: "word"; word: string; points: number; coins: number; combo: number; cells: Cell[] }
  | { type: "wrong"; word: string; tiles: Tile[] }
  | { type: "blast"; cells: Cell[]; col: number; row: number }
  | { type: "plow"; cells: Cell[] } | { type: "shuffle" } | { type: "hint"; tiles: Tile[] } | { type: "land" } | { type: "freeze"; seconds: number } | { type: "stage"; stage: number; bonus: number } | { type: "over" };
export type Uses = Partial<Record<Power, number>>;
export interface Cell { col: number; row: number; ch: string }
export interface Saved {
  cols: string[][]; score: number; coins: number; words: number; best: string; bestPts: number;
  stage?: number; found?: number; time?: number; tools?: number; log?: [string, number, number][]; frozen?: number;
  falling?: { ch: string; col: number; y: number }[];
  uses?: Uses; cooling?: Uses; hinted?: [number, number][];
}

/** Seconds before the same tool can be used again, and how much dearer each use makes it until the next stage. */
export const COOLDOWN = 10, PRICE_STEP = 0.5;
const COMBO_TIME = 7, FREEZE_TIME = 10, STAGE_BONUS = 15;

/** All rules live here, with no drawing, so the game can be tested without a screen. */
export class Game {
  cols: Tile[][] = Array.from({ length: COLS }, () => []);
  falling: Falling[] = [];
  path: Tile[] = [];
  score = 0; coins = 0; words = 0; combo = 0; comboLeft = 0; frozen = 0;
  bestWord = ""; bestPoints = 0; over = false;
  /** Current stage, and words found in it. */
  stage = 1; found = 0;
  /** Seconds played, tools used, and every scoring word with its combo and time (for the leaderboard). */
  time = 0; tools = 0; log: [string, number, number][] | null = [];
  /** Times each tool was used in this stage, and seconds until it can be used again. */
  uses: Uses = {}; cooling: Uses = {};
  /** The letters of the last hint. Words made from them earn no coins, or hints would pay for themselves. */
  private hinted: Tile[] = [];
  private queue: { ch: string; col: number }[] = [];
  private wait = 1.5;
  private ids = 0;

  constructor(public dict: Dictionary, private emit: (e: GameEvent) => void = () => {},
              private rnd: () => number = Math.random, saved?: Saved, public perks: Perks = NO_PERKS) {
    if (saved) {
      saved.cols.forEach((c, x) => c.forEach((ch, y) => this.cols[x].push(this.make(ch, y))));
      this.score = saved.score; this.coins = saved.coins; this.words = saved.words;
      this.bestWord = saved.best; this.bestPoints = saved.bestPts;
      this.stage = saved.stage ?? 1; this.found = saved.found ?? 0; this.frozen = saved.frozen ?? 0;
      this.time = saved.time ?? 0; this.tools = saved.tools ?? 1;
      this.log = saved.log ?? (saved.score ? null : []); // rounds from before the leaderboard have no log
      this.uses = saved.uses ?? {}; this.cooling = saved.cooling ?? {};
      this.hinted = (saved.hinted ?? []).flatMap(([x, y]) => this.cols[x]?.[y] ?? []);
      this.falling = (saved.falling ?? []).map(f => ({ tile: this.make(f.ch, f.y), col: f.col }));
      return;
    }
    this.coins = perks.coins;
    // The first board is six common words lying side by side, three rows of 3 + 4 letters.
    for (let y = 0; y < 3; y++) {
      const a = 3 + (y % 2), row = this.gift(a, a) + this.gift(7 - a, 7 - a);
      [...row].forEach((ch, x) => this.cols[x].push(this.make(ch, y + ROWS + x * 0.4)));
    }
  }

  save(): Saved {
    return { cols: this.letters(), score: this.score, coins: this.coins, words: this.words, best: this.bestWord, bestPts: this.bestPoints, stage: this.stage, found: this.found, frozen: this.frozen, time: this.time, tools: this.tools, log: this.log ?? undefined, uses: this.uses, cooling: this.cooling, hinted: this.hinted.flatMap(t => { const p = this.where(t); return p ? [p] : []; }),
      falling: this.falling.map(f => ({ ch: f.tile.ch, col: f.col, y: f.tile.y })) };
  }
  get rules() { return stage(this.stage); }
  get word() { return this.path.map(t => t.ch).join(""); }
  get valid() { return this.path.length > 1 && this.dict.has(this.word); }
  letters() { return this.cols.map(c => c.map(t => t.ch)); }

  tick(dt: number) {
    if (this.over) return;
    this.time += dt;
    for (const p of Object.keys(this.cooling) as Power[]) if ((this.cooling[p]! -= dt) <= 0) delete this.cooling[p];
    for (const c of this.cols) c.forEach((t, i) => {
      if (t.y > i) { t.v += 45 * dt; t.y = Math.max(i, t.y - t.v * dt); }
      if (t.y <= i) { t.y = i; t.v = 0; }
    });
    if (this.comboLeft > 0 && (this.comboLeft -= dt) <= 0) this.combo = 0;
    if (this.frozen > 0) { this.frozen = Math.max(0, this.frozen - dt); return; }

    const { speed, pace } = this.rules;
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
    if ((this.wait -= dt * (sparse ? 3 : 1)) <= 0) { this.wait = pace; this.drop(); }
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
    if (tiles.length < 3) { // only clears letters: no points, coins, combo or stage progress
      this.emit({ type: "word", word, points: 0, coins: 0, combo: 1, cells: this.remove(tiles) });
      return;
    }
    const base = wordValue(word, this.dict.abc);
    this.combo = this.comboLeft > 0 ? Math.min(5, this.combo + 1) : 1;
    this.comboLeft = COMBO_TIME;
    const points = wordScore(word, this.combo, this.dict.abc);
    this.log?.push([word, this.combo, Math.round(this.time * 10)]);
    const coins = this.fromHint(tiles) ? 0 : Math.max(2, Math.round(base / 2));
    this.score += points; this.coins += coins; this.words++;
    if (points > this.bestPoints) { this.bestPoints = points; this.bestWord = word; }
    this.emit({ type: "word", word, points, coins, combo: this.combo, cells: this.remove(tiles) });
    if (++this.found < this.rules.goal) return;
    this.stage++; this.found = 0; this.queue = []; this.uses = {};
    const bonus = STAGE_BONUS + this.perks.bonus;
    this.coins += bonus; this.wait = 3; // a short breather
    this.emit({ type: "stage", stage: this.stage, bonus });
  }

  /** Each use makes a tool dearer until the next stage. */
  price(p: Power) { return this.tools < this.perks.free ? 0 : Math.round((PRICE[p] - this.perks.discount) * (1 + PRICE_STEP * (this.uses[p] ?? 0))); }
  private pay(p: Power) {
    const cost = this.price(p);
    this.coins -= cost; this.tools++; this.cooling[p] = COOLDOWN;
    if (cost) this.uses[p] = (this.uses[p] ?? 0) + 1;
  }
  /** True when a word is the hinted one, a part of it, or the same with more letters. */
  private fromHint(tiles: Tile[]) {
    return this.hinted.length > 0 && (tiles.every(t => this.hinted.includes(t)) || this.hinted.every(t => tiles.includes(t)));
  }
  can(p: Power) { return !this.over && this.perks.tools.includes(p) && this.coins >= this.price(p) && !this.cooling[p] && !(p === "freeze" && this.frozen > 0); }
  freeze() {
    if (!this.can("freeze")) return;
    this.pay("freeze"); this.frozen = FREEZE_TIME + this.perks.freeze; this.emit({ type: "freeze", seconds: this.frozen });
  }
  /** Rows left above the tallest pile. */
  get room() { return ROWS - Math.max(...this.cols.map(c => c.length)); }
  /** Points out a word that is easy to follow, in the order to drag it. Costs nothing if there is none. */
  hint(): boolean {
    if (!this.can("hint")) return false;
    const tall = this.room <= 2 ? this.cols.findIndex(c => c.length === ROWS - this.room) : -1;
    const word = this.dict.suggest(this.letters(), tall);
    if (!word) return false;
    this.pay("hint"); this.hinted = word.map(([x, y]) => this.cols[x][y]); this.emit({ type: "hint", tiles: this.hinted });
    return true;
  }
  /** The tool that helps most when a pile is close to the top, among those the player can afford. */
  advice(): Power | null {
    if (this.over || this.frozen > 0 || this.room > 2) return null;
    const tall = this.cols.map((c, x) => c.length >= ROWS - 3 ? x : -1).filter(x => x >= 0);
    const near = tall[tall.length - 1] - tall[0] < 3; // one bomb reaches them all
    return (near ? ["bomb", "plow", "freeze", "hint"] as const : ["plow", "bomb", "freeze", "hint"] as const).find(p => this.can(p)) ?? null;
  }
  /** Deals the same letters again in new places, with at least one word to find. */
  shuffle() {
    if (!this.can("shuffle")) return;
    this.pay("shuffle"); this.hinted = []; this.path = []; this.queue = [];
    const tiles = this.cols.flat();
    for (let tries = 0; tries < 20; tries++) {
      for (let i = tiles.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [tiles[i].ch, tiles[j].ch] = [tiles[j].ch, tiles[i].ch]; }
      if (this.dict.find(this.letters())) break;
    }
    this.emit({ type: "shuffle" });
  }
  /** Clears the two lowest rows. */
  plow() {
    const hit = this.cols.flatMap(c => c.slice(0, 2));
    if (!this.can("plow") || !hit.length) return;
    this.pay("plow"); this.emit({ type: "plow", cells: this.remove(hit) });
  }
  /** The squares a bomb clears when aimed here. Near an edge it moves inwards, so it is always full size. */
  blastArea(col: number, row: number) {
    const size = 1 + this.perks.blast, fit = (v: number, n: number) => Math.max(size, Math.min(n - 1 - size, v));
    return { col: fit(col, COLS) - size, row: fit(row, ROWS) - size, side: size * 2 + 1 };
  }
  inBlast(col: number, row: number): Tile[] {
    const a = this.blastArea(col, row);
    return this.cols.slice(a.col, a.col + a.side).flatMap(c => c.slice(a.row, a.row + a.side));
  }
  /** Any square can be aimed at, also an empty one between two piles. Costs nothing if it would hit nothing. */
  bomb(col: number, row: number): boolean {
    const hit = this.inBlast(col, row);
    if (!hit.length || !this.can("bomb")) return false;
    this.pay("bomb");
    this.emit({ type: "blast", cells: this.remove(hit), col, row });
    return true;
  }
  swap(t: Tile, ch: string) {
    if (!this.where(t) || t.ch === ch || !this.can("swap")) return;
    this.pay("swap"); t.ch = ch; this.path = [];
  }

  private remove(tiles: Tile[]): Cell[] {
    const cells = tiles.map(t => { const [col, row] = this.where(t)!; return { col, row, ch: t.ch }; });
    const gone = new Set(tiles);
    this.cols = this.cols.map(c => c.filter(t => !gone.has(t)));
    if (this.hinted.some(t => gone.has(t))) this.hinted = [];
    this.path = [];
    return cells;
  }
  private make(ch: string, y: number): Tile { return { id: this.ids++, ch, y, v: 0 }; }

  /** Keeps vowels at a level where words are easy to form. */
  private balanced(): string {
    const all = [...this.letters().flat(), ...this.falling.map(f => f.tile.ch)];
    const share = all.length ? all.filter(c => this.dict.abc.vowels.includes(c)).length / all.length : 0.4;
    return randomLetter(this.dict.abc, this.rnd, all.length > 5 ? (share < 0.35 ? "vowel" : share > 0.45 ? "consonant" : undefined) : undefined, this.rules.spice);
  }

  private gift(from: number, to: number) { return this.dict.pick(this.rnd, from, to, this.rules.known); }

  /** Plans drops that land side by side and spell a word, where the pile is low and even enough. */
  private plan() {
    const r = this.rules, word = this.gift(...r.gifts), h = this.cols.map(c => c.length);
    let best = -1, low = ROWS - 3;
    for (let x = 0; x + word.length <= COLS; x++) {
      const part = h.slice(x, x + word.length), top = Math.max(...part) + this.rnd() * 0.5;
      if (top < low && part.every((v, i) => !i || Math.abs(v - part[i - 1]) <= 1)) { best = x; low = top; }
    }
    if (best >= 0) this.queue = [...word].map((ch, i) => ({ ch, col: best + i }));
  }

  private drop() {
    // Lower columns are likelier, and a column never gets two tiles at once.
    const open = this.cols.map((c, x) => this.falling.some(f => f.col === x) ? 0 : (ROWS - c.length) ** 1.6);
    let r = this.rnd() * open.reduce((a, b) => a + b, 0), col = open.findIndex(w => w > 0);
    if (col < 0) return;
    for (let x = 0; x < COLS; x++) if (open[x] && (r -= open[x]) <= 0) { col = x; break; }
    let ch = this.balanced();
    if (!this.queue.length && this.rnd() < this.rules.gift / 2) this.plan();
    const next = this.queue.shift();
    if (next && open[next.col] > 0 && this.cols[next.col].length < ROWS - 2) ({ ch, col } = next);
    const board = this.letters();
    if (board.flat().length > 8 && !this.dict.find(board)) [col, ch] = this.rescue(board, open) ?? [col, ch];
    this.falling.push({ tile: this.make(ch, ROWS + 0.3), col });
  }

  /** The board holds no well-known word: look for one letter that creates one. */
  private rescue(board: string[][], open: number[]): [number, string] | null {
    const letters = this.dict.abc.letters;
    const cols = board.map((_, x) => x).filter(x => open[x] > 0).sort((a, b) => board[a].length - board[b].length);
    for (const x of cols) {
      const start = Math.floor(this.rnd() * letters.length);
      for (let i = 0; i < letters.length; i++) {
        const ch = letters[(start + i) % letters.length];
        const test = board.map((c, j) => j === x ? [...c, ch] : c);
        if (this.dict.find(test)) return [x, ch];
      }
    }
    return null;
  }
}
