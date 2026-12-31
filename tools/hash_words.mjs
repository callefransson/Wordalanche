// Packs the word list into sorted 32-bit hashes, so the server can check words without loading 3 MB of text.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { hash } from "../dist/js/words.js";
const words = readFileSync("public/words.txt", "utf8").split("\n").filter(w => w.length > 2);
mkdirSync("worker/generated", { recursive: true });
writeFileSync("worker/generated/words.bin", new Uint8Array(Uint32Array.from(words, hash).sort().buffer));
console.log(`${words.length} words packed`);
