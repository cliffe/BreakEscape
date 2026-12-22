#!/usr/bin/env python3
"""Flag wall-hung art whose visible pixels overlap the strip along the top of the back wall.

The back wall of a room picture is: rows 0-1 grey, 2-9 white, 10-11 dark grey (the strip),
then the wall face; rows 59-61 skirting, 62-63 floor line. A few room1-based sheets add a
light row 12 and a dark row 13, so their face starts at 14. face_start() reads this from the
composed tile layers of each map.

A sprite is wall-hung when its lowest visible pixel is above the floor (<= FLOOR_LIMIT) and
it is not in EXCLUDE (things built to reach the ceiling). A hit is a wall-hung sprite whose
highest visible pixel (alpha >= 32) is above face_start.

Map sprites (all object layers) are read from each room .json; scenario objects with a
"position" (and "sprite"/"spriteVariants" swaps on map items) from every scenario.

Usage: check_wall_art_vs_strip.py [--gap N] [--json OUT]   exit 1 on findings.
"""
import json, os, re, sys, glob, collections
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve()
while not (ROOT / "scripts/generate_rooms.py").exists():
    ROOT = ROOT.parent
sys.path.insert(0, str(ROOT / "scripts"))
import generate_rooms as gr            # noqa: E402
import render_room_preview as rp       # noqa: E402
import check_door_alignment as cda     # noqa: E402

TILE = 32
ALPHA = 32
FLOOR_LIMIT = 63        # lowest visible row edge for something hanging on the back wall
SKIRTING = 59           # generator convention: hangings end above this
FLOOR_LINE = 62
ROOMS = ROOT / "public/break_escape/assets/rooms"
OBJS = ROOT / "public/break_escape/assets/objects"
SKIP_MAP = re.compile(r"^(room_eh_|room_lodge|room_hstack|objects)")
EXCLUDE = re.compile(r"door|window|blinds|cable_tray|pipe|conduit|shutter|portal_head|blast_leaf|"
                     r"plant|safe|filing_cabinet|shelving|bookcase|locker|fig1|caged_lamp")

def compose(j):
    W = j["width"]
    img = Image.new("RGBA", (W * TILE, 3 * TILE))
    for l in j["layers"]:
        if l["type"] != "tilelayer" or not l.get("visible", True):
            continue
        for r in range(3):
            for c in range(W):
                g = l["data"][r * W + c]
                if g:
                    t = rp.resolve_gid(j["tilesets"], g)
                    if t:
                        img.alpha_composite(t.convert("RGBA"), (c * TILE, r * TILE))
    return img

def face_start(j):
    im = compose(j)
    def dom(y):
        return collections.Counter(im.getpixel((x, y))[:3] for x in range(32, im.width - 32)).most_common(1)[0][0]
    white = lambda p: min(p) >= 235
    dark = lambda p: max(p) <= 120 and max(p) - min(p) <= 40
    if not (all(white(dom(y)) for y in range(2, 9)) and dark(dom(10))):
        return None
    if dom(12) == (0xdb, 0xd9, 0xd8) and dark(dom(13)):
        return 14
    return 12

def vis(img):
    """Bounding box (l, t, r, b) of pixels with alpha >= ALPHA."""
    return img.getchannel("A").point(lambda a: 255 if a >= ALPHA else 0).getbbox()

_tex = {}
def texture(name):
    if name not in _tex:
        p = OBJS / f"{name}.png"
        _tex[name] = Image.open(p).convert("RGBA") if p.exists() else None
    return _tex[name]

def map_sprites(j):
    """[{layer,id,name,img,x,top,h}] — top is the sprite box top in room px."""
    names = {}
    for ts in j["tilesets"]:
        for t in ts.get("tiles", []):
            if "image" in t:
                names[ts["firstgid"] + t["id"]] = Path(t["image"]).stem
    out = []
    for l in j["layers"]:
        for o in l.get("objects", []) if l["type"] == "objectgroup" else []:
            g = o.get("gid")
            if not g:
                continue
            name = names.get(g & rp.GID_MASK, f"gid{g}")
            img = texture(name)
            if img is None:
                img = rp.resolve_gid(j["tilesets"], g)
            if img is None:
                continue
            img = img.convert("RGBA")
            if g & rp.FLIP_H: img = img.transpose(Image.FLIP_LEFT_RIGHT)
            if g & rp.FLIP_V: img = img.transpose(Image.FLIP_TOP_BOTTOM)
            out.append(dict(layer=l["name"], id=o["id"], name=name, img=img, x=round(o["x"]),
                            y=o["y"], top=round(o["y"] - o["height"]), rot=o.get("rotation", 0)))
    return out

def measure(s):
    bb = vis(s["img"])
    if not bb:
        return None
    return (s["x"] + bb[0], s["top"] + bb[1], s["x"] + bb[2], s["top"] + bb[3])

GAP = 0              # --gap N: also report art with less than N px of wall face above it

def is_hit(s, face):
    bb = measure(s)
    if not bb or face is None or "table_items" in s.get("layer", ""):
        return None
    if bb[3] > FLOOR_LIMIT or bb[1] >= face + GAP or EXCLUDE.search(s["name"]):
        return None
    return bb

