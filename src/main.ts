import "./move.js"; // first: it may send the player to the new address, or take in saves from the old one
import { COLS, COOLDOWN, Game, GameEvent, PRICE, Power, ROWS, Saved, Tile } from "./game.js";
import { Painter, scenery } from "./draw.js";
import { stage } from "./stages.js";
import { ACHIEVEMENTS, Progress, START, award, perks } from "./achievements.js";
import { DAILY, MAX_FROST, NO_STREAK, Streak, bonus, count, dayOf, reached, refresh, shift } from "./streak.js";
import * as online from "./online.js";
import { MODES, Mode, setMode, sfx, wake } from "./sound.js";
import { Dictionary, wordValue } from "./words.js";
import { ALPHABETS, LANGS, Lang } from "./alphabet.js";
import { sv, Text } from "./text/sv.js";
import { en } from "./text/en.js";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
/** The chosen language. At first: Swedish for anyone who played before there was a choice, otherwise the phone's. */
const TEXTS: Record<Lang, Text> = { sv, en };
let lang: Lang = LANGS.find(l => l === read("ordras.lang")) ?? (read("ordras.progress") || read("ordras.best") || navigator.language.toLowerCase().startsWith("sv") ? "sv" : "en");
let T = TEXTS[lang];

const canvas = $<HTMLCanvasElement>("board"), painter = new Painter(canvas);
let dict: Dictionary | null = null, game: Game | null = null, paused = true;
let armed: "bomb" | "swap" | null = null, swapping: Tile | null = null;
// The "ordras." keys are from the working name; kept so saved records survive.
// Rounds and records are kept per language. Progress, streak and name are shared.
const own = (k: string) => lang === "sv" ? `ordras.${k}` : `ordras.${lang}.${k}`;
/** The round in progress, saved so it survives closing the game. */
function loadRound(): Saved | null {
  try {
    const s = JSON.parse(read(own("round")) ?? "null") as Saved | null;
    return s && Array.isArray(s.cols) && s.cols.length === COLS && s.cols.every(c => Array.isArray(c) && c.length < ROWS) ? s : null;
  } catch { return null; }
}
function saveRound() { if (game && !game.over) store(own("round"), JSON.stringify(game.save())); }
function dropRound() { try { localStorage.removeItem(own("round")); } catch { /* private mode */ } }
interface Stats { games: number; stage: number; word: string; points: number }
const stats: Stats = { games: 0, stage: 0, word: "", points: 0 };
let record = 0;
function loadRecords() {
  Object.assign(stats, { games: 0, stage: 0, word: "", points: 0 });
  try { Object.assign(stats, JSON.parse(read(own("stats")) ?? "{}")); } catch { /* start fresh */ }
  record = Number(read(own("best"))) || 0;
}
loadRecords();

const progress: Progress = structuredClone(START);
try { Object.assign(progress, JSON.parse(read("ordras.progress") ?? "{}")); } catch { /* start fresh */ }
// Records from before the achievements still count.
progress.stage = Math.max(progress.stage, stats.stage);
progress.score = Math.max(progress.score, record);
progress.longest = Math.max(progress.longest, stats.word.length);

const streak: Streak = structuredClone(NO_STREAK);
try { Object.assign(streak, JSON.parse(read("ordras.streak") ?? "{}")); } catch { /* start fresh */ }

let message = "", messageLeft = 0;

function show(id: string | null) {
  for (const p of ["howto", "about", "records", "ranking", "medals", "streakCard", "confirm", "pause", "over", "letters"]) $(p).hidden = p !== id;
  $("cover").hidden = id === null;
  $("menu").hidden = game !== null;
  paused = id !== null || !game;
}
function say(text: string, time = 1.6) { message = text; messageLeft = time; }
function arm(p: typeof armed) { armed = p; painter.aim = null; if (game) game.path = []; }

