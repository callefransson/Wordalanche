// Every marked text in the page must exist in every language, and no language may have spare or empty ones.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sv } from "../dist/js/text/sv.js";
import { en } from "../dist/js/text/en.js";
import { ALPHABETS } from "../dist/js/alphabet.js";
import { ACHIEVEMENTS } from "../dist/js/achievements.js";
import { SCENES } from "../dist/js/stages.js";
const used = new Set([...readFileSync("index.html", "utf8").matchAll(/data-t="(\w+)"/g)].map(m => m[1]));
const shape = (o, p = "") => Object.entries(o).flatMap(([k, v]) => v && typeof v === "object" ? shape(v, `${p}${k}.`) : [`${p}${k}:${typeof v}`]).sort();
assert.deepEqual(shape(en), shape(sv), "the languages differ");
for (const [name, t] of Object.entries({ sv, en })) {
  assert.deepEqual([...used].sort(), Object.keys(t.static).sort(), `${name}: page and texts differ`);
  for (const a of ACHIEVEMENTS) assert.equal(t.medals[a.id]?.length, 3, `${name}: ${a.id}`);
  assert.equal(t.rain.length, 6); for (const l of t.rain.toLowerCase()) assert.ok(l in ALPHABETS[name].value, `${name}: ${l} is not in the alphabet`);
  assert.equal(t.scenes.length, SCENES.length); assert.equal(t.streak.week.length, 7);
}
assert.ok(!/[åäö]/i.test(JSON.stringify(en)), "Swedish letters in the English text");
console.log("texts ok");