def scenarios():
    for d in sorted((ROOT / "scenarios").iterdir()):
        for f in (d / "scenario.json.erb", d / "scenario.json"):
            if f.exists():
                yield d.name, f
                break

def load(path):
    """cda.load_scenario, tolerating trailing commas and // comment lines in the rendered JSON."""
    try:
        return cda.load_scenario(path)
    except json.JSONDecodeError as e:
        text = re.sub(r"(?m)^\s*//.*$", "", e.doc)
        return json.loads(re.sub(r",(\s*[}\]])", r"\1", text))

def main(argv):
    global GAP
    if "--gap" in argv:
        GAP = int(argv[argv.index("--gap") + 1])
    maps = {}
    for f in sorted(ROOMS.glob("*.json")):
        if SKIP_MAP.match(f.stem):
            continue
        j = json.load(open(f))
        if "layers" not in j:
            continue
        maps[f.stem] = (j, face_start(j), map_sprites(j))
    hits, excluded, usage, errors = [], collections.Counter(), collections.defaultdict(set), []
    for m, (j, face, sprites) in maps.items():
        if face is None:
            errors.append(f"no strip measured: {m}")
            continue
        for s in sprites:
            bb = measure(s)
            if bb and bb[1] < face and (bb[3] > FLOOR_LIMIT or EXCLUDE.search(s["name"])):
                excluded[s["name"]] += 1
            bb = is_hit(s, face)
            if bb:
                hits.append(dict(src="map", map=m, layer=s["layer"], id=s["id"], name=s["name"],
                                 y=s["y"], top=bb[1], bottom=bb[3], x0=bb[0], x1=bb[2],
                                 face=face, over=face + GAP - bb[1], rot=s["rot"]))
    # scenario-placed objects and sprite swaps
    seen = {}
    for sname, path in scenarios():
        try:
            sc = load(str(path))
            rooms = sc["rooms"]
        except Exception as e:                       # message may quote scenario text: type only
            errors.append(f"scenario not read: {sname} ({type(e).__name__})")
            continue
        for rid, room in rooms.items():
            m = cda.TMAP.get(room.get("type"), f"{room.get('type')}.json")[:-5]
            usage[m].add(sname)
            if m not in maps:
                continue
            _, face, sprites = maps[m]
            for o in room.get("objects", []):
                keys = [o.get("sprite") or o.get("type")]
                v = o.get("spriteVariants")
                if v:
                    keys += [k for k in re.findall(r'"([A-Za-z][\w-]+)"', json.dumps(v)) if texture(k) and k not in keys]
                pos = o.get("position") if isinstance(o.get("position"), dict) else {}
                cand = []
                if "x" in pos and "y" in pos:
                    for k in keys:
                        if texture(k):
                            cand.append(("scenario", k, round(pos["x"] * TILE), round(pos["y"] * TILE), pos["y"] * TILE + texture(k).height))
                elif o.get("sprite") or v:
                    base = str(o.get("type"))
                    for s in sprites:
                        if re.fullmatch(re.escape(base) + r"\d*", s["name"]) :
                            for k in keys:
                                if texture(k) and k != s["name"]:
                                    cand.append(("swap on map item " + str(s["id"]), k, s["x"], s["top"], s["y"]))
                for src, k, x, top, y in cand:
                    s = dict(name=k, img=texture(k), x=x, top=top)
                    bb = is_hit(s, face)
                    if not bb:
                        continue
                    key = (src, m, k, x, top)
                    if key not in seen:
                        seen[key] = dict(src=src, map=m, layer="scenario", id=o.get("id") or o.get("name") or o.get("type"),
                                         name=k, type=o.get("type"), y=y, top=bb[1], bottom=bb[3], x0=bb[0], x1=bb[2],
                                         face=face, over=face + GAP - bb[1], rot=0, rooms=set(),
                                         posy=pos.get("y"), usable=bool(o.get("takeable") or o.get("locked") or o.get("interactable")))
                    seen[key]["rooms"].add(f"{sname}:{rid}")
    for h in seen.values():
        h["rooms"] = sorted(h["rooms"])
        hits.append(h)
    for h in hits:
        h["fix_y"] = h["y"] + h["over"]
        h["new_bottom"] = h["bottom"] + h["over"]
        h["used_by"] = sorted(usage.get(h["map"], []))
    for h in sorted(hits, key=lambda h: (h["map"], str(h["id"]))):
        print(f"{h['map']} [{h['layer']}] #{h['id']} {h['name']} y={h['y']:g} visible_top={h['top']:g} "
              f"strip_bottom={h['face']} overlap={h['over']:g}px fix_y={h['fix_y']:g} new_bottom={h['new_bottom']:g}"
              + (f" ({h['src']})" if h["src"] != "map" else ""))
    print(f"{len(hits)} hit(s); excluded (ceiling-reaching): {dict(excluded)}", file=sys.stderr)
    for e in errors:
        print(e, file=sys.stderr)
    if "--json" in argv:
        json.dump(dict(hits=hits, excluded=excluded, usage={k: sorted(v) for k, v in usage.items()}),
                  open(argv[argv.index("--json") + 1], "w"), indent=1, default=str)
    return 1 if hits else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