/** Saves what was achieved and celebrates anything newly unlocked. */
function achieve() {
  const fresh = award(progress);
  store("ordras.progress", JSON.stringify(progress));
  if (!fresh.length) return;
  if (game) game.perks = perks(progress);
  for (const a of fresh) tell(T.award(T.medals[a.id][0]), T.medals[a.id][2], sfx.award);
}
const toasts: [string, string, () => void][] = [];
function tell(title: string, text: string, play: () => void) { if (toasts.push([title, text, play]) === 1) toast(); }
function toast() {
  const t = toasts[0], box = $("toast");
  box.classList.toggle("on", !!t);
  if (!t) return;
  box.querySelector("b")!.textContent = t[0]; box.querySelector("span")!.textContent = t[1];
  t[2]();
  setTimeout(() => { box.classList.remove("on"); setTimeout(() => { toasts.shift(); toast(); }, 350); }, 2800);
}

function onEvent(e: GameEvent) {
  if (e.type === "word") {
    if (e.points) {
      progress.words++;
      progress.longest = Math.max(progress.longest, e.word.length);
      progress.combo = Math.max(progress.combo, e.combo);
      progress.score = Math.max(progress.score, game!.score);
      if (game!.dict.abc.rare.test(e.word)) progress.rare++;
      const today = dayOf(new Date());
      if (count(streak, today)) {
        progress.streak = Math.max(progress.streak, streak.days);
        tell(streak.days === 1 ? T.streak.first : T.streak.reached(streak.days), T.streak.reward(bonus(streak, today), streak.days % 7 === 0), sfx.streak);
      }
      store("ordras.streak", JSON.stringify(streak));
      achieve();
    }
    painter.burst(e.cells);
    if (e.points) painter.note(e.cells, "+" + T.n(e.points), e.points >= 300);
    say(e.points ? T.scored(e.word.toUpperCase(), e.points, e.combo) + (e.coins ? "" : T.noCoins) : T.clears(e.word.toUpperCase()));
    if (e.points) sfx.word(e.word.length, e.combo); else sfx.clear();
    navigator.vibrate?.(20);
  } else if (e.type === "wrong") {
    painter.reject(e.tiles);
    say(T.unknown(e.word.toUpperCase()));
    sfx.wrong();
  } else if (e.type === "blast") { painter.burst(e.cells, 2); sfx.bomb(); navigator.vibrate?.(60); }
  else if (e.type === "land") sfx.land();
  else if (e.type === "freeze") { sfx.freeze(); say(T.frozen(e.seconds)); }
  else if (e.type === "hint") { painter.hint(e.tiles); say(T.hinted(e.tiles.map(t => t.ch).join("").toUpperCase()), 5); sfx.hint(); }
  else if (e.type === "shuffle") { say(T.shuffled); sfx.shuffle(); }
  else if (e.type === "plow") { painter.burst(e.cells, 1.6); sfx.plow(); }
  else if (e.type === "stage") {
    progress.stage = Math.max(progress.stage, e.stage);
    if (!game!.tools) progress.clean = Math.max(progress.clean, e.stage);
    achieve();
    enter(e.stage, T.coins(e.bonus));
    sfx.stage();
  }
  else if (e.type === "over") finish();
}

/** Shows a stage: its view, wall colour and title. */
function enter(n: number, extra = "") {
  const s = stage(n), root = document.documentElement.style;
  painter.setScene(s.scene);
  $("theme").setAttribute("content", s.scene.wall[0]); // the strip around the phone's clock
  root.setProperty("--wall", s.scene.wall[0]); root.setProperty("--gap", s.scene.wall[1]);
  painter.announce(T.stage(n), [T.scenes[(n - 1) % T.scenes.length], ...(extra ? [extra] : [])]);
}

