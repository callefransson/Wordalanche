/** The daily streak: find DAILY words in a day, in any round, to keep it going. */
export const DAILY = 8, MAX_FROST = 2;
export interface Streak {
  /** The day the words below were found, as YYYY-MM-DD on the player's own clock. */ day: string;
  words: number;
  /** Days in a row, and the best ever. */ days: number; best: number;
  /** Last day that counts, reached or saved by frost. */ last: string;
  /** Saved-up frost days. Each one covers a missed day by itself. */ frost: number;
  /** Recent days for the week view: reached, or saved by frost. */ done: string[]; iced: string[];
}
export const NO_STREAK: Streak = { day: "", words: 0, days: 0, best: 0, last: "", frost: 0, done: [], iced: [] };

export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const number = (day: string) => { const [y, m, d] = day.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
export const shift = (day: string, by: number) => new Date((number(day) + by) * 864e5).toISOString().slice(0, 10);

/** Brings the streak up to date: uses frost for missed days, or ends it. Returns what happened. */
export function refresh(s: Streak, today: string): "same" | "saved" | "lost" {
  if (s.day !== today) { s.day = today; s.words = 0; }
  if (!s.days) return "same";
  const missed = number(today) - number(s.last) - 1;
  if (missed <= 0) return "same"; // also when the clock has been set back
  if (missed > s.frost) { s.days = 0; return "lost"; }
  for (let i = 1; i <= missed; i++) s.iced.push(shift(s.last, i));
  s.iced = s.iced.slice(-14);
  s.frost -= missed; s.last = shift(today, -1);
  return "saved";
}
export const reached = (s: Streak, today: string) => s.days > 0 && number(s.last) >= number(today);

/** Counts a word. Returns true when it completes the day. */
export function count(s: Streak, today: string): boolean {
  refresh(s, today);
  s.words++;
  if (s.words < DAILY || reached(s, today)) return false;
  s.days++; s.last = today; s.best = Math.max(s.best, s.days);
  s.done = [...s.done, today].slice(-14);
  if (s.days % 7 === 0) s.frost = Math.min(MAX_FROST, s.frost + 1);
  return true;
}
/** Extra start coins for the rest of the day, once today's words are found. */
export const bonus = (s: Streak, today: string) => reached(s, today) ? Math.min(20, s.days * 2) : 0;
