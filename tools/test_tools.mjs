// Checks the bomb's area, the hint's path and the advice near the top, in both languages.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ALPHABETS, LANGS } from "../dist/js/alphabet.js";
import { COLS, COOLDOWN, Game, NO_PERKS, ROWS } from "../dist/js/game.js";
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
  // Price rises with each use, falls back at the next stage, and a tool must rest in between.
  const full = Array(COLS).fill(6), rest = g => { for (let t = 0; t < COOLDOWN + 0.1; t += 0.1) { g.frozen = 1; g.tick(0.1); } };
  g = game(full); assert.equal(g.price("bomb"), 30); g.bomb(3, 3); assert.equal(g.coins, 470); assert.equal(g.price("bomb"), 45); assert.equal(g.price("hint"), 15, "other tools keep their price");
  assert.equal(g.bomb(3, 3), false, "still resting"); assert.equal(g.coins, 470); assert.ok(g.can("plow"), "other tools are ready");
  const copy = new Game(dict, () => {}, Math.random, JSON.parse(JSON.stringify(g.save())), g.perks); assert.equal(copy.price("bomb"), 45, "survives saving"); assert.equal(copy.can("bomb"), false, "so does the rest");
  rest(g); assert.ok(g.bomb(3, 1)); assert.equal(g.coins, 425); assert.equal(g.price("bomb"), 60);
  g = game(full, { free: 1, discount: 5 }); assert.equal(g.price("bomb"), 0); g.bomb(3, 3); assert.equal(g.coins, 500); assert.equal(g.price("bomb"), 25, "a free tool does not raise the price");
  // Hinted words score but earn nothing. Other words still do.
  for (const how of ["whole", "saved"]) {
    do g = game(Array.from({ length: COLS }, () => 4)); while (!g.hint());
    if (how === "saved") g = new Game(dict, () => {}, Math.random, JSON.parse(JSON.stringify(g.save())), g.perks);
    let word = null; g.emit = e => { if (e.type === "word") word = e; };
    g.hinted.slice().forEach(t => g.touch(t)); const coins = g.coins, points = g.score; g.submit();
    assert.equal(word.coins, 0); assert.equal(g.coins, coins, `${how}: no coins`); assert.ok(g.score > points, "but points");
  }
  g = game([0, 0, 0, 0, 0, 0, 0]); [...(lang === "sv" ? "hus" : "sun")].forEach((ch, x) => g.cols[x].push({ id: x, ch, y: 0, v: 0 })); g.found = g.rules.goal - 1; g.uses = { bomb: 3 }; g.cols.slice(0, 3).forEach(c => g.touch(c[0])); g.submit();
  assert.equal(g.stage, 2); assert.equal(g.price("bomb"), 30, "a new stage resets prices"); assert.ok(g.coins > 515, "an ordinary word earns coins");

  const near = ROWS - 2;
  assert.equal(game([1, 1, near, 1, 1, 1, 1]).advice(), "bomb"); assert.equal(game([near, 1, 1, 1, 1, 1, near]).advice(), "plow"); assert.equal(game([1, 1, near - 1, 1, 1, 1, 1]).advice(), null);
  g = game([1, 1, near, 1, 1, 1, 1]); g.coins = 20; assert.equal(g.advice(), "hint"); g.coins = 5; assert.equal(g.advice(), null, "never suggests what you cannot afford"); g.coins = 500; g.frozen = 5; assert.equal(g.advice(), null);
  console.log(`${lang}: tools ok, slowest hint ${worst.toFixed(0)} ms`);
}
