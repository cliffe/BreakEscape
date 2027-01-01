#!/usr/bin/env python3
"""Unit tests for tools/pixellab_pipeline.py (no network).

Run: python3 -m unittest tools/test_pixellab_pipeline.py -v
"""
import argparse
import json
import sys
import tempfile
import types
import unittest
from unittest import mock
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pixellab_pipeline import (clear_edge_white, clear_white_backgrounds,  # noqa: E402
                               parse_pose_from, take_pose_from_state,
                               apply_stored_import_settings, clear_white_wanted)
import pixellab_pipeline  # noqa: E402
from convert_pixellab_to_spritesheet import normalize_anim_type  # noqa: E402

WHITE = (254, 255, 254, 255)
OFF_WHITE = (254, 252, 250, 255)
OUTLINE = (20, 20, 30, 255)
SKIN = (179, 119, 81, 255)
HAIR = (204, 203, 203, 255)
HALO = (220, 220, 221, 255)
CLEAR = (0, 0, 0, 0)


def figure_frame(background=WHITE, border=1):
    """A 20x20 frame: a 1px transparent border (as PixelLab exports have), the given
    background, and an outlined figure with an enclosed 2x2 white badge and a lone white
    eye pixel inside it, a light grey hair row, and a diagonal-only gap in the outline."""
    a = np.zeros((20, 20, 4), dtype=np.uint8)
    a[:] = background
    if border:
        a[:border, :] = CLEAR
        a[-border:, :] = CLEAR
        a[:, :border] = CLEAR
        a[:, -border:] = CLEAR
    a[5:15, 5:15] = OUTLINE        # outline box
    a[6:14, 6:14] = SKIN           # body
    a[6, 6:14] = HAIR              # light grey but below the threshold
    a[9:11, 9:11] = WHITE          # enclosed badge
    a[7, 12] = WHITE               # enclosed eye white
    # A white pixel inside the outline that touches the background only diagonally
    # (outline corner at (5,5) cut away to background, (6,6) white): must survive.
    a[5, 5] = background
    a[6, 6] = WHITE
    return a


class ClearEdgeWhiteTest(unittest.TestCase):
    def test_edge_connected_background_clears(self):
        a = figure_frame()
        out, n = clear_edge_white(Image.fromarray(a, "RGBA"))
        b = np.asarray(out)
        bg = np.ones((20, 20), bool)
        bg[5:15, 5:15] = False
        bg[5, 5] = True  # the cut corner is background too
        opaque_bg = bg & (a[..., 3] > 0)
        self.assertEqual(n, int(opaque_bg.sum()))
        self.assertTrue((b[bg][:, 3] == 0).all(), "background left opaque")

    def test_off_white_background_clears(self):
        out, n = clear_edge_white(Image.fromarray(figure_frame(OFF_WHITE), "RGBA"))
        b = np.asarray(out)
        self.assertGreater(n, 0)
        self.assertEqual(b[1, 1, 3], 0)

    def test_enclosed_white_survives(self):
        a = figure_frame()
        b = np.asarray(clear_edge_white(Image.fromarray(a, "RGBA"))[0])
        np.testing.assert_array_equal(b[9:11, 9:11], a[9:11, 9:11])   # badge
        np.testing.assert_array_equal(b[7, 12], a[7, 12])             # eye white
        np.testing.assert_array_equal(b[6, 6], a[6, 6])               # diagonal-only contact
        np.testing.assert_array_equal(b[6, 7:14], a[6, 7:14])         # light grey hair
        np.testing.assert_array_equal(b[6:14, 6:14], a[6:14, 6:14])   # whole interior

    def test_transparent_frame_unchanged(self):
        a = figure_frame(CLEAR, border=0)
        out, n = clear_edge_white(Image.fromarray(a, "RGBA"))
        self.assertEqual(n, 0)
        np.testing.assert_array_equal(np.asarray(out), a)

    def test_halo_and_speck_clear(self):
        # Animation frames carry a 1px light halo (220) round the outline, and the odd speck.
        a = figure_frame()
        a[4, 5:15] = HALO
        a[5:15, 4] = HALO
        a[2, 17] = HALO  # a lone speck, joined to nothing
        b = np.asarray(clear_edge_white(Image.fromarray(a, "RGBA"))[0])
        self.assertTrue((b[4, 5:15, 3] == 0).all())
        self.assertTrue((b[5:15, 4, 3] == 0).all())
        self.assertEqual(b[2, 17, 3], 0)
        np.testing.assert_array_equal(b[5:15, 5:15][1:, 1:], a[5:15, 5:15][1:, 1:])

    def test_speck_pass_spares_enclosed_and_dark(self):
        # A dark one-pixel spur on the outline stays; specks are only light pixels.
        a = figure_frame()
        a[15, 9] = OUTLINE
        b = np.asarray(clear_edge_white(Image.fromarray(a, "RGBA"))[0])
        np.testing.assert_array_equal(b[15, 9], a[15, 9])

    def test_white_figure_touching_edge_without_outline_is_cleared(self):
        # Documents the limit: near-white that reaches the edge is treated as background.
        a = figure_frame()
        a[10, 0:5] = WHITE
        b = np.asarray(clear_edge_white(Image.fromarray(a, "RGBA"))[0])
        self.assertEqual(b[10, 2, 3], 0)

    def test_export_folder_pass(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / "rotations").mkdir()
            strip = root / "animations" / "walk" / "south"
            strip.mkdir(parents=True)
            Image.fromarray(figure_frame(), "RGBA").save(root / "rotations" / "south.png")
            Image.fromarray(figure_frame(), "RGBA").save(strip / "frame_000.png")
            clean = figure_frame(CLEAR, border=0)
            Image.fromarray(clean, "RGBA").save(strip / "frame_001.png")
            before = (strip / "frame_001.png").read_bytes()
            frames, pixels = clear_white_backgrounds(root)
            self.assertEqual(frames, 2)
            self.assertGreater(pixels, 0)
            self.assertEqual((strip / "frame_001.png").read_bytes(), before)
            self.assertEqual(np.asarray(Image.open(strip / "frame_000.png"))[1, 1, 3], 0)
            self.assertEqual(clear_white_backgrounds(root), (0, 0))  # idempotent


