#!/usr/bin/env python3
"""Item 13, hash 1: `visitSetsHeard`. The slip `_visit` knots no longer write 'asked' on their first line; they set
`kit_<ep>_<x>_heard`, and the generator guards the four places that relied on the old head setter (the ca05
`_t_away` lapse, the reminder toast, the held spoken lines, a capped `_t_done` with the choice still '').

Run from the awareness folder: python3 -m unittest test_office_kit_visit_heard
"""
import copy
import glob
import os
import re
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import office_kit as ok  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
INK = os.path.join(REPO, 'scenarios', '_office_kit', 'ink')

# the 15 flagged pieces (14 visit knots; ca16 has a defend twin piece sharing the knot)
FLAGGED = [
    ('brightwell_foods', 'ca01_recall_fallback'), ('brightwell_foods', 'ca13_summary_says_send'),
    ('merrin_sallow', 'ca04_full'), ('merrin_sallow', 'ca14_team_photo'), ('merrin_sallow', 'ca18_reset_password'),
    ('quayholt_insurance', 'ca03_people_locked_out'), ('quayholt_insurance', 'ca05_signin_prompt'),
    ('quayholt_insurance', 'ca10_paste_check'), ('quayholt_insurance', 'ca16_borrowed_login'),
    ('quayholt_insurance', 'ca16_defend_signin'),
    ('tarrowby_logistics', 'ca02_enable_editing'), ('tarrowby_logistics', 'ca06_notice'),
    ('tarrowby_logistics', 'ca09_note_on_screen'), ('tarrowby_logistics', 'ca15_found_stick'),
    ('tarrowby_logistics', 'ca20_host_hotel'),
]
HAND_WRITTEN = {'ca03_people_locked_out', 'ca13_summary_says_send'}   # their done mapping already tests choice === ''
NO_CLONE = HAND_WRITTEN | {'ca06_notice'}
HEARD_GUARD = 'globalVars.{k} !== true'


def raw(company, name):
    return copy.deepcopy(ok.load_kit(company)['setPieces'][name])


def built(company, name, **opts):
    p = raw(company, name)
    p.update(opts)
    if not p.get('visitSetsHeard'):
        p.pop('clockAfterClose', None)   # ca16: it needs the heard global
    return ok.step_away_defaults(p)


def choice_key_of(p):
    return next(k for t in p['timers'] for k in (t.get('setGlobal') or {}) if str(k).endswith('_choice'))


def done_key_of(p):
    return next(k for t in p['timers'] if str(t['id']).endswith(('_t_done', '_t_done_back')) for k in (t.get('setGlobal') or {}))


def all_lists(p):
    return [r.get('eventMappings', []) for r in p.get('staff', {}).values()] + [p.get('mappings', [])]


def done_writers(p):
    ck, dk = choice_key_of(p), done_key_of(p)
    return [(lst, m) for lst in all_lists(p) for m in lst
            if m.get('eventPattern') == f'global_variable_changed:{dk}' and ck in (m.get('setGlobal') or {})]


