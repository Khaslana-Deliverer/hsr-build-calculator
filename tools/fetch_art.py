"""Downloads Light Cone data and pictures from StarRailRes, shrinks the pictures, and writes
data/light_cones.json and data/trace_icons.json. Needs: pip install pillow. Skips pictures already saved."""
import io, json, pathlib, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/"
STAT = {"HPAddedRatio": "HP%", "AttackAddedRatio": "ATK%", "DefenceAddedRatio": "DEF%", "SpeedAddedRatio": "SPD%", "BaseSpeed": "Base SPD",
        "CriticalChanceBase": "CRIT Rate", "CriticalDamageBase": "CRIT DMG", "StatusProbabilityBase": "Effect Hit Rate",
        "StatusResistanceBase": "Effect RES", "BreakDamageAddedRatioBase": "Break Effect", "HealRatioBase": "Outgoing Healing",
        "SPRatioBase": "Energy Regen Rate", "ElationDamageAddedRatioBase": "Elation", "AllDamageTypeAddedRatio": "All DMG",
        "HealTakenRatio": "Incoming Healing"}


def get(path):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(SRC + urllib.request.quote(path), timeout=60) as r:
                return r.read()
        except Exception:
            if attempt == 2:
                raise


def index(name):
    return json.loads(get(f"index_new/en/{name}.json"))


chars, trees, sets, relics, paths, cones, ranks, promos = (index(n) for n in (
    "characters", "character_skill_trees", "relic_sets", "relics", "paths", "light_cones", "light_cone_ranks", "light_cone_promotions"))


def text(desc, ps):
    def sub(m):
        v = ps[int(m[1]) - 1]
        return f"{round(v * 100, 4):.10g}%" if m[2] else f"{round(v, 4):.10g}"
    return re.sub(r"#(\d+)\[[^\]]*\](%?)", sub, desc).replace("{NICKNAME}", "Trailblazer").strip()


out = []
for c in cones.values():
    v, r = promos[c["id"]]["values"][-1], ranks[c["id"]]
    base = {k: round(v[k]["base"] + 79 * v[k]["step"], 3) for k in ("hp", "atk", "def")}
    by_rank = []
    for i in range(5):
        st = {}
        for p in r["properties"][i]:
            st[STAT[p["type"]]] = round(st.get(STAT[p["type"]], 0) + p["value"], 6)
        by_rank.append(st)
    out.append(dict(id=c["id"], name=c["name"], rarity=c["rarity"], path=paths[c["path"]]["name"], **base, skill=r["skill"],
                    text=[text(r["desc"], r["params"][i]) for i in range(5)], stats=by_rank))
assert not [c for c in out if re.search(r"#\d|\{", " ".join(c["text"]))]
out.sort(key=lambda c: (-c["rarity"], c["name"].lower()))
(ROOT / "data" / "light_cones.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf8")

jobs, icons = [], {}
add = lambda src, dst, size: jobs.append((src, dst, size))
for c in chars.values():
    cid = int(c["id"])
    if cid >= 8000 and cid % 2 == 0:
        continue
    add(c["icon"], f"char/{c['id']}", 96)
    add(c["preview"], f"charbig/{c['id']}", 320)
    ts = c["skill_trees"]
    for key, ids in [(c["id"], ts[:18] if len(ts) >= 36 else ts)] + ([(c["id"] + "e", ts[18:])] if len(ts) >= 36 else []):
        icons[key] = []
        for t in ids:
            if trees[t]["desc"]:
                name = pathlib.PurePosixPath(trees[t]["icon"]).stem
                icons[key].append(name)
                add(trees[t]["icon"], f"trace/{name}", 48)
for c in cones.values():
    add(c["icon"], f"lc/{c['id']}", 96)
for s in sets.values():
    add(s["icon"], f"set/{s['id']}", 80)
for r in relics.values():
    if r["rarity"] == 5:
        add(r["icon"], f"piece/{r['set_id']}-{r['type']}", 72)
for e in ("Physical", "Fire", "Ice", "Lightning", "Wind", "Quantum", "Imaginary"):
    add(f"icon/element/{'Thunder' if e == 'Lightning' else e}.png", f"element/{e}", 40)
for p in paths.values():
    add(p["icon"], f"path/{p['name']}", 40)
PROP = {"HP": "MaxHP", "ATK": "Attack", "DEF": "Defence", "SPD": "Speed", "CRIT Rate": "CriticalChance", "CRIT DMG": "CriticalDamage",
        "Break Effect": "BreakUp", "Effect Hit Rate": "StatusProbability", "Effect RES": "StatusResistance", "Energy Regen Rate": "EnergyRecovery",
        "Outgoing Healing": "HealRatio"}
for s, f in PROP.items():
    add(f"icon/property/Icon{f}.png", "stat/" + s.replace(" ", "-"), 40)
for e, f in dict(Physical="Physical", Fire="Fire", Ice="Ice", Lightning="Thunder", Wind="Wind", Quantum="Quantum", Imaginary="Imaginary").items():
    add(f"icon/property/Icon{f}AddedRatio.png", f"stat/{e}-DMG", 40)
(ROOT / "data" / "trace_icons.json").write_text(json.dumps(icons, indent=1), encoding="utf8")


def run(job):
    src, dst, size = job
    f = ROOT / "img" / (dst + ".webp")
    if f.exists():
        return None
    try:
        im = Image.open(io.BytesIO(get(src))).convert("RGBA")
        im.thumbnail((size, size * 2), Image.LANCZOS)
        f.parent.mkdir(parents=True, exist_ok=True)
        im.save(f, "WEBP", quality=80, method=6)
    except Exception as e:
        return f"{src}: {e}"


jobs = list({j[1]: j for j in jobs}.values())
with ThreadPoolExecutor(12) as ex:
    bad = [x for x in ex.map(run, jobs) if x]
print(len(out), "light cones,", len(jobs), "pictures,", len(bad), "failed")
print("\n".join(bad[:40]))
