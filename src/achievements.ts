import type { Perks, Power } from "./game.js";

/** What the player has done so far, across every round. */
export interface Progress { words: number; longest: number; combo: number; stage: number; score: number; rare: number; clean: number; streak: number; done: string[] }
export const START: Progress = { words: 0, longest: 0, combo: 0, stage: 0, score: 0, rare: 0, clean: 0, streak: 0, done: [] };
type Count = Exclude<keyof Progress, "done">;
export interface Achievement {
  /** Also the key of its texts in src/text/. */ id: string; count: Count; goal: number;
  tool?: Power; perk?: Partial<Perks>;
}
export const ACHIEVEMENTS: Achievement[] = [
  { id: "start", count: "words", goal: 10, tool: "hint" },
  { id: "five", count: "longest", goal: 5, tool: "shuffle" },
  { id: "dawn", count: "stage", goal: 4, tool: "plow" },
  { id: "combo", count: "combo", goal: 5, perk: { coins: 20 } },
  { id: "rare", count: "rare", goal: 1, perk: { coins: 10 } },
  { id: "clean", count: "clean", goal: 3, perk: { bonus: 10 } },
  { id: "many", count: "words", goal: 200, perk: { freeze: 5 } },
  { id: "long", count: "longest", goal: 7, perk: { discount: 5 } },
  { id: "storm", count: "stage", goal: 7, perk: { blast: 1 } },
  { id: "peak", count: "score", goal: 20000, perk: { coins: 25 } },
  { id: "days3", count: "streak", goal: 3, perk: { bonus: 5 } },
  { id: "days7", count: "streak", goal: 7, perk: { discount: 3 } },
  { id: "days30", count: "streak", goal: 30, perk: { free: 1 } },
];
/** Marks newly reached goals as done and returns them. */
export function award(p: Progress): Achievement[] {
  const fresh = ACHIEVEMENTS.filter(a => !p.done.includes(a.id) && p[a.count] >= a.goal);
  p.done.push(...fresh.map(a => a.id));
  return fresh;
}
/** Adds up everything unlocked. */
export function perks(p: Progress): Perks {
  const sum: Perks = { tools: ["bomb", "freeze", "swap"], coins: 0, bonus: 0, freeze: 0, discount: 0, blast: 0, free: 0 };
  for (const a of ACHIEVEMENTS) if (p.done.includes(a.id)) {
    if (a.tool) sum.tools.push(a.tool);
    for (const [k, v] of Object.entries(a.perk ?? {})) (sum as any)[k] += v;
  }
  return sum;
}
