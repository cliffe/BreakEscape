"""Every lodge map slot that stands on a table has its base on the top: above the front-edge line, below the back
edge and inside the table's ends.

Run: python3 -B -m unittest scripts/room_gen/test_lodge_tabletop_slots.py
LODGE_MAPS_DIR=<dir> checks another copy of the room_eh_lodge_*.json maps.
"""
import os
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "eh_art"))
import tabletop_audit as T  # noqa: E402

MAPS = Path(os.environ.get("LODGE_MAPS_DIR") or T.ROOMS)


class LodgeTabletopSlots(unittest.TestCase):
    def test_table_slots_stand_on_their_table_tops(self):
        surf, faults, checked = T.surfaces(), [], 0
        for path in sorted(MAPS.glob("room_eh_lodge_*.json")):
            _, gids, layers = T.load_map(path)
            tables = T.table_boxes(gids, layers, surf)
            rects = {(t["left"], t["top"], t["w"], t["h"]): t for t in tables}
            for o in layers.get("conditional_table_items", []):
                rect = T.map_rect(o)
                hit = T.joined_table(rect, list(rects))    # the game's rule: the sprite overlaps the table
                if not hit:
                    continue
                key = gids[o["gid"]]
                checked += 1
                for f in T.judge(T.drawn(key, rect[0], rect[1]), rects[hit]):
                    faults.append(f"{path.stem} slot #{o['id']} {key} on {rects[hit]['key']}: {f}")
        self.assertGreater(checked, 20, "too few table slots found: is the maps folder right?")
        self.assertEqual(faults, [], "\n" + "\n".join(faults))


if __name__ == "__main__":
    unittest.main()
