// A simple bot plays full games: checks the rules and how long a game lasts at different skill.
import { readFileSync } from "node:fs";
import { ALPHABETS, LANGS } from "../dist/js/alphabet.js";
import { Game, ROWS } from "../dist/js/game.js";
import { Dictionary } from "../dist/js/words.js";
import { verify } from "../worker/generated/verify.mjs";
const list = f => readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8").split("\n");
for (const lang of LANGS) {
  const abc = ALPHABETS[lang], dict = new Dictionary(list(`${lang}/words.txt`), list(`${lang}/common.txt`), abc);
  // The opening board must hold a whole word along each row.
  for (let n = 0; n < 200; n++) {
    const c = new Game(dict).letters();
    for (let y = 0; y < 3; y++) { const row = c.map(k => k[y]).join(""), a = 3 + (y % 2); if (!dict.has(row.slice(0, a)) || !dict.has(row.slice(a))) throw new Error("bad opening: " + row); }
  }
  // Every honest round must be accepted by the server's check, with exactly the same score.
  const audit = g => {
    if (!g.log.length) return;
    const v = verify(JSON.parse(JSON.stringify(g.log)), w => dict.has(w), abc);
    if (!v || v.score !== g.score || v.stage !== g.stage) throw new Error(`server disagrees: ${JSON.stringify(v)} against ${g.score}, stage ${g.stage}`);
  };
  for (const every of [4, 6, 9, 12, 20]) {
    const r = [];
    for (let n = 0; n < 12; n++) {
      let stuck = 0, looks = 0, worst = 0;
      const g = new Game(dict); let t = 0, next = 3;
      while (!g.over && t < 1500) {
        const a = performance.now(); g.tick(1 / 60); worst = Math.max(worst, performance.now() - a); t += 1 / 60;
        if (t >= next && !g.over) {
          next = t + every; looks++;
          const p = dict.find(g.letters(), 3);
          if (!p) { stuck++; next = t + 1; continue; }
          const before = g.words; p.forEach(([x, y]) => g.touch(g.cols[x][y])); g.submit();
          if (g.words !== before + 1) throw new Error(`a found word was refused: ${p.length} letters, stage ${g.stage}, over ${g.over}`);
        }
        if (g.cols.some(c => c.length > ROWS)) throw new Error("column overflow");
      }
      audit(g);
      r.push([t, g.words, g.score, g.stage, stuck / looks, worst]);
    }
    const avg = i => (r.reduce((s, x) => s + x[i], 0) / r.length);
    console.log(`${lang}: a word every ${every}s: ${avg(0).toFixed(0)}s, ${avg(1).toFixed(0)} words, score ${avg(2).toFixed(0)}, stage ${avg(3).toFixed(1)}, no word ${(avg(4) * 100).toFixed(1)}%, slowest tick ${avg(5).toFixed(1)}ms`);
  }
}
