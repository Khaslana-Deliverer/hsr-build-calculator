"""Turns data/*.json into js/data.js so the site also works by double-clicking index.html."""
import json, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
load = lambda n: json.loads((ROOT / "data" / f"{n}.json").read_text(encoding="utf8"))


def stats(text):
    out = {}
    for part in filter(None, (text or "").split(", ")):
        m = re.fullmatch(r"(.+?) ([+-][\d.]+)(%?)", part)
        assert m, part
        out[m[1]] = round(float(m[2]) / (100 if m[3] else 1), 6)
    return out


sets = load("relic_sets")
icons = load("trace_icons")
eidolons = load("eidolons")  # same six for Original and Enhanced
chars = []
for c in load("characters"):
    s = c["stats"]
    chars.append({
        "key": f"{c['id']}{'e' if c['version'] == 'Enhanced' else ''}", "name": c["name"], "version": c["version"],
        "rarity": c["rarity"], "path": c["path"], "element": c["element"], "energy": c["energy"],
        "hp": s["hp"], "atk": s["atk"], "def": s["def"], "spd": s["spd"], "cr": s["crit_rate"], "cd": s["crit_dmg"],
        "traces": c["traces"], "eid": eidolons[c["id"]],
        "major": [dict(m, icon=i) for m, i in zip(c["major"], icons[f"{c['id']}{'e' if c['version'] == 'Enhanced' else ''}"], strict=True)]})
out = {
    "version": "4.7",
    "chars": chars,
    "cavern": [dict(id=x["id"], name=x["name"], two=x["two"], four=x["four"], s2=stats(x["stat2"]), s4=stats(x["stat4"])) for x in sets["cavern"]],
    "planar": [dict(id=x["id"], name=x["name"], two=x["two"], s2=stats(x["stat2"])) for x in sets["planar"]],
    "cones": load("light_cones"),
    "subs": {x["stat"]: [x["low"], x["mid"], x["high"]] for x in load("substat_rolls")},
    "mains": [dict(piece=k, options={m["stat"]: m["lv15"] for m in v}) for k, v in load("main_stats").items()],
}
(ROOT / "js" / "data.js").write_text("globalThis.HSR_DATA = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf8")
print(len(chars), "characters,", len(out["cavern"]), "cavern,", len(out["planar"]), "planar")