/** Counts a finished or abandoned round towards the records. Returns true on a new best score. */
function bank(s: Saved) {
  const isRecord = s.score > record;
  if (isRecord) { record = s.score; store(own("best"), String(record)); }
  if (s.words > 0) stats.games++;
  stats.stage = Math.max(stats.stage, s.stage ?? 1);
  if (s.bestPts > stats.points) { stats.points = s.bestPts; stats.word = s.best; }
  store(own("stats"), JSON.stringify(stats));
  return isRecord;
}

/** The flame in the menu and the week in its card. */
function showStreak() {
  const today = dayOf(new Date()), before = streak.days, what = refresh(streak, today), lit = reached(streak, today);
  store("ordras.streak", JSON.stringify(streak));
  if (what === "saved") tell(T.streak.saved, T.streak.savedInfo(streak.days), sfx.freeze);
  if (what === "lost" && before > 1) tell(T.streak.lost, T.streak.lostInfo(before, DAILY), sfx.hint);
  const left = Math.min(DAILY, streak.words), b = $("streak");
  b.classList.toggle("lit", lit);
  b.style.setProperty("--w", `${lit ? 100 : left / DAILY * 100}%`);
  $("streakDays").textContent = streak.days ? T.streak.row(streak.days) : T.streak.start;
  $("streakToday").textContent = lit ? T.streak.doneToday : T.streak.today(left, DAILY);
  $("streakBig").textContent = String(streak.days); $("streakUnit").textContent = T.streak.unit(streak.days);
  $("streakInfo").textContent = lit ? T.streak.info(bonus(streak, today)) : T.streak.left(DAILY - left, streak.days > 0);
  $("streakBest").textContent = T.streak.days(streak.best); $("streakFrost").textContent = T.streak.frost(streak.frost, MAX_FROST);
  const monday = shift(today, -((new Date().getDay() + 6) % 7));
  $("week").replaceChildren(...T.streak.week.map((name, i) => {
    const day = shift(monday, i), li = document.createElement("li"), iced = streak.iced.includes(day), done = streak.done.includes(day);
    li.className = done ? "done" : iced ? "iced" : day === today ? "now" : "";
    li.append(icon(iced && !done ? "frost" : "flame"), name[0]);
    li.setAttribute("aria-label", `${name}: ${done ? T.streak.day.done : iced ? T.streak.day.iced : T.streak.day.open}`);
    return li;
  }));
}

/** The main menu. Any round in progress is saved first. */
function menu() {
  saveRound();
  game = null; arm(null);
  const s = loadRound();
  $("continue").hidden = !s;
  $("play").className = s ? "second" : "first";
  if (s) $("saved").textContent = T.saved(s.stage ?? 1, s.score);
  showStreak();
  show(null);
  backdrop();
}
function backdrop() {
  const c = $<HTMLCanvasElement>("sky"), w = innerWidth, h = innerHeight, dpr = Math.min(3, devicePixelRatio || 1);
  c.width = w * dpr; c.height = h * dpr;
  const g = c.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const view = stage(loadRound()?.stage ?? 1).scene;
  scenery(g, w, h, view); $("theme").setAttribute("content", view.sky[0]);
}
addEventListener("resize", () => { if (!game) backdrop(); });

function finish() {
  const g = game!, isRecord = bank(g.save());
  dropRound();
  $("overTitle").textContent = isRecord ? T.newRecord : T.over;
  $("overScore").textContent = T.n(g.score);
  $("overInfo").textContent = g.words ? T.summary(g.stage, g.words, g.bestWord.toUpperCase(), g.bestPoints) : T.noWords;
  lastLog = g.log; offer();
  sfx.over();
  arm(null); show("over");
}
function startPerks() { const p = perks(progress); p.coins += bonus(streak, dayOf(new Date())); return p; }
function play(saved?: Saved) { if (!dict) return; painter.abc = dict.abc; game = new Game(dict, onEvent, Math.random, saved, startPerks()); enter(game.stage); arm(null); message = ""; show(null); saveRound(); }

