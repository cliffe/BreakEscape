"""python3 tools/test_gun_anchors.py"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import gun_anchors as g


class GunAnchorsTest(unittest.TestCase):
    def test_every_starter_has_eight_directions_inside_the_frame(self):
        anchors = json.loads(g.OUT.read_text())
        looks = g.starter_looks()
        self.assertEqual(14, len(looks))
        for look in looks:
            self.assertEqual(set(g.DIRS), set(anchors[look]), look)
        for look, by_dir in anchors.items():
            for compass, point in by_dir.items():
                if point != "unsuitable":
                    self.assertTrue(all(0 <= v < 80 for v in point), f"{look} {compass} {point}")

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
