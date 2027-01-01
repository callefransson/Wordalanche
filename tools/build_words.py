"""Builds words.txt (every accepted word) and common.txt (well-known words used to keep
the board solvable) for one language.
Usage: python3 build_words.py sv|en <wordfreq data dir> <out dir> <dictionary dir> [<dictionary dir>...]
English takes two dictionaries, American and British, so both spellings count."""
import re, sys, gzip, collections, msgpack
lang, wf, out, *sources = sys.argv[1:]
rules = collections.defaultdict(list)
def read_rules(src):
  rules.clear()
  for l in open(f"{src}/index.aff", encoding="utf-8"):
      p = l.split()
      if len(p) >= 5 and p[0] in ("SFX", "PFX"):
          strip = "" if p[2] == "0" else p[2]
          add, _, cont = p[3].partition("/")
          rules[p[1]].append((p[0], strip, "" if add == "0" else add, re.compile(p[4] + "$" if p[0] == "SFX" else "^" + p[4]), cont))
OK = re.compile({"sv": r"^[a-pr-vx-zåäö]{3,10}$", "en": r"^[a-z]{3,10}$"}[lang])
SKIP = {"sv": "¤Z%", "en": "c"}[lang]  # flags for parts that are not words on their own
# Two-letter words are picked by hand: the dictionary mixes them with units and abbreviations.
TWO = {"sv": """ah aj al ar as av ax be bi bo bu by bä da de di do du dy då dö ed ej ek el en er ex fe fy få fä ge gå
    ha he ho hu hy hå hö id il in is ja jo ju ko kö la le li lo ly lä mo mu må mö ni nu ny nå nä oh oj ok
    om os på ro rå sa se si so sy så ta te to tu ty tå tö ur ut uv va ve vi vy yl yr åh åk ål ån år ås åt äh än är ät öh ök öl öm ön ös""", "en": """ab ad ah am an as at aw ax be by do eh em er go ha he hi hm ho id if in is it la lo ma me mi mu my no of oh oi on or
    ow ox pa pi qi re sh so to uh um up us we ye yo za"""}[lang].split()
# Valid words that the game should never suggest by itself.
NEVER = {"sv": [], "en": "ass asses asshole pussy porn porno rape raped rapist rapists nazi nazis negro negroes whore whores slut sluts dildo penis vagina boobs tits cock cocks dick dicks bitch bitches bastard shit fuck cunt fag fags retard retards slave slaves hitler sperm semen orgasm anal anus homo homos dyke dykes tranny suicide".split()}[lang]
words, rude = set(), set()
def emit(w, f):
    w = w.replace("é", "e")
    if OK.match(w) and re.search("[aeiouyåäö]", w):
        words.add(w)
        if "!" in f: rude.add(w)
def expand(w, flags, depth=0):
    if not set(flags) & set(SKIP): emit(w, flags)
    if depth > 1: return
    for f in flags:
        for kind, strip, add, cond, cont in rules.get(f, ()):
            if kind == "SFX" and w.endswith(strip) and cond.search(w):
                n = w[:len(w)-len(strip)] + add
            elif kind == "PFX" and w.startswith(strip) and cond.search(w):
                n = add + w[len(strip):]
            else: continue
            if cont: expand(n, cont + ("!" if "!" in flags else ""), depth + 1)
            else: emit(n, "!" if "!" in flags else "")
            if lang == "en" and kind == "SFX": # English prefixes also go on inflected forms: re + heat + ed
                for p in flags:
                    for k, st, ad, co, _ in rules.get(p, ()):
                        if k == "PFX" and n.startswith(st) and co.search(n): emit(ad + n[len(st):], "!" if "!" in flags else "")
for src in sources:
    read_rules(src)
    for l in open(f"{src}/index.dic", encoding="utf-8"):
        w, _, f = l.split("\t")[0].strip().partition("/")
        if w and w == w.lower() and not re.search(r"[\d.:\-]", w): expand(w, f)
common = []
for i, b in enumerate(msgpack.load(gzip.open(f"{wf}/large_{lang}.msgpack.gz"), raw=False)[1:]):
    for w in b:
        if w in words and w not in rude and w not in NEVER and len(w) <= 7: common.append(w)
common = common[:9000]
open(f"{out}/words.txt", "w").write("\n".join(sorted(words | set(TWO))))
open(f"{out}/common.txt", "w").write("\n".join(common))
print(lang, len(words), "words,", len(common), "common")