/* Leaderboard */
let lastLog: Game["log"] = null;
function offer() {
  const can = !!lastLog?.length && online.available;
  $("sendForm").hidden = !can;
  $<HTMLInputElement>("nick").value = read("ordras.name") ?? "";
  $<HTMLButtonElement>("send").disabled = false;
  $("sent").textContent = can || !game?.words ? "" : !online.available ? T.online.errors.missing : T.online.old;
}
const problem = (e: unknown) => T.online.errors[(e as Error).message] ?? T.online.down;
$("sendForm").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $<HTMLInputElement>("nick").value.trim(), button = $<HTMLButtonElement>("send"), log = lastLog;
  if (!log || button.disabled) return;
  button.disabled = true; $("sent").textContent = T.online.sending;
  try {
    const r = await online.send(name, log, lang);
    store("ordras.name", name);
    const place = (n: number) => n > 1000 ? T.online.over : T.n(n);
    if (log === lastLog) { lastLog = null; $("sendForm").hidden = true; $("sent").textContent = T.online.place(place(r.today), place(r.all)); }
  } catch (err) { button.disabled = false; $("sent").textContent = problem(err); }
});
let list: "today" | "all" = "today";
async function board(which: typeof list) {
  list = which; show("ranking");
  $("tabToday").setAttribute("aria-pressed", String(which === "today")); $("tabAll").setAttribute("aria-pressed", String(which === "all"));
  $("rows").replaceChildren(); $("boardInfo").textContent = T.online.fetching;
  try {
    const { rows, you } = await online.top(which, lang);
    if (list !== which) return;
    $("boardInfo").textContent = rows.length ? "" : which === "today" ? T.online.emptyToday : T.online.empty;
    $("rows").replaceChildren(...[...rows.map((r, i) => ({ ...r, rank: i + 1 })), ...(you ? [{ ...you, you: true }] : [])].map(r => {
      const li = document.createElement("li"); if (r.you) li.className = "you";
      for (const t of [r.rank! > 1000 ? T.n(1000) + "+" : String(r.rank), r.name, T.stage(r.stage), T.n(r.score)]) { const s = document.createElement("span"); s.textContent = t; li.append(s); }
      return li;
    }));
  } catch (e) { if (list === which) $("boardInfo").textContent = problem(e); }
}
$("tabToday").addEventListener("click", () => board("today"));
$("tabAll").addEventListener("click", () => board("all"));
$("showBoard").addEventListener("click", () => board("today"));
$("forget").addEventListener("click", async () => {
  try { $("forgot").textContent = (await online.forget()).removed ? T.online.removed : T.online.nothing; }
  catch (e) { $("forgot").textContent = problem(e); }
});
/** One of the drawn icons in index.html. */
function icon(name: string) {
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), u = document.createElementNS(NS, "use");
  s.setAttribute("class", "ic"); s.setAttribute("aria-hidden", "true"); u.setAttribute("href", `#i-${name}`); s.append(u);
  return s;
}
$("streak").addEventListener("click", () => { showStreak(); show("streakCard"); });
$("showMedals").addEventListener("click", () => {
  $("medalCount").textContent = T.awards(progress.done.length, ACHIEVEMENTS.length);
  $("medalList").replaceChildren(...ACHIEVEMENTS.map(a => {
    const li = document.createElement("li"), done = progress.done.includes(a.id), now = Math.min(progress[a.count], a.goal);
    li.className = done ? "done" : "";
    const add = (tag: string, text: string) => { const n = document.createElement(tag); n.textContent = text; li.append(n); return n; };
    li.append(icon(done ? "medal" : "lock"));
    const [name, task, reward] = T.medals[a.id];
    add("b", name); add("i", done ? T.done : `${T.n(now)}/${T.n(a.goal)}`); add("span", task); add("em", reward);
    const bar = add("u", ""); bar.style.setProperty("--w", `${now / a.goal * 100}%`);
    return li;
  }));
  show("medals");
});

