import type { Perks, Power } from "./game.js";

/** What the player has done so far, across every round. */
export interface Progress { words: number; longest: number; combo: number; stage: number; score: number; rare: number; clean: number; streak: number; done: string[] }
export const START: Progress = { words: 0, longest: 0, combo: 0, stage: 0, score: 0, rare: 0, clean: 0, streak: 0, done: [] };
type Count = Exclude<keyof Progress, "done">;
export interface Achievement {
  id: string; name: string; task: string; count: Count; goal: number;
  /** What it unlocks, in words. */ reward: string;
  tool?: Power; perk?: Partial<Perks>;
}
export const ACHIEVEMENTS: Achievement[] = [
  { id: "start", name: "Första snöbollen", task: "Hitta 10 ord", count: "words", goal: 10, reward: "Verktyget Tips: visar ett ord", tool: "hint" },
  { id: "five", name: "Fem i rad", task: "Hitta ett ord på 5 bokstäver", count: "longest", goal: 5, reward: "Verktyget Blanda: kastar om bokstäverna", tool: "shuffle" },
  { id: "dawn", name: "Morgonpigg", task: "Nå etapp 4", count: "stage", goal: 4, reward: "Verktyget Plog: rensar de två nedersta raderna", tool: "plow" },
  { id: "combo", name: "På rulle", task: "Få kombo 5", count: "combo", goal: 5, reward: "20 mynt när du börjar", perk: { coins: 20 } },
  { id: "rare", name: "Udda fågel", task: "Hitta ett ord med C, X eller Z", count: "rare", goal: 1, reward: "10 mynt till när du börjar", perk: { coins: 10 } },
  { id: "clean", name: "Bara händerna", task: "Nå etapp 3 utan verktyg", count: "clean", goal: 3, reward: "10 extra mynt per klarad etapp", perk: { bonus: 10 } },
  { id: "many", name: "Ordsamlare", task: "Hitta 200 ord", count: "words", goal: 200, reward: "Frysningen varar 15 sekunder", perk: { freeze: 5 } },
  { id: "long", name: "Långdistans", task: "Hitta ett ord på 7 bokstäver", count: "longest", goal: 7, reward: "Alla verktyg kostar 5 mynt mindre", perk: { discount: 5 } },
  { id: "storm", name: "Stormvarning", task: "Nå etapp 7", count: "stage", goal: 7, reward: "Större bomb: 5 × 5 rutor", perk: { blast: 1 } },
  { id: "peak", name: "Toppen nådd", task: "Få 20 000 poäng i en omgång", count: "score", goal: 20000, reward: "25 mynt till när du börjar", perk: { coins: 25 } },
  { id: "days3", name: "Tänd låga", task: "Spela 3 dagar i rad", count: "streak", goal: 3, reward: "5 extra mynt per klarad etapp", perk: { bonus: 5 } },
  { id: "days7", name: "Veckans hjälte", task: "Spela 7 dagar i rad", count: "streak", goal: 7, reward: "Alla verktyg kostar 3 mynt mindre", perk: { discount: 3 } },
  { id: "days30", name: "Evig eld", task: "Spela 30 dagar i rad", count: "streak", goal: 30, reward: "Första verktyget i varje omgång är gratis", perk: { free: 1 } },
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
