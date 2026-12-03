"""Downloads each character's six Eidolons from StarRailRes and writes data/eidolons.json
and the icons in img/eidolon/. Only characters already in data/characters.json are kept.
Needs: pip install pillow. Skips icons already saved. Then run tools/build_data.py."""
import io, json, pathlib, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/"


def get(path):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(SRC + urllib.request.quote(path), timeout=60) as r:
                return r.read()
        except Exception:
            if attempt == 2:
                raise


chars = json.loads(get("index_new/en/characters.json"))
ranks = json.loads(get("index_new/en/character_ranks.json"))
skills = json.loads(get("index_new/en/character_skills.json"))


def fill(desc, ps):
    """Puts the numbers into #1[i]% style placeholders."""
    def sub(m):
        v = ps[int(m[1]) - 1]
        return f"{round(v * 100, 4):.10g}%" if m[2] else f"{round(v, 4):.10g}"
    return re.sub(r"#(\d+)\[[^\]]*\](%?)", sub, desc)


def text(desc):
    # Some Eidolons quote another skill's text at a given level: #{series_ref_skill_desc:Format,<skill id>,<level>}
    desc = re.sub(r"#\{series_ref_skill_desc:[^,]+,(\d+),(\d+)\}", lambda m: fill(skills[m[1]]["desc"], skills[m[1]]["params"][int(m[2]) - 1]), desc)
    return desc.replace("{NICKNAME}", "Trailblazer").strip()


ours = {c["id"] for c in json.loads((ROOT / "data" / "characters.json").read_text(encoding="utf8"))}

out, jobs = {}, []
for cid in sorted(ours):
    rs = [ranks[r] for r in chars[cid]["ranks"]]
    assert [r["rank"] for r in rs] == [1, 2, 3, 4, 5, 6], cid
    out[cid] = [{"name": r["name"], "text": text(r["desc"]), "icon": r["id"]} for r in rs]
    jobs += [(r["icon"], r["id"]) for r in rs]
assert not [e for v in out.values() for e in v if "#" in e["text"] or "{" in e["text"]]
(ROOT / "data" / "eidolons.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf8")


def run(job):
    src, name = job
    f = ROOT / "img" / "eidolon" / (name + ".webp")
    if f.exists():
        return None
    try:
        im = Image.open(io.BytesIO(get(src))).convert("RGBA")
        im.thumbnail((48, 48), Image.LANCZOS)
        f.parent.mkdir(parents=True, exist_ok=True)
        im.save(f, "WEBP", quality=80, method=6)
    except Exception as e:
        return f"{src}: {e}"


with ThreadPoolExecutor(12) as ex:
    bad = [x for x in ex.map(run, jobs) if x]
print(len(out), "characters,", len(jobs), "Eidolons,", len(bad), "icons failed")
print("\n".join(bad[:20]))
