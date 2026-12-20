// m10 blind-playtest fixes, 18 Dec (game 25744): the hollow Vos deal, the last-chance line,
// the notice gate, the Kowalczyk pointer, the fight-risk label, the credits and debrief branches,
// and the Arakawa call spacing. Run with: node --test test/js/m10-blind-1218.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const dir = join(root, 'scenarios/m10_full_disclosure');
const read = (p) => readFileSync(join(dir, p), 'utf8').replace(/^﻿/, '');
const ERB = read('scenario.json.erb');
const TESS_INK = read('ink/m10_tesseract.ink');
const VOS_INK = read('ink/m10_vos.ink');
const VARS_INK = read('ink/m10_carryover_vars.ink');
const SIX_INK = read('ink/m10_six_oclock.ink');

function npcMappings(npcId) {
    const start = ERB.indexOf(`"id": "${npcId}",`);
    assert.ok(start >= 0, `npc ${npcId} found`);
    const open = ERB.indexOf('"eventMappings": [', start);
    const close = ERB.indexOf('\n          ]', open);
    return ERB.slice(open, close).split('\n').filter((l) => /^\s*\{ "eventPattern"/.test(l));
}

// Run a knot of the compiled tesseract story with some globals set; returns the printed lines and choices.
function run(knot, vars = {}) {
    const s = new Story(read('ink/m10_tesseract.json'));
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    while (s.canContinue) lines.push(s.Continue().trim());
    return { lines, choices: s.currentChoices.map((c) => c.text) };
}

test('F1: the gallery job sheet no longer carries the outer-lock code and points at the guard\'s card', () => {
    const at = ERB.indexOf('"id": "lock_maintenance_slip"');
    assert.ok(at > 0);
    const block = ERB.slice(at, at + 1800);
    const text = /"text": "([^"]*)"/.exec(block)[1];
    assert.doesNotMatch(text, /<%=/);
    assert.match(text, /night-shift card/);
    assert.doesNotMatch(block.slice(0, 1800), /puzzle_graph_unlocks[^\n]*outer_lock/);
});

test('F1: the Vos deal is labelled the easy route with its moral cost, and Vos says it once (R4-m3: no narrator restatement)', () => {
    assert.match(VOS_INK, /\[Deal\. \(Easiest way in\. Vos walks, and his name stays off your report\.\)\]/);
    assert.match(VOS_INK, /My name stays off whatever you write tonight, and so do my buyers\./);
    assert.doesNotMatch(VOS_INK, /He walks free, and his buyers go unnamed\./);
});

test('F6: vos_named is set only when the player arrested or knocked out Vos; credits branch on the real state', () => {
    assert.match(VARS_INK, /vos_outcome == "arrested_here" or vos_outcome == "ko"/);
    assert.doesNotMatch(VARS_INK, /vos_outcome != "bought"/);
    assert.match(ERB, /Walked free with the card he sold you\. His name stayed off the report\./);
    assert.match(ERB, /Not named by you\./);
});

test('F3: the "You wrote the notice and kept it" argument needs the core file index read', () => {
    assert.match(VARS_INK, /VAR core_files_read = false/);
    assert.match(ERB, /"core_files_read": false/);
    assert.match(ERB, /"onRead": \{ "setVariable": \{ "core_files_read": true \} \}/);
    const base = { tess_menu: true, m09_albion_notified: true };
    const unread = run('exch_2_menu', { ...base, core_files_read: false }).choices;
    const read_ = run('exch_2_menu', { ...base, core_files_read: true }).choices;
    assert.ok(!unread.some((c) => /You wrote the notice and kept it/.test(c)));
    assert.ok(read_.some((c) => /You wrote the notice and kept it/.test(c)));
    assert.ok(unread.length >= 1, 'no dead end when unread');
});

// Round 3: the gate is core_files_read alone. The notice flag (m09_albion_notified) changes only slot 4, never this option.
test('F3 round 3: with m09_albion_notified false the notice argument still follows core_files_read only', () => {
    const base = { tess_menu: true, m09_albion_notified: false };
    const unread = run('exch_2_menu', { ...base, core_files_read: false }).choices;
    const read_ = run('exch_2_menu', { ...base, core_files_read: true }).choices;
    assert.ok(!unread.some((c) => /You wrote the notice and kept it/.test(c)));
    assert.ok(read_.some((c) => /You wrote the notice and kept it/.test(c)));
});