/* Input: drag across letters, or tap them one by one and tap the last one again to send. */
let dragging = false, moved = false, tapSend = false, aiming = false, again = false, pressed = 0, from: readonly [number, number] = [0, 0];
const at = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
canvas.addEventListener("pointerdown", e => {
  if (!game || paused || dragging || aiming) return;
  e.preventDefault(); wake();
  if (armed === "bomb") {
    // A quick tap leaves the border on the board, and a tap inside it sets the bomb off.
    // Holding aims directly: move the finger, let go to set it off.
    canvas.setPointerCapture(e.pointerId);
    aiming = true; moved = false; from = at(e); pressed = performance.now();
    const spot = painter.square(...from), a = painter.aim && game.blastArea(painter.aim.col, painter.aim.row);
    again = !!a && !!spot && spot.col >= a.col && spot.col < a.col + a.side && spot.row >= a.row && spot.row < a.row + a.side;
    if (!again) painter.aim = spot;
    return;
  }
  const t = painter.pick(game, ...at(e), false);
  if (!t) { if (armed) arm(null); game.path = []; return; }
  if (armed === "swap") { swapping = t; arm(null); $("lettersTitle").textContent = T.swapFor(t.ch.toUpperCase()); show("letters"); return; }
  canvas.setPointerCapture(e.pointerId);
  dragging = true; moved = false; from = at(e);
  const last = game.path[game.path.length - 1];
  tapSend = last === t;
  if (tapSend) return;
  if (last && (game.path.includes(t) || !game.near(last, t))) game.path = [];
  game.touch(t); sfx.pick(game.path.length);
});
canvas.addEventListener("pointermove", e => {
  if (aiming) {
    const p = at(e);
    if (Math.hypot(p[0] - from[0], p[1] - from[1]) > painter.size * 0.35) moved = true; // a tap is never perfectly still
    if (moved) painter.aim = painter.square(...p);
    return;
  }
  if (!dragging || !game || paused) return;
  const n = game.path.length, list = e.getCoalescedEvents?.() ?? [];
  for (const m of list.length ? list : [e]) {
    // A quick finger reports points far apart, so check the whole line between them.
    const to = at(m), steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / (painter.size * 0.15)));
    for (let i = 1; i <= steps; i++) {
      const t = painter.pick(game, from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps, true);
      if (t && t !== game.path[game.path.length - 1]) game.touch(t);
    }
    from = to;
  }
  if (game.path.length !== n) { moved = true; sfx.pick(game.path.length); }
});
function release() {
  if (aiming) {
    const a = painter.aim, tap = performance.now() - pressed < 300;
    aiming = false;
    if (!game || paused || !a || armed !== "bomb") { painter.aim = null; return; }
    if (tap && !(again && !moved)) { sfx.pick(1); return; } // the border stays for the next tap
    if (game.bomb(a.col, a.row)) arm(null); else { painter.aim = null; say(T.bombEmpty); }
    return; // let go outside the board: nothing happens, and the bomb can be aimed again
  }
  if (!dragging) return; dragging = false; if (game && !paused && (moved || tapSend)) game.submit(); }
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", () => { dragging = aiming = false; painter.aim = null; if (game) game.path = []; });
for (const t of ["touchstart", "touchmove"]) canvas.addEventListener(t, e => e.preventDefault(), { passive: false });