COMPASS = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]


class PoseFromTest(unittest.TestCase):
    """--pose-from: a standing state's 8 rotations become pose_<name> frames."""

    def state(self, tmp, n=8, background=WHITE):
        rot = Path(tmp) / "state" / "rotations"
        rot.mkdir(parents=True)
        for d in COMPASS[:n]:
            Image.fromarray(figure_frame(background), "RGBA").save(rot / f"{d}.png")
        return rot.parent

    def test_copies_eight_rotations_and_flood_fills_them(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = self.state(tmp)
            root = Path(tmp) / "export"
            (root / "rotations").mkdir(parents=True)
            take_pose_from_state(root, src, {"id": "x" * 36}, "drink")
            frames = sorted((root / "animations" / "pose_drink").rglob("*.png"))
            self.assertEqual(len(frames), 8)
            self.assertEqual({f.parent.name for f in frames}, set(COMPASS))
            self.assertTrue(all(f.name == "frame_000.png" for f in frames))
            # The import's white pass covers the pose frames like every animation frame
            changed, _ = clear_white_backgrounds(root)
            self.assertEqual(changed, 8)
            self.assertEqual(Image.open(frames[0]).getpixel((2, 2))[3], 0)

    def test_wrong_rotation_count_exits_and_leaves_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = self.state(tmp, n=4)
            root = Path(tmp) / "export"
            with self.assertRaises(SystemExit):
                take_pose_from_state(root, src, {"id": "x" * 36}, "phone")
            self.assertFalse((root / "animations" / "pose_phone").exists())

    def test_unknown_name_exits(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(SystemExit):
                take_pose_from_state(Path(tmp), self.state(tmp), {"id": "x" * 36}, "dance")

    def test_parse_merges_over_stored(self):
        stored = {"drink": "a" * 36, "phone": "b" * 36}
        got = parse_pose_from(["phone=" + "c" * 36, "use = " + "d" * 36], stored)
        self.assertEqual(got, {"drink": "a" * 36, "phone": "c" * 36, "use": "d" * 36})
        self.assertEqual(stored["phone"], "b" * 36)   # the stored dict is not changed
        self.assertEqual(parse_pose_from(None, None), {})

    def test_parse_rejects_bad_values(self):
        for bad in (["drink"], ["wave=" + "a" * 36], ["wave="]):
            with self.assertRaises(SystemExit):
                parse_pose_from(bad)

    def test_converter_keeps_pose_names(self):
        self.assertEqual(normalize_anim_type("pose_drink"), "pose_drink")
        self.assertEqual(normalize_anim_type("pose_use"), "pose_use")
        self.assertEqual(normalize_anim_type("Breathing_Idle-9fa0f8f5"), "breathing-idle")
        self.assertEqual(normalize_anim_type("sit"), "sit")


class StoredImportSettingsTest(unittest.TestCase):
    """A re-import keeps sit_from, poses and idle_from, by key or by id with --key."""

    CID = "f9fdf0ce-34a5-424e-a4c1-af43aaaa8f37"
    MANIFEST = {"mow": {"character_id": CID, "sit_from": "sit-id", "idle_from": "idle-id",
                        "poses": {"drink": "d1", "phone": "p1", "use": "u1"}}}

    def args(self, target, key=None, pose_from=None):
        import argparse
        return argparse.Namespace(target=target, key=key, pose_from=pose_from, idle_from=None,
                                  sit_from=None, white_threshold=None)

    def test_by_key(self):
        a = self.args("mow", pose_from=["phone=p2"])
        apply_stored_import_settings(a, self.MANIFEST)
        self.assertEqual((a.target, a.key, a.sit_from, a.idle_from), (self.CID, "mow", "sit-id", "idle-id"))
        self.assertEqual(a.poses, {"drink": "d1", "phone": "p2", "use": "u1"})

    def test_by_id_or_url_with_key_of_the_same_character(self):
        for target in (self.CID, f"https://www.pixellab.ai/characters/{self.CID}"):
            a = self.args(target, key="mow", pose_from=["use=u2"])
            apply_stored_import_settings(a, self.MANIFEST)
            self.assertEqual(a.sit_from, "sit-id", target)
            self.assertEqual(a.poses, {"drink": "d1", "phone": "p1", "use": "u2"})

    def test_key_of_another_character_keeps_nothing(self):
        a = self.args("0" * 36, key="mow", pose_from=["use=u2"])
        apply_stored_import_settings(a, self.MANIFEST)
        self.assertIsNone(a.sit_from)
        self.assertEqual(a.poses, {"use": "u2"})


class CarriedKoDropTest(unittest.TestCase):
    def reimport(self, old_meta, new_meta, previous_entry):
        """The koDrop left in an atlas after the converter rewrites its meta."""
        with tempfile.TemporaryDirectory() as tmp:
            atlas = Path(tmp) / "dagon.json"
            atlas.write_text(json.dumps({"meta": old_meta}))
            kept = pixellab_pipeline.carried_ko_drop(atlas, previous_entry)
            atlas.write_text(json.dumps({"meta": new_meta}))
            pixellab_pipeline.restore_ko_drop(atlas, kept)
            return json.loads(atlas.read_text())["meta"].get("koDrop")

    def test_hand_set_value_is_kept(self):
        self.assertEqual(self.reimport({"koDrop": 10}, {}, {}), 10)

    def test_converter_value_wins(self):
        self.assertEqual(self.reimport({"koDrop": 10}, {"koDrop": 0}, {}), 0)

    def test_value_from_a_dropped_death_alias_is_not_kept(self):
        entry = {"anim_alias": {"falling-back-death": "taking-punch"}}
        self.assertIsNone(self.reimport({"koDrop": 0}, {}, entry))


if __name__ == "__main__":
    unittest.main()


# ------------------------------------------------------------ poses: removal, feet line, drift audit

import json  # noqa: E402
import types  # noqa: E402
from unittest import mock  # noqa: E402

import pixellab_pipeline  # noqa: E402
import pixellab_drift_audit  # noqa: E402
import convert_pixellab_to_spritesheet as conv  # noqa: E402
from pixellab_pipeline import drop_unlisted_poses, convert_and_record  # noqa: E402

UUID_A = "a" * 8 + "-aaaa-aaaa-aaaa-" + "a" * 12
UUID_B = "b" * 8 + "-bbbb-bbbb-bbbb-" + "b" * 12


def figure(size=60, top=10, bottom=50, left=25, right=35):
    """A transparent frame with an opaque block; bbox bottom == bottom."""
    a = np.zeros((size, size, 4), dtype=np.uint8)
    a[top:bottom, left:right] = OUTLINE
    return Image.fromarray(a, "RGBA")


class PoseRemovalTest(unittest.TestCase):
    def test_empty_value_removes_a_stored_pose(self):
        stored = {"drink": UUID_A, "use": UUID_B}
        self.assertEqual(parse_pose_from(["drink="], stored), {"use": UUID_B})
        self.assertEqual(parse_pose_from(["phone="], stored), stored, "removing an absent pose is a no-op")
        with self.assertRaises(SystemExit):
            parse_pose_from(["drink"], stored)

    def test_drop_unlisted_pose_folders(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for n in ("drink", "use"):
                (root / "animations" / f"pose_{n}" / "south").mkdir(parents=True)
            (root / "animations" / "walk" / "south").mkdir(parents=True)
            self.assertEqual(drop_unlisted_poses(root, {"use": UUID_B}), ["drink"])
            self.assertFalse((root / "animations" / "pose_drink").exists())
            self.assertTrue((root / "animations" / "pose_use").exists())
            self.assertTrue((root / "animations" / "walk").exists())

    def test_manifest_round_trip(self):
        """convert_and_record writes poses; a re-import merges and can remove one."""
        with tempfile.TemporaryDirectory() as tmp:
            manifest = Path(tmp) / "chars.json"
            args = types.SimpleNamespace(assets_dir=tmp, force=True, workdir=None, idle_from=None,
                                         sit_from=None, white_threshold=None, register=False,
                                         poses={"drink": UUID_A, "phone": UUID_B})
            with mock.patch.object(pixellab_pipeline, "IMPORT_MANIFEST", manifest), \
                    mock.patch.object(pixellab_pipeline, "REPO", Path(tmp)), \
                    mock.patch.object(conv, "process_character", return_value=True):
                convert_and_record(args, "k", UUID_A, {"name": "K"}, Path(tmp))
                stored = json.loads(manifest.read_text())["k"]["poses"]
                self.assertEqual(stored, {"drink": UUID_A, "phone": UUID_B})
                args.poses = parse_pose_from(["phone="], stored)
                convert_and_record(args, "k", UUID_A, {"name": "K"}, Path(tmp))
                self.assertEqual(json.loads(manifest.read_text())["k"]["poses"], {"drink": UUID_A})

    def test_reimport_keeps_fields_it_does_not_own(self):
        """A re-import keeps hand-recorded fields such as copied_from (dropped on 2 Dec)."""
        with tempfile.TemporaryDirectory() as tmp:
            manifest = Path(tmp) / "chars.json"
            manifest.write_text(json.dumps({"k": {"character_id": UUID_B, "name": "Old",
                                                  "imported": "2026-01-01",
                                                  "copied_from": "male_nerd_v2"}}))
            args = types.SimpleNamespace(assets_dir=tmp, force=True, workdir=None, idle_from=None,
                                         sit_from=None, white_threshold=None, register=False,
                                         poses=None)
            with mock.patch.object(pixellab_pipeline, "IMPORT_MANIFEST", manifest), \
                    mock.patch.object(pixellab_pipeline, "REPO", Path(tmp)), \
                    mock.patch.object(conv, "process_character", return_value=True):
                convert_and_record(args, "k", UUID_A, {"name": "K"}, Path(tmp))
            entry = json.loads(manifest.read_text())["k"]
            self.assertEqual(entry["copied_from"], "male_nerd_v2")
            self.assertEqual(entry["character_id"], UUID_A, "owned fields are still rebuilt")
            self.assertEqual(entry["name"], "K")


class PoseFeetLineTest(unittest.TestCase):
    def data(self, tmp, idle_bottom=48, pose_bottom=50, pose_size=60, walk=True):
        root = Path(tmp)
        anims = {}

        def put(anim, direction, img):
            p = root / anim / direction / "frame_000.png"
            p.parent.mkdir(parents=True, exist_ok=True)
            img.save(p)
            anims.setdefault(anim, {})[direction] = [p]
        for d in ("south", "east"):
            put("breathing-idle", d, figure(bottom=idle_bottom if d == "south" else 50))
            if walk:
                put("walk", d, figure(bottom=50))
            put("pose_drink", d, figure(size=pose_size, bottom=pose_bottom))
        return {"animations": anims}

    def test_pose_frames_do_not_set_the_feet_line(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = conv.frame_offsets(self.data(tmp, pose_bottom=50), 80, 70)[0]
        with tempfile.TemporaryDirectory() as tmp:
            low = conv.frame_offsets(self.data(tmp, pose_bottom=58), 80, 70)[0]
        self.assertEqual(base, low)

    def test_odd_pose_canvas_uses_its_own_feet(self):
        with tempfile.TemporaryDirectory() as tmp:
            offsets = conv.frame_offsets(self.data(tmp, pose_size=76, pose_bottom=66), 80, 70)[0]
        self.assertEqual(offsets[(76, 76)][1], 70 - 66, "feet on the line, not centred")

    def test_pose_aligned_to_the_idle_per_direction(self):
        with tempfile.TemporaryDirectory() as tmp:
            shifts = conv.pose_feet_shifts(self.data(tmp, idle_bottom=48, pose_bottom=50))
        self.assertEqual(shifts, {("pose_drink", "south"): -2})
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(conv.pose_feet_shifts(self.data(tmp, idle_bottom=40, pose_bottom=50)), {},
                             "a large difference is left alone")


class DriftAuditPoseNamesTest(unittest.TestCase):
    def test_split_frame_name(self):
        split = pixellab_drift_audit.split_frame_name
        self.assertEqual(split("pose_drink_south_frame_000"), ("pose_drink", "south", "000"))
        self.assertEqual(split("walk_south-east_frame_003"), ("walk", "south-east", "003"))
        self.assertEqual(split("breathing-idle_north_frame_001"), ("breathing-idle", "north", "001"))

    def test_adopt_a_pose_frame(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            assets, ov, root = tmp / "assets", tmp / "ov", tmp / "export"
            assets.mkdir()
            ex = figure(size=60, bottom=50)
            (root / "animations" / "pose_drink" / "south").mkdir(parents=True)
            ex.save(root / "animations" / "pose_drink" / "south" / "frame_000.png")
            (root / "animations" / "breathing-idle" / "south").mkdir(parents=True)
            ex.save(root / "animations" / "breathing-idle" / "south" / "frame_000.png")
            cell = Image.new("RGBA", (80, 80))
            cell.paste(ex, (10, 19))   # the converter's offset for this export
            cell.putpixel((40, 40), (255, 0, 0, 255))   # the hand edit
            cell.save(assets / "k.png")
            (assets / "k.json").write_text(json.dumps({"frames": {"pose_drink_south_frame_000": {
                "frame": {"x": 0, "y": 0, "w": 80, "h": 80}}}}))
            with mock.patch.object(pixellab_drift_audit, "ASSETS", assets), \
                    mock.patch.object(pixellab_drift_audit, "OVERRIDES", ov), \
                    mock.patch.object(pixellab_drift_audit, "REPO", tmp):
                pixellab_drift_audit.adopt("k", {"pose_drink_south_frame_000": 1}, root)
            saved = ov / "k" / "pose_drink" / "south" / "frame_000.png"
            self.assertTrue(saved.exists())
            self.assertEqual(Image.open(saved).getpixel((30, 21)), (255, 0, 0, 255))

    def test_adopted_hand_aligned_frame_rebuilds_where_it_was(self):
        """A frame moved by hand inside its cell must come back at the same place after
        the override is pasted at the converter's offset (it used to come back shifted by
        the gap between the best-match origin and that offset)."""
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            assets, ov, root = tmp / "assets", tmp / "ov", tmp / "export"
            assets.mkdir()
            ex = figure(size=60, bottom=50)
            for anim in ("breathing-idle", "walk"):
                (root / "animations" / anim / "south").mkdir(parents=True)
                ex.save(root / "animations" / anim / "south" / "frame_000.png")
            ox, oy = pixellab_drift_audit.converter_offset(root, ex.size, (80, 80))
            self.assertEqual((ox, oy), (10, 19))
            cell = Image.new("RGBA", (80, 80))
            cell.paste(ex, (ox - 9, oy + 2))   # hand-aligned: nudged left and down
            cell.save(assets / "k.png")
            (assets / "k.json").write_text(json.dumps({"frames": {"walk_south_frame_000": {
                "frame": {"x": 0, "y": 0, "w": 80, "h": 80}}}}))
            with mock.patch.object(pixellab_drift_audit, "ASSETS", assets), \
                    mock.patch.object(pixellab_drift_audit, "OVERRIDES", ov), \
                    mock.patch.object(pixellab_drift_audit, "REPO", tmp):
                pixellab_drift_audit.adopt("k", {"walk_south_frame_000": 1}, root)
            saved = Image.open(ov / "k" / "walk" / "south" / "frame_000.png").convert("RGBA")
            rebuilt = Image.new("RGBA", (80, 80))
            rebuilt.paste(saved, (ox, oy))
            self.assertEqual(rebuilt.tobytes(), cell.tobytes())


class WhiteBackgroundOptInTest(unittest.TestCase):
    """The white-background fill is off by default (it ate Sarah's white shirt) and runs only for
    a key flagged white_bg in the manifest, or with --clear-white. --keep-white always wins."""

    CID = "f9fdf0ce-34a5-424e-a4c1-af43aaaa8f37"

    def run_offline_import(self, manifest_entry, **flags):
        """Run cmd_import --offline on one white-background frame; return that frame afterwards."""
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            root = tmp / "export"
            (root / "rotations").mkdir(parents=True)
            Image.fromarray(figure_frame(), "RGBA").save(root / "rotations" / "south.png")
            manifest = {"k": dict(character_id=self.CID, **manifest_entry)}
            args = argparse.Namespace(target="k", key=None, pose_from=None, idle_from=None, sit_from=None,
                                      white_threshold=None, keep_white=False, clear_white=False,
                                      offline=True, ignore_drift=True, allow_incomplete=True,
                                      assets_dir=str(tmp), workdir=None)
            for name, value in flags.items():
                setattr(args, name, value)
            character = {"name": "K", "animations": []}
            fake_api = mock.Mock()
            fake_api.get.return_value = character
            ov = tmp / "overrides"
            ov.mkdir()
            with mock.patch.object(pixellab_pipeline, "IMPORT_MANIFEST", tmp / "chars.json"), \
                    mock.patch.object(Path, "read_text", lambda self, *a, **k: __import__("json").dumps(manifest)
                                      if self.name == "chars.json" else Path.read_bytes(self).decode()), \
                    mock.patch.object(Path, "exists", lambda self: True if self.name == "chars.json"
                                      else __import__("os").path.exists(self)), \
                    mock.patch.object(pixellab_pipeline, "PixelLab", return_value=fake_api), \
                    mock.patch.object(pixellab_pipeline, "resolve_character", return_value=self.CID), \
                    mock.patch.object(pixellab_pipeline, "missing_animations", return_value=([], None)), \
                    mock.patch.object(pixellab_pipeline, "export_root_for", return_value=root), \
                    mock.patch.object(pixellab_pipeline, "drop_unlisted_poses"), \
                    mock.patch.object(pixellab_pipeline, "apply_overrides"), \
                    mock.patch.object(pixellab_pipeline, "convert_and_record"):
                pixellab_pipeline.cmd_import(args)
            return np.asarray(Image.open(root / "rotations" / "south.png"))

    def test_default_import_keeps_edge_connected_white(self):
        b = self.run_offline_import({})
        self.assertEqual(tuple(b[1, 1]), WHITE)

    def test_flagged_character_clears_it(self):
        b = self.run_offline_import({"white_bg": True})
        self.assertEqual(b[1, 1, 3], 0)
        self.assertEqual(tuple(b[9, 9]), WHITE, "enclosed badge must stay")

    def test_clear_white_flag_clears_it(self):
        b = self.run_offline_import({}, clear_white=True)
        self.assertEqual(b[1, 1, 3], 0)

    def test_keep_white_overrides_the_manifest(self):
        b = self.run_offline_import({"white_bg": True}, keep_white=True)
        self.assertEqual(tuple(b[1, 1]), WHITE)

    def test_wanted_logic_and_stored_setting(self):
        self.assertFalse(clear_white_wanted(argparse.Namespace()))
        self.assertTrue(clear_white_wanted(argparse.Namespace(clear_white=True)))
        self.assertTrue(clear_white_wanted(argparse.Namespace(), {"white_bg": True}))
        self.assertFalse(clear_white_wanted(argparse.Namespace(keep_white=True, clear_white=True)))
        a = argparse.Namespace(target="k", key=None, pose_from=None, idle_from=None, sit_from=None,
                               white_threshold=None)
        apply_stored_import_settings(a, {"k": {"character_id": self.CID, "white_bg": True}})
        self.assertTrue(a.white_bg)


class OnlineImportAuditsFreshDownloadTest(unittest.TestCase):
    """An online import audits the atlas against the fresh download (plus overrides), not the
    cached export, and leaves the old cache alone when it refuses."""

    CID = "f9fdf0ce-34a5-424e-a4c1-af43aaaa8f37"

    @staticmethod
    def write_export(root, poses):
        for anim in ("breathing-idle", "walk") + (("pose_drink",) if poses else ()):
            (root / "animations" / anim / "south").mkdir(parents=True)
            figure(size=60, bottom=50).save(root / "animations" / anim / "south" / "frame_000.png")

    def run_import(self, tmp, hand_edit):
        import io
        import zipfile
        assets, ov, work = tmp / "assets", tmp / "ov", tmp / "work"
        assets.mkdir()
        # The committed atlas is what the fresh download rebuilds to (with the pose batch).
        fresh = tmp / "fresh"
        self.write_export(fresh, poses=True)
        out = tmp / "built"
        out.mkdir()
        self.assertTrue(conv.process_character(fresh, out, key="k"))
        committed = Image.open(out / "k.png").convert("RGBA")
        if hand_edit:   # a frame nobody saved as an override
            first = next(iter(json.loads((out / "k.json").read_text())["frames"].values()))["frame"]
            committed.putpixel((first["x"] + 40, first["y"] + 40), (255, 0, 0, 255))
        committed.save(assets / "k.png")
        (assets / "k.json").write_text((out / "k.json").read_text())
        # The stale cache predates the pose batch.
        cache = work / "_export" / "k"
        self.write_export(cache, poses=False)
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            for p in fresh.rglob("*.png"):
                z.write(p, p.relative_to(fresh).as_posix())
        response = types.SimpleNamespace(ok=True, content=buf.getvalue())
        fake_api = mock.Mock()
        fake_api.get.return_value = {"name": "K", "animations": []}
        fake_api.session.get.return_value = response
        args = argparse.Namespace(target="k", key=None, pose_from=None, idle_from=None, sit_from=None,
                                  white_threshold=None, keep_white=False, clear_white=False,
                                  offline=False, ignore_drift=False, allow_incomplete=True,
                                  assets_dir=str(assets), workdir=None)
        converted = mock.Mock()
        with mock.patch.object(pixellab_pipeline, "IMPORT_MANIFEST", tmp / "none.json"), \
                mock.patch.object(pixellab_pipeline, "DEFAULT_WORKDIR", work), \
                mock.patch.object(pixellab_pipeline, "PixelLab", return_value=fake_api), \
                mock.patch.object(pixellab_pipeline, "resolve_character", return_value=self.CID), \
                mock.patch.object(pixellab_pipeline, "missing_animations", return_value=([], None)), \
                mock.patch.object(pixellab_pipeline, "canonicalise_animation_folders"), \
                mock.patch.object(pixellab_pipeline, "apply_overrides"), \
                mock.patch.object(pixellab_pipeline, "convert_and_record", converted), \
                mock.patch.object(pixellab_drift_audit, "ASSETS", assets), \
                mock.patch.object(pixellab_drift_audit, "OVERRIDES", ov), \
                mock.patch.object(pixellab_drift_audit, "WORK", tmp / "drift"):
            try:
                pixellab_pipeline.cmd_import(args)
                refused = False
            except SystemExit:
                refused = True
        return refused, converted, cache

    def test_stale_cache_does_not_block_a_matching_fresh_download(self):
        with tempfile.TemporaryDirectory() as tmp:
            refused, converted, cache = self.run_import(Path(tmp), hand_edit=False)
            self.assertFalse(refused)
            converted.assert_called_once()
            self.assertTrue((cache / "animations" / "pose_drink").is_dir(), "cache replaced by the download")
            self.assertFalse(cache.with_name("k.staging").exists())

    def test_unexplained_difference_refuses_and_keeps_the_old_cache(self):
        with tempfile.TemporaryDirectory() as tmp:
            refused, converted, cache = self.run_import(Path(tmp), hand_edit=True)
            self.assertTrue(refused)
            converted.assert_not_called()
            self.assertTrue((cache / "animations" / "walk").is_dir())
            self.assertFalse((cache / "animations" / "pose_drink").exists(), "old cache intact")
            self.assertFalse(cache.with_name("k.staging").exists())


class OverridePlacementTest(unittest.TestCase):
    """A hand-fixed frame must never move the rest of the atlas (feet line and offsets)."""

    def _frame(self, path, feet):
        path.parent.mkdir(parents=True, exist_ok=True)
        img = Image.new("RGBA", (60, 60), (0, 0, 0, 0))
        for y in range(feet - 20, feet):
            for x in range(25, 35):
                img.putpixel((x, y), (255, 0, 0, 255))
        img.save(path)

    def _data(self, root, feet_by_dir):
        anims = {"breathing-idle": {}}
        for d, feet in feet_by_dir.items():
            f = root / "breathing-idle" / d / "frame_000.png"
            self._frame(f, feet)
            anims["breathing-idle"][d] = [f]
        return {"animations": anims}

    def test_override_with_different_feet_leaves_offsets(self):
        from convert_pixellab_to_spritesheet import frame_offsets, pose_feet_shifts
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            feet = {"south": 50, "north": 50, "east": 52, "west": 52, "north-east": 52}
            data = self._data(root, feet)
            base, _ = frame_offsets(data, 80, 69)
            # Overriding two frames with feet 12px higher would move the median from 52 to 50
            # if the override were measured; with a .orig beside it, it is not.
            for d in ("east", "west"):
                f = root / "breathing-idle" / d / "frame_000.png"
                f.with_name(f.name + ".orig").write_bytes(f.read_bytes())
                self._frame(f, 40)
            kept, _ = frame_offsets(data, 80, 69)
            self.assertEqual(base, kept)
            # Without the .orig the median moves, so the guard is what holds it.
            for d in ("east", "west"):
                f = root / "breathing-idle" / d / "frame_000.png"
                f.with_name(f.name + ".orig").unlink()
            moved, _ = frame_offsets(data, 80, 69)
            self.assertNotEqual(base, moved)

    def test_apply_overrides_keeps_original_once(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            ov = tmp / "ov"
            self._frame(ov / "k" / "breathing-idle" / "south" / "frame_000.png", 40)
            root = tmp / "root"
            dest = root / "animations" / "breathing-idle" / "south" / "frame_000.png"
            self._frame(dest, 50)
            orig_bytes = dest.read_bytes()
            with mock.patch.object(pixellab_pipeline, "OVERRIDES_DIR", ov), \
                    mock.patch.object(pixellab_pipeline, "REPO", tmp):
                pixellab_pipeline.apply_overrides("k", root)
                pixellab_pipeline.apply_overrides("k", root)
            self.assertEqual(dest.with_name(dest.name + ".orig").read_bytes(), orig_bytes)
            self.assertNotEqual(dest.read_bytes(), orig_bytes)


class BigCharacterImportTest(unittest.TestCase):
    """Large non-humanoid characters (Dagon): canvas "auto", animation name map and aliases."""

    def test_canvas_setting_defaults_to_80(self):
        from convert_pixellab_to_spritesheet import canvas_setting, AUTO_CANVAS
        self.assertEqual(canvas_setting(None), 80)
        self.assertEqual(canvas_setting({}), 80)
        self.assertEqual(canvas_setting({"canvas": "auto"}), AUTO_CANVAS)

    def test_auto_layout_one_cell_with_one_feet_row(self):
        from convert_pixellab_to_spritesheet import auto_layout
        # (x0, y0, x1, y1) boxes: base 128px frames with feet at row 100, a 176px frame with
        # feet at row 150 and a 152px frame with feet at row 120.
        samples = {(128, 128): [(10, 10, 100, 100)] * 5,
                   (176, 176): [(10, 10, 100, 150)],
                   (152, 152): [(10, 10, 100, 120)]}
        offsets, cell, feet_y = auto_layout(samples, {})
        self.assertEqual(cell, 176)
        self.assertEqual(offsets[(128, 128)], (24, 24))
        self.assertEqual(feet_y, 124)
        for size, (ox, oy) in offsets.items():
            self.assertEqual(ox, (cell - size[0]) // 2)
            self.assertTrue(0 <= oy <= cell - size[1])
        # the 176px frame cannot move down any further than 0, so it is clamped, never cropped
        self.assertEqual(offsets[(176, 176)][1], 0)
        # the 152px frame's feet land on the shared row
        self.assertEqual(offsets[(152, 152)][1] + 120, feet_y)

    def test_80px_path_is_not_auto(self):
        from convert_pixellab_to_spritesheet import frame_offsets
        import inspect
        self.assertIn("info", inspect.signature(frame_offsets).parameters)

    def test_parse_name_pairs_merges_and_removes(self):
        from pixellab_pipeline import parse_name_pairs
        stored = {"idle-long": "breathing-idle", "walk-6-frames": "walk"}
        self.assertEqual(parse_name_pairs(None, stored), stored)
        out = parse_name_pairs(["attack-left=cross-punch", "walk-6-frames="], stored)
        self.assertEqual(out, {"idle-long": "breathing-idle", "attack-left": "cross-punch"})
        self.assertEqual(stored["walk-6-frames"], "walk")  # input not mutated
        with self.assertRaises(SystemExit):
            parse_name_pairs(["nonsense"], None)

    def test_apply_anim_map_renames_once_and_refuses_clashes(self):
        from pixellab_pipeline import apply_anim_map
        with tempfile.TemporaryDirectory() as d:
            anims = Path(d) / "animations"
            (anims / "idle-long").mkdir(parents=True)
            self.assertEqual(apply_anim_map(d, {"idle-long": "breathing-idle"}), {"idle-long": "breathing-idle"})
            self.assertTrue((anims / "breathing-idle").is_dir())
            self.assertEqual(apply_anim_map(d, {"idle-long": "breathing-idle"}), {})  # idempotent
            (anims / "idle-long").mkdir()
            with self.assertRaises(SystemExit):
                apply_anim_map(d, {"idle-long": "breathing-idle"})

    def test_stored_settings_fill_the_map_alias_and_canvas(self):
        manifest = {"dagon": {"character_id": "abc", "canvas": "auto",
                              "anim_map": {"idle-long": "breathing-idle"},
                              "anim_alias": {"falling-back-death": "taking-punch"}}}
        args = argparse.Namespace(target="dagon", key=None, idle_from=None, sit_from=None,
                                  pose_from=None, white_threshold=None, white_bg=False,
                                  keep_white=False, anim_map=None, anim_alias=None, canvas=None)
        apply_stored_import_settings(args, manifest)
        self.assertEqual(args.anim_map, {"idle-long": "breathing-idle"})
        self.assertEqual(args.anim_alias, {"falling-back-death": "taking-punch"})
        self.assertEqual(args.canvas, "auto")


# ------------------------------------------------------------ --idle-from-rotations
class IdleFromRotationsTest(unittest.TestCase):
    """--idle-from-rotations: the state's own 8 rotations become one-frame breathing-idle."""

    def state(self, tmp, n=8):
        rot = Path(tmp) / "state" / "rotations"
        rot.mkdir(parents=True)
        for i, d in enumerate(COMPASS[:n]):
            a = figure_frame(CLEAR)
            a[8, 8] = (i * 20, 10, 10, 255)  # a per-direction marker pixel
            Image.fromarray(a, "RGBA").save(rot / f"{d}.png")
        return rot.parent

    def test_idle_frames_are_the_rotations(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = self.state(tmp)
            root = Path(tmp) / "export"
            (root / "animations").mkdir(parents=True)
            pixellab_pipeline.take_frames_from_state(root, src, {"id": "x" * 36},
                                                     "breathing-idle", "idle")
            for d in COMPASS:
                frame = root / "animations" / "breathing-idle" / d / "frame_000.png"
                self.assertEqual(frame.read_bytes(), (src / "rotations" / f"{d}.png").read_bytes(), d)
            self.assertEqual(len(list((root / "animations" / "breathing-idle").rglob("*.png"))), 8)

    def test_missing_direction_exits_and_leaves_no_idle(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = self.state(tmp, n=5)
            root = Path(tmp) / "export"
            with self.assertRaises(SystemExit):
                pixellab_pipeline.take_frames_from_state(root, src, {"id": "x" * 36},
                                                         "breathing-idle", "idle")
            self.assertFalse((root / "animations" / "breathing-idle").exists())

    def test_flag_is_remembered_from_the_manifest(self):
        manifest = {"bp": {"character_id": "c" * 36, "idle_from_rotations": True}}
        a = argparse.Namespace(target="bp", key=None, pose_from=None, idle_from=None,
                               sit_from=None, white_threshold=None)
        apply_stored_import_settings(a, manifest)
        self.assertTrue(a.idle_from_rotations)
        b = argparse.Namespace(target="bp", key=None, pose_from=None, idle_from=None,
                               sit_from=None, white_threshold=None, idle_from_rotations=False)
        apply_stored_import_settings(b, {"bp": {"character_id": "c" * 36}})
        self.assertFalse(b.idle_from_rotations)


# ------------------------------------------------------------ --anim-crop and the idle-source clash
class AnimCropTest(unittest.TestCase):
    """--anim-crop: oversize frames of a mapped animation are centre-cropped (never scaled) to the cell."""

    def export(self, tmp, size=148, mark=(70, 70)):
        strip = Path(tmp) / "animations" / "breathing-idle" / "west"
        strip.mkdir(parents=True)
        for i in range(2):
            a = np.zeros((size, size, 4), np.uint8)
            a[mark[1] + i, mark[0]] = (200, 10, 10, 255)  # one drawn pixel, in the middle
            Image.fromarray(a, "RGBA").save(strip / f"frame_{i:03d}.png")
        return Path(tmp), strip

    def test_centre_crop_without_scaling(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, strip = self.export(tmp)
            self.assertEqual(pixellab_pipeline.crop_oversize_frames(root, {"breathing-idle": {"cell": 128, "shift": {}}}), 2)
            im = np.array(Image.open(strip / "frame_000.png"))
            self.assertEqual(im.shape, (128, 128, 4))
            self.assertEqual(tuple(im[70 - 10, 70 - 10]), (200, 10, 10, 255))  # offset (148-128)//2 = 10
            # the raw frames are kept, and a second pass starts again from them: same result
            self.assertTrue((root / "_raw_crop" / "breathing-idle" / "west" / "frame_000.png").is_file())
            self.assertEqual(Image.open(root / "_raw_crop" / "breathing-idle" / "west" / "frame_000.png").size, (148, 148))
            self.assertEqual(pixellab_pipeline.crop_oversize_frames(root, {"breathing-idle": {"cell": 128, "shift": {}}}), 2)
            self.assertEqual(np.array(Image.open(strip / "frame_000.png")).shape, (128, 128, 4))

    def test_a_changed_shift_takes_effect_on_a_second_run(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, strip = self.export(tmp)
            pixellab_pipeline.crop_oversize_frames(root, {"breathing-idle": {"cell": 128, "shift": {}}})
            before = np.array(Image.open(strip / "frame_000.png"))
            pixellab_pipeline.crop_oversize_frames(root, {"breathing-idle": {"cell": 128, "shift": {"west": [6, 0]}}})
            after = np.array(Image.open(strip / "frame_000.png"))
            self.assertEqual(tuple(before[60, 60]), (200, 10, 10, 255))
            self.assertEqual(tuple(after[60, 54]), (200, 10, 10, 255))  # the window moved 6px east

    def test_shift_moves_the_window_and_a_cut_pixel_refuses(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, strip = self.export(tmp)
            pixellab_pipeline.crop_oversize_frames(root, {"breathing-idle": {"cell": 128, "shift": {"west": [6, 0]}}})
            im = np.array(Image.open(strip / "frame_000.png"))
            self.assertEqual(tuple(im[60, 70 - 16]), (200, 10, 10, 255))
        with tempfile.TemporaryDirectory() as tmp:
            root, _ = self.export(tmp, mark=(5, 70))  # drawn pixel outside the centred window
            with self.assertRaises(SystemExit):
                pixellab_pipeline.crop_oversize_frames(root, {"breathing-idle": {"cell": 128, "shift": {}}})

    def test_parse_and_remember(self):
        stored = {"breathing-idle": {"cell": 128, "shift": {"west": [6, 0]}}}
        self.assertEqual(pixellab_pipeline.parse_anim_crop(None, None, stored), stored)
        out = pixellab_pipeline.parse_anim_crop(["breathing-idle=120"], ["breathing-idle:east=-2,3", "breathing-idle:west=0"], stored)
        self.assertEqual(out, {"breathing-idle": {"cell": 120, "shift": {"east": [-2, 3]}}})
        self.assertEqual(stored["breathing-idle"]["cell"], 128)  # input not mutated
        self.assertEqual(pixellab_pipeline.parse_anim_crop(["breathing-idle="], None, stored), {})
        with self.assertRaises(SystemExit):
            pixellab_pipeline.parse_anim_crop(None, ["walk:west=1"], None)

    def test_stored_crop_comes_back_on_a_reimport(self):
        manifest = {"d": {"character_id": "c" * 36, "anim_crop": {"breathing-idle": {"cell": 128, "shift": {"west": [6, 0]}}}}}
        a = argparse.Namespace(target="d", key=None, pose_from=None, idle_from=None, sit_from=None, white_threshold=None)
        apply_stored_import_settings(a, manifest)
        self.assertEqual(a.anim_crop["breathing-idle"]["shift"], {"west": [6, 0]})


class IdleSourceClashTest(unittest.TestCase):
    def args(self, **kw):
        base = dict(target="d", key=None, pose_from=None, idle_from=None, sit_from=None, white_threshold=None)
        return argparse.Namespace(**{**base, **kw})

    def test_idle_source_and_a_map_onto_breathing_idle_refuse(self):
        for kw in ({"idle_from_rotations": True}, {"idle_from": "x" * 36}):
            manifest = {"d": {"character_id": "c" * 36, "anim_map": {"v3:idle": "breathing-idle"}}}
            with self.assertRaises(SystemExit, msg=str(kw)):
                apply_stored_import_settings(self.args(**kw), manifest)
        # on the command line too, for a character with no stored entry
        with self.assertRaises(SystemExit):
            apply_stored_import_settings(self.args(anim_map=["v3:idle=breathing-idle"], idle_from_rotations=True), {})

    def test_a_map_onto_another_name_is_fine_with_an_idle_source(self):
        manifest = {"d": {"character_id": "c" * 36, "anim_map": {"attack-left": "cross-punch"}, "idle_from_rotations": True}}
        apply_stored_import_settings(self.args(), manifest)
