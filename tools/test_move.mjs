// Carrying progress over from an old address: nothing may be lost, doubled or mixed up.
import assert from "node:assert/strict";
import { isOld, merge } from "../dist/js/move.js";
const j = JSON.stringify, K = k => `ordras.${k}`, S = (days, last, done, extra = {}) => j({ day: last, words: 8, days, best: days, last, frost: 0, done, iced: [], ...extra });
const old = { [K("best")]: "500", [K("en.best")]: "90", [K("stats")]: j({ games: 4, stage: 6, word: "fjäll", points: 88 }), [K("round")]: j({ cols: [], score: 70 }), [K("name")]: "Kalle", [K("player")]: "old-id", [K("sound")]: "off",
  [K("progress")]: j({ words: 50, longest: 6, combo: 4, stage: 6, score: 500, rare: 2, clean: 1, streak: 3, done: ["start", "five"] }), [K("streak")]: S(3, "2027-01-01", ["2026-12-30", "2026-12-31", "2027-01-01"]) };
assert.deepEqual(merge({}, old)[K("round")], old[K("round")]);
let m = merge({}, old); for (const k of Object.keys(old)) assert.deepEqual(k === K("best") || !/^[{]/.test(old[k]) ? m[k] : JSON.parse(m[k]), /^[{]/.test(old[k]) ? JSON.parse(old[k]) : old[k], `a new player gets ${k} unchanged`);
// Someone who had already tried the new address the day after.
const here = { [K("best")]: "120", [K("stats")]: j({ games: 1, stage: 7, word: "ko", points: 9 }), [K("player")]: "new-id", [K("sound")]: "on", [K("progress")]: j({ words: 8, longest: 3, combo: 6, stage: 7, score: 120, rare: 0, clean: 0, streak: 1, done: ["start", "combo"] }), [K("streak")]: S(1, "2027-01-02", ["2027-01-02"]) };
m = merge(here, old);
assert.equal(m[K("best")], "500"); assert.equal(m[K("player")], "old-id"); assert.equal(m[K("name")], "Kalle"); assert.equal(m[K("sound")], "on");
assert.deepEqual(JSON.parse(m[K("stats")]), { games: 5, stage: 7, word: "fjäll", points: 88 });
const p = JSON.parse(m[K("progress")]); assert.equal(p.words, 58); assert.equal(p.combo, 6); assert.equal(p.longest, 6); assert.deepEqual(p.done.sort(), ["combo", "five", "start"]);
const s = JSON.parse(m[K("streak")]); assert.equal(s.days, 4, "the streak goes on across the move"); assert.equal(s.last, "2027-01-02"); assert.equal(s.best, 4);
// A gap between the two ends the old streak but keeps the best.
const g = JSON.parse(merge({ [K("streak")]: S(2, "2027-01-09", ["2027-01-08", "2027-01-09"]) }, old)[K("streak")]); assert.equal(g.days, 2); assert.equal(g.best, 3);
// The same day at both counts once.
assert.equal(JSON.parse(merge({ [K("streak")]: S(1, "2027-01-01", ["2027-01-01"]) }, old)[K("streak")]).days, 3);
// Words for today at the new address only, before the day is done.
const t = JSON.parse(merge({ [K("streak")]: j({ day: "2027-01-02", words: 5, days: 0, best: 0, last: "", frost: 0, done: [], iced: [] }) }, old)[K("streak")]); assert.equal(t.days, 3); assert.equal(t.words, 5);
// A player with a name and a better score at the new address keeps their place there.
assert.equal(merge({ ...here, [K("name")]: "Ny", [K("best")]: "900" }, old)[K("player")], "new-id");
assert.doesNotThrow(() => merge({}, { [K("streak")]: "broken", [K("progress")]: "[1", [K("stats")]: "null", [K("best")]: "x" }));
assert.ok(isOld({ hostname: "wordalanche.calle-fransson.workers.dev", protocol: "https:" })); assert.ok(!isOld({ hostname: "abc-wordalanche.calle-fransson.workers.dev", protocol: "https:" })); assert.ok(!isOld({ hostname: "tumblespell.com", protocol: "https:" })); assert.ok(isOld({ hostname: "tumblespell.com", protocol: "http:" })); assert.ok(!isOld({ hostname: "localhost", protocol: "http:" }));
console.log("move ok");
