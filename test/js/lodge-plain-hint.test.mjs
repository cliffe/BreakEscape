// eh_lodge board hint, after the icon board's lodge packet C8 (ICON_BOARD_PLAN §3): the plain reading of the profiles
// is retired, since the board's key is the plain reading. The wrong-call and vouch mappings still set
// lodge_hint_offered, and its mapping (same eventMappings slot) now sends one how-to-look line, wrong_call_look,
// that names nobody. The board is the icon view: key "The circle's signs", star on the key only (showMarked "key", B1), nudge off,
// the count tip on (owner picks ib_count_tip c, ib_key_name a, lodge_profiles_lore b).
// Was the BOARD_HINT_R1 steps 4 and 5 test (the offer timer, showMarked on lodge_hint_taken, plain_read).
// Run with: bin/test-js test/js/lodge-plain-hint.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');
const compiled = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.json'), 'utf8').replace(/^﻿/, '');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

// The keys the server writes on every verdict (deduction_case.rb FIXED_SERVER_GLOBALS).
const rb = readFileSync(join(root, 'app/models/break_escape/deduction_case.rb'), 'utf8');
const fixed = rb.match(/FIXED_SERVER_GLOBALS = %w\[([^\]]*)\]/);
assert.ok(fixed, 'FIXED_SERVER_GLOBALS found');
const serverGlobals = new Set(fixed[1].trim().split(/\s+/));
const declared = (name) => Object.prototype.hasOwnProperty.call(sc.globalVariables, name) || serverGlobals.has(name);
const namesIn = (cond) => [...String(cond).matchAll(/globalVars\.(\w+)/g)].map((m) => m[1]);

const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
const mapping = (g) => handler.eventMappings.find((m) => m.eventPattern === `global_variable_changed:${g}`);
const ded = sc.social.deduction;
const NAMES = /Quayle|Harriet|Menon|Ravi|Oduya|Delphine|Wrona|Tomasz|Hargreaves|Mei Lin|\bhe\b|\bshe\b|\bhim\b|\bher\b/i;

test('the plain reading is gone: no lodge_hint_taken, no offer timer, no plain_offer or plain_read knot or choice', () => {
    assert.ok(!('lodge_hint_taken' in sc.globalVariables), 'lodge_hint_taken no longer declared');
    assert.doesNotMatch(r.stdout, /lodge_hint_taken|plain_offer|plain_read/);
    assert.ok(!(sc.timers || []).some((t) => t.id === 'lodge_hint_offer_t'), 'the 20-minute offer timer is gone');
    assert.doesNotMatch(ink, /lodge_hint_taken|=== plain_offer ===|=== plain_read ===|profiles plainly/);
    assert.doesNotMatch(compiled, /lodge_hint_taken|plain_offer|plain_read|profiles plainly/);
});

test('lodge_hint_offered: declared false in the scenario (the ink no longer reads it), client-owned, never set by a deduction list', () => {
    assert.equal(sc.globalVariables.lodge_hint_offered, false);
    assert.doesNotMatch(ink, /lodge_hint_offered/);
    assert.ok(!serverGlobals.has('lodge_hint_offered'));
    // A key a deduction list sets becomes server-owned and loses client writes on reload (BOARD_HINT_R1 M1)
    assert.doesNotMatch(JSON.stringify(ded), /"key":"lodge_hint_offered"/);
});

test('wrong-call and vouch mappings: kept in their slots but neutralised (condition "false"), still set lodge_hint_offered (PQ 7e: the doom sources are gone)', () => {
    for (const g of ['deduction_wrong_calls', 'deduction_missed']) {
        const m = mapping(g);
        assert.ok(m, `${g} mapping keeps its slot`);
        assert.equal(m.condition, 'false', `${g} never fires`);
        assert.deepEqual(m.setGlobal, { lodge_hint_offered: true });
    }
});

