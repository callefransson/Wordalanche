import { COLS, Cell, Game, ROWS, Tile } from "./game.js";
import { Scene, stage } from "./stages.js";
import { ALPHABETS } from "./alphabet.js";

interface Bit { x: number; y: number; vx: number; vy: number; life: number; size: number; color: string; spin: number }
interface Note { x: number; y: number; text: string; life: number; size: number }
const INK = "#2a1a12";
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** Tile colour tells you how valuable the letter is: birch, yellow, red. */
function paint(v: number): [face: string, side: string, ink: string] {
  return v >= 7 ? ["#d6452f", "#8e2517", "#fff6e6"] : v >= 3 ? ["#f3b93a", "#b57a12", INK] : ["#f6e8cd", "#c3a577", INK];
}

/** The winter view through the window, in the colours of the stage. */
export function scenery(g: CanvasRenderingContext2D, w: number, h: number, c: Scene) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, c.sky[0]); sky.addColorStop(1, c.sky[1]);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = "#dfeaf0";
  for (let i = 0; i < 34; i++) {
    g.globalAlpha = 0.15 + (i % 5) * 0.08;
    g.beginPath(); g.arc((i * 97.3) % w, (i * 61.7) % (h * 0.6), 0.8 + (i % 3) * 0.5, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = c.orb; g.beginPath(); g.arc(w * 0.78, h * 0.16, w * 0.085, 0, 7); g.fill();
  const hill = (y: number, amp: number, f: number, color: string) => {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x < w + 6; x += 6) g.lineTo(x, h * y + Math.sin(x / w * f + f) * h * amp);
    g.lineTo(w, h); g.fill();
  };
  hill(0.6, 0.05, 5, c.far); hill(0.72, 0.035, 7, c.near);
  g.fillStyle = c.trees;
  for (let i = 0; i < 16; i++) {
    const x = i / 15 * w, s = h * (0.09 + (i * 7 % 5) * 0.018), y = h * 0.86;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x, y - s + k * s * 0.25); g.lineTo(x - s * (0.14 + k * 0.08), y - s * 0.55 + k * s * 0.28); g.lineTo(x + s * (0.14 + k * 0.08), y - s * 0.55 + k * s * 0.28); g.fill(); }
  }
  hill(0.86, 0.012, 9, c.ground);
}

export class Painter {
  private g: CanvasRenderingContext2D;
  /** The letters in play, for their values. */
  abc = ALPHABETS.sv;
  private bits: Bit[] = [];
  private notes: Note[] = [];
  private wrong = new Map<Tile, number>();
  private hinted: Tile[] = [];
  private hintWord = "";
  private hintTime = 0;
  /** Where the bomb is aimed while the finger is down. */
  aim: { col: number; row: number } | null = null;
  private shake = 0;
  private time = 0;
  private back = document.createElement("canvas");
  private old = document.createElement("canvas");
  private fade = 0;
  private scene: Scene = stage(1).scene;
  private title: { big: string; lines: string[]; life: number } | null = null;
  size = 40;

  constructor(private el: HTMLCanvasElement) { this.g = el.getContext("2d")!; }

  resize(boxW: number, boxH: number) {
    const dpr = Math.min(3, devicePixelRatio || 1);
    this.size = Math.max(20, Math.floor(Math.min(boxW / COLS, boxH / ROWS)));
    const w = this.size * COLS, h = this.size * ROWS;
    for (const c of [this.el, this.back, this.old]) { c.width = w * dpr; c.height = h * dpr; c.getContext("2d")!.setTransform(dpr, 0, 0, dpr, 0, 0); }
    this.el.style.width = w + "px"; this.el.style.height = h + "px";
    this.fade = 0;
    this.view(w, h);
  }

  /** Changes the view outside the window, fading from the last one. */
  setScene(s: Scene) {
    if (s === this.scene) return;
    this.scene = s; this.fade = 1;
    [this.old, this.back] = [this.back, this.old];
    this.view(this.size * COLS, this.size * ROWS);
  }
  announce(big: string, lines: string[]) { this.title = { big, lines, life: 2.6 }; }

