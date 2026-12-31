import { COLS, Game, GameEvent, PRICE, Power, ROWS, Saved, Tile } from "./game.js";
import { Painter, scenery } from "./draw.js";
import { stage } from "./stages.js";
import { sound, tone, wake } from "./sound.js";
import { Dictionary, LETTERS, wordValue } from "./words.js";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const sv = (n: number) => n.toLocaleString("sv-SE");

const canvas = $<HTMLCanvasElement>("board"), painter = new Painter(canvas);
let dict: Dictionary | null = null, game: Game | null = null, paused = true;
let armed: "bomb" | "swap" | null = null, swapping: Tile | null = null;
// The "ordras." keys are from the working name; kept so saved records survive.
/** The round in progress, saved so it survives closing the game. */
function loadRound(): Saved | null {
  try {
    const s = JSON.parse(read("ordras.round") ?? "null") as Saved | null;
    return s && Array.isArray(s.cols) && s.cols.length === COLS && s.cols.every(c => Array.isArray(c) && c.length < ROWS) ? s : null;
  } catch { return null; }
}
function saveRound() { if (game && !game.over) store("ordras.round", JSON.stringify(game.save())); }
function dropRound() { try { localStorage.removeItem("ordras.round"); } catch { /* private mode */ } }
interface Stats { games: number; stage: number; word: string; points: number }
const stats: Stats = { games: 0, stage: 0, word: "", points: 0 };
try { Object.assign(stats, JSON.parse(read("ordras.stats") ?? "{}")); } catch { /* start fresh */ }

let record = Number(read("ordras.best")) || 0, message = "", messageLeft = 0;

function show(id: string | null) {
  for (const p of ["howto", "about", "records", "confirm", "pause", "over", "letters"]) $(p).hidden = p !== id;
  $("cover").hidden = id === null;
  $("menu").hidden = game !== null;
  paused = id !== null || !game;
}
function say(text: string, time = 1.6) { message = text; messageLeft = time; }
function arm(p: typeof armed) { armed = p; if (game) game.path = []; }

function onEvent(e: GameEvent) {
  if (e.type === "word") {
    painter.burst(e.cells);
    if (e.points) painter.note(e.cells, "+" + sv(e.points), e.points >= 300);
    say(!e.points ? `${e.word.toUpperCase()} rensar, men ger inga poäng` : `${e.word.toUpperCase()} +${sv(e.points)}${e.combo > 1 ? `, kombo ${e.combo}` : ""}`);
    for (let i = 0; i < Math.min(6, e.word.length); i++) tone(392 * 2 ** ([0, 4, 7, 12, 16, 19][i] / 12) * (1 + (e.combo - 1) * 0.06), 0.16, "triangle", 0.12, i * 0.055);
    navigator.vibrate?.(20);
  } else if (e.type === "wrong") {
    painter.reject(e.tiles);
    say(e.short ? `Minst ${["", "", "två", "tre", "fyra"][game!.rules.min]} bokstäver` : `${e.word.toUpperCase()} finns inte i ordlistan`);
    tone(170, 0.16, "square", 0.05, 0, 0.7);
  } else if (e.type === "blast") { painter.burst(e.cells, 2); tone(130, 0.45, "sawtooth", 0.16, 0, 0.25); navigator.vibrate?.(60); }
  else if (e.type === "land") tone(120, 0.06, "sine", 0.09, 0, 0.6);
  else if (e.type === "freeze") { tone(1400, 0.4, "sine", 0.07, 0, 1.5); say("Fryst i 10 sekunder"); }
  else if (e.type === "stage") {
    enter(e.stage, `+${e.bonus} mynt`);
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, "triangle", 0.12, 0.3 + i * 0.1));
  }
  else if (e.type === "over") finish();
}

/** Shows a stage: its view, wall colour and title. */
function enter(n: number, extra = "") {
  const s = stage(n), root = document.documentElement.style;
  painter.setScene(s.scene);
  root.setProperty("--wall", s.scene.wall[0]); root.setProperty("--gap", s.scene.wall[1]);
  const stricter = n > 1 && s.min > stage(n - 1).min;
  painter.announce(`Etapp ${n}`, [s.scene.name, ...(stricter ? [`Nu minst ${s.min} bokstäver`] : []), ...(extra ? [extra] : [])]);
}

/** Counts a finished or abandoned round towards the records. Returns true on a new best score. */
function bank(s: Saved) {
  const isRecord = s.score > record;
  if (isRecord) { record = s.score; store("ordras.best", String(record)); }
  if (s.words > 0) stats.games++;
  stats.stage = Math.max(stats.stage, s.stage ?? 1);
  if (s.bestPts > stats.points) { stats.points = s.bestPts; stats.word = s.best; }
  store("ordras.stats", JSON.stringify(stats));
  return isRecord;
}

