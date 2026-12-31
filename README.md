# Wordalanche

A falling-letters word game for the phone. Swipe to spell words and clear the pile before it reaches the top.

Currently in Swedish, with English planned.

## How to play

- Drag across neighbouring letters (diagonals count) to spell a word of three or more letters. You can also tap the letters one by one and tap the last one again to send the word.
- Long words and rare letters score more. Finding words quickly in a row builds a combo.
- Words earn coins for a bomb (30), a ten-second freeze (40) or a letter swap (25).
- Letters fall faster every eight words. The game ends when a column reaches the top.

## Run it

Needs Node.js, and Python 3 for the local server.

```sh
npm install
npm run build
npm run serve   # http://localhost:8080
npm test        # a bot plays full games to check the rules and the difficulty
```

## Code

TypeScript and canvas, with no game engine or runtime dependencies.

| File | What it does |
| --- | --- |
| `src/game.ts` | All rules: falling, gravity, scoring, combos, power-ups. No drawing. |
| `src/words.ts` | Letter values and frequencies, the dictionary, and the word finder |
| `src/draw.ts` | Draws the board, tiles and effects |
| `src/main.ts` | Touch input, menus and saved record |
| `src/sound.ts` | Synthesised sound effects |
| `index.html` | Page, styles and menus |
| `public/` | Word lists |
| `tools/build_words.py` | Rebuilds the word lists |
| `tools/simulate.mjs` | The test bot |

To change the difficulty, start with `pace`, `PRICE` and `WORDS_PER_LEVEL` in `src/game.ts`.

## Word lists

See [THIRD_PARTY.md](THIRD_PARTY.md) for sources and licences. To rebuild, unpack the npm package `dictionary-sv` and the Python package `wordfreq`, install `msgpack`, and run:

```sh
python3 tools/build_words.py <dictionary-sv folder> <wordfreq/data folder> public
```
