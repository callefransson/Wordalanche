"""Builds public/words.txt (every accepted word) and public/common.txt (well-known
words used to keep the board solvable).
Usage: python3 build_words.py <dictionary-sv dir> <wordfreq data dir> <out dir>"""
import re, sys, gzip, collections, msgpack
src, wf, out = sys.argv[1:4]
rules = collections.defaultdict(list)
for l in open(f"{src}/index.aff", encoding="utf-8"):
    p = l.split()
    if len(p) >= 5 and p[0] in ("SFX", "PFX"):
        strip = "" if p[2] == "0" else p[2]
        add, _, cont = p[3].partition("/")
        rules[p[1]].append((p[0], strip, "" if add == "0" else add, re.compile(p[4] + "$" if p[0] == "SFX" else "^" + p[4]), cont))
OK = re.compile(r"^[abcdefghijklmnoprstuvxyzåäö]{3,10}$")
# Two-letter words are picked by hand: the dictionary mixes them with units and abbreviations.
TWO = """ah aj al ar as av ax be bi bo bu by bä da de di do du dy då dö ed ej ek el en er ex fe fy få fä ge gå
    ha he ho hu hy hå hö id il in is ja jo ju ko kö la le li lo ly lä mo mu må mö ni nu ny nå nä oh oj ok
    om os på ro rå sa se si so sy så ta te to tu ty tå tö ur ut uv va ve vi vy yl yr åh åk ål ån år ås åt äh än är ät öh ök öl öm ön ös""".split()
words, rude = set(), set()
def emit(w, f):
    w = w.replace("é", "e")
    if OK.match(w) and re.search("[aeiouyåäö]", w):
        words.add(w)
        if "!" in f: rude.add(w)
def expand(w, flags, depth=0):
    if not set(flags) & set("¤Z%"): emit(w, flags)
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
for l in open(f"{src}/index.dic", encoding="utf-8"):
    w, _, f = l.split("\t")[0].strip().partition("/")
    if w and w == w.lower() and not re.search(r"[\d.:\-]", w): expand(w, f)
common = []
for i, b in enumerate(msgpack.load(gzip.open(f"{wf}/large_sv.msgpack.gz"), raw=False)[1:]):
    for w in b:
        if w in words and w not in rude and len(w) <= 7: common.append(w)
common = common[:9000]
open(f"{out}/words.txt", "w").write("\n".join(sorted(words | set(TWO))))
open(f"{out}/common.txt", "w").write("\n".join(common))
print(len(words), len(rude), len(common), common[:20], common[-20:])
for w in "hus huset kvarts bil bilar springa sprang älg älgen räv ö sjö katt hund bröd zebra åka gick vackra xylofon jul julen är och yxa zon".split(): print(w, w in words, end="; ")
print(); print([w for w in sorted(words) if len(w)==3][::9])