/** The main menu. Any round in progress is saved first. */
function menu() {
  saveRound();
  game = null; arm(null);
  const s = loadRound();
  $("continue").hidden = !s;
  $("play").className = s ? "second" : "first";
  if (s) $("saved").textContent = `Etapp ${s.stage ?? 1}, ${sv(s.score)} poäng`;
  show(null);
  backdrop();
}
function backdrop() {
  const c = $<HTMLCanvasElement>("sky"), w = innerWidth, h = innerHeight, dpr = Math.min(3, devicePixelRatio || 1);
  c.width = w * dpr; c.height = h * dpr;
  const g = c.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  scenery(g, w, h, stage(loadRound()?.stage ?? 1).scene);
}
addEventListener("resize", () => { if (!game) backdrop(); });

function finish() {
  const g = game!, isRecord = bank(g.save());
  dropRound();
  $("overTitle").textContent = isRecord ? "Nytt rekord!" : "Raset nådde toppen";
  $("overScore").textContent = sv(g.score);
  $("overInfo").textContent = g.words ? `Du nådde etapp ${g.stage} och hittade ${g.words} ord. Bästa ordet var ${g.bestWord.toUpperCase()} med ${sv(g.bestPoints)} poäng.` : "Inga ord den här gången.";
  tone(300, 0.7, "triangle", 0.14, 0, 0.3);
  arm(null); show("over");
}
function play(saved?: Saved) { if (!dict) return; game = new Game(dict, onEvent, Math.random, saved); enter(game.stage); arm(null); message = ""; show(null); saveRound(); }

/* Input: drag across letters, or tap them one by one and tap the last one again to send. */
let dragging = false, moved = false, tapSend = false;
const at = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
canvas.addEventListener("pointerdown", e => {
  if (!game || paused || dragging) return;
  e.preventDefault(); wake();
  const t = painter.pick(game, ...at(e), false);
  if (!t) { if (armed) arm(null); game.path = []; return; }
  if (armed === "bomb") { game.bomb(t); arm(null); return; }
  if (armed === "swap") { swapping = t; arm(null); $("lettersTitle").textContent = `Byt ${t.ch.toUpperCase()} mot`; show("letters"); return; }
  canvas.setPointerCapture(e.pointerId);
  dragging = true; moved = false;
  const last = game.path[game.path.length - 1];
  tapSend = last === t;
  if (tapSend) return;
  if (last && (game.path.includes(t) || !game.near(last, t))) game.path = [];
  game.touch(t); tone(440 + game.path.length * 40, 0.05, "sine", 0.06);
});
canvas.addEventListener("pointermove", e => {
  if (!dragging || !game || paused) return;
  const n = game.path.length, list = e.getCoalescedEvents?.() ?? [];
  for (const m of list.length ? list : [e]) {
    const t = painter.pick(game, ...at(m), true);
    if (t && t !== game.path[game.path.length - 1]) game.touch(t);
  }
  if (game.path.length !== n) { moved = true; tone(440 + game.path.length * 40, 0.05, "sine", 0.06); }
});
function release() { if (!dragging) return; dragging = false; if (game && !paused && (moved || tapSend)) game.submit(); }
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", () => { dragging = false; if (game) game.path = []; });
for (const t of ["touchstart", "touchmove"]) canvas.addEventListener(t, e => e.preventDefault(), { passive: false });