// Round 3 pace: the confrontation reaches its first argument without single-button stops.
test('pace round 3: flag 4 lines, the pitch and the exchange bridges have no single-button stops', () => {
    const f = run('flag4_lines', {});
    assert.ok(!f.choices.some((x) => /Understood|Only try/.test(x)), 'flag4_lines has no Only try? / Understood. stop');
    const c = run('case', { tess_warned: false });
    assert.ok(c.choices.some((x) => /Go on, then/.test(x)));
    const b = run('bridge_in', {});
    assert.ok(!b.choices.some((x) => /Go on\.|And the last one/.test(x)));
});

test('F2a: the console says "Once you stop it, he\'s done and so is the clock." and names what is open, before the menu; silent when nothing is', () => {
    const open = run('console', { backdoor_channel_live: true, backdoor_closed: false, whodunit_live: false });
    const joined = open.lines.join('\n');
    assert.match(joined, /Once you stop it, he's done and so is the clock/);
    assert.match(joined, /If you stop him now, his backdoor's queue goes out/);
    assert.doesNotMatch(joined, /Still open: his backdoor/);
    assert.ok(open.choices.some((c) => /Stop it\./.test(c)));
    const none = run('console', { backdoor_channel_live: false, whodunit_live: false });
    assert.doesNotMatch(none.lines.join('\n'), /Once you stop it, he's done and so is the clock|Still open/);
    const both = run('console', { backdoor_channel_live: true, whodunit_live: true, accused: '', officer_out: '' });
    const bothJoined = both.lines.join('\n');
    assert.match(bothJoined, /If you stop him now, his backdoor's queue goes out/);
    assert.match(bothJoined, /Still open: WREN is still unnamed/);
    assert.doesNotMatch(bothJoined, /backdoor in the hall, and WREN/);
});

// Continues through choices. Used for the join-menu resume, where one view has several menus.
function play(knot, vars, picks = []) {
    const s = new Story(read('ink/m10_tesseract.json'));
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    const pull = () => { while (s.canContinue) lines.push(s.Continue().trim()); };
    pull();
    for (const want of picks) {
        const i = s.currentChoices.findIndex((c) => c.text.includes(want));
        assert.ok(i >= 0, `missing choice "${want}" in ${s.currentChoices.map((c) => c.text).join(' | ')}`);
        s.ChooseChoiceIndex(i);
        pull();
    }
    return { lines, choices: s.currentChoices.map((c) => c.text) };
}

function lastChanceCount(lines) {
    return lines.filter((l) => l.includes("Once you stop it, he's done and so is the clock")).length;
}

test('F2a r2: a join resume says the stop-it clock line once before Stop it., and stays quiet when nothing is open', () => {
    const wren = {
        join_step: 1, tess_console_said: true, whodunit_live: true, accused: '', officer_out: '',
        backdoor_channel_live: false, wren_held: false, kowalczyk_ko: false, wren_at_core: false,
    };
    const opened = play('console', wren);
    assert.equal(lastChanceCount(opened.lines), 1);
    assert.match(opened.lines.join('\n'), /Still open: WREN is still unnamed/);
    assert.ok(opened.choices.some((c) => c.includes('Stop it.')));

    const back = play('console', wren, ['Step back']);
    assert.equal(lastChanceCount(back.lines), 1, 'stepping back does not say it again');
    assert.ok(back.choices.some((c) => c.includes('Stop it.')));

    const key = play('console', wren, ['Give me the key']);
    assert.equal(lastChanceCount(key.lines), 1, 'the next join menu does not say it again');
    assert.ok(key.choices.some((c) => c.includes('Stop it.')));

    const doorVars = { join_step: 2, whodunit_live: false, backdoor_channel_live: true, backdoor_closed: false, partial_release: 'none' };
    const door = play('console', doorVars);
    assert.equal(lastChanceCount(door.lines), 1);
    assert.match(door.lines.join('\n'), /Still open: his backdoor/);
    assert.ok(door.choices.some((c) => c.includes('Stop it.')));
    const away = play('console', doorVars, ['Step away']);
    assert.equal(lastChanceCount(away.lines), 1, 'stepping away does not say it again');

    const deep = play('console', { join_step: 3, whodunit_live: true, backdoor_channel_live: true, backdoor_closed: false, accused: '', officer_out: '' });
    assert.equal(lastChanceCount(deep.lines), 1);
    assert.match(deep.lines.join('\n'), /backdoor in the hall, and WREN/);

    const quiet = play('console', { join_step: 1, whodunit_live: false, backdoor_channel_live: false });
    assert.equal(lastChanceCount(quiet.lines), 0);
    assert.doesNotMatch(quiet.lines.join('\n'), /Still open/);
    assert.ok(quiet.choices.some((c) => c.includes('Stop it.')));

    const first = play('console', { join_step: 0, whodunit_live: true, backdoor_channel_live: false, accused: '', officer_out: '' }, ['Show me how it works']);
    assert.equal(lastChanceCount(first.lines), 1, 'the join pitch in the same view does not repeat it');
});

test('F2b: both "Not yet" replies name the open optional work, or say nothing is left', () => {
    const uses = TESS_INK.match(/-> loose_ends\(true\) ->/g) || [];
    assert.equal(uses.length, 2, 'case and database_menu both call loose_ends');
    assert.match(TESS_INK, /Nothing optional is left open\. It's the choice now\./);
});

test('F2c: when WREN walks in unnamed, HaX says the naming task is closed, and the alibi check is skipped', () => {
    assert.match(TESS_INK, /Too late to name her ourselves, so that closes it\./);
    const hax = npcMappings('agent_0x99');
    const skip = hax.find((l) => /global_variable_changed:wren_at_core/.test(l) && /"skipTask": "check_the_alibis"/.test(l));
    assert.ok(skip, 'alibi-check skip mapping present');
    assert.match(skip, /global_variable_changed:wren_at_core/);
    assert.match(skip, /"skipTask": "check_the_alibis"/);
});

test('F4: closing the Kowalczyk choice with X gets a HaX pointer to Tesseract (appended last)', () => {
    const hax = npcMappings('agent_0x99');
    const m = hax.find((l) => /conversation_closed:tesseract/.test(l) && /wren_entering === true/.test(l));
    assert.ok(m, 'Kowalczyk pointer mapping present');
    assert.match(m, /conversation_closed:tesseract/);
    assert.match(m, /wren_entering === true/);
    assert.match(m, /!globalVars\.wren_fight_live/);
    assert.match(m, /Talk to Tesseract again/);
    assert.match(m, /"cooldown": \d+/);
});

test('F5: both fight options say plainly that she hits hard and the player could go down', () => {
    const labels = TESS_INK.split('\n').filter((l) => /^\+ \[(Stay back! I've got her|I've got her)\./.test(l));
    assert.equal(labels.length, 2);
    for (const l of labels) {
        assert.match(l, /\(You fight her\. She hits hard, and you could be knocked down\.\)/);
    }
});

test('F7: the debrief frames the unnamed route as found by Command, and credits the player on the named route', () => {
    assert.match(SIX_INK, /Command matched her to the cloner paperwork after the fact\. You never named her/);
    assert.match(SIX_INK, /- sleeper_caught and not six_k:\s*\n\s*agent_0x99: You named her before she reached the key/);
});

test('F8: both Arakawa call arms that follow flag 1 wait 20 s, the blast-door arm stays quick', () => {
    const maps = npcMappings('arakawa_gate');
    const callers = maps.filter((l) => /"targetKnot": "gate"/.test(l));
    const nether = callers.find((l) => /conversation_closed:director_netherton/.test(l));
    const flag1 = callers.find((l) => /global_variable_changed:flag1_submitted/.test(l));
    const door = callers.find((l) => /door_unlock_attempt/.test(l));
    assert.match(nether, /"delayMs": 20000/);
    assert.match(flag1, /"delayMs": 20000/);
    assert.match(door, /"delayMs": 1500/);
});

test('Fix round 4: HaX hub offers the outer-lock routes after refusing Vos, retired once the lock is open, with no code given', () => {
    const hax = read('ink/m10_phone_agent0x99.ink');
    assert.match(hax, /\+ \{vos_outcome == "refused" and not outer_lock_open and not hax_jammed\} \[How do I get through the outer lock now\?\] -> outer_lock_way/);
    const knot = hax.slice(hax.indexOf('=== outer_lock_way ==='), hax.indexOf('=== the_hour ==='));
    assert.match(knot, /Dust the keypad faceplate for prints: worn keys give you the digits, not the order\./);
    // Sterling is named only while her recruited offer still stands.
    assert.match(knot, /\{m03_victoria_fate == "recruited" and \(victoria_gallery == "" or victoria_gallery == "refused"\):\s*\n\s*Or take Fonoti's card, or ask Sterling in the gallery to open it\.\s*\n- else:\s*\n\s*Or take Fonoti's code card\./);
    // No code in the spoken lines (ink conditions name m03_ globals, so drop them first).
    const spoken = knot.split('\n').filter((l) => !/^\s*(\{|- else:|\}|===|->)/.test(l)).join('\n');
    assert.doesNotMatch(spoken, /\d/);
    assert.match(knot, /-> support_hub/);
});
