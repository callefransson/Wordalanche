import type { Text } from "./sv.js";
/** Every English text in the game. */
const n = (v: number) => v.toLocaleString("en-GB");
const many = (v: number, one: string) => `${n(v)} ${one}${v === 1 ? "" : "s"}`;
const days = (d: number) => many(d, "day");
export const en: Text = {
  n,
  static: {
    tag: "Spell fast or get buried.", continue: "Continue", board: "Leaderboard", medals: "Awards", records: "Records", howto: "How to play", about: "About",
    stage: "Stage", words: "Words", score: "Score", coins: "coins", bomb: "Bomb", freeze: "Freeze", swap: "Swap", hint: "Hint", shuffle: "Shuffle", plow: "Plow", back: "Back",
    how1: "Drag your finger across letters that touch, diagonals included.", how2: "Words of three letters or more score. Long words and rare letters score the most.",
    how3: "Words earn coins for tools. Awards unlock more of them.", how4: "Every stage is faster and harder. If a pile reaches the top, the game is over.",
    today: "Today", all: "All time", longest: "Longest streak", frost: "Saved frost days", frostInfo: "Every seventh day in a row earns a frost day. It saves your streak by itself if you miss a day.",
    newRound: "Start a new game?", startNew: "Start new", cancel: "Cancel", privacy: "The leaderboard only stores your nickname, your result and a random id for this browser.", forget: "Remove my results",
    pause: "Paused", restart: "Restart", saveMenu: "Save and go to menu", toBoard: "Add to leaderboard", send: "Send", again: "Play again", toMenu: "To menu",
  },
  labels: { stop: "Pause", board: "Game board", nick: "Nickname", language: "Language" },
  play: "New game", loading: "Loading words…", loadFailed: "The word list could not be loaded",
  sound: { on: "Sound: on", always: "Sound: always", off: "Sound: off" },
  scenes: ["Dusk", "Northern lights", "Midnight", "Dawn", "Winter day", "Sunset", "Storm", "Night of fire"],
  stage: s => `Stage ${s}`, coins: c => `+${c} coins`,
  idle: "Drag across letters to spell a word", hurry: "Find the next word fast for a combo", aimBomb: "Tap where the bomb should go off", aimSwap: "Tap the letter you want to swap",
  clears: w => `${w} clears, but scores nothing`, scored: (w, p, combo) => `${w} +${n(p)}${combo > 1 ? `, combo ${combo}` : ""}`, unknown: w => `${w} is not in the word list`,
  frozen: s => `Frozen for ${s} seconds`, hinted: "There is a word here", shuffled: "The letters are shuffled",
  locked: (task, now, goal) => `To unlock: ${task[0].toLowerCase()}${task.slice(1)} (${n(now)}/${n(goal)})`, alreadyFrozen: "Already frozen", costs: (price, have) => `Costs ${price} coins, you have ${have}`,
  swapFor: l => `Swap ${l} for`, record: s => `Record: ${n(s)}`, saved: (s, p) => `Stage ${s}, ${many(p, "point")}`,
  replace: (s, p) => `You have a saved game on stage ${s} with ${many(p, "point")}. It will be lost if you start a new one.`,
  newRecord: "New record!", over: "The pile reached the top", noWords: "No words this time.",
  summary: (s, w, best, p) => `You reached stage ${s} and found ${many(w, "word")}. Your best was ${best} for ${many(p, "point")}.`,
  stats: { stage: "Highest stage", word: "Best word", games: "Games played" }, bestWord: (w, p) => `${w}, ${many(p, "point")}`,
  award: name => `Award: ${name}`, awards: (done, all) => `${done} of ${all} done`, done: "Done",
  streak: {
    days, row: d => `${days(d)} in a row`, unit: d => d === 1 ? "day in a row" : "days in a row", start: "Start a streak", doneToday: "Done today", today: (w, goal) => `${w}/${goal} words today`,
    first: "Today's words are done!", reached: d => `${days(d)} in a row!`, reward: (c, frost) => `+${c} coins in every new game today${frost ? " and a frost day" : ""}`,
    info: c => `Today's words are done. You get ${c} extra coins in every new game today.`, left: (w, going) => `Find ${w} more ${w === 1 ? "word" : "words"} today to ${going ? "keep your streak alive" : "light the flame"}.`, frost: (f, max) => `${f} of ${max}`,
    saved: "Your streak is saved!", savedInfo: d => `A frost day covered the day you missed. ${days(d)} in a row.`, lost: "A fresh start", lostInfo: (d, goal) => `Your streak of ${days(d)} ended. Find ${goal} words today to start again.`,
    week: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], day: { done: "done", iced: "frost day", open: "not done" },
  },
  online: {
    old: "This game began before the leaderboard existed, so it can't be sent.", sending: "Sending…", fetching: "Loading…", over: "over 1,000", place: (today, all) => `Place ${today} today and ${all} of all time.`,
    emptyToday: "Nobody has played today. Be the first!", empty: "The list is empty. Be the first!", removed: "Your results are removed.", nothing: "You have no results on the leaderboard.", down: "The leaderboard isn't answering right now. Try again.",
    errors: { name: "Pick another nickname: 2–14 letters or numbers.", slow: "Wait a minute and try again.", round: "The server could not approve this game.", missing: "The leaderboard is only in the web version." },
  },
  medals: {
    start: ["First snowball", "Find 10 words", "The Hint tool: shows you a word"],
    five: ["High five", "Find a 5-letter word", "The Shuffle tool: mixes up the letters"],
    dawn: ["Early bird", "Reach stage 4", "The Plow tool: clears the two lowest rows"],
    combo: ["On a roll", "Get a combo of 5", "20 coins when you start"],
    rare: ["Odd bird", "Find a word with J, Q, X or Z", "10 more coins when you start"],
    clean: ["Bare hands", "Reach stage 3 without tools", "10 extra coins per cleared stage"],
    many: ["Word collector", "Find 200 words", "Freeze lasts 15 seconds"],
    long: ["Long distance", "Find a 7-letter word", "All tools cost 5 coins less"],
    storm: ["Storm warning", "Reach stage 7", "Bigger bomb: 5 × 5 squares"],
    peak: ["Summit", "Score 20,000 in one game", "25 more coins when you start"],
    days3: ["Lit flame", "Play 3 days in a row", "5 extra coins per cleared stage"],
    days7: ["Hero of the week", "Play 7 days in a row", "All tools cost 3 coins less"],
    days30: ["Eternal fire", "Play 30 days in a row", "The first tool in every game is free"],
  },
};
