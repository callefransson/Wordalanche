// A simple bot plays full games: checks the rules and how long a game lasts at different skill.
import { readFileSync } from "node:fs";
import { Game, ROWS } from "../dist/js/game.js";
import { Dictionary } from "../dist/js/words.js";
const list = f => readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8").split("\n");
const dict = new Dictionary(list("words.txt"), list("common.txt"));
for (const every of [6, 9, 12, 20]) {
  const r = [];
  for (let n = 0; n < 12; n++) {
    let stuck = 0, looks = 0, worst = 0;
    const g = new Game(dict); let t = 0, next = 3;
    while (!g.over && t < 1500) {
      const a = performance.now(); g.tick(1 / 60); worst = Math.max(worst, performance.now() - a); t += 1 / 60;
      if (t >= next) {
        next = t + every; looks++;
        const p = dict.find(g.letters());
        if (!p) { stuck++; next = t + 1; continue; }
        const before = g.words; p.forEach(([x, y]) => g.touch(g.cols[x][y])); g.submit();
        if (g.words !== before + 1) throw new Error("a found word was refused");
      }
      if (g.cols.some(c => c.length > ROWS)) throw new Error("column overflow");
    }
    r.push([t, g.words, g.score, g.level, stuck / looks, worst]);
  }
  const avg = i => (r.reduce((s, x) => s + x[i], 0) / r.length);
  console.log(`a word every ${every}s: ${avg(0).toFixed(0)}s, ${avg(1).toFixed(0)} words, score ${avg(2).toFixed(0)}, level ${avg(3).toFixed(1)}, no word ${(avg(4) * 100).toFixed(1)}%, slowest tick ${avg(5).toFixed(1)}ms`);
}
