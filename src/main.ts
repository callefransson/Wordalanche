import { COLS, Game, GameEvent, PRICE, Power, ROWS, Saved, Tile } from "./game.js";
import { Painter, scenery } from "./draw.js";
import { stage } from "./stages.js";
import { ACHIEVEMENTS, Progress, START, award, perks } from "./achievements.js";
import { DAILY, NO_STREAK, Streak, bonus, count, dayOf, reached, refresh, shift } from "./streak.js";
import * as online from "./online.js";
import { MODES, Mode, setMode, sfx, wake } from "./sound.js";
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

const progress: Progress = structuredClone(START);
try { Object.assign(progress, JSON.parse(read("ordras.progress") ?? "{}")); } catch { /* start fresh */ }
// Records from before the achievements still count.
progress.stage = Math.max(progress.stage, stats.stage);
progress.score = Math.max(progress.score, Number(read("ordras.best")) || 0);
progress.longest = Math.max(progress.longest, stats.word.length);

const streak: Streak = structuredClone(NO_STREAK);
try { Object.assign(streak, JSON.parse(read("ordras.streak") ?? "{}")); } catch { /* start fresh */ }
const days = (n: number) => `${sv(n)} ${n === 1 ? "dag" : "dagar"}`;

let record = Number(read("ordras.best")) || 0, message = "", messageLeft = 0;

function show(id: string | null) {
  for (const p of ["howto", "about", "records", "ranking", "medals", "streakCard", "confirm", "pause", "over", "letters"]) $(p).hidden = p !== id;
  $("cover").hidden = id === null;
  $("menu").hidden = game !== null;
  paused = id !== null || !game;
}
function say(text: string, time = 1.6) { message = text; messageLeft = time; }
function arm(p: typeof armed) { armed = p; if (game) game.path = []; }