for (const p of Object.keys(PRICE) as Power[]) $(p).addEventListener("click", () => {
  if (!game || paused) return;
  if (!game.can(p)) { say(p === "freeze" && game.frozen > 0 ? "Redan fryst" : `Kostar ${PRICE[p]} mynt, du har ${game.coins}`); return; }
  if (p === "freeze") { game.freeze(); return; }
  arm(armed === p ? null : p);
});
$("keys").append(...[...LETTERS].map(l => {
  const b = document.createElement("button"); b.textContent = l.toUpperCase();
  b.addEventListener("click", () => { if (game && swapping) game.swap(swapping, l); swapping = null; show(null); });
  return b;
}));
$("cancel").addEventListener("click", () => { swapping = null; show(null); });
$("continue").addEventListener("click", () => { wake(); play(loadRound() ?? undefined); });
$("play").addEventListener("click", () => {
  wake();
  const s = loadRound();
  if (!s) { play(); return; }
  $("confirmInfo").textContent = `Du har en sparad omgång på etapp ${s.stage ?? 1} med ${sv(s.score)} poäng. Den försvinner om du börjar en ny.`;
  show("confirm");
});
$("fresh").addEventListener("click", () => { const s = loadRound(); if (s) bank(s); play(); });
$("showRecords").addEventListener("click", () => {
  $("recordScore").textContent = sv(record);
  $("recordInfo").replaceChildren(...[["Högsta etapp", stats.stage || "–"], ["Bästa ord", stats.word ? `${stats.word.toUpperCase()}, ${sv(stats.points)} poäng` : "–"], ["Spelade omgångar", sv(stats.games)]]
    .flatMap(([k, v]) => { const a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = String(k); b.textContent = String(v); return [a, b]; }));
  show("records");
});
$("showHowto").addEventListener("click", () => show("howto"));
$("credits").addEventListener("click", () => show("about"));
for (const b of document.querySelectorAll(".back")) b.addEventListener("click", () => show(null));
for (const b of document.querySelectorAll(".home")) b.addEventListener("click", menu);
$("again").addEventListener("click", () => { wake(); play(); });
$("restart").addEventListener("click", () => { if (game) bank(game.save()); play(); });
$("resume").addEventListener("click", () => { wake(); show(null); });
const pause = () => { if (game && !paused) { dragging = false; game.path = []; arm(null); show("pause"); saveRound(); } };
$("stop").addEventListener("click", pause);
addEventListener("pagehide", saveRound);
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
sound.on = read("ordras.sound") !== "off";
const switches = document.querySelectorAll(".sound");
const label = () => { for (const b of switches) b.textContent = sound.on ? "Ljud: på" : "Ljud: av"; };
for (const b of switches) b.addEventListener("click", () => { sound.on = !sound.on; store("ordras.sound", sound.on ? "on" : "off"); label(); });
label();

const set = (id: string, text: string) => { const e = $(id); if (e.textContent !== text) e.textContent = text; };
function hud(dt: number) {
  const g = game;
  if (!g) return;
  set("score", sv(g.score)); set("found", `${g.found}/${g.rules.goal}`); set("best", `Rekord: ${sv(Math.max(record, g.score))}`); set("coins", String(g.coins)); set("stage", String(g.stage));
  messageLeft -= dt;
  const line = $("line"), word = g.word.toUpperCase();
  line.className = word ? (g.valid ? "good" : "typing") : "";
  set("line", word ? (g.valid ? `${word}  ${sv(wordValue(g.word) * 10)}` : word)
    : armed === "bomb" ? "Tryck där bomben ska smälla" : armed === "swap" ? "Tryck på bokstaven du vill byta"
    : messageLeft > 0 ? message : g.combo > 0 && g.comboLeft > 0 ? "Hitta nästa ord snabbt för kombo" : "Dra över bokstäver som bildar ord");
  $("combo").style.width = `${Math.max(0, g.comboLeft / 7 * 100)}%`;
  for (const p of Object.keys(PRICE) as Power[]) {
    const b = $(p); b.classList.toggle("off", !g.can(p)); b.classList.toggle("armed", armed === p);
  }
}
const box = $("window");
const fit = new ResizeObserver(() => painter.resize(box.clientWidth, box.clientHeight));
fit.observe(box);

let before = performance.now(), sinceSave = 0;
function loop(now: number) {
  const dt = Math.min(0.05, (now - before) / 1000); before = now;
  if (game) { if (!paused) { game.tick(dt); if ((sinceSave += dt) > 1) { sinceSave = 0; saveRound(); } } painter.frame(game, dt, armed !== null); hud(dt); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/** A new version of the page reloads it: hand the running game over. */
const hot = (window as any).claude?.hot;
hot?.snapshot?.(() => ({ game: game && !game.over ? game.save() : null }));

async function boot(kept: { game?: Saved | null } | undefined) {
  const button = $<HTMLButtonElement>("play"), go = $<HTMLButtonElement>("continue");
  menu();
  try {
    const get = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return (await r.text()).split("\n"); };
    const [all, common] = await Promise.all([get("words.txt"), get("common.txt")]);
    dict = new Dictionary(all, common);
    button.disabled = go.disabled = false; button.textContent = "Nytt spel";
    if (kept?.game) { play(kept.game); show("pause"); }
  } catch { button.textContent = "Ordlistan kunde inte laddas"; }
}
hot?.ready ? hot.ready(boot) : void boot(hot?.data);
(window as any).wordalanche = { get game() { return game; }, get dict() { return dict; }, painter };
