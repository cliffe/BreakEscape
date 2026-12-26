"""python3 tools/test_gun_anchors.py"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

import gun_anchors as g


PAID = ["female_security_guard_v2", "male_security_guard_v2", "male_telecom_v2"]
PAID_HANDS = {  # north borrows the north-east pose and hand
    "female_security_guard_v2": [[59, 29], [55, 39], [59, 41], [31, 42], [21, 41], [20, 37], [21, 29]],
    "male_security_guard_v2": [[59, 30], [56, 38], [60, 42], [31, 42], [20, 42], [19, 37], [21, 30]],
    "male_telecom_v2": [[60, 28], [59, 37], [61, 40], [31, 39], [19, 39], [17, 34], [20, 28]],
}


class GunAnchorsTest(unittest.TestCase):
    def test_the_paid_poses(self):
        anchors = json.loads(g.OUT.read_text())
        for look in PAID:
            atlas, hands = f"gun_pose_{look}", PAID_HANDS[look]
            self.assertEqual((hands[0], "north-east", "north", atlas), g.spec(anchors[look]["north"], "north"))
            for d, hand in zip(g.DIRS[1:], hands):
                self.assertEqual((hand, d, d, atlas), g.spec(anchors[look][d], d))
            self.assertEqual(g.DIRS[1:], list(json.loads((g.CHARS / f"{atlas}.json").read_text())["frames"]))
    def test_every_starter_has_eight_directions_inside_the_frame(self):
        anchors = json.loads(g.OUT.read_text())
        looks = g.starter_looks()
        self.assertEqual(14, len(looks))
        for look in looks:
            self.assertEqual(set(g.DIRS), set(anchors[look]), look)
        for look, by_dir in anchors.items():
            for compass, point in by_dir.items():
                if point != "unsuitable":
                    hand, pose, gun, _atlas = g.spec(point, compass)
                    self.assertTrue(all(0 <= v < 80 for v in hand), f"{look} {compass} {point}")
                    self.assertIn(pose, g.DIRS, f"{look} {compass}")
                    self.assertIn(gun, g.DIRS, f"{look} {compass}")

    def test_anchor_forms(self):
        self.assertEqual(([1, 2], "east", "east", None), g.spec([1, 2], "east"))
        self.assertIsNone(g.spec("unsuitable", "east"))
        self.assertIsNone(g.spec(None, "east"))
        self.assertIsNone(g.spec({"pose": "east"}, "south"))
        self.assertEqual(([1, 2], "east", "south", None), g.spec({"hand": [1, 2], "pose": "east"}, "south"))
        self.assertEqual(([1, 2], "south", "south", "a"), g.spec({"hand": [1, 2], "atlas": "a"}, "south"))

    def test_the_three_free_looks(self):
        anchors = json.loads(g.OUT.read_text())
        hood, office, sci = (anchors[k] for k in ("male_hacker_hood_down_v2", "male_office_worker_v2", "female_scientist_v2"))
        self.assertEqual(([54, 40], "east", "east", None), g.spec(hood["south-east"], "south-east"))
        self.assertEqual(([23, 38], "west", "west", None), g.spec(hood["south-west"], "south-west"))
        self.assertEqual(([56, 37], "north-east", "north", None), g.spec(office["north"], "north"))
        atlas = "gun_pose_female_scientist_v2"
        self.assertEqual(([59, 35], "north-east", "north", atlas), g.spec(sci["north"], "north"))
        hands = {"north-east": [59, 35], "east": [58, 39], "south-east": [57, 45], "south": [31, 44],
                 "south-west": [23, 44], "west": [19, 39], "north-west": [21, 35]}
        for d, hand in hands.items():
            self.assertEqual((hand, d, d, atlas), g.spec(sci[d], d))
        # The other directions of the hacker and office worker keep their plain points
        self.assertEqual([54, 40], hood["east"])
        self.assertEqual([56, 37], office["north-east"])

    def test_every_gun_only_atlas_has_its_frames_and_matches_the_sources(self):
        anchors = json.loads(g.OUT.read_text())
        named = set()
        for look, by_dir in anchors.items():
            for compass, point in by_dir.items():
                free = g.spec(point, compass)
                if free and free[3]:
                    named.add(free[3])
                    frames = json.loads((g.CHARS / f"{free[3]}.json").read_text())["frames"]
                    self.assertIn(free[1], frames, f"{look} {compass}")
        self.assertEqual({f"gun_pose_{look}" for look in ["female_scientist_v2"] + PAID}, named)
        with tempfile.TemporaryDirectory() as tmp:
            g.pack(g.POSE_FRAMES, Path(tmp))
            for name in named:
                self.assertEqual((g.CHARS / f"{name}.json").read_text(), Path(tmp, f"{name}.json").read_text())
                ours = Image.open(g.CHARS / f"{name}.png").convert("RGBA")
                fresh = Image.open(Path(tmp, f"{name}.png")).convert("RGBA")
                self.assertEqual(ours.tobytes(), fresh.tobytes(), name)

    def test_the_scientist_use_pose_is_untouched(self):
        # Her everyday use frames still carry the box; only the gun-only atlas is cleaned
        frames = g.poses(g.CHARS, "female_scientist_v2")
        clean = Image.open(g.CHARS / "gun_pose_female_scientist_v2.png").convert("RGBA")
        box = json.loads((g.CHARS / "gun_pose_female_scientist_v2.json").read_text())["frames"]["east"]["frame"]
        cleaned = clean.crop((box["x"], box["y"], box["x"] + 80, box["y"] + 80))
        self.assertNotEqual(frames["east"][1].tobytes(), cleaned.tobytes())
        self.assertEqual([], subprocess.run(["git", "status", "--porcelain", "--",
                                             str(g.CHARS / "female_scientist_v2.png"),
                                             str(g.CHARS / "female_scientist_v2.json")],
                                            capture_output=True, text=True, cwd=g.ROOT).stdout.split())

    def test_sheet_draws_free_poses(self):
        anchors = json.loads(g.OUT.read_text())
        with tempfile.TemporaryDirectory() as tmp:
            looks = ["male_hacker_hood_down_v2", "male_office_worker_v2", "female_scientist_v2"] + PAID
            paths = g.sheets(g.CHARS, anchors, looks, Path(tmp), 1, 10)
            self.assertEqual(1, len(paths))

    def test_corrections_survive_a_rerun(self):
        with tempfile.TemporaryDirectory() as tmp:
            out, fixes = Path(tmp, "out.json"), Path(tmp, "fixes.json")
            fixes.write_text(json.dumps({"male_spy_v2": {"east": [1, 2], "south": "unsuitable"}}))
            for _ in range(2):
                subprocess.run([sys.executable, g.__file__, "--out", str(out), "--corrections", str(fixes)],
                               check=True, capture_output=True)
                spy = json.loads(out.read_text())["male_spy_v2"]
                self.assertEqual([1, 2], spy["east"])
                self.assertEqual("unsuitable", spy["south"])
                self.assertEqual(set(g.DIRS), set(spy))

    def test_committed_json_matches_the_tool_and_corrections(self):
        self.assertEqual(g.build(g.CHARS, g.CORRECTIONS), json.loads(g.OUT.read_text()))


if __name__ == "__main__":
    unittest.main()