/** Saves what was achieved and celebrates anything newly unlocked. */
function achieve() {
  const fresh = award(progress);
  store("ordras.progress", JSON.stringify(progress));
  if (!fresh.length) return;
  if (game) game.perks = perks(progress);
  for (const a of fresh) tell(`Utmärkelse: ${a.name}`, a.reward, sfx.award);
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
      if (/[cxz]/.test(e.word)) progress.rare++;
      const today = dayOf(new Date());
      if (count(streak, today)) {
        progress.streak = Math.max(progress.streak, streak.days);
        tell(streak.days === 1 ? "Dagens ord klara!" : `${days(streak.days)} i rad!`, `+${bonus(streak, today)} mynt i varje ny omgång idag${streak.days % 7 ? "" : " och en frostdag"}`, sfx.streak);
      }
      store("ordras.streak", JSON.stringify(streak));
      achieve();
    }
    painter.burst(e.cells);
    if (e.points) painter.note(e.cells, "+" + sv(e.points), e.points >= 300);
    say(!e.points ? `${e.word.toUpperCase()} rensar, men ger inga poäng` : `${e.word.toUpperCase()} +${sv(e.points)}${e.combo > 1 ? `, kombo ${e.combo}` : ""}`);
    if (e.points) sfx.word(e.word.length, e.combo); else sfx.clear();
    navigator.vibrate?.(20);
  } else if (e.type === "wrong") {
    painter.reject(e.tiles);
    say(e.short ? `Minst ${["", "", "två", "tre", "fyra"][game!.rules.min]} bokstäver` : `${e.word.toUpperCase()} finns inte i ordlistan`);
    sfx.wrong();
  } else if (e.type === "blast") { painter.burst(e.cells, 2); sfx.bomb(); navigator.vibrate?.(60); }
  else if (e.type === "land") sfx.land();
  else if (e.type === "freeze") { sfx.freeze(); say(`Fryst i ${e.seconds} sekunder`); }
  else if (e.type === "hint") { painter.hint(e.tiles); say("Här finns ett ord"); sfx.hint(); }
  else if (e.type === "shuffle") { say("Bokstäverna är omkastade"); sfx.shuffle(); }
  else if (e.type === "plow") { painter.burst(e.cells, 1.6); sfx.plow(); }
  else if (e.type === "stage") {
    progress.stage = Math.max(progress.stage, e.stage);
    if (!game!.tools) progress.clean = Math.max(progress.clean, e.stage);
    achieve();
    enter(e.stage, `+${e.bonus} mynt`);
    sfx.stage();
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

/** The flame in the menu and the week in its card. */
function showStreak() {
  const today = dayOf(new Date()), before = streak.days, what = refresh(streak, today), lit = reached(streak, today);
  store("ordras.streak", JSON.stringify(streak));
  if (what === "saved") tell("Din svit är räddad!", `En frostdag täckte dagen du missade. ${days(streak.days)} i rad.`, sfx.freeze);
  if (what === "lost" && before > 1) tell("Ny chans", `Din svit på ${days(before)} tog slut. Hitta ${DAILY} ord idag och börja om.`, sfx.hint);
  const left = Math.min(DAILY, streak.words), b = $("streak");
  b.classList.toggle("lit", lit);
  b.style.setProperty("--w", `${lit ? 100 : left / DAILY * 100}%`);
  $("streakDays").textContent = streak.days ? `${days(streak.days)} i rad` : "Starta en svit";
  $("streakToday").textContent = lit ? "Klart idag" : `${left}/${DAILY} ord idag`;
  $("streakBig").textContent = String(streak.days); $("streakUnit").textContent = streak.days === 1 ? "dag i rad" : "dagar i rad";
  $("streakInfo").textContent = lit ? `Dagens ord är klara. Du får ${bonus(streak, today)} extra mynt i varje ny omgång idag.` : `Hitta ${DAILY - left} ord till idag för att ${streak.days ? "hålla sviten vid liv" : "tända lågan"}.`;
  $("streakBest").textContent = days(streak.best); $("streakFrost").textContent = `${streak.frost} av 2`;
  const monday = shift(today, -((new Date().getDay() + 6) % 7));
  $("week").replaceChildren(...["M", "T", "O", "T", "F", "L", "S"].map((l, i) => {
    const day = shift(monday, i), li = document.createElement("li"), iced = streak.iced.includes(day), done = streak.done.includes(day);
    li.className = done ? "done" : iced ? "iced" : day === today ? "now" : "";
    li.append(icon(iced && !done ? "frost" : "flame"), l);
    li.setAttribute("aria-label", `${["Måndag", "Tisdag", "Onsdag", "Torsdag", "Fredag", "Lördag", "Söndag"][i]}: ${done ? "klar" : iced ? "frostdag" : "inte klar"}`);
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
  if (s) $("saved").textContent = `Etapp ${s.stage ?? 1}, ${sv(s.score)} poäng`;
  showStreak();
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
  lastLog = g.log; offer();
  sfx.over();
  arm(null); show("over");
}
function startPerks() { const p = perks(progress); p.coins += bonus(streak, dayOf(new Date())); return p; }
function play(saved?: Saved) { if (!dict) return; game = new Game(dict, onEvent, Math.random, saved, startPerks()); enter(game.stage); arm(null); message = ""; show(null); saveRound(); }

/* Leaderboard */
let lastLog: Game["log"] = null;
function offer() {
  const can = !!lastLog?.length && online.available;
  $("sendForm").hidden = !can;
  $<HTMLInputElement>("nick").value = read("ordras.name") ?? "";
  $<HTMLButtonElement>("send").disabled = false;
  $("sent").textContent = can || !game?.words ? "" : !online.available ? ERRORS.missing : "Omgången började innan topplistan fanns, så den kan inte skickas.";
}
const ERRORS: Record<string, string> = {
  name: "Välj ett annat smeknamn: 2–14 bokstäver eller siffror.", slow: "Vänta en minut och försök igen.",
  round: "Servern kunde inte godkänna omgången.", missing: "Topplistan finns bara i webbversionen.",
};
const problem = (e: unknown) => ERRORS[(e as Error).message] ?? "Topplistan svarar inte just nu. Försök igen.";
$("sendForm").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $<HTMLInputElement>("nick").value.trim(), button = $<HTMLButtonElement>("send"), log = lastLog;
  if (!log || button.disabled) return;
  button.disabled = true; $("sent").textContent = "Skickar…";
  try {
    const r = await online.send(name, log);
    store("ordras.name", name);
    const place = (n: number) => n > 1000 ? "över 1 000" : sv(n);
    if (log === lastLog) { lastLog = null; $("sendForm").hidden = true; $("sent").textContent = `Plats ${place(r.today)} idag och ${place(r.all)} genom tiderna.`; }
  } catch (err) { button.disabled = false; $("sent").textContent = problem(err); }
});
let list: "today" | "all" = "today";
async function board(which: typeof list) {
  list = which; show("ranking");
  $("tabToday").setAttribute("aria-pressed", String(which === "today")); $("tabAll").setAttribute("aria-pressed", String(which === "all"));
  $("rows").replaceChildren(); $("boardInfo").textContent = "Hämtar…";
  try {
    const { rows, you } = await online.top(which);
    if (list !== which) return;
    $("boardInfo").textContent = rows.length ? "" : which === "today" ? "Ingen har spelat idag. Bli först!" : "Listan är tom. Bli först!";
    $("rows").replaceChildren(...[...rows.map((r, i) => ({ ...r, rank: i + 1 })), ...(you ? [{ ...you, you: true }] : [])].map(r => {
      const li = document.createElement("li"); if (r.you) li.className = "you";
      for (const t of [r.rank! > 1000 ? "1 000+" : String(r.rank), r.name, `Etapp ${r.stage}`, sv(r.score)]) { const s = document.createElement("span"); s.textContent = t; li.append(s); }
      return li;
    }));
  } catch (e) { if (list === which) $("boardInfo").textContent = problem(e); }
}
$("tabToday").addEventListener("click", () => board("today"));
$("tabAll").addEventListener("click", () => board("all"));
$("showBoard").addEventListener("click", () => board("today"));
$("forget").addEventListener("click", async () => {
  try { $("forgot").textContent = (await online.forget()).removed ? "Dina resultat är borttagna." : "Du har inga resultat på topplistan."; }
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
  $("medalCount").textContent = `${progress.done.length} av ${ACHIEVEMENTS.length} klara`;
  $("medalList").replaceChildren(...ACHIEVEMENTS.map(a => {
    const li = document.createElement("li"), done = progress.done.includes(a.id), now = Math.min(progress[a.count], a.goal);
    li.className = done ? "done" : "";
    const add = (tag: string, text: string) => { const n = document.createElement(tag); n.textContent = text; li.append(n); return n; };
    li.append(icon(done ? "medal" : "lock"));
    add("b", a.name); add("i", done ? "Klar" : `${sv(now)}/${sv(a.goal)}`); add("span", a.task); add("em", a.reward);
    const bar = add("u", ""); bar.style.setProperty("--w", `${now / a.goal * 100}%`);
    return li;
  }));
  show("medals");
});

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
  game.touch(t); sfx.pick(game.path.length);
});
canvas.addEventListener("pointermove", e => {
  if (!dragging || !game || paused) return;
  const n = game.path.length, list = e.getCoalescedEvents?.() ?? [];
  for (const m of list.length ? list : [e]) {
    const t = painter.pick(game, ...at(m), true);
    if (t && t !== game.path[game.path.length - 1]) game.touch(t);
  }
  if (game.path.length !== n) { moved = true; sfx.pick(game.path.length); }
});
function release() { if (!dragging) return; dragging = false; if (game && !paused && (moved || tapSend)) game.submit(); }
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", () => { dragging = false; if (game) game.path = []; });
for (const t of ["touchstart", "touchmove"]) canvas.addEventListener(t, e => e.preventDefault(), { passive: false });

