#!/usr/bin/env python3
"""Things standing on tables: is each one's base on the table top, above the front-edge line, and within the
table's ends?

The front-edge line of a table picture is `front` in public/break_escape/assets/table_surfaces.json: the first
sprite row of the table's front face (the lip highlight), the same key table-drop.js reads. A thing stands right
when its lowest opaque row sits at or above table top + front (base <= line), below the table's first opaque row,
and its opaque columns lie inside the top's opaque columns at the row just above the line. `topX` in the same
entry narrows the usable top for angled desks, whose front edge is not one row.

Things checked on each table (tables layer object):
  - map sprites in items / table_items whose base lies on the table's drawn box (decor drawn as is),
  - scenario slots in conditional_table_items / conditional_items, drawn the way rooms.js draws them: the claiming
    object's `sprite` texture (else the slot image) from the slot's top-left, or from an explicit tile `position`,
  - scenario objects with no slot but an explicit position that lands on a table.

Usage:
  python3 -B tools/eh_art/tabletop_audit.py                       # the eh_lodge rooms, with the real scenario
  python3 -B tools/eh_art/tabletop_audit.py --maps-only           # the eh_lodge maps' own slots, no scenario
  python3 -B tools/eh_art/tabletop_audit.py --others              # every other map using a lodge table picture,
                                                                  # and scenario objects whose sprite is one
  python3 -B tools/eh_art/tabletop_audit.py --positions FILE      # audit (or --render) with proposed positions:
                                                                  # {"<object id>": {"x", "y", "elevation"?, "sprite"?}}
Draw order follows rooms.js: a table-layer item overlapping a table draws with it; anything else draws at its bottom
+ 0.5 + position.elevation (or the back-wall lift), and is a fault if that puts it behind the table it stands on.
PCs, laptops, keyboards, phones and kettles on the floor within 16 px behind or in front of a table are faults too.
Exit status 1 when a fault is found. The scenario is read through tools/eh_art/lodge_fields.rb (in memory,
layout fields only); --others reads other scenarios through scripts/room_gen/slot_audit.render, in memory.
"""
import collections
import json
import os
import re
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ROOMS = ROOT / "public/break_escape/assets/rooms"
OBJECTS = ROOT / "public/break_escape/assets/objects"
SURFACES = ROOT / "public/break_escape/assets/table_surfaces.json"
LAYER_ORDER = ["items", "table_items", "conditional_items", "conditional_table_items"]
LODGE_SCENARIO = ROOT / "scenarios/eh_lodge/scenario.json.erb"


TILE = 32
TABLE_LAYERS = ("table_items", "conditional_table_items")
FLOOR_DEVICE = re.compile(r"^(pc|laptop|keyboard|phone|kettle)\d*$")    # by picture name
FLOOR_REACH = 16


def own_depth(bottom, elevation=None):
    """rooms.js setDepthAndStore, room-relative: bottom + 0.5 + elevation (explicit, else the back-wall lift)."""
    if elevation is None:
        elevation = 2 * TILE - bottom if bottom < 2 * TILE else 0
    return bottom + 0.5 + elevation


def joined_table(rect, tables):
    """The tables-layer object whose rectangle this sprite rectangle overlaps (the nearest), or None."""
    x, y, w, h = rect
    hits = [t for t in tables if x < t[0] + t[2] and t[0] < x + w and y < t[1] + t[3] and t[1] < y + h]
    cx, cy = x + w / 2, y + h / 2
    return min(hits, key=lambda t: (t[0] + t[2] / 2 - cx) ** 2 + (t[1] + t[3] / 2 - cy) ** 2, default=None)


def map_rect(o):
    return (float(o["x"]), float(o["y"]) - float(o["height"]), float(o["width"]), float(o["height"]))


