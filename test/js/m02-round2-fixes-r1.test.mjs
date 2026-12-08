// m02 round 2, review R1 fixes: F2 (strike guard on reopened hint menus), F3 (no third-option line
// after Ghost's deal), F4 (hints retire when done), E63 (Kim's Reeves line by state), E64 (Kim's
// after-decision reply), A11 (pointer stops once the relay is closed), A58 (offer set after the price).
// Runs the compiled ink. Run with: node --test test/js/m02-round2-fixes-r1.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust/ink');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const load = n => readFileSync(join(DIR, n), 'utf8').replace(/^﻿/, '');
const HAX = load('m02_phone_agent0x99.json');
const KIM = load('m02_npc_sarah_kim.json');
const GHOST_INK = readFileSync(join(DIR, 'm02_phone_ghost.ink'), 'utf8');
const wc = s => s.trim().split(/\s+/).filter(t => /[A-Za-z0-9]/.test(t)).length;

function play(json, knot, vars = {}, picks = []) {
    const s = new Story(json);
    for (const f of ['player_name']) { try { s.BindExternalFunction(f, () => 'Agent'); } catch { /* not declared in this story */ } }
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    const pump = () => { while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); } };
    pump();
    for (const p of picks) {
        const i = s.currentChoices.findIndex(c => c.text.includes(p));
        assert.ok(i >= 0, `no choice containing "${p}" in ${JSON.stringify(s.currentChoices.map(c => c.text))}`);
        s.ChooseChoiceIndex(i); pump();
    }
    return { s, text: lines.join('\n'), choices: s.currentChoices.map(c => c.text) };
}
const hasChoice = (r, frag) => r.choices.some(c => c.includes(frag));

// ---------------------------------------------------------------- F2

test('F2: a PIN-safe hint opened from the hub during the strike keeps its ladder', () => {
    const r = play(HAX, 'support_hub', { flag_database_submitted: true, bed2_crisis_live: true },
        ['I need the offline backup keys']);
    assert.ok(hasChoice(r, 'Narrow it down'), JSON.stringify(r.choices));
    assert.equal(r.s.variablesState.entered_menu_in_crisis, true);
});

test('F2: a PIN-safe call reopened at the knot top once the strike starts goes to the hub', () => {
    const r = play(HAX, 'hint_pin_safe_choices', { flag_database_submitted: true, bed2_crisis_live: true, entered_menu_in_crisis: false });
    assert.ok(hasChoice(r, 'Ward 3 pumps'), 'the hub shows the crisis topic: ' + JSON.stringify(r.choices));
    assert.ok(!hasChoice(r, 'Narrow it down'));
});

test('F2: before the strike the same knot shows the ladder, and an answer loops inside it', () => {
    const r = play(HAX, 'hint_pin_safe_choices', { flag_database_submitted: true }, ['Narrow it down']);
    assert.ok(hasChoice(r, 'Just tell me where'), JSON.stringify(r.choices));
});

test('F2: an answer given mid-strike stays on the ladder (the guard sits above the loop)', () => {
    const r = play(HAX, 'support_hub', { flag_database_submitted: true, bed2_crisis_live: true },
        ['I need the offline backup keys', 'Narrow it down']);
    assert.ok(hasChoice(r, 'Just tell me where'));
});

// ---------------------------------------------------------------- F3