  private view(w: number, h: number) {
    const g = this.back.getContext("2d")!;
    scenery(g, w, h, this.scene);
    g.strokeStyle = "rgba(255,255,255,.05)"; g.lineWidth = 1;
    for (let x = 1; x < COLS; x++) { g.beginPath(); g.moveTo(x * this.size, 0); g.lineTo(x * this.size, h); g.stroke(); }
  }

  /** Tile under a point of the canvas, with some room at the corners so diagonals are easy to draw. */
  pick(game: Game, px: number, py: number, loose: boolean): Tile | null {
    const s = this.size, col = Math.floor(px / s);
    const t = game.cols[col]?.find(t => py >= (ROWS - 1 - t.y) * s && py < (ROWS - t.y) * s);
    if (!t) return null;
    if (loose && Math.hypot(px - (col + 0.5) * s, py - (ROWS - 0.5 - t.y) * s) > s * 0.43) return null;
    return t;
  }

  private center(col: number, row: number): [number, number] { return [(col + 0.5) * this.size, (ROWS - 0.5 - row) * this.size]; }

  burst(cells: Cell[], power = 1) {
    if (calm.matches) return;
    for (const c of cells) {
      const [x, y] = this.center(c.col, c.row), [face, side] = paint(this.abc.value[c.ch]);
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * 6.3, v = (60 + Math.random() * 190) * power;
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, life: 0.5 + Math.random() * 0.35, size: this.size * (0.08 + Math.random() * 0.13), color: i % 3 ? face : side, spin: Math.random() * 6 });
      }
    }
    if (power > 1) this.shake = 0.35;
  }
  note(cells: Cell[], text: string, big: boolean) {
    const at = cells.map(c => this.center(c.col, c.row));
    const w = this.size * COLS, size = this.size * (big ? 0.72 : 0.5), half = text.length * size * 0.3;
    this.notes.push({ x: Math.min(w - half, Math.max(half, at.reduce((s, p) => s + p[0], 0) / at.length)), y: Math.max(size * 2, at.reduce((s, p) => s + p[1], 0) / at.length), text, life: 1.3, size });
  }
  /** Square under a point of the canvas, or null outside it. */
  square(px: number, py: number): { col: number; row: number } | null {
    const col = Math.floor(px / this.size), row = ROWS - 1 - Math.floor(py / this.size);
    return col >= 0 && col < COLS && row >= 0 && row < ROWS ? { col, row } : null;
  }
  /** Shows a word with arrows until it is found, can no longer be made, or 15 seconds have passed. */
  hint(tiles: Tile[]) { this.hinted = tiles; this.hintWord = tiles.map(t => t.ch).join(""); this.hintTime = 0; }
  private hintHolds(game: Game) {
    return this.hinted.length > 0 && this.hintTime < 15 && this.hinted.every((t, i) => game.where(t) && (!i || game.near(this.hinted[i - 1], t))) && this.hinted.map(t => t.ch).join("") === this.hintWord;
  }
  reject(tiles: Tile[]) { for (const t of tiles) this.wrong.set(t, 0.35); }

  frame(game: Game, dt: number, aiming: boolean) {
    const g = this.g, s = this.size, w = s * COLS, h = s * ROWS;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt);
    g.save();
    g.drawImage(this.back, 0, 0, w, h);
    if (this.fade > 0) { g.globalAlpha = this.fade; g.drawImage(this.old, 0, 0, w, h); g.globalAlpha = 1; this.fade = Math.max(0, this.fade - dt / 1.2); }
    if (this.shake > 0) g.translate(Math.sin(this.time * 90) * this.shake * 14, Math.cos(this.time * 70) * this.shake * 10);

    game.cols.forEach((c, x) => {
      if (c.length < ROWS - 2) return;
      g.fillStyle = `rgba(214,69,47,${0.22 + (calm.matches ? 0 : Math.sin(this.time * 6) * 0.1)})`;
      g.fillRect(x * s, 0, s, h);
    });
    this.hintTime += dt;
    if (!this.hintHolds(game)) this.hinted = [];
    const glow = new Set(this.hinted), doomed = new Set(this.aim ? game.inBlast(this.aim.col, this.aim.row) : []);
    for (const f of game.falling) this.tile(f.tile, f.col, 0, game.frozen > 0);
    const chosen = new Set(game.path), ok = game.valid;
    game.cols.forEach((c, x) => c.forEach(t => this.tile(t, x, chosen.has(t) ? (ok ? 2 : 1) : 0, false, doomed.has(t) ? "blast" : glow.has(t) ? "hint" : aiming && !this.aim ? "aim" : "")));
    if (this.hinted.length && !game.path.length) this.arrows(game);
    if (this.aim) this.target(game, this.aim);

    if (game.path.length > 1) {
      g.strokeStyle = ok ? "rgba(20,120,84,.6)" : "rgba(23,50,74,.4)"; g.lineWidth = s * 0.13; g.lineCap = g.lineJoin = "round";
      g.beginPath();
      for (const t of game.path) { const p = game.where(t); if (p) g.lineTo((p[0] + 0.5) * s, (ROWS - 0.5 - t.y) * s); }
      g.stroke();
    }
    for (const [t, l] of this.wrong) l - dt > 0 ? this.wrong.set(t, l - dt) : this.wrong.delete(t);

    if (game.frozen > 0) {
      g.fillStyle = "rgba(190,228,245,.2)"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#e9f8ff"; g.fillRect(0, 0, w * game.frozen / (10 + game.perks.freeze), s * 0.12);
    }
    this.bits = this.bits.filter(b => (b.life -= dt) > 0);
    for (const b of this.bits) {
      b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.spin += dt * 8;
      g.save(); g.globalAlpha = Math.min(1, b.life * 3); g.translate(b.x, b.y); g.rotate(b.spin);
      g.fillStyle = b.color; g.fillRect(-b.size / 2, -b.size / 2, b.size, b.size); g.restore();
    }
    this.notes = this.notes.filter(n => (n.life -= dt) > 0);
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const n of this.notes) {
      g.globalAlpha = Math.min(1, n.life * 2);
      g.font = `800 ${n.size}px "Baloo 2", system-ui, sans-serif`;
      const y = n.y - (1.3 - n.life) * s * 0.8;
      g.lineWidth = n.size * 0.22; g.strokeStyle = "#17324a"; g.strokeText(n.text, n.x, y);
      g.fillStyle = "#fff6e6"; g.fillText(n.text, n.x, y);
    }
    if (this.title && (this.title.life -= dt) <= 0) this.title = null;
    if (this.title) {
      const t = this.title;
      g.globalAlpha = Math.min(1, t.life * 2, (2.6 - t.life) * 5);
      const text = (s: string, y: number, size: number) => {
        g.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`;
        g.lineWidth = size * 0.2; g.strokeStyle = "#17202a"; g.strokeText(s, w / 2, y);
        g.fillStyle = "#fff6e6"; g.fillText(s, w / 2, y);
      };
      text(t.big, h * 0.2, s * 1.05);
      t.lines.forEach((l, i) => text(l, h * 0.2 + s * (0.95 + i * 0.6), s * (i ? 0.4 : 0.56)));
    }
    g.restore();
  }

  /** Arrows from letter to letter, a ring where to start, and a dot that shows the movement. */
  private arrows(game: Game) {
    const g = this.g, s = this.size, at = this.hinted.map(t => [(game.where(t)![0] + 0.5) * s, (ROWS - 0.5 - t.y) * s]);
    g.lineCap = g.lineJoin = "round";
    for (let i = 1; i < at.length; i++) {
      const [a, b] = [at[i - 1], at[i]], turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      g.save(); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.rotate(turn);
      const arrow = () => { g.beginPath(); g.moveTo(-s * 0.17, 0); g.lineTo(s * 0.15, 0); g.moveTo(s * 0.02, -s * 0.13); g.lineTo(s * 0.15, 0); g.lineTo(s * 0.02, s * 0.13); g.stroke(); };
      g.strokeStyle = "#fff6e6"; g.lineWidth = s * 0.17; arrow();
      g.strokeStyle = "#1f7a4c"; g.lineWidth = s * 0.085; arrow();
      g.restore();
    }
    const pulse = calm.matches ? 0 : Math.sin(this.time * 7) * s * 0.03;
    g.strokeStyle = "#fff6e6"; g.lineWidth = s * 0.13; g.beginPath(); g.arc(at[0][0], at[0][1], s * 0.42 + pulse, 0, 7); g.stroke();
    g.strokeStyle = "#1f7a4c"; g.lineWidth = s * 0.07; g.stroke();
    if (calm.matches) return;
    const p = Math.min(at.length - 1, (this.hintTime * 2.6) % (at.length + 0.8)), i = Math.min(at.length - 2, Math.floor(p)), f = p - i;
    g.fillStyle = "rgba(31,122,76,.5)"; g.strokeStyle = "#fff6e6"; g.lineWidth = s * 0.05;
    g.beginPath(); g.arc(at[i][0] + (at[i + 1][0] - at[i][0]) * f, at[i][1] + (at[i + 1][1] - at[i][1]) * f, s * 0.2, 0, 7); g.fill(); g.stroke();
  }

  /** The border around everything the bomb will clear. */
  private target(game: Game, aim: { col: number; row: number }) {
    const g = this.g, s = this.size, a = game.blastArea(aim.col, aim.row), x = a.col * s, y = (ROWS - a.row - a.side) * s, w = a.side * s;
    g.save();
    g.fillStyle = "rgba(214,69,47,.2)"; g.fillRect(x, y, w, w);
    g.lineWidth = s * 0.13; g.strokeStyle = "#fff6e6"; g.beginPath(); g.roundRect(x + s * 0.06, y + s * 0.06, w - s * 0.12, w - s * 0.12, s * 0.2); g.stroke();
    g.lineWidth = s * 0.075; g.strokeStyle = "#d6452f"; g.setLineDash([s * 0.28, s * 0.2]); g.lineDashOffset = calm.matches ? 0 : -this.time * s * 0.7; g.stroke();
    g.restore();
  }

  private tile(t: Tile, col: number, mark: 0 | 1 | 2, icy: boolean, aim: "" | "aim" | "hint" | "blast" = "") {
    const g = this.g, s = this.size, bad = this.wrong.get(t);
    let x = col * s, y = (ROWS - 1 - t.y) * s;
    if (bad && !calm.matches) x += Math.sin(bad * 60) * s * 0.06;
    let [face, side, ink] = paint(this.abc.value[t.ch]);
    if (icy) [face, side, ink] = ["#d5eef9", "#86b5c9", "#17324a"];
    if (mark === 1) [face, side, ink] = ["#ffffff", "#9fb9c6", "#17324a"];
    if (mark === 2) [face, side, ink] = ["#8fdcae", "#2f8a5b", "#0d3a26"];
    if (aim === "blast") [face, side, ink] = ["#f2a191", "#a33a28", INK];
    if (bad) [face, side, ink] = ["#f2a191", "#a33a28", INK];
    const m = s * 0.045, d = s * 0.09, r = s * 0.17, sink = mark ? d * 0.6 : 0;
    g.fillStyle = side; this.round(x + m, y + m + sink, s - 2 * m, s - 2 * m - sink, r);
    g.fillStyle = face; this.round(x + m, y + m + sink, s - 2 * m, s - 2 * m - d, r);
    g.fillStyle = "rgba(255,255,255,.35)"; this.round(x + m + r * 0.7, y + m * 1.8 + sink, s - 2 * m - r * 1.4, s * 0.045, s * 0.02);
    if (aim === "aim" || aim === "hint") { g.strokeStyle = aim === "hint" ? "#2f8a5b" : "#fff6e6"; g.lineWidth = aim === "hint" ? s * 0.07 : 2; g.beginPath(); g.roundRect(x + m, y + m, s - 2 * m, s - 2 * m, r); g.stroke(); }
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.font = `700 ${s * 0.56}px "Baloo 2", system-ui, sans-serif`;
    g.fillText(t.ch.toUpperCase(), x + s * 0.47, y + s * 0.67 + sink);
    g.font = `700 ${s * 0.21}px "Baloo 2", system-ui, sans-serif`;
    g.fillText(String(this.abc.value[t.ch]), x + s * 0.81, y + s * 0.82 + sink * 0.6);
  }
  private round(x: number, y: number, w: number, h: number, r: number) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
}
