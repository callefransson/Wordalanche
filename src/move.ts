import { NO_STREAK, Streak, refresh } from "./streak.js";
import { START, Progress } from "./achievements.js";
/** The game used to live at other addresses. Progress is kept per address, so it is carried over to the one below.
 *  The old address puts it after the # in the link, which browsers never send to a server. */
export const HOME = "https://tumblespell.com";
const OLD = ["wordalanche.calle-fransson.workers.dev", "www.tumblespell.com"];
const MARK = "#moved=";
type Saves = Record<string, string>;
const ROUNDS = ["", "en."], KEYS = ["progress", "streak", "name", "player", "sound", "lang", ...ROUNDS.flatMap(l => ["best", "stats", "round"].map(k => l + k))].map(k => `ordras.${k}`);

export const isOld = (l: { hostname: string; protocol: string }) => OLD.includes(l.hostname) || (l.hostname === "tumblespell.com" && l.protocol === "http:");

const parse = (s?: string): any => { try { const v = JSON.parse(s ?? ""); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;
const days = (v: unknown) => Array.isArray(v) ? v.filter(d => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d)) as string[] : [];

/** Joins two sets of saves and keeps the best of both. */
export function merge(here: Saves, old: Saves): Saves {
  const out: Saves = { ...here };
  for (const l of ROUNDS) {
    const best = `ordras.${l}best`, stats = `ordras.${l}stats`, round = `ordras.${l}round`;
    if (old[best]) out[best] = String(Math.max(Number(here[best]) || 0, Number(old[best]) || 0));
    if (old[stats]) {
      const a = parse(here[stats]), b = parse(old[stats]), top = num(b.points) > num(a.points) ? b : a;
      out[stats] = JSON.stringify({ games: num(a.games) + num(b.games), stage: Math.max(num(a.stage), num(b.stage)), word: typeof top.word === "string" ? top.word : "", points: num(top.points) });
    }
    if (old[round] && (!here[round] || num(parse(old[round]).score) > num(parse(here[round]).score))) out[round] = old[round];
  }
  if (old["ordras.progress"]) out["ordras.progress"] = JSON.stringify(progress(parse(here["ordras.progress"]), parse(old["ordras.progress"])));
  if (old["ordras.streak"]) out["ordras.streak"] = JSON.stringify(streak(parse(here["ordras.streak"]), parse(old["ordras.streak"])));
  for (const k of ["ordras.sound", "ordras.lang"]) if (old[k] && !here[k]) out[k] = old[k];
  // The name and the hidden id belong together: they are the player's place on the leaderboard.
  const name = "ordras.name", player = "ordras.player", top = (s: Saves) => Math.max(...ROUNDS.map(l => Number(s[`ordras.${l}best`]) || 0));
  if (old[player] && (!here[player] || (!here[name] && old[name]) || (old[name] && top(old) >= top(here)))) { out[player] = old[player]; if (old[name]) out[name] = old[name]; }
  return out;
}
function progress(a: any, b: any): Progress {
  const out: any = {};
  for (const [k, start] of Object.entries(START)) {
    if (Array.isArray(start)) out[k] = [...new Set([...(Array.isArray(a[k]) ? a[k] : []), ...(Array.isArray(b[k]) ? b[k] : [])])].filter(v => typeof v === "string");
    else out[k] = k === "words" || k === "rare" ? num(a[k]) + num(b[k]) : Math.max(num(start), num(a[k]), num(b[k]));
  }
  return out;
}
function streak(x: any, y: any): Streak {
  const clean = (s: any): Streak => {
    const day = (v: unknown) => days([v])[0] ?? "", last = day(s.last);
    return { day: day(s.day), words: num(s.words), days: last ? num(s.days) : 0, best: num(s.best), last, frost: num(s.frost), done: days(s.done), iced: days(s.iced) };
  };
  const a = clean(x), b = clean(y), [first, later] = a.last <= b.last ? [a, b] : [b, a];
  // Days played at the later address continue the streak from the earlier one.
  const joined: Streak = structuredClone(first);
  for (const d of [...later.done].sort()) if (first.last && d > first.last) { refresh(joined, d); joined.days++; joined.last = d; joined.done = [...joined.done, d].slice(-14); }
  const out = first.days && joined.days >= later.days ? joined : later;
  const day = a.day > b.day ? a.day : b.day;
  return { ...NO_STREAK, ...out, day, words: Math.max(a.day === day ? a.words : 0, b.day === day ? b.words : 0), best: Math.max(a.best, b.best, out.days), frost: first.days && out === later ? later.frost : out.frost };
}

const encode = (s: string) => btoa(Array.from(new TextEncoder().encode(s), b => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_");
const decode = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
const sum = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return String(h >>> 0); };

function saves(): Saves {
  const out: Saves = {};
  for (const k of KEYS) { const v = localStorage.getItem(k); if (v !== null) out[k] = v; }
  return out;
}
/** At the old address: the link to the new one, with the progress in it. */
function link() {
  let extra = "";
  try { const s = saves(); if (Object.keys(s).length) extra = MARK + encode(JSON.stringify(s)); } catch { /* storage is blocked */ }
  return HOME + location.pathname + location.search + extra;
}
/** At the new address: takes in what came along. The same saves only count once, however often the old link is used. */
function arrive() {
  const packed = location.hash.slice(MARK.length);
  history.replaceState(null, "", location.pathname + location.search);
  try {
    const seen = (localStorage.getItem("ordras.moved") ?? "").split(",").filter(Boolean), stamp = sum(packed);
    if (seen.includes(stamp)) return;
    const raw = parse(decode(packed)), old: Saves = {};
    for (const k of KEYS) if (typeof raw[k] === "string") old[k] = raw[k];
    for (const [k, v] of Object.entries(merge(saves(), old))) localStorage.setItem(k, v);
    localStorage.setItem("ordras.moved", [...seen, stamp].slice(-20).join(","));
  } catch { /* a broken link: start with what is here */ }
}

if (typeof location !== "undefined") {
  if (isOld(location)) {
    location.replace(link());
    await new Promise(() => { /* the game must not start here */ });
  } else if (location.hash.startsWith(MARK)) arrive();
}
