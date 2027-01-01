export type Lang = "sv" | "en";
export const LANGS: Lang[] = ["sv", "en"];
/** What a language's letters are worth and how often they fall, per roughly 100 drops. */
export interface Alphabet { lang: Lang; value: Record<string, number>; freq: Record<string, number>; letters: string[]; vowels: string; /** Letters for the "rare letter" achievement. */ rare: RegExp }
const make = (lang: Lang, value: Record<string, number>, freq: Record<string, number>, vowels: string, rare: RegExp): Alphabet => ({ lang, value, freq, vowels, rare, letters: Object.keys(value) });

export const ALPHABETS: Record<Lang, Alphabet> = {
  // Q and W are left out of Swedish: almost no words use them.
  sv: make("sv", {
    a: 1, b: 3, c: 8, d: 1, e: 1, f: 3, g: 2, h: 3, i: 1, j: 7, k: 3, l: 2, m: 3, n: 1, o: 2,
    p: 4, r: 1, s: 1, t: 1, u: 4, v: 3, x: 8, y: 7, z: 8, å: 4, ä: 4, ö: 4,
  }, {
    a: 10, e: 10, i: 6, o: 5, u: 2.5, y: 1, å: 1.8, ä: 2, ö: 1.7,
    r: 8.5, n: 8, t: 8, s: 6.5, l: 5.5, d: 4.5, k: 4, g: 3.5, m: 3.5, v: 2.3, f: 2, p: 2.2, h: 2, b: 2, j: 0.8, c: 0.5, x: 0.35, z: 0.25,
  }, "aeiouyåäö", /[cxz]/),
  en: make("en", {
    a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5, l: 1, m: 3, n: 1, o: 1,
    p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4, w: 4, x: 8, y: 4, z: 10,
  }, {
    a: 9, e: 12, i: 8, o: 8, u: 3.8,
    t: 7, n: 6.5, r: 6.5, s: 6, l: 5, d: 4, g: 2.8, h: 3, c: 2.8, m: 2.7, p: 2.5, b: 2.1, f: 2, w: 2, y: 2, v: 1.3, k: 1.5, x: 0.35, j: 0.4, q: 0.15, z: 0.3,
  }, "aeiou", /[jqxz]/),
};