test('F3: after Ghost\'s deal the ransom hint names the keys-or-payment console and offers no third option', () => {
    const r = play(HAX, 'hint_ransom_decision', { restore_manifest_obtained: true, ghost_deal_accepted: true });
    assert.match(r.text, /Ghost's keys or a payment/);
    assert.doesNotMatch(r.text, /takes a restore manifest and a ransom payment, and that's all/);
    assert.ok(!hasChoice(r, 'third option'), JSON.stringify(r.choices));
});

test('F3: without the deal the old line and the third-option choice stay', () => {
    const r = play(HAX, 'hint_ransom_decision', { restore_manifest_obtained: true, ghost_deal_accepted: false });
    assert.match(r.text, /takes a restore manifest and a ransom payment, and that's all/);
    assert.ok(hasChoice(r, 'third option'), JSON.stringify(r.choices));
});

// ---------------------------------------------------------------- F4

test('F4: hints go to the hub once their step is done', () => {
    const done = [
        ['hint_start', { dr_kim_met: true }],
        ['hint_password', { flag_ssh_submitted: true }],
        ['hint_vm', { flag_proftpd_submitted: true }]
    ];
    for (const [knot, vars] of done) {
        const r = play(HAX, knot, vars);
        assert.ok(!/ProFTPD 1\.3\.3c backdoor|spent six months being treated|Front desk, then through the ward/.test(r.text), `${knot} did not retire: ${r.text}`);
        assert.ok(r.choices.length > 0, `${knot} ends at a menu`);
    }
});

test('F4: before their step is done the same hints still play', () => {
    assert.match(play(HAX, 'hint_start', {}).text, /Front desk, then through the ward/);
    assert.match(play(HAX, 'hint_password', {}).text, /six months being treated as an overhead/);
    assert.match(play(HAX, 'hint_vm', {}).text, /ProFTPD 1\.3\.3c backdoor/);
});

// ---------------------------------------------------------------- E63

const reevesLine = vars => play(KIM, 'hub', { insider_identified: true, ...vars }, ['Graham Reeves let the attackers in']).text;

test('E63: named but not confronted, Kim posts a watch and does not echo the ransom decision', () => {
    const t = reevesLine({ insider_confronted: false });
    assert.match(t, /I'll have someone watch that door\. Nobody goes near him until you've dealt with him\./);
    assert.doesNotMatch(t, /decided/);
});

test('E63: named to his face, Kim does not post a watch on a man already dealt with', () => {
    const t = reevesLine({ insider_confronted: true });
    assert.doesNotMatch(t, /watch that door/);
    assert.match(t, /Then I'll tell the board myself, before they hear it from anyone else\./);
});

test('E63: both replies are 30 words or fewer', () => {
    for (const c of [true, false]) {
        const lines = reevesLine({ insider_confronted: c }).split('\n').map(l => l.replace(/^Dr\. Sarah Kim:\s*/, ''));
        for (const l of lines) assert.ok(wc(l) <= 30, l);
    }
});

// ---------------------------------------------------------------- E64

test('E64: Kim\'s reply to "go and tell Gary" reads true on each side of the decision', () => {
    const after = play(KIM, 'discuss_gary', { ransom_decision_made: true }, ['Then go and tell him']).text;
    assert.match(after, /Now the restore's running, I will\./);
    assert.match(after, /I'll ring him now\./);
    assert.doesNotMatch(after, /wards are coming back|I'll go in now/);
    const before = play(KIM, 'discuss_gary', { ransom_decision_made: false }, ['Then go and tell him']).text;
    assert.match(before, /When the wards are back\./);
});

// ---------------------------------------------------------------- A58 / A11

test('A58: ghost_offer_made is set only after the way-back-in price is spoken', () => {
    const s = new Story(load('m02_phone_ghost.json'));
    try { s.BindExternalFunction('player_name', () => 'Agent'); } catch { /* not declared */ }
    s.ChoosePathString('ghost_states_terms');
    let spokeAt = -1;
    let madeAtPrice = null;
    let n = 0;
    while (s.canContinue) {
        const t = s.Continue().trim();
        n++;
        if (t.includes('The keys are mine, so I keep a way back into your network.')) {
            spokeAt = n;
            madeAtPrice = s.variablesState.ghost_offer_made;
        }
    }
    assert.ok(spokeAt > 0, 'the price line is spoken');
    assert.equal(madeAtPrice, false, 'not yet set when the price line is the latest line');
    assert.equal(s.variablesState.ghost_offer_made, true, 'set once the choices show');
    assert.equal(s.currentChoices.length, 3);
});

test('A58: reaching the offer in play marks it made and shows the three choices', () => {
    const r = play(load('m02_phone_ghost.json'), 'ghost_states_terms', {});
    assert.equal(r.s.variablesState.ghost_offer_made, true);
    assert.equal(r.choices.length, 3);
});

test('A57: a second call after an early hang-up goes to the mid-mission contact, with no demand replayed', () => {
    const G = load('m02_phone_ghost.json');
    const first = play(G, 'start', {});
    assert.ok(hasChoice(first, "I've heard enough of this"), JSON.stringify(first.choices));
    const again = play(G, 'start', { ghost_contacted_player: true });
    assert.doesNotMatch(again.text, /hundred and fifty thousand/i);
    assert.ok(!hasChoice(again, "I've heard enough of this"));
});

// ---------------------------------------------------------------- A11: relay_closed

const PRESS = load('m02_object_press_terminal.json');
function tagsOf(knot, vars = {}) {
    const s = new Story(PRESS);
    try { s.BindExternalFunction('player_name', () => 'Agent'); } catch { /* not declared */ }
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const tags = [];
    while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
    return tags;
}

test('A11: both relay endings (send, stay quiet) set relay_decision_sent, and the close sets relay_closed', () => {
    // PX fix M3: the send and the no-send no longer close the relay; the player's own Close does.
    for (const knot of ['do_upload', 'do_stay_quiet']) {
        const tags = tagsOf(knot);
        assert.ok(tags.includes('set_global:relay_decision_sent:true'), `${knot} sets relay_decision_sent, got ${JSON.stringify(tags)}`);
        assert.ok(!tags.includes('set_global:relay_closed:true'), `${knot} leaves the close to the player`);
    }
    assert.ok(tagsOf('close_decision').includes('set_global:relay_closed:true'));
});
