#!/usr/bin/env python3
"""Tests for the row field messageGlobals (ca12 persona fixes R1209): office_kit writes it into the shell's
triage outcome.messageGlobals beside the key message's, declares it False in kit_globals, refuses a
name that does not start kit_, and the three real ca12 rows carry the hi-vis answer.
Run: python3 test_office_kit_row_message_globals.py
"""
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.argv = sys.argv[:1]
import office_kit as ok  # noqa: E402
from test_office_kit import row  # noqa: E402

MSG = 'e12_call_fire_inspector'


class RowMessageGlobals(unittest.TestCase):
    def test_no_field_writes_nothing(self):
        self.assertEqual(ok.row_message_globals(row()), {})

    def test_field_is_returned(self):
        r = row(messageGlobals={MSG: 'kit_ca12_hivis_caught'})
        self.assertEqual(ok.row_message_globals(r), {MSG: 'kit_ca12_hivis_caught'})

    def test_name_must_start_kit(self):
        with self.assertRaises(ValueError):
            ok.row_message_globals(row(messageGlobals={MSG: 'hivis_caught'}))

    def test_build_merges_it_with_the_key_message_global(self):
        r = row(keyMessage='e12_call_tailgater', messageGlobals={MSG: 'kit_ca12_hivis_caught'})
        out = ok.build(ok.load_kit('brightwell_foods'), r, 'p_', 's')
        self.assertEqual(out['messageGlobals'], {'e12_call_tailgater': 'kit_key_caught', MSG: 'kit_ca12_hivis_caught'})
        self.assertIs(out['globals']['kit_ca12_hivis_caught'], False)

    def test_the_three_ca12_rows_carry_the_hivis_answer(self):
        for rid in ('ca12_visitor_tailgater', 'ca12_visitor_tailgater_defend', 'test_ca12_fallback'):
            self.assertEqual(ok.row_message_globals(ok.row_for(rid)), {MSG: 'kit_ca12_hivis_caught'}, rid)


if __name__ == '__main__':
    unittest.main()