def depths(things, layers):
    """Draw depth for each (key, left, top, layer, elevation), in the game's order: a table-layer thing that overlaps
    a table sits just above it (ordered by y), anything else at its own depth."""
    tables = [map_rect(o) for o in layers.get("tables", [])]
    out, groups = [0.0] * len(things), collections.defaultdict(list)
    for i, (key, left, top, layer, elevation) in enumerate(things):
        w, h = picture(key)[:2]
        t = joined_table((left, top, w, h), tables) if layer in TABLE_LAYERS else None
        if t:
            groups[t].append((top, i))
        else:
            out[i] = own_depth(top + h, elevation)
    for t, items in groups.items():
        for n, (_, i) in enumerate(sorted(items)):
            out[i] = own_depth(t[1] + t[3]) + (n + 1) * 0.01
    return out


def surfaces():
    return json.loads(SURFACES.read_text())["sprites"]


@lru_cache(maxsize=None)
def picture(key):
    """(w, h, opaque bbox (x0, y0, x1, y1) exclusive) of an object PNG, or None."""
    p = OBJECTS / f"{key}.png"
    if not p.exists():
        return None
    im = Image.open(p).convert("RGBA")
    return im.width, im.height, im.getchannel("A").getbbox()


@lru_cache(maxsize=None)
def row_span(key, row):
    """Opaque x range (x0, x1 exclusive) of one row of a picture."""
    im = Image.open(OBJECTS / f"{key}.png").convert("RGBA")
    a = im.getchannel("A")
    xs = [x for x in range(im.width) if a.getpixel((x, row)) > 0]
    return (min(xs), max(xs) + 1) if xs else None


def base_type(name):
    b = re.sub(r"\d+$", "", name)
    return "notes" if b == "note" else b


def load_map(path):
    m = json.loads(Path(path).read_text())
    gids = {}
    for ts in m["tilesets"]:
        for t in ts.get("tiles", []):
            if "image" in t:
                gids[ts["firstgid"] + t["id"]] = Path(t["image"]).stem
    layers = {lay["name"]: lay.get("objects") or [] for lay in m["layers"] if lay.get("type") == "objectgroup"}
    return m, gids, layers


def table_boxes(gids, layers, surf):
    """Tables-layer objects with a known front line: dict with key, left, top, w, h, line, x0, x1."""
    out = []
    for o in layers.get("tables", []) + layers.get("items", []):   # a side table can stand in the items layer
        key = gids.get(o.get("gid"))
        if not key or key not in surf or "front" not in surf[key]:
            continue
        e = surf[key]
        front = int(e["front"])
        left, top = float(o["x"]), float(o["y"]) - float(o["height"])
        if "topX" in e:
            x0, x1 = e["topX"]
        else:
            x0, x1 = row_span(key, front - 1)
        pic = picture(key)
        out.append({"id": o["id"], "key": key, "left": left, "top": top, "w": float(o["width"]), "h": float(o["height"]),
                    "depth": own_depth(top + float(o["height"])), "line": top + front, "surface_top": top + pic[2][1], "x0": left + x0, "x1": left + x1})
    return out


def drawn(key, left, top):
    """Opaque box of a picture drawn with its top-left at (left, top): (x0, y0, x1, y1) or None."""
    pic = picture(key)
    if pic is None or pic[2] is None:
        return None
    bx0, by0, bx1, by1 = pic[2]
    return (left + bx0, top + by0, left + bx1, top + by1)


def table_under(box, tables):
    """The table this opaque box stands on or hangs over: its base centre over the table's drawn box (or up to
    20 px in front of it, a thing slid over the front edge) and its top above the front line. Nearest table wins."""
    cx, base = (box[0] + box[2]) / 2, box[3]
    best = None
    for t in tables:
        if t["left"] - 2 <= cx <= t["left"] + t["w"] + 2 and t["top"] <= base <= t["top"] + t["h"] + 20 \
                and box[1] < t["line"]:
            if best is None or t["top"] > best["top"]:
                best = t
    return best


# A base has to come at least this far onto the top, or the thing reads as standing behind the table.
BACK_EDGE_ROWS = 3