for (const p of Object.keys(PRICE) as Power[]) $(p).addEventListener("click", () => {
  if (!game || paused) return;
  if (!game.perks.tools.includes(p)) { const a = ACHIEVEMENTS.find(a => a.tool === p)!; say(T.locked(T.medals[a.id][1], progress[a.count], a.goal), 2.4); return; }
  if (!game.can(p)) { say(p === "freeze" && game.frozen > 0 ? T.alreadyFrozen : game.cooling[p] ? T.cooling(T.static[p], Math.ceil(game.cooling[p]!)) : T.costs(game.price(p), game.coins)); return; }
  if (p === "hint") { if (!game.hint()) say(T.noHint); return; }
  if (p !== "bomb" && p !== "swap") { game[p](); return; }
  arm(armed === p ? null : p);
});
const fillKeys = () => $("keys").replaceChildren(...ALPHABETS[lang].letters.map(l => {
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
  $("confirmInfo").textContent = T.replace(s.stage ?? 1, s.score);
  show("confirm");
});
$("fresh").addEventListener("click", () => { const s = loadRound(); if (s) bank(s); play(); });
$("showRecords").addEventListener("click", () => {
  $("recordScore").textContent = T.n(record);
  $("recordInfo").replaceChildren(...[[T.stats.stage, stats.stage || "–"], [T.stats.word, stats.word ? T.bestWord(stats.word.toUpperCase(), stats.points) : "–"], [T.stats.games, T.n(stats.games)]]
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
const pause = () => { if (game && !paused) { dragging = aiming = false; game.path = []; arm(null); show("pause"); saveRound(); } };
$("stop").addEventListener("click", pause);
addEventListener("pagehide", saveRound);
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); else if (!game) showStreak(); });
const switches = document.querySelectorAll(".sound");
let mode = (read("ordras.sound") ?? "on") as Mode;
if (!MODES.includes(mode)) mode = "on";
function applySound() {
  setMode(mode);
  for (const b of switches) { b.querySelector("span")!.textContent = T.sound[mode]; b.querySelector("use")!.setAttribute("href", mode === "off" ? "#i-off" : "#i-on"); }
}
for (const b of switches) b.addEventListener("click", () => {
  mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
  store("ordras.sound", mode); applySound();
  void wake().then(() => sfx.word(4, 1)); // lets you hear that it works
});
// Browsers can silence the game after a call or a switch between apps: any tap brings it back.
for (const t of ["pointerup", "touchend", "click"]) document.addEventListener(t, () => void wake(), { capture: true, passive: true });

const set = (id: string, text: string) => { const e = $(id); if (e.textContent !== text) e.textContent = text; };
function hud(dt: number) {
  const g = game;
  if (!g) return;
  set("score", T.n(g.score)); set("found", `${g.found}/${g.rules.goal}`); set("best", T.record(Math.max(record, g.score))); set("coins", String(g.coins)); set("stage", String(g.stage));
  messageLeft -= dt;
  const line = $("line"), word = g.word.toUpperCase(), help = armed || paused ? null : g.advice();
  line.className = word ? (g.valid ? "good" : "typing") : help && messageLeft <= 0 ? "help" : "";
  set("line", word ? (g.valid ? `${word}  ${T.n(wordValue(g.word, g.dict.abc) * 10)}` : word)
    : messageLeft > 0 && message === T.bombEmpty ? message : armed === "bomb" ? (aiming ? T.aimHold : painter.aim ? T.aimAgain : T.aimBomb) : armed === "swap" ? T.aimSwap
    : messageLeft > 0 ? message : help ? T.rescue(T.static[help]) : g.combo > 0 && g.comboLeft > 0 ? T.hurry : T.idle);
  $("combo").style.width = `${Math.max(0, g.comboLeft / 7 * 100)}%`;
  for (const p of Object.keys(PRICE) as Power[]) {
    const b = $(p); b.classList.toggle("off", !g.can(p)); b.classList.toggle("armed", armed === p); b.classList.toggle("help", help === p); b.classList.toggle("locked", !g.perks.tools.includes(p));
    const wait = g.cooling[p] ?? 0;
    b.classList.toggle("cool", wait > 0); b.classList.toggle("dear", (g.uses[p] ?? 0) > 0 && !wait);
    if (wait) b.style.setProperty("--ready", `${(1 - wait / COOLDOWN) * 100}%`);
    const cost = wait ? `${Math.ceil(wait)} s` : String(g.price(p)), tag = b.querySelector("small")!; if (tag.textContent !== cost) tag.textContent = cost;
  }
}
const box = $("window");
const fit = new ResizeObserver(() => painter.resize(box.clientWidth, box.clientHeight));
fit.observe(box);

let before = performance.now(), sinceSave = 0, sinceBeat = 0;
/** A heartbeat while any pile is within two letters of the top, faster at the very edge. */
function heartbeat(g: Game, dt: number) {
  const room = g.room;
  if (g.over || room > 2) { sinceBeat = 1; return; }
  if ((sinceBeat += dt) < (room > 1 ? 1.1 : 0.7)) return;
  sinceBeat = 0; sfx.heart(room > 1 ? 0 : 1);
}
function loop(now: number) {
  const dt = Math.min(0.05, (now - before) / 1000); before = now;
  if (game) { if (!paused) { game.tick(dt); heartbeat(game, dt); if ((sinceSave += dt) > 1) { sinceSave = 0; saveRound(); } } painter.frame(game, dt, armed !== null); hud(dt); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/** A new version of the page reloads it: hand the running game over. */
const hot = (window as any).claude?.hot;
hot?.snapshot?.(() => ({ lang, game: game && !game.over ? game.save() : null }));

/** Puts the chosen language on everything in the page. */
function applyText() {
  document.documentElement.lang = lang;
  for (const e of document.querySelectorAll<HTMLElement>("[data-t]")) e.textContent = T.static[e.dataset.t as keyof Text["static"]];
  for (const e of document.querySelectorAll<HTMLElement>("[data-lang]")) e.hidden = e.dataset.lang !== lang;
  for (const b of document.querySelectorAll<HTMLElement>("#language button")) b.setAttribute("aria-pressed", String(b.dataset.set === lang));
  $("stop").setAttribute("aria-label", T.labels.stop); $("board").setAttribute("aria-label", T.labels.board); $("language").setAttribute("aria-label", T.labels.language);
  $<HTMLInputElement>("nick").placeholder = T.labels.nick;
  document.querySelectorAll("#rain span").forEach((e, i) => { e.textContent = T.rain[i]; });
  fillKeys(); applySound(); menu();
}
/** Word lists are only fetched for the language in use, once. */
const lists: Partial<Record<Lang, Promise<Dictionary>>> = {};
async function loadWords() {
  const want = lang, button = $<HTMLButtonElement>("play"), go = $<HTMLButtonElement>("continue"), text = button.querySelector("span")!;
  dict = null; button.disabled = go.disabled = true; text.textContent = T.loading;
  const get = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return (await r.text()).split("\n"); };
  try {
    const d = await (lists[want] ??= Promise.all([get(`${want}/words.txt`), get(`${want}/common.txt`)]).then(([all, common]) => new Dictionary(all, common, ALPHABETS[want])));
    if (want !== lang) return; // the language was changed again meanwhile
    dict = d; button.disabled = go.disabled = false; text.textContent = T.play;
  } catch { delete lists[want]; if (want === lang) { text.textContent = T.loadFailed; } }
}
for (const b of document.querySelectorAll<HTMLElement>("#language button")) b.addEventListener("click", () => {
  const next = b.dataset.set as Lang;
  if (game || (next === lang && dict)) return;
  lang = next; T = TEXTS[lang]; store("ordras.lang", lang);
  loadRecords(); applyText(); void loadWords();
});

async function boot(kept: { lang?: Lang; game?: Saved | null } | undefined) {
  if (kept?.game) { lang = kept.lang === "en" ? "en" : "sv"; T = TEXTS[lang]; loadRecords(); }
  applyText(); achieve();
  await loadWords();
  if (kept?.game && dict) { play(kept.game); show("pause"); }
}
hot?.ready ? hot.ready(boot) : void boot(hot?.data);
(window as any).tumblespell = { get game() { return game; }, get dict() { return dict; }, painter };