for (const p of Object.keys(PRICE) as Power[]) $(p).addEventListener("click", () => {
  if (!game || paused) return;
  if (!game.perks.tools.includes(p)) { const a = ACHIEVEMENTS.find(a => a.tool === p)!; say(`Lås upp: ${a.task.toLowerCase()} (${sv(progress[a.count])}/${a.goal})`, 2.4); return; }
  if (!game.can(p)) { say(p === "freeze" && game.frozen > 0 ? "Redan fryst" : `Kostar ${game.price(p)} mynt, du har ${game.coins}`); return; }
  if (p !== "bomb" && p !== "swap") { game[p](); return; }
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
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); else if (!game) showStreak(); });
const switches = document.querySelectorAll(".sound");
let mode = (read("ordras.sound") ?? "on") as Mode;
if (!MODES.includes(mode)) mode = "on";
function applySound() {
  setMode(mode);
  for (const b of switches) { b.querySelector("span")!.textContent = { on: "Ljud: på", always: "Ljud: alltid", off: "Ljud: av" }[mode]; b.querySelector("use")!.setAttribute("href", mode === "off" ? "#i-off" : "#i-on"); }
}
for (const b of switches) b.addEventListener("click", () => {
  mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
  store("ordras.sound", mode); applySound();
  void wake().then(() => sfx.word(4, 1)); // lets you hear that it works
});
applySound();
// Browsers can silence the game after a call or a switch between apps: any tap brings it back.
for (const t of ["pointerup", "touchend", "click"]) document.addEventListener(t, () => void wake(), { capture: true, passive: true });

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
    const b = $(p); b.classList.toggle("off", !g.can(p)); b.classList.toggle("armed", armed === p); b.classList.toggle("locked", !g.perks.tools.includes(p));
    const cost = String(g.price(p)), tag = b.querySelector("small")!; if (tag.textContent !== cost) tag.textContent = cost;
  }
}
const box = $("window");
const fit = new ResizeObserver(() => painter.resize(box.clientWidth, box.clientHeight));
fit.observe(box);

let before = performance.now(), sinceSave = 0, sinceBeat = 0;
/** A heartbeat while any pile is within two letters of the top, faster at the very edge. */
function heartbeat(g: Game, dt: number) {
  const room = ROWS - Math.max(...g.cols.map(c => c.length));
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
hot?.snapshot?.(() => ({ game: game && !game.over ? game.save() : null }));

async function boot(kept: { game?: Saved | null } | undefined) {
  const button = $<HTMLButtonElement>("play"), go = $<HTMLButtonElement>("continue");
  menu(); achieve();
  try {
    const get = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return (await r.text()).split("\n"); };
    const [all, common] = await Promise.all([get("words.txt"), get("common.txt")]);
    dict = new Dictionary(all, common);
    button.disabled = go.disabled = false; button.querySelector("span")!.textContent = "Nytt spel";
    if (kept?.game) { play(kept.game); show("pause"); }
  } catch { button.querySelector("span")!.textContent = "Ordlistan kunde inte laddas"; }
}
hot?.ready ? hot.ready(boot) : void boot(hot?.data);
(window as any).wordalanche = { get game() { return game; }, get dict() { return dict; }, painter };
