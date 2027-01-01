// Checks the bomb's area, the hint's path and the advice near the top, in both languages.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ALPHABETS, LANGS } from "../dist/js/alphabet.js";
import { COLS, Game, NO_PERKS, ROWS } from "../dist/js/game.js";
import { Dictionary } from "../dist/js/words.js";
const list = f => readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8").split("\n");
const tools = ["bomb", "freeze", "swap", "hint", "shuffle", "plow"];
for (const lang of LANGS) {
  const dict = new Dictionary(list(`${lang}/words.txt`), list(`${lang}/common.txt`), ALPHABETS[lang]);
  const game = (heights, perks = {}) => {
    const g = new Game(dict, () => {}, Math.random, undefined, { ...NO_PERKS, tools, ...perks });
    g.cols = heights.map((h, x) => Array.from({ length: h }, (_, y) => ({ id: x * 20 + y, ch: "aeirstnlodkmgu"[Math.floor(Math.random() * 14)], y, v: 0 })));
    g.coins = 500; return g;
  };
  for (const blast of [0, 1]) for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    const g = game(Array(COLS).fill(ROWS - 1), { blast }), a = g.blastArea(c, r);
    assert.ok(a.col >= 0 && a.row >= 0 && a.col + a.side <= COLS && a.row + a.side <= ROWS, "always full size inside the board");
    assert.ok(c >= a.col && c < a.col + a.side && r >= a.row && r < a.row + a.side, "the aimed square is always inside");
    const want = g.inBlast(c, r).length, before = g.cols.flat().length;
    assert.ok(g.bomb(c, r)); assert.equal(before - g.cols.flat().length, want, "clears exactly what was shown");
  }
  let g = game([6, 1, 6, 0, 0, 0, 0]); g.bomb(1, 0); assert.deepEqual(g.cols.map(c => c.length), [3, 0, 3, 0, 0, 0, 0], "a low pile between two towers hits both towers");
  g = game([0, 0, 0, 0, 0, 0, 5]); assert.equal(g.bomb(1, 4), false); assert.equal(g.coins, 500, "an empty blast is free");
  let worst = 0;
  for (let i = 0; i < 400; i++) {
    g = game(Array.from({ length: COLS }, () => Math.floor(Math.random() * 9))); let tiles = null; g.emit = e => { if (e.type === "hint") tiles = e.tiles; };
    const t = performance.now(), got = g.hint(); worst = Math.max(worst, performance.now() - t);
    if (!got) { assert.equal(g.coins, 500, "no hint, no cost"); continue; }
    tiles.forEach(t => g.touch(t)); assert.equal(g.path.length, tiles.length, "every step can be dragged"); assert.ok(g.valid, `${g.word} must be accepted`);
  }
  const near = ROWS - 2;
  assert.equal(game([1, 1, near, 1, 1, 1, 1]).advice(), "bomb"); assert.equal(game([near, 1, 1, 1, 1, 1, near]).advice(), "plow"); assert.equal(game([1, 1, near - 1, 1, 1, 1, 1]).advice(), null);
  g = game([1, 1, near, 1, 1, 1, 1]); g.coins = 20; assert.equal(g.advice(), "hint"); g.coins = 5; assert.equal(g.advice(), null, "never suggests what you cannot afford"); g.coins = 500; g.frozen = 5; assert.equal(g.advice(), null);
  console.log(`${lang}: tools ok, slowest hint ${worst.toFixed(0)} ms`);
}
