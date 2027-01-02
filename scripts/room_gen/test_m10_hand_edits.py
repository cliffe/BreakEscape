"""Test that the builders refuse to overwrite m10's hand-edited maps.

Run with: python3 -m unittest scripts/room_gen/test_m10_hand_edits.py
"""
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import generate_rooms  # noqa: E402


class HandEditRefusal(unittest.TestCase):
    def test_named_hand_edited_room_is_refused_unless_flag_given(self):
        argv = ["generate_rooms.py", "room_m10_core", "room_m10_hall"]
        with mock.patch.object(generate_rooms, "write_room") as write, \
                mock.patch.object(generate_rooms, "validate_room"):
            with mock.patch.object(sys, "argv", argv), self.assertRaises(SystemExit) as stop:
                generate_rooms.main()
            self.assertIn("room_edit.py", str(stop.exception))
            write.assert_not_called()   # nothing is written, not even the clean room

            with mock.patch.object(sys, "argv", argv + ["--overwrite-hand-edits"]), \
                    mock.patch("builtins.print"):
                generate_rooms.main()
            self.assertEqual([c.args[1] for c in write.call_args_list],
                             ["room_m10_core", "room_m10_hall"])


if __name__ == "__main__":
    unittest.main()
