"""Builds js/recommended.js: the recommended relics for each character.

Source: Fribbels HSR Optimizer (MIT licence), each character's file under
src/lib/conditionals/character/. From each file it takes:
  - scoring.stats  -> how much each substat matters (1 = very, 0 = not at all)
  - scoring.parts  -> recommended main stats for body, feet, sphere and rope
  - simulation.relicSets / ornamentSets -> the sets picked by hand for that
    character (the generic "...SPREAD_" filler lists are skipped)

Run:  python tools/build_recommended.py
It downloads the files from the commit pinned below, so the result only
changes when SHA is changed on purpose.
"""
import json, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SHA = "2924a8874f47884b1035a7ca37ee5cb1f83f8217"  # fribbels/hsr-optimizer main, 2026-12-03
REPO = "https://raw.githubusercontent.com/fribbels/hsr-optimizer/" + SHA + "/"
TREE = "https://api.github.com/repos/fribbels/hsr-optimizer/git/trees/" + SHA + "?recursive=1"
ROOT = Path(__file__).resolve().parent.parent

# Fribbels' stat names -> this site's names. Anything missing (SPD%, Elation) is ignored.
STAT = {
    "ATK_P": "ATK%", "ATK": "ATK", "BE": "Break Effect", "CD": "CRIT DMG", "CR": "CRIT Rate",
    "DEF_P": "DEF%", "DEF": "DEF", "EHR": "Effect Hit Rate", "ERR": "Energy Regen Rate",
    "HP_P": "HP%", "HP": "HP", "OHB": "Outgoing Healing", "RES": "Effect RES", "SPD": "SPD",
    **{e + "_DMG": e + " DMG" for e in ["Physical", "Fire", "Ice", "Lightning", "Wind", "Quantum", "Imaginary"]},
}
PARTS = {"Body": 2, "Feet": 3, "PlanarSphere": 4, "LinkRope": 5}  # index into the site's six pieces
STAR = 0.75  # substats weighted at least this much get marked


def get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read().decode("utf-8")


def block(text, start):
    """The text from `start` to the line that closes it at the same indent."""
    i = text.find(start)
    if i < 0:
        return ""
    indent = len(start) - len(start.lstrip(" "))
    end = re.compile(r"^" + " " * indent + r"[\]}]", re.M).search(text, i + len(start))
    return text[i:end.end()] if end else ""


def load_site():
    js = (ROOT / "js" / "data.js").read_text(encoding="utf-8")
    return json.loads(js[js.index("{"):js.rindex("}") + 1])


def main():
    D = load_site()
    consts = get(REPO + "src/lib/constants/constants.ts")
    set_names = {k: v.replace("\\'", "'") for k, v in re.findall(r"^  (\w+): '((?:[^'\\]|\\.)+)',", block(consts, "export const Sets = {"), re.M)}
    by_name = {s["name"].lower(): s["id"] for s in D["cavern"] + D["planar"]}
    cavern = {s["id"] for s in D["cavern"]}
    planar = {s["id"] for s in D["planar"]}
    ours = {c["key"] for c in D["chars"]}
    options = [set(m["options"]) for m in D["mains"]]
    subs = set(D["subs"])

    tree = json.loads(get(TREE))["tree"]
    paths = [t["path"] for t in tree if t["type"] == "blob" and re.match(r"src/lib/conditionals/character/\d+/\w+\.ts$", t["path"])]
    with ThreadPoolExecutor(12) as ex:
        files = list(ex.map(lambda p: get(REPO + p), paths))

    out, skipped_sets = {}, set()

    def set_id(const, allowed):
        name = set_names.get(const, "")
        sid = by_name.get(name.lower())
        if sid in allowed:
            return sid
        skipped_sets.add(name or const)  # not released yet, or not in this site
        return None

    for text in files:
        ids = [i.replace("b1", "e") for i in re.findall(r"^  id: '(\w+)'", text, re.M)]
        ids = [i for i in ids if i in ours]
        if not ids:
            continue
        sc = block(text, "const scoring = (): ScoringMetadata => ({")
        weights = {STAT[k]: float(v) for k, v in re.findall(r"\[Stats\.(\w+)\]: ([\d.]+)", block(sc, "  stats: {")) if k in STAT}
        rec = {"subs": sorted([s for s, w in weights.items() if s in subs and w >= STAR], key=lambda s: -weights[s]), "mains": {}}
        parts_text = block(sc, "  parts: {")
        for part, idx in PARTS.items():
            m = re.search(r"\[Parts\." + part + r"\]: \[(.*?)\]", parts_text, re.S)
            listed = [STAT[k] for k in re.findall(r"Stats\.(\w+)", m.group(1)) if k in STAT] if m else []
            listed = [s for s in listed if s in options[idx]]
            if not listed:  # Fribbels leaves a part empty when it isn't scored; fall back to the substat weights
                listed = [s for s in options[idx] if weights.get(s, 0) >= STAR]
            if listed:
                rec["mains"][str(idx)] = listed
        sim = block(text, "const simulation = (): SimulationMetadata => ({")
        four, two = [], []
        for a, b in re.findall(r"^\s*\[Sets\.(\w+), Sets\.(\w+)\],?$", block(sim, "  relicSets: ["), re.M):
            x, y = set_id(a, cavern), set_id(b, cavern)
            if x and y:
                (four if x == y else two).extend([x] if x == y else [x, y])
        pla = [set_id(k, planar) for k in re.findall(r"^\s*Sets\.(\w+),?$", block(sim, "  ornamentSets: ["), re.M)]
        rec["four"] = list(dict.fromkeys(four))
        rec["two"] = list(dict.fromkeys(two))
        rec["planar"] = list(dict.fromkeys(p for p in pla if p))
        for i in ids:
            out[i] = rec

    missing = sorted(ours - set(out))
    no_sets = sorted(k for k, r in out.items() if not (r["four"] or r["two"] or r["planar"]))
    data = {"source": "Fribbels HSR Optimizer (MIT licence), commit " + SHA[:7], "chars": out}
    (ROOT / "js" / "recommended.js").write_text("globalThis.HSR_REC = " + json.dumps(data, separators=(",", ":")) + ";\n", encoding="utf-8")
    name = {c["key"]: c["name"] + (" (Enhanced)" if c["version"] == "Enhanced" else "") for c in D["chars"]}
    print(f"{len(out)} of {len(ours)} characters")
    print("no recommendations:", [name[k] for k in missing])
    print("no set recommendations:", [name[k] for k in no_sets])
    print("sets not on this site, skipped:", sorted(skipped_sets))


if __name__ == "__main__":
    sys.exit(main())
