"""Unit tests for the row and hidden-tile rules of check_shared_columns.
Run: python3 -m unittest tools/eh_art/test_check_shared_columns.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_shared_columns as C  # noqa: E402


def east_map(w, h, **cells):
    """A map w x h tiles. cells: layer name -> list of (col, row) holding a tile."""
    layers = []
    for name, spots in cells.items():
        data = [0] * (w * h)
        for c, r in spots:
            data[r * w + c] = 7
        layers.append({'type': 'tilelayer', 'name': name, 'data': data})
    return {'width': w, 'height': h, 'layers': layers}


class SharedRows(unittest.TestCase):
    def test_equal_y(self):
        self.assertEqual(C.shared_rows(0, 10, 0, 10), (0, 0, 10))

    def test_different_y_east_higher(self):
        # east starts 2 tiles (64 px) above the west room and is 4 tall: rows 2,3 of east are inside west's rows
        self.assertEqual(C.shared_rows(0, 10, -64, 4), (0, 2, 2))

    def test_different_y_east_lower(self):
        self.assertEqual(C.shared_rows(0, 10, 160, 6), (5, 0, 5))

    def test_no_overlap(self):
        self.assertIsNone(C.shared_rows(0, 4, 128, 4))


class HiddenExtras(unittest.TestCase):
    def test_props_and_other_are_flagged_base_layers_are_not(self):
        m = east_map(10, 6, floor=[(0, 1)], walls=[(0, 2)], collision=[(0, 1)], props=[(0, 3)], decor=[(0, 4)], doors=[(0, 5)])
        self.assertEqual(C.hidden_extras(m, 0, 6), [('props', 3), ('decor', 4)])

    def test_only_shared_rows_and_column_zero(self):
        m = east_map(10, 6, props=[(0, 0), (0, 3), (1, 3)])
        self.assertEqual(C.hidden_extras(m, 2, 2), [('props', 3)])

    def test_full_column_layer_is_sheet_art_not_a_prop(self):
        m = east_map(10, 4, room=[(0, r) for r in range(4)], props=[(0, 1)])
        self.assertEqual(C.hidden_extras(m, 0, 4), [('props', 1)])

    def test_clean_column(self):
        self.assertEqual(C.hidden_extras(east_map(10, 4, floor=[(0, 0)], walls=[(0, 0)]), 0, 4), [])


if __name__ == '__main__':
    unittest.main()