def judge(box, t):
    faults = []
    if box[3] > t["line"]:
        faults.append(f"base {box[3]:.0f} is {box[3] - t['line']:.0f} px below the front line {t['line']:.0f}")
    if box[3] < t["surface_top"] + BACK_EDGE_ROWS:
        faults.append(f"base {box[3]:.0f} is at or above the table's back edge {t['surface_top']:.0f}: looks stood behind it")
    if box[0] < t["x0"]:
        faults.append(f"left {box[0]:.0f} hangs {t['x0'] - box[0]:.0f} px off the top's left end {t['x0']:.0f}")
    if box[2] > t["x1"]:
        faults.append(f"right {box[2]:.0f} hangs {box[2] - t['x1']:.0f} px off the top's right end {t['x1']:.0f}")
    return faults


def lodge_fields():
    env = {k: v for k, v in os.environ.items() if not k.startswith(("BUNDLE", "RUBY", "GEM"))}
    out = subprocess.run(["/usr/bin/ruby", "-rerb", str(ROOT / "tools/eh_art/lodge_fields.rb"), str(LODGE_SCENARIO)],
                         capture_output=True, text=True, check=True, env=env, cwd=ROOT)
    return json.loads(out.stdout)


def apply_positions(objects, positions):
    """The room's objects with the proposed positions, sprites and elevations laid over them."""
    out = []
    for obj in objects:
        new = positions.get(obj.get("id"))
        if new:
            old = obj.get("position") if isinstance(obj.get("position"), dict) else {}
            obj = dict(obj, position=dict(old, **{k: new[k] for k in ("x", "y", "elevation") if k in new}))
            if "sprite" in new:
                obj["sprite"] = new["sprite"]
        out.append(obj)
    return out


def placements(room_type, objects):
    """What each scenario object draws: (label, key, left, top, slot layer or None, elevation or None), and the ids
    of the map slots they claim. rooms.js order: items,
    table_items, conditional_items, conditional_table_items; the first unreserved slot of the claimed base type."""
    m, gids, layers = load_map(ROOMS / f"{room_type}.json")
    pool = collections.defaultdict(list)
    for name in LAYER_ORDER:
        for o in layers.get(name, []):
            img = gids.get(o.get("gid"))
            if img:
                pool[base_type(img)].append((name, img, o))
    taken = collections.Counter()
    claimed = set()
    out = []
    for obj in objects:
        pos = obj.get("position")
        keys = [pos[8:]] if isinstance(pos, str) and pos.startswith("as-type:") else \
            ([obj["sprite"]] if isinstance(obj.get("sprite"), str) else []) + [obj.get("type")]
        elevation = pos.get("elevation") if isinstance(pos, dict) else None
        slot = None
        for k in keys:
            if k and taken[k] < len(pool.get(k, [])):
                slot = pool[k][taken[k]]
                taken[k] += 1
                break
        tex = obj.get("sprite") if isinstance(obj.get("sprite"), str) and picture(obj["sprite"]) else None
        label = f'{obj.get("id")} "{obj.get("name", "")}"'
        if slot:
            layer, img, o = slot
            claimed.add(o["id"])
            left, top = float(o["x"]), float(o["y"]) - float(o["height"])
            if isinstance(pos, dict) and ("x" in pos or "y" in pos):
                left = round(pos["x"] * 32) if "x" in pos else left
                top = round(pos["y"] * 32) if "y" in pos else top
            out.append((label, tex or img, left, top, layer, elevation))
        elif isinstance(pos, dict) and "x" in pos and "y" in pos and (tex or picture(obj.get("type") or "")):
            out.append((label, tex or obj.get("type"), round(pos["x"] * 32), round(pos["y"] * 32), None, elevation))
    return out, claimed


