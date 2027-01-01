import type { Lang } from "./alphabet.js";
/** Talks to the leaderboard server in worker/. */
export interface Row { name: string; score: number; stage: number; word: string; you?: boolean; rank?: number }
/** The copy of the game inside Claude has no server. */
export const available = !/claude/.test(location.hostname);
function id() {
  try {
    let v = localStorage.getItem("ordras.player");
    if (!v) localStorage.setItem("ordras.player", v = crypto.randomUUID());
    return v;
  } catch { return ""; }
}
async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  if (!available) throw new Error("missing");
  const r = await fetch(`/api/${path}`, { method, headers: { "x-player": id(), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10000) });
  if (!r.headers.get("content-type")?.includes("json")) throw new Error("missing");
  const data = await r.json();
  if (!r.ok) throw new Error(data.error ?? "server");
  return data;
}
export const top = (list: "today" | "all", lang: Lang) => call<{ rows: Row[]; you: Row | null }>(`top?list=${list}&lang=${lang}`);
export const send = (name: string, log: unknown, lang: Lang) => call<{ score: number; today: number; all: number }>("score", "POST", { name, log, lang });
export const forget = () => call<{ removed: boolean }>("me", "DELETE");