class HeardKey(unittest.TestCase):
    def test_key_derivation(self):
        self.assertEqual(ok._heard_key('kit_ca03_choice'), 'kit_ca03_heard')
        self.assertEqual(ok._heard_key('kit_ca05_prompt_choice'), 'kit_ca05_prompt_heard')
        self.assertEqual(ok._talked_key('kit_ca05_prompt_choice'), 'kit_ca05_prompt_talked')

    def test_every_flagged_piece_declares_heard_false(self):
        for company, name in FLAGGED:
            p = built(company, name)
            hk = ok._heard_key(choice_key_of(p))
            self.assertIs(p['globals'][hk], False, name)

    def test_unflagged_piece_gets_no_heard_anything(self):
        for company, name in FLAGGED:
            p = built(company, name, visitSetsHeard=False)
            self.assertFalse([k for k in p.get('globals', {}) if k.endswith('_heard')], name)
            if name not in HAND_WRITTEN:   # their hand-written done mapping tests heard whatever the option says
                self.assertNotIn('_heard', repr(p['timers']) + repr(p['staff']) + repr(p.get('mappings')), name)
            self.assertFalse([m for lst in all_lists(p) for m in lst if str(m.get(ok.KEY, '')).endswith('~visit')], name)

    def test_only_the_15_pieces_are_flagged(self):
        got = []
        for f in glob.glob(os.path.join(ok.KITS_DIR, '*.json')):
            if os.path.basename(f) in ('episodes.json',):
                continue
            import json
            with open(f) as fh:
                d = json.load(fh)
            for name, p in (d.get('setPieces') or {}).items():
                if isinstance(p, dict) and p.get('visitSetsHeard'):
                    got.append(name)
        self.assertEqual(sorted(got), sorted(n for _, n in FLAGGED))

    def test_no_heard_key_collides_with_an_existing_global(self):
        keys = {ok._heard_key(choice_key_of(built(c, n))) for c, n in FLAGGED}
        self.assertEqual(len(keys), 14)   # ca16 and its defend twin share one key
        for k in keys:
            self.assertTrue(k.endswith('_heard'))
        self.assertFalse(keys & {'kit_ca09_note_seen', 'kit_ca14_seen'})
        # no piece already declares a global with a flagged key under another meaning
        for fn in glob.glob(os.path.join(ok.KITS_DIR, '[bmqt]*.json')):
            text = open(fn).read()
            for k in keys:
                self.assertNotIn(f'"{k}"', text, fn)

    def test_ink_vars_equal_the_generator_keys(self):
        """An ink VAR whose name differs from the generator's key would be NPC-local, and the guards dead."""
        ink = set()
        for fn in glob.glob(os.path.join(INK, '*.ink')):
            for line in open(fn):
                m = re.match(r'VAR (kit_ca\d+\w*_heard) = false  // Synced scenario global', line)
                if m:
                    ink.add(m.group(1))
        gen = {ok._heard_key(choice_key_of(built(c, n))) for c, n in FLAGGED}
        self.assertEqual(ink, gen)
        # and each is set by exactly one visit knot, which no longer writes 'asked' on its head
        for k in gen:
            hits = 0
            for fn in glob.glob(os.path.join(INK, '*.ink')):
                hits += open(fn).read().count(f'~ {k} = true')
            self.assertEqual(hits, 1, k)

    def test_visit_knots_do_not_write_asked_on_their_head(self):
        for fn in glob.glob(os.path.join(INK, '*.ink')):
            lines = open(fn).read().split('\n')
            for i, line in enumerate(lines):
                m = re.match(r'=== (ca\d+)_visit ===$', line)
                if m and m.group(1) != 'ca12':
                    head = '\n'.join(lines[i + 1:i + 3])
                    self.assertIn('_heard = true', head, fn)
                    self.assertIsNone(re.search(r'~ \w+ = "asked"', head), fn)


class ReminderAndHeldLines(unittest.TestCase):
    def test_reminder_skipped_once_heard_and_unchanged_without_the_option(self):
        for company, name in FLAGGED:
            p = built(company, name)
            hk = ok._heard_key(choice_key_of(p))
            rem = [m for r in p['staff'].values() for m in r.get('eventMappings', []) if str(m.get(ok.KEY, '')).endswith('~reminder')]
            self.assertTrue(rem, name)
            for m in rem:
                self.assertIn(HEARD_GUARD.format(k=hk), m['condition'], name)
                self.assertNotIn('||', m['condition'])
                self.assertNotIn('(', m['condition'])
            for m in [m for r in built(company, name, visitSetsHeard=False)['staff'].values() for m in r.get('eventMappings', [])
                      if str(m.get(ok.KEY, '')).endswith('~reminder')]:
                self.assertNotIn('_heard', m['condition'], name)

    def test_held_spoken_lines_carry_both_guards_and_x_close_sets_both(self):
        for company, name in FLAGGED:
            p = built(company, name)
            ck = choice_key_of(p)
            hk, tk = ok._heard_key(ck), ok._talked_key(ck)
            maps = [m for lst in all_lists(p) for m in lst]
            held = [m for m in maps if not str(m.get('eventPattern', '')).startswith('conversation_closed')
                    and (m.get('bark') or (m.get('targetKnot') and not m.get('conversationMode')))
                    and (f"globalVars.{ck} === ''" in str(m.get('condition')) or f'!globalVars.{ck}' in str(m.get('condition')))]
            self.assertTrue(held, name)
            for m in held:
                self.assertIn(HEARD_GUARD.format(k=hk), m['condition'], (name, m.get(ok.KEY)))
                self.assertIn(HEARD_GUARD.format(k=tk), m['condition'], (name, m.get(ok.KEY)))
                self.assertNotIn('||', m['condition'])
            xc = [m for m in maps if ok._is_x_close(m, ck)]
            self.assertTrue(xc, name)
            for m in xc:
                self.assertIs(m['setGlobal'][hk], True)
                self.assertIs(m['setGlobal'][tk], True)
                self.assertEqual(m['setGlobal'][ck], '')

    def test_the_slip_bark_itself_is_not_held_by_heard(self):
        """The slip bark fires before the visit (heard false); only its re-arm copy after a reload is held."""
        p = built('quayholt_insurance', 'ca10_paste_check')
        hk = ok._heard_key(choice_key_of(p))
        live = [m for r in p['staff'].values() for m in r['eventMappings']
                if m.get('bark') and m['eventPattern'] != 'game_loaded' and m.get('targetKnot')]
        self.assertTrue(live)
        self.assertTrue(any(HEARD_GUARD.format(k=hk) in m['condition'] for m in live)
                        or any(HEARD_GUARD.format(k=hk) in m['condition'] for r in p['staff'].values() for m in r['eventMappings']
                               if str(m.get(ok.KEY, '')).endswith('~rearm')))