def audit_map(path, objects=None, surf=None):
    """Lines for one map. objects: the scenario room's objects (None: the map's own slots, drawn as placed)."""
    surf = surf or surfaces()
    m, gids, layers = load_map(path)
    tables = table_boxes(gids, layers, surf)
    if not tables:
        return [], 0
    rows, things = [], []   # things: the same rows as depths() wants them
    for layer in ("items", "table_items"):
        for o in layers.get(layer, []):
            key = gids.get(o.get("gid"))
            if not key:
                continue
            box = drawn(key, float(o["x"]), float(o["y"]) - float(o["height"]))
            if box:
                rows.append((f"{layer}#{o['id']}", key, box, "decor"))
                things.append((key, float(o["x"]), float(o["y"]) - float(o["height"]), layer, None))
    if objects is None:
        for layer in ("conditional_items", "conditional_table_items"):
            for o in layers.get(layer, []):
                key = gids.get(o.get("gid"))
                box = key and drawn(key, float(o["x"]), float(o["y"]) - float(o["height"]))
                if box:
                    rows.append((f"{layer}#{o['id']}", key, box, "slot"))
                    things.append((key, float(o["x"]), float(o["y"]) - float(o["height"]), layer, None))
    else:
        placed, _ = placements(Path(path).stem, objects)
        for label, key, left, top, layer, elevation in placed:
            box = drawn(key, left, top)
            if box:
                rows.append((label, key, box, layer or "no slot"))
                things.append((key, left, top, layer, elevation))
    lines, faults = [], 0
    on = collections.defaultdict(list)
    depth = depths(things, layers)
    floor = []
    for (label, key, box, src), d in zip(rows, depth):
        if key in surf and "front" in surf.get(key, {}):
            continue    # a table itself (one table on another is not this check)
        t = table_under(box, tables)
        if t:
            on[t["id"]].append((label, key, box, src, d))
        elif FLOOR_DEVICE.match(key):
            floor.append((label, key, box))
    for t in tables:
        lines.append(f"  table #{t['id']} {t['key']} top-left ({t['left']:.0f},{t['top']:.0f}) front line y {t['line']:.0f}, "
                     f"top x {t['x0']:.0f}-{t['x1']:.0f}")
        things = sorted(on[t["id"]], key=lambda r: r[2][0])
        for label, key, box, src, d in things:
            f = judge(box, t)
            if d <= t["depth"]:
                f.append(f"drawn behind the table (depth {d:.2f}, table {t['depth']:.2f})")
            faults += bool(f)
            lines.append(f"    {'FAULT' if f else 'ok   '} {label} [{src}] {key}: x {box[0]:.0f}-{box[2]:.0f}, base {box[3]:.0f}"
                         + (" -- " + "; ".join(f) if f else ""))
        for i, a in enumerate(things):
            for b in things[i + 1:]:
                if a[3] == "decor" and b[3] == "decor":
                    continue
                ax0, ay0, ax1, ay1 = a[2]
                bx0, by0, bx1, by1 = b[2]
                if ax0 < bx1 and bx0 < ax1 and ay0 < by1 and by0 < ay1:
                    faults += 1
                    lines.append(f"    FAULT overlap: {a[0]} and {b[0]} share {min(ax1, bx1) - max(ax0, bx0):.0f}x"
                                 f"{min(ay1, by1) - max(ay0, by0):.0f} px")
    for label, key, box in floor:
        for t in tables:
            if box[0] < t["left"] + t["w"] and t["left"] < box[2] \
                    and t["surface_top"] - FLOOR_REACH <= box[3] <= t["top"] + t["h"] + FLOOR_REACH:
                faults += 1
                lines.append(f"    FAULT on the floor by table #{t['id']}: {label} {key}: x {box[0]:.0f}-{box[2]:.0f}, "
                             f"base {box[3]:.0f}")
                break
    return lines, faults


def lodge(maps_only=False, positions=None):
    total = 0
    sc = None if maps_only else lodge_fields()
    rooms = sorted(ROOMS.glob("room_eh_lodge_*.json"))
    for path in rooms:
        if maps_only:
            groups = [(path.stem, None)]
        else:
            groups = [(rid, r["objects"]) for rid, r in sc["rooms"].items() if r.get("type") == path.stem]
            if not groups:
                groups = [(f"(no scenario room) {path.stem}", None)]
        for rid, objects in groups:
            if objects is not None and positions:
                objects = apply_positions(objects, positions)
            lines, faults = audit_map(path, objects)
            if lines:
                print(f"{rid} ({path.stem})")
                print("\n".join(lines))
            total += faults
    return total


