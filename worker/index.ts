import { ALPHABETS, LANGS, type Lang } from "../src/alphabet.js";
import enWords from "./generated/en.bin";
import svWords from "./generated/sv.bin";
import { lookup, verify } from "./verify.js";

const has: Record<Lang, (w: string) => boolean> = { sv: lookup(svWords), en: lookup(enWords) };
const language = (l: unknown): Lang => LANGS.find(x => x === l) ?? "sv";
/** Each language has its own lists. Swedish came first, so its keys have no ending. */
const key = (day: string, lang: Lang) => lang === "sv" ? day : `${day}:${lang}`;
const TOP = 50, RANK_LIMIT = 1000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} _.-]{1,13}$/u;
/** Rough filter for nicknames. Anything that slips through can be removed in the database. */
const RUDE = ["fuck", "shit", "cunt", "nigg", "neger", "hitler", "nazi", "fitta", "kuk", "hora", "bög", "porn", "rape", "slyna", "cp-", "jävel", "jävla"];

/** Only remembers that the table exists; no request data is kept between calls. */
let tableReady = false;
async function table(db: D1Database) {
  if (tableReady) return;
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS scores (day TEXT NOT NULL, player TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, stage INTEGER NOT NULL, word TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (day, player)) WITHOUT ROWID"),
    db.prepare("CREATE INDEX IF NOT EXISTS scores_top ON scores (day, score DESC)"),
  ]);
  tableReady = true;
}
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const fail = (error: string, status: number) => reply({ error }, status);

/** Best position first: 1 means nobody is ahead. Counting stops at RANK_LIMIT to keep it cheap. */
async function rank(db: D1Database, day: string, score: number) {
  const r = await db.prepare("SELECT count(*) AS n FROM (SELECT 1 FROM scores WHERE day = ? AND score > ? LIMIT ?)").bind(day, score, RANK_LIMIT).first<{ n: number }>();
  return (r?.n ?? 0) + 1;
}

async function top(url: URL, player: string, db: D1Database) {
  const day = key(url.searchParams.get("list") === "all" ? "all" : today(), language(url.searchParams.get("lang")));
  const { results } = await db.prepare("SELECT player, name, score, stage, word FROM scores WHERE day = ? ORDER BY score DESC LIMIT ?").bind(day, TOP)
    .all<{ player: string; name: string; score: number; stage: number; word: string }>();
  // Player ids work like keys, so they never leave the server.
  const rows = results.map(({ player: p, ...row }) => ({ ...row, you: p === player }));
  let you = null;
  if (UUID.test(player) && !rows.some(r => r.you)) {
    const mine = await db.prepare("SELECT name, score, stage, word FROM scores WHERE day = ? AND player = ?").bind(day, player).first<{ score: number }>();
    if (mine) you = { ...mine, rank: await rank(db, day, mine.score) };
  }
  return reply({ rows, you });
}

async function submit(request: Request, player: string, db: D1Database, ctx: ExecutionContext) {
  if (!(Number(request.headers.get("content-length")) <= 100_000) || !request.headers.get("content-length")) return fail("size", 413);
  let body: { name?: unknown; log?: unknown; lang?: unknown };
  try { body = JSON.parse(await request.text()); } catch { return fail("json", 400); }
  const name = typeof body?.name === "string" ? body.name.normalize("NFC").trim().replace(/\s+/g, " ") : "";
  if (!NAME.test(name) || RUDE.some(w => name.toLowerCase().includes(w))) return fail("name", 400);
  const lang = language(body.lang), round = verify(body.log, has[lang], ALPHABETS[lang]);
  if (!round) return fail("round", 422);

  const day = key(today(), lang), all = key("all", lang);
  const put = (d: string) => db.prepare("INSERT INTO scores (day, player, name, score, stage, word, at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (day, player) DO UPDATE SET name = excluded.name, score = excluded.score, stage = excluded.stage, word = excluded.word, at = excluded.at WHERE excluded.score > scores.score")
    .bind(d, player, name, round.score, round.stage, round.best, Date.now());
  await db.batch([put(day), put(all)]);
  if (crypto.getRandomValues(new Uint8Array(1))[0] < 5) {
    const old = new Date(Date.now() - 8 * 864e5).toISOString().slice(0, 10);
    ctx.waitUntil(db.prepare("DELETE FROM scores WHERE day < ?").bind(old).run()); // both "all" lists sort after every date
  }
  const [dayRank, allRank] = await Promise.all([rank(db, day, round.score), rank(db, all, round.score)]);
  return reply({ score: round.score, today: dayRank, all: allRank });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), player = request.headers.get("x-player") ?? "";
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      const { success } = await env.LIMIT.limit({ key: request.headers.get("cf-connecting-ip") ?? "local" });
      if (!success) return fail("slow", 429);
      if (request.method !== "GET") {
        if (request.headers.get("origin") !== url.origin) return fail("origin", 403);
        if (!UUID.test(player)) return fail("player", 400);
      }
      await table(env.DB);
      const route = `${request.method} ${url.pathname}`;
      if (route === "GET /api/top") return await top(url, player, env.DB);
      if (route === "POST /api/score") return await submit(request, player, env.DB, ctx);
      if (route === "DELETE /api/me") {
        const r = await env.DB.prepare("DELETE FROM scores WHERE player = ?").bind(player).run();
        return reply({ removed: r.meta.changes > 0 });
      }
      return fail("route", 404);
    } catch (e) {
      console.error(JSON.stringify({ at: url.pathname, error: e instanceof Error ? e.message : String(e) }));
      return fail("server", 500);
    }
  },
} satisfies ExportedHandler<Env>;
