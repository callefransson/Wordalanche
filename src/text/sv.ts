/** Every Swedish text in the game. `static` fills the elements marked data-t in index.html. */
const n = (v: number) => v.toLocaleString("sv-SE");
const days = (d: number) => `${n(d)} ${d === 1 ? "dag" : "dagar"}`;
export const sv = {
  n,
  static: {
    tag: "Stava snabbt eller bli begravd.", continue: "Fortsätt", board: "Topplista", medals: "Utmärkelser", records: "Rekord", howto: "Så spelar du", about: "Om spelet", support: "Stöd spelet", supportInfo: "Spelet är gratis. Vill du bjuda på en kaffe hjälper det mig att bygga vidare. Det ger inga fördelar i spelet.",
    stage: "Etapp", words: "Ord", score: "Poäng", coins: "mynt", bomb: "Bomb", freeze: "Frys", swap: "Byt", hint: "Tips", shuffle: "Blanda", plow: "Plog", back: "Tillbaka",
    how1: "Dra fingret över bokstäver som ligger intill varandra, även snett.", how2: "Ord på minst tre bokstäver ger poäng. Långa ord och ovanliga bokstäver ger mest.",
    how3: "Orden ger mynt till verktyg. Varje gång du använder ett blir det dyrare, tills nästa etapp.", how4: "Varje etapp går snabbare och blir svårare. Når en stapel toppen är spelet slut.",
    today: "Idag", all: "Genom tiderna", longest: "Längsta svit", frost: "Sparade frostdagar", frostInfo: "Var sjunde dag i rad ger en frostdag. Den räddar sviten av sig själv om du missar en dag.",
    newRound: "Börja en ny omgång?", startNew: "Börja ny", cancel: "Avbryt", privacy: "Topplistan sparar bara ditt smeknamn, ditt resultat och ett slumpat id för den här webbläsaren.", forget: "Ta bort mina resultat",
    pause: "Paus", restart: "Börja om", saveMenu: "Spara och gå till menyn", toBoard: "Till topplistan", send: "Skicka", again: "Spela igen", toMenu: "Till menyn",
  },
  labels: { stop: "Pausa", board: "Spelplan", nick: "Smeknamn", language: "Språk" },
  /** Six letters that fall behind the menu. */
  rain: "SNÖRAS",
  play: "Nytt spel", loading: "Laddar ordlistan…", loadFailed: "Ordlistan kunde inte laddas",
  sound: { on: "Ljud: på", always: "Ljud: alltid", off: "Ljud: av" },
  scenes: ["Skymning", "Norrsken", "Midnatt", "Gryning", "Vinterdag", "Solnedgång", "Storm", "Eldnatt"],
  stage: (s: number) => `Etapp ${s}`, coins: (c: number) => `+${c} mynt`,
  idle: "Dra över bokstäver som bildar ord", hurry: "Hitta nästa ord snabbt för kombo", aimBomb: "Tryck eller håll för att sikta", aimHold: "Släpp för att spränga", aimAgain: "Tryck igen för att spränga", bombEmpty: "Där finns inget att spränga", aimSwap: "Tryck på bokstaven du vill byta",
  clears: (w: string) => `${w} rensar, men ger inga poäng`, scored: (w: string, p: number, combo: number) => `${w} +${n(p)}${combo > 1 ? `, kombo ${combo}` : ""}`, unknown: (w: string) => `${w} finns inte i ordlistan`,
  frozen: (s: number) => `Fryst i ${s} sekunder`, hinted: (w: string) => `Följ pilarna: ${w}`, noHint: "Hittar inget ord just nu", rescue: (tool: string) => `Nära toppen! Använd ${tool}`, shuffled: "Bokstäverna är omkastade",
  locked: (task: string, now: number, goal: number) => `Lås upp: ${task.toLowerCase()} (${n(now)}/${n(goal)})`, noCoins: ", inga mynt", cooling: (tool: string, s: number) => `${tool} är redo om ${s} s`, alreadyFrozen: "Redan fryst", costs: (price: number, have: number) => `Kostar ${price} mynt, du har ${have}`,
  swapFor: (l: string) => `Byt ${l} mot`, record: (s: number) => `Rekord: ${n(s)}`, saved: (s: number, p: number) => `Etapp ${s}, ${n(p)} poäng`,
  replace: (s: number, p: number) => `Du har en sparad omgång på etapp ${s} med ${n(p)} poäng. Den försvinner om du börjar en ny.`,
  newRecord: "Nytt rekord!", over: "Raset nådde toppen", noWords: "Inga ord den här gången.",
  summary: (s: number, w: number, best: string, p: number) => `Du nådde etapp ${s} och hittade ${n(w)} ord. Bästa ordet var ${best} med ${n(p)} poäng.`,
  stats: { stage: "Högsta etapp", word: "Bästa ord", games: "Spelade omgångar" }, bestWord: (w: string, p: number) => `${w}, ${n(p)} poäng`,
  award: (name: string) => `Utmärkelse: ${name}`, awards: (done: number, all: number) => `${done} av ${all} klara`, done: "Klar",
  streak: {
    days, row: (d: number) => `${days(d)} i rad`, unit: (d: number): string => d === 1 ? "dag i rad" : "dagar i rad", start: "Starta en svit", doneToday: "Klart idag", today: (w: number, goal: number) => `${w}/${goal} ord idag`,
    first: "Dagens ord klara!", reached: (d: number) => `${days(d)} i rad!`, reward: (c: number, frost: boolean) => `+${c} mynt i varje ny omgång idag${frost ? " och en frostdag" : ""}`,
    info: (c: number) => `Dagens ord är klara. Du får ${c} extra mynt i varje ny omgång idag.`, left: (w: number, going: boolean) => `Hitta ${w} ord till idag för att ${going ? "hålla sviten vid liv" : "tända lågan"}.`, frost: (f: number, max: number) => `${f} av ${max}`,
    saved: "Din svit är räddad!", savedInfo: (d: number) => `En frostdag täckte dagen du missade. ${days(d)} i rad.`, lost: "Ny chans", lostInfo: (d: number, goal: number) => `Din svit på ${days(d)} tog slut. Hitta ${goal} ord idag och börja om.`,
    week: ["Måndag", "Tisdag", "Onsdag", "Torsdag", "Fredag", "Lördag", "Söndag"], day: { done: "klar", iced: "frostdag", open: "inte klar" },
  },
  online: {
    old: "Omgången började innan topplistan fanns, så den kan inte skickas.", sending: "Skickar…", fetching: "Hämtar…", over: "över 1 000", place: (today: string, all: string) => `Plats ${today} idag och ${all} genom tiderna.`,
    emptyToday: "Ingen har spelat idag. Bli först!", empty: "Listan är tom. Bli först!", removed: "Dina resultat är borttagna.", nothing: "Du har inga resultat på topplistan.", down: "Topplistan svarar inte just nu. Försök igen.",
    errors: { name: "Välj ett annat smeknamn: 2–14 bokstäver eller siffror.", slow: "Vänta en minut och försök igen.", round: "Servern kunde inte godkänna omgången.", missing: "Topplistan finns bara i webbversionen." } as Record<string, string>,
  },
  /** Name, task and reward for each achievement. */
  medals: {
    start: ["Första snöbollen", "Hitta 10 ord", "Verktyget Tips: visar ett ord"],
    five: ["Fem i rad", "Hitta ett ord på 5 bokstäver", "Verktyget Blanda: kastar om bokstäverna"],
    dawn: ["Morgonpigg", "Nå etapp 4", "Verktyget Plog: rensar de två nedersta raderna"],
    combo: ["På rulle", "Få kombo 5", "20 mynt när du börjar"],
    rare: ["Udda fågel", "Hitta ett ord med C, X eller Z", "10 mynt till när du börjar"],
    clean: ["Bara händerna", "Nå etapp 3 utan verktyg", "10 extra mynt per klarad etapp"],
    many: ["Ordsamlare", "Hitta 200 ord", "Frysningen varar 15 sekunder"],
    long: ["Långdistans", "Hitta ett ord på 7 bokstäver", "Alla verktyg kostar 5 mynt mindre"],
    storm: ["Stormvarning", "Nå etapp 7", "Större bomb: 5 × 5 rutor"],
    peak: ["Toppen nådd", "Få 20 000 poäng i en omgång", "25 mynt till när du börjar"],
    days3: ["Tänd låga", "Spela 3 dagar i rad", "5 extra mynt per klarad etapp"],
    days7: ["Veckans hjälte", "Spela 7 dagar i rad", "Alla verktyg kostar 3 mynt mindre"],
    days30: ["Evig eld", "Spela 30 dagar i rad", "Första verktyget i varje omgång är gratis"],
  } as Record<string, [string, string, string]>,
};
/** Other languages must have exactly the same texts. */
export type Text = typeof sv;