class AwayLapse(unittest.TestCase):
    def test_ca05_away_lapse_needs_heard_false_and_the_tail_is_untouched(self):
        p = built('quayholt_insurance', 'ca05_signin_prompt')
        t = {x['id']: x for x in p['timers']}
        self.assertTrue(t['kit_ca05_t_away']['condition'].endswith('&& globalVars.kit_ca05_prompt_heard !== true'))
        self.assertNotIn('heard', t['kit_ca05_t_tail']['condition'])
        self.assertEqual(t['kit_ca05_t_tail']['idleForMs'], 300000)
        self.assertTrue(t['kit_ca05_t_away']['waitUntilIdle'])

    def test_without_the_option_the_lapse_is_the_plain_tail_copy(self):
        p = built('quayholt_insurance', 'ca05_signin_prompt', visitSetsHeard=False)
        t = {x['id']: x for x in p['timers']}
        self.assertEqual(t['kit_ca05_t_away']['condition'], t['kit_ca05_t_tail']['condition'])


class DoneClone(unittest.TestCase):
    def test_clone_is_the_original_with_only_the_asked_term_swapped_and_heard_added(self):
        for company, name in FLAGGED:
            if name in NO_CLONE:
                continue
            p = built(company, name)
            ck = choice_key_of(p)
            hk = ok._heard_key(ck)
            clones = [(lst, m) for lst, m in done_writers(p) if str(m[ok.KEY]).endswith('~visit')]
            self.assertEqual(len(clones), 1, name)
            lst, clone = clones[0]
            # clockAfterClose appends its own four after the clone; ca16's lastKeys (the two give-up barks) two more
            later = 6 if name.startswith('ca16_') else 0
            self.assertIs(lst[-1 - later], clone, f'{name}: the clone is the last mapping of its list')
            orig = next(m for m in lst if m[ok.KEY] + '~visit' == clone[ok.KEY])
            self.assertIn(f"globalVars.{ck} === 'asked'", orig['condition'])
            self.assertEqual(clone['condition'],
                             orig['condition'].replace(f"globalVars.{ck} === 'asked'", f"globalVars.{ck} === ''") + f' && globalVars.{hk} === true')
            self.assertEqual(clone['setGlobal'], orig['setGlobal'])
            self.assertEqual(clone['setGlobal'][ck], 'leave' if name == 'ca15_found_stick' else 'silent')
            self.assertEqual(clone.get('onceOnly'), orig.get('onceOnly'))
            self.assertEqual(clone['eventPattern'], orig['eventPattern'])
            self.assertNotIn('||', clone['condition'])
            # the other terms survive (the slip pieces keep kit_key_caught !== true)
            if 'kit_key_caught !== true' in orig['condition']:
                self.assertIn('kit_key_caught !== true', clone['condition'])
            self.assertIn(f'{done_key_of(p)}', clone['eventPattern'])

    def test_the_clone_follows_late_and_late_rearm_mappings(self):
        p = built('quayholt_insurance', 'ca10_paste_check')
        for lst in all_lists(p):
            if any(str(m.get(ok.KEY, '')).endswith('~visit') for m in lst):
                self.assertTrue(str(lst[-1][ok.KEY]).endswith('~visit'))
                late = [i for i, m in enumerate(lst) if str(m.get(ok.KEY, '')).split('~')[0] in set(p.get('lateKeys') or [])]
                self.assertTrue(late)
                self.assertGreater(len(lst) - 1, max(late))

    def test_original_and_clone_are_mutually_exclusive(self):
        p = built('quayholt_insurance', 'ca10_paste_check')
        ck = choice_key_of(p)
        (lst, clone), = [(lst, m) for lst, m in done_writers(p) if str(m[ok.KEY]).endswith('~visit')]
        orig = next(m for m in lst if m[ok.KEY] + '~visit' == clone[ok.KEY])
        self.assertIn(f"{ck} === 'asked'", orig['condition'])
        self.assertIn(f"{ck} === ''", clone['condition'])
        self.assertNotIn(f"{ck} === ''", orig['condition'])

    def test_ca06_gets_no_clone(self):
        p = built('tarrowby_logistics', 'ca06_notice')
        self.assertFalse([m for lst in all_lists(p) for m in lst if str(m.get(ok.KEY, '')).endswith('~visit')])
        self.assertIs(p['globals']['kit_ca06_notice_heard'], False)

    def test_hand_written_ca03_and_ca13_get_no_clone_and_test_heard_not_talked(self):
        for company, name, ck in (('quayholt_insurance', 'ca03_people_locked_out', 'kit_ca03_choice'),
                                  ('brightwell_foods', 'ca13_summary_says_send', 'kit_ca13_send_choice')):
            p = built(company, name)
            hk, tk = ok._heard_key(ck), ok._talked_key(ck)
            writers = done_writers(p)
            self.assertFalse([m for _, m in writers if str(m[ok.KEY]).endswith('~visit')], name)
            empties = [m for _, m in writers if f"globalVars.{ck} === ''" in m['condition']]
            self.assertEqual(len(empties), 1, name)
            self.assertIn(f'globalVars.{hk} === true', empties[0]['condition'])
            self.assertNotIn(tk, empties[0]['condition'])
            self.assertEqual(empties[0]['setGlobal'][ck], 'silent')

    def test_raises_when_there_is_no_asked_done_mapping(self):
        p = raw('quayholt_insurance', 'ca10_paste_check')
        for rec in p['staff'].values():
            rec['eventMappings'] = [m for m in rec['eventMappings'] if 'chg_ca10_done_sets' not in m.get(ok.KEY, '')]
        with self.assertRaises(ValueError):
            ok.step_away_defaults(p)

    def test_raises_when_two_asked_done_mappings_match(self):
        p = raw('quayholt_insurance', 'ca10_paste_check')
        for rec in p['staff'].values():
            for m in list(rec['eventMappings']):
                if 'chg_ca10_done_sets' in m.get(ok.KEY, ''):
                    dup = copy.deepcopy(m)
                    dup[ok.KEY] += '_dup'
                    rec['eventMappings'].append(dup)
        with self.assertRaises(ValueError):
            ok.step_away_defaults(p)

    def test_skip_rule_runs_before_the_exactly_one_assertion(self):
        """ca03 with its 'asked' done mapping removed still builds: the hand-written '' mapping skips the clone first."""
        p = raw('quayholt_insurance', 'ca03_people_locked_out')
        p['mappings'] = [m for m in p['mappings'] if m.get(ok.KEY) != 'chg_ca03_done_sets_ca03_choice']
        built_p = ok.step_away_defaults(p)
        self.assertFalse([m for m in built_p['mappings'] if str(m.get(ok.KEY, '')).endswith('~visit')])

    def test_raises_when_the_hand_written_mapping_does_not_test_heard(self):
        p = raw('quayholt_insurance', 'ca03_people_locked_out')
        for m in p['mappings']:
            if m.get(ok.KEY) == 'chg_ca03_done_slip_silent':
                m['condition'] = m['condition'].replace('kit_ca03_heard', 'kit_ca03_talked')
        with self.assertRaises(ValueError):
            ok.step_away_defaults(p)


class PinnedShellsAreSeparate(unittest.TestCase):
    """The edited visit knots live in the shared ambient ink. No pinned shell may declare a visit global or use that ink."""

    def test_no_pinned_shell_declares_visit_globals_or_uses_the_shared_ink(self):
        pat = re.compile(r'kit_ca\d+\w*?_(out|asked|talked|heard)\b')
        seen = 0
        for prefix in ('ca_pre_', 'ca_post_', 'ca_annual_', 'room_aw_', 'hr_form_'):
            for d in glob.glob(os.path.join(REPO, 'scenarios', prefix + '*')):
                for fn in glob.glob(os.path.join(d, '**', '*'), recursive=True):
                    if not os.path.isfile(fn) or fn.endswith(('.png', '.mp3', '.ogg', '.html')):
                        continue
                    seen += 1
                    with open(fn, errors='replace') as fh:
                        text = fh.read()
                    self.assertIsNone(pat.search(text), fn)
                    self.assertNotIn('_office_kit', text, fn)
        self.assertGreater(seen, 0)


if __name__ == '__main__':
    unittest.main()
