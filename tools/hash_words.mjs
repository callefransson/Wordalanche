// Packs the word lists into sorted 32-bit hashes, so the server can check words without loading megabytes of text.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LANGS } from "../dist/js/alphabet.js";
import { hash } from "../dist/js/words.js";
mkdirSync("worker/generated", { recursive: true });
for (const lang of LANGS) {
  const words = readFileSync(`public/${lang}/words.txt`, "utf8").split("\n").filter(w => w.length > 2);
  writeFileSync(`worker/generated/${lang}.bin`, new Uint8Array(Uint32Array.from(words, hash).sort().buffer));
  console.log(`${lang}: ${words.length} words packed`);
}