def others():
    """Maps outside the eh_lodge set that place a lodge table picture, and scenario objects whose sprite is one."""
    surf = surfaces()
    lodge_keys = {k for k, v in surf.items() if "front" in v and (k.startswith("eh_lodge_") or k.startswith("lodge_"))}
    total = 0
    print("Maps:")
    for path in sorted(ROOMS.glob("*.json")):
        if path.stem.startswith(("room_eh_lodge_", "room_lodge_")):
            continue
        m, gids, layers = load_map(path)
        used = sorted({gids.get(o.get("gid")) for o in layers.get("tables", [])} & lodge_keys)
        if used:
            lines, faults = audit_map(path, None, surf)
            print(f"  {path.stem}: {', '.join(used)}")
            print("\n".join("  " + ln for ln in lines))
            total += faults
    print("Scenarios (objects whose sprite or type is a lodge table picture):")
    sys.path.insert(0, str(ROOT / "scripts/room_gen"))
    import slot_audit  # noqa: E402
    for erb in sorted((ROOT / "scenarios").glob("*/scenario.json.erb")):
        if erb.parent.name == "eh_lodge":
            continue
        try:
            sc = slot_audit.render(erb)
        except Exception:   # noqa: BLE001  a scenario that does not render is the validator's business
            continue
        for rid, room in (sc.get("rooms") or {}).items():
            for o in room.get("objects") or []:
                hit = {o.get("sprite"), o.get("type")} & lodge_keys
                if hit:
                    print(f"  {erb.parent.name}/{rid}: {o.get('id')} uses {', '.join(sorted(hit))} "
                          f"(room type {room.get('type')})")
    return total


def render(room_id, room_type, objects, out_png):
    """The room at native scale with what the scenario draws, everything in the game's depth order."""
    sys.path.insert(0, str(ROOT / "scripts"))
    import render_room_preview as R  # noqa: E402

    class _Json:    # tile layers only: the objects are drawn below, in depth order
        @staticmethod
        def loads(text):
            m = json.loads(text)
            for lay in m["layers"]:
                if lay["type"] == "objectgroup":
                    lay["visible"] = False
            return m
    R.json = _Json
    canvas = R.render(room_type)
    m, gids, layers = load_map(ROOMS / f"{room_type}.json")
    placed, claimed = placements(room_type, objects)
    things, images = [], []
    for name in ("tables", "items", "table_items"):
        for o in layers.get(name, []):
            img = o.get("gid") and R.resolve_gid(m["tilesets"], o["gid"])
            if img and o["id"] not in claimed:
                key = gids.get(o["gid"])
                left, top, w, h = map_rect(o)
                things.append((key if picture(key) else None, left, top, name, None))
                images.append(img)
    for _, key, left, top, layer, elevation in placed:
        things.append((key, left, top, layer, elevation))
        images.append(Image.open(OBJECTS / f"{key}.png").convert("RGBA"))
    known = [i for i, t in enumerate(things) if t[0]]
    depth = dict(zip(known, depths([things[i] for i in known], layers)))
    for i, t in enumerate(things):
        if not t[0]:    # a tileset image with no object PNG
            depth[i] = own_depth(t[2] + images[i].height)
    for i in sorted(range(len(things)), key=depth.get):
        canvas.alpha_composite(images[i], (int(round(things[i][1])), int(round(things[i][2]))))
    canvas.save(out_png)
    return out_png


def main(argv):
    positions = json.loads(Path(argv[argv.index("--positions") + 1]).read_text()) if "--positions" in argv else {}
    if "--render" in argv:
        out = Path(argv[argv.index("--render") + 1])
        suffix = argv[argv.index("--suffix") + 1] if "--suffix" in argv else "now"
        only = set(argv[argv.index("--rooms") + 1].split(",")) if "--rooms" in argv else None
        for rid, r in lodge_fields()["rooms"].items():
            if r.get("type", "").startswith("room_eh_lodge_") and (only is None or rid in only):
                print(render(rid, r["type"], apply_positions(r["objects"], positions), out / f"{rid}_{suffix}.png"))
        return 0
    if "--others" in argv:
        n = others()
    else:
        n = lodge(maps_only="--maps-only" in argv, positions=positions)
    print(f"{n} fault(s)")
    return 1 if n else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
