// eh_lodge board hint, after the icon board's lodge packet C8 (ICON_BOARD_PLAN §3): the plain reading of the profiles
// is retired, since the board's key is the plain reading. The wrong-call and vouch mappings still set
// lodge_hint_offered, and its mapping (same eventMappings slot) now sends one how-to-look line, wrong_call_look,
// that names nobody. The board is the icon view: key "The circle's signs", no star (showMarked gone), nudge off,
// the count tip on (owner picks ib_count_tip c, ib_key_name a, lodge_profiles_lore b).
// Was the BOARD_HINT_R1 steps 4 and 5 test (the offer timer, showMarked on lodge_hint_taken, plain_read).
// Run with: bin/test-js test/js/lodge-plain-hint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8' });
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

test('lodge_hint_offered: declared false in the scenario and the ink, client-owned, never set by a deduction list', () => {
    assert.equal(sc.globalVariables.lodge_hint_offered, false);
    assert.match(ink, /^VAR lodge_hint_offered = false$/m);
    assert.ok(!serverGlobals.has('lodge_hint_offered'));
    // A key a deduction list sets becomes server-owned and loses client writes on reload (BOARD_HINT_R1 M1)
    assert.doesNotMatch(JSON.stringify(ded), /"key":"lodge_hint_offered"/);
});

test('wrong-call and vouch mappings: keyed on the server counts, conditions read declared globals, set lodge_hint_offered', () => {
    for (const g of ['deduction_wrong_calls', 'deduction_missed']) {
        assert.ok(serverGlobals.has(g), `${g} is server-written`);
        const m = mapping(g);
        assert.ok(m, `${g} mapping`);
        assert.equal(m.condition, 'globalVars.eh_briefing_done === true && value >= 1 && !globalVars.lodge_hint_offered');
        for (const n of namesIn(m.condition)) assert.ok(declared(n), `${g} condition reads undeclared ${n}`);
        assert.deepEqual(m.setGlobal, { lodge_hint_offered: true });
    }
});

test('the look mapping keeps its slot (before the two that set it) and sends wrong_call_look, naming nobody', () => {
    const idx = (g) => handler.eventMappings.findIndex((m) => m.eventPattern === `global_variable_changed:${g}`);
    assert.ok(idx('lodge_hint_offered') >= 0);
    assert.equal(idx('deduction_wrong_calls'), idx('lodge_hint_offered') + 1, 'eventMappings order unchanged');
    assert.equal(idx('deduction_missed'), idx('lodge_hint_offered') + 2);
    const look = mapping('lodge_hint_offered');
    assert.equal(look.onceOnly, true);
    assert.equal(look.sendTimedMessage.targetKnot, 'wrong_call_look');
    assert.doesNotMatch(look.sendTimedMessage.message, NAMES);
    assert.equal(look.condition, 'globalVars.eh_briefing_done === true && value === true && globalVars.deduction_closed !== true');
    for (const n of namesIn(look.condition)) assert.ok(declared(n), `look condition reads undeclared ${n}`);
});

test('wrong_call_look (compiled story): one line that sends the player to the key, names nobody, then the hub', () => {
    const story = new Story(compiled);
    story.variablesState.eh_briefing_done = true;
    story.variablesState.deduction_wrong_calls = 1;
    story.variablesState.lodge_hint_offered = true;
    story.ChoosePathString('wrong_call_look');
    const lines = [];
    while (story.canContinue) { const t = story.Continue().trim(); if (t) lines.push(t); }
    assert.equal(lines.length, 1, lines.join(' | '));
    assert.match(lines[0], /\bboard\b/);
    assert.match(lines[0], /\bkey\b/);
    assert.doesNotMatch(lines[0], NAMES);
    assert.ok(story.currentChoices.length > 0, 'back on the hub choices');
    assert.ok(!story.currentChoices.some((c) => /plainly/.test(c.text)), 'no plain-reading choice on the hub');
    // after the close it says nothing about the board
    const closed = new Story(compiled);
    closed.variablesState.deduction_closed = true;
    closed.ChoosePathString('wrong_call_look');
    const after = [];
    while (closed.canContinue) { const t = closed.Continue().trim(); if (t) after.push(t); }
    assert.ok(!after.some((t) => t === lines[0]), 'the look line is not said once the case is closed');
});

test('board: the icon view, key "The circle\'s signs", no star, nudge off, count tip on; no countsView', () => {
    assert.equal(ded.boardView, 'icons');
    assert.equal(ded.nudge, false);
    assert.equal(ded.countTip, true);
    assert.equal(ded.strings.keyHeading, "The circle's signs");
    for (const k of ['showMarked', 'countsView', 'markedLabel']) assert.ok(!(k in ded), `${k} removed`);
    for (const [id, c] of Object.entries(ded.clues)) assert.ok(c.marked !== true, `${id}: no marked star`);
});

test('board icons: every slot and clue has an existing icon and a short, profiles are checklists, keys draw as planned', () => {
    const dir = join(root, 'public/break_escape/assets/icons/deduction');
    const file = (icon) => join(dir, `${icon.replace(/\/none$/, '')}.png`);
    assert.deepEqual(ded.slots.map((s) => [s.id, s.icon, s.short]),
        [['where', 'slot-where', 'Where'], ['online', 'slot-online', 'Online'], ['have', 'slot-has', 'Has']]);
    const want = { at_vestry: 'door-vestry', in_hall: 'hall', on_terrace: 'terrace', posts_as_deepone: 'handle-fin',
        own_name: 'name-tag', not_on_forum: 'forum/none', drowned_sigil: 'sigil', wave_tattoo: 'wave-tattoo',
        codex_leaf: 'leaf', hip_flask: 'flask', spare_keys: 'keyring' };
    assert.deepEqual(Object.fromEntries(Object.entries(ded.clues).map(([id, c]) => [id, c.icon])), want);
    for (const x of [...ded.slots, ...Object.values(ded.clues)]) {
        assert.ok(existsSync(file(x.icon)), `${x.icon}.png exists`);
        assert.ok(typeof x.short === 'string' && x.short.length >= 1 && x.short.length <= 16, x.short);
    }
    const key = Object.fromEntries(ded.profiles.map((p) => [p.id, p.rule]));
    assert.deepEqual(key.sworn, { has: 'drowned_sigil' });
    assert.deepEqual(key.scribe, { all: [{ has: 'posts_as_deepone' }, { has: 'codex_leaf' }] });
    assert.deepEqual(key.tidemarked, { all: [{ has: 'wave_tattoo' }, { has: 'at_vestry' }] });
    for (const p of ded.profiles) {
        assert.equal(p.parts.join, 'all');
        assert.ok(!('icon' in p), `${p.id}: the default hood badge`);
        // the checklist items are in the brief word for word (DL10), the old "Anyone who ..." prose is gone
        for (const item of p.parts.items) assert.ok(sc.scenario_brief.toLowerCase().includes(item.toLowerCase()), item);
    }
    assert.match(sc.scenario_brief, /The key on your board shows the circle's three signs/);
    assert.doesNotMatch(sc.scenario_brief, /Anyone who|shown as a cult sign/);
});

test('debrief: the lodge\'s no-profile truth line says the count could settle it, never that the player counted', () => {
    assert.match(ded.strings.truthGuiltyCount, /could be settled by count/);
    assert.match(ded.strings.truthGuiltyCount, /<noun>/);
    assert.doesNotMatch(JSON.stringify(ded.strings) + JSON.stringify(ded.debrief), /by the count|worked (this|it) out by/i);
});
