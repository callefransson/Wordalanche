# Tumblespell

A falling-letters word game for the phone. Swipe to spell words and clear the pile before it reaches the top.

Playable in Swedish and English.

## How to play

- Drag across neighbouring letters (diagonals count) to spell a word. Two-letter words only clear letters and give no points. You can also tap the letters one by one and tap the last one again to send the word.
- Long words and rare letters score more. Finding words quickly in a row builds a combo.
- Words earn coins for a bomb (30), a ten-second freeze (40) or a letter swap (25).
- The first board is made of ready-to-find words. After that every stage is faster, helps less and brings rarer letters, and has its own colours.
- Finding 8 words in a day, in any round, keeps a daily streak going. Every seventh day in a row earns a frost day, which covers a missed day by itself.
- To use the bomb, tap the board to see what it will clear, then tap inside the border to set it off. Or hold, move to aim, and let go. Letting go outside the board cancels.
- Each use makes a tool 50% dearer until the next stage, and the same tool needs 10 seconds before it can be used again. A hinted word gives points but no coins.
- The hint shows a word with arrows from letter to letter. When a pile is close to the top, the most useful tool you can afford lights up.
- The round is saved as you play, so you can close the game and continue later.
- The game ends when a column reaches the top.

- Achievements unlock more tools (hint, shuffle, snow plow) and bonuses. None of them changes what a word is worth, so the leaderboard stays fair.

## Run it

Needs Node.js.

```sh
npm install
npm run dev     # builds, then runs the game and the leaderboard on http://localhost:8787
npm test        # type checks, then a bot plays full games and the server check audits them
```

## Put it online

The game runs on Cloudflare Workers with a D1 database, both within the free plan to start with.

In the Cloudflare dashboard, go to Workers & Pages, choose Create application, pick this GitHub repository and use:

- Project name: `wordalanche` (the game's first name; the address and the database belong to it, so it stays)
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

The database is created on the first deploy, and its table on the first visit. After that, every push to `main` updates the game.

## Address

The game lives at https://tumblespell.com. `src/move.ts` sends anyone who opens the old `workers.dev` address, or the `www` one, to it with their saved progress. Keep both addresses switched on in Cloudflare, or the old links stop working.

## Leaderboard

A finished round sends its words, combos and times. The server (`worker/`) plays the round again from that list and works out the score itself, so made-up words, impossible speed or a wrong score are refused. A determined cheater can still fake a believable round. It stores a nickname, the result and a random id per browser. Players can delete their results under "Om spelet". Daily lists are cleaned up after about a week.

To remove a score by hand, run this in the D1 console: `DELETE FROM scores WHERE name = '...'`.

## Code

TypeScript and canvas, with no game engine or runtime dependencies.

| File | What it does |
| --- | --- |
| `src/game.ts` | All rules: falling, gravity, scoring, combos, tools. No drawing. |
| `src/stages.ts` | Difficulty and colours of each stage |
| `src/achievements.ts` | Achievements and what they unlock |
| `src/streak.ts` | The daily streak |
| `src/alphabet.ts` | The languages: letter values and how often letters fall |
| `src/text/` | Every text in the game, one file per language |
| `src/words.ts` | Scoring, the dictionary, and the word finder |
| `src/draw.ts` | Draws the board, tiles and effects |
| `src/main.ts` | Touch input, menus, saved rounds and records |
| `src/online.ts` | Talks to the leaderboard |
| `src/sound.ts` | Synthesised sound effects |
| `index.html` | Page, styles and menus |
| `worker/` | Leaderboard server and score check |
| `public/` | Word lists, one folder per language |
| `public/icons/`, `public/manifest.json` | App icon and home screen settings. `tools/make_icons.py` draws the icons. |
| `tools/` | Builds the word lists, and the test bot |

To change the difficulty, edit `src/stages.ts`. Tool prices are in `PRICE`, and `COOLDOWN` and `PRICE_STEP` limit how often tools are used, in `src/game.ts`.

## Languages

Each language has its own letters, word list, saved round, records and leaderboard. Achievements, the streak and the nickname are shared. Only the chosen language's words are downloaded.

To add a language: add its letters to `src/alphabet.ts`, its texts to `src/text/`, its word lists to `public/<code>/`, its packed list to `worker/index.ts`, and a button in `index.html`. `npm test` checks that no text is missing and plays full games in every language.

## Word lists

See [THIRD_PARTY.md](THIRD_PARTY.md) for sources and licences. To rebuild, unpack the npm packages `dictionary-sv`, `dictionary-en` and `dictionary-en-gb` and the Python package `wordfreq`, install `msgpack`, and run:

```sh
python3 tools/build_words.py sv <wordfreq/data folder> public/sv <dictionary-sv folder>
python3 tools/build_words.py en <wordfreq/data folder> public/en <dictionary-en folder> <dictionary-en-gb folder>
```