test('the look mapping keeps its slot (before the two that set it) and sends the how-to-look text itself, naming nobody', () => {
    const idx = (g) => handler.eventMappings.findIndex((m) => m.eventPattern === `global_variable_changed:${g}`);
    assert.ok(idx('lodge_hint_offered') >= 0);
    assert.equal(idx('deduction_wrong_calls'), idx('lodge_hint_offered') + 1, 'eventMappings order unchanged');
    assert.equal(idx('deduction_missed'), idx('lodge_hint_offered') + 2);
    const look = mapping('lodge_hint_offered');
    assert.equal(look.onceOnly, true);
    assert.equal(look.sendTimedMessage.targetKnot, undefined, 'the text carries the line: a knot named by a timed text runs only on a notification click');
    assert.match(look.sendTimedMessage.message, /\bboard\b/);
    assert.match(look.sendTimedMessage.message, /\bkey\b/);
    assert.doesNotMatch(look.sendTimedMessage.message, NAMES);
    assert.equal(look.condition, 'false', 'neutralised in place (PQ 7e): the slot stays so the mapping index does not drift');
});

test('no wrong_call_look knot: the line is the timed text, so the thread never depends on a notification click', () => {
    assert.doesNotMatch(compiled, /wrong_call_look/);
    assert.doesNotMatch(ink, /=== wrong_call_look ===/);
});

test('board: the icon view, key "The circle\'s signs", star on the key only (B1), nudge off, count tip on; no countsView', () => {
    assert.equal(ded.boardView, 'icons');
    assert.equal(ded.nudge, false);
    assert.equal(ded.countTip, true);
    assert.equal(ded.strings.keyHeading, "The circle's signs");
    // B1 (timing-04): the four sign kinds carry the star in the legend and the column heads, never on a found tile until the case closes
    assert.equal(ded.showMarked, 'key');
    for (const k of ['countsView', 'markedLabel']) assert.ok(!(k in ded), `${k} removed`);
    const marked = Object.entries(ded.clues).filter(([, c]) => c.marked === true).map(([id]) => id).sort();
    assert.deepEqual(marked, ['b_mark', 'm_mark', 'o_mark', 'w_mark']);
    for (const [id, c] of Object.entries(ded.clues)) assert.ok(c.marked === undefined || c.marked === true, `${id}: marked is true or absent`);
});

test('board icons: every slot and clue has an existing icon and a short; the one profile is a two-of-four checklist', () => {
    const dir = join(root, 'public/break_escape/assets/icons/deduction');
    const file = (icon) => join(dir, `${icon.replace(/\/none$/, '')}.png`);
    assert.deepEqual(ded.slots.map((s) => [s.id, s.icon, s.short]),
        [['W', 'slot-where', 'Where'], ['O', 'slot-online', 'Online'], ['B', 'slot-has', 'Bag'], ['M', 'slot-sent', 'Mail']]);
    const want = { w_mark: 'door-vestry', w_hall: 'hall', w_library: 'shelf', o_mark: 'forum', o_own: 'name-tag', o_none: 'forum/none',
        b_mark: 'leaf', b_flask: 'flask', b_glasses: 'eye', m_mark: 'envelope-out', m_unopened: 'envelope-out/none', m_deleted: 'mail-deleted' };
    assert.deepEqual(Object.fromEntries(Object.entries(ded.clues).map(([id, c]) => [id, c.icon])), want);
    for (const x of [...ded.slots, ...Object.values(ded.clues)]) {
        assert.ok(existsSync(file(x.icon)), `${x.icon}.png exists`);
        assert.ok(typeof x.short === 'string' && x.short.length >= 1 && x.short.length <= 16, x.short);
    }
    assert.equal(ded.profiles.length, 1);
    const [p] = ded.profiles;
    assert.equal(p.id, 'cultist');
    assert.equal(p.parts.join, 'all');
    assert.ok(!('icon' in p), 'the default hood badge');
    // the checklist items are in the brief word for word (DL10)
    for (const item of p.parts.items) assert.ok(sc.scenario_brief.toLowerCase().includes(item.toLowerCase()), item);
    assert.match(sc.scenario_brief, /two of these four signs/i);
    assert.doesNotMatch(sc.scenario_brief, /Anyone who|shown as a cult sign/);
});

test('debrief: the lodge\'s no-profile truth line says the count could settle it, never that the player counted', () => {
    assert.match(ded.strings.truthGuiltyCount, /could be settled by count/);
    assert.match(ded.strings.truthGuiltyCount, /<noun>/);
    assert.doesNotMatch(JSON.stringify(ded.strings) + JSON.stringify(ded.debrief), /by the count|worked (this|it) out by/i);
});
