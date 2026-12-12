// m10 blind-playtest minors (m1 blast-door cue, m2 start-of-mission cutscene spacing,
// m3 trimmed briefing and Ghost call). Run with: node --test test/js/m10-blind-minors.test.mjs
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

// The mapping lines of one NPC's eventMappings block, in order (one mapping per line).
function npcMappings(npcId) {
    const start = ERB.indexOf(`"id": "${npcId}",`);
    assert.ok(start >= 0, `npc ${npcId} found`);
    const open = ERB.indexOf('"eventMappings": [', start);
    const close = ERB.indexOf('\n          ]', open);
    return ERB.slice(open, close).split('\n').filter((l) => /^\s*\{ "eventPattern"/.test(l));
}

function choicesAt(json, knot, setup = () => {}) {
    const s = new Story(json);
    setup(s);
    s.ChoosePathString(knot);
    while (s.canContinue) s.Continue();
    return s.currentChoices.map((c) => c.text);
}

test('m1: HaX says the blast door is unlocked, as the last mapping on her list (append-only)', () => {
    const maps = npcMappings('agent_0x99');
    const last = maps[maps.length - 1];
    assert.match(last, /global_variable_changed:breach_open/);
    assert.match(last, /"onceOnly": true/);
    assert.match(last, /The blast door's unlocked\. Go on through\./);
    assert.match(last, /!globalVars\.hax_jammed/);
    assert.doesNotMatch(last, /setGlobal/);
});

test('m2: Arakawa\'s call no longer chains straight off the Netherton send-off', () => {
    const maps = npcMappings('arakawa_gate');
    const callers = maps.filter((l) => /"targetKnot": "gate"/.test(l));
    assert.equal(callers.length, 4);
    for (const l of callers.slice(0, 3)) assert.match(l, /globalVars\.flag1_submitted === true/, l.slice(0, 90));
    const last = maps[maps.length - 1];
    assert.match(last, /global_variable_changed:flag1_submitted/);
    assert.match(last, /"delayMs": 4000/);
    assert.match(last, /"onceOnly": true/, 'the Arakawa call rings once (validator warning count)');
    assert.match(last, /"targetKnot": "gate"/);
    // a mapping must not test the flag it sets: this one sets no global
    assert.doesNotMatch(last, /setGlobal/);
});

test('m2: the breach call rings well after the door unlocks, not on top of the Arakawa call', () => {
    const l = ERB.split('\n').find((x) => /global_variable_changed:breach_open/.test(x) && /"targetKnot": "breach_call"/.test(x));
    assert.ok(l, 'breach_call mapping found');
    const ms = Number(/"delayMs": (\d+)/.exec(l)[1]);
    assert.ok(ms >= 10000, `delayMs ${ms}`);
});

test('m3: the briefing offers no filler choice before each answer', () => {
    const DIR = read('ink/m10_director_netherton.json');
    assert.deepEqual(choicesAt(DIR, 'briefing'), ['Go on.']);
    assert.deepEqual(choicesAt(DIR, 'briefing_stakes'), ['Has he costed it?']);
    assert.deepEqual(choicesAt(DIR, 'briefing_invite'), ["It's a trap."]);
    const team = choicesAt(DIR, 'briefing_team');
    assert.deepEqual(team, ['What do you need from me first?']);
    assert.deepEqual(choicesAt(DIR, 'aside'), ['Do we know who?']);
});

test('m3: the Ghost sale menu has no dead-end bargaining choices', () => {
    const GH = read('ink/m10_ghost_phone.json');
    const c = choicesAt(GH, 'selling');
    assert.deepEqual(c, ['You want your last job to be a hospital\'s worst day?', 'Sell it, then. I want to see who\'s buying.']);
    assert.doesNotMatch(read('ink/m10_ghost_phone.ink'), /leaving fee/);
});

test('L2-1: the outer lock tells a failed PIN attempt where the digits come from', () => {
    const at = ERB.indexOf('"type": "room_m10_core"');
    assert.ok(at >= 0);
    const block = ERB.slice(at, ERB.indexOf('"npcs": [', at));
    const m = /"lockedHint": "([^"]+)"/.exec(block);
    assert.ok(m, 'core room carries a lockedHint');
    assert.match(m[1], /face plate/i);
    assert.ok(m[1].split(/\s+/).length <= 30, 'hint within the 30-word guide');
    assert.doesNotMatch(m[1], /\d{4}/, 'the hint never spells out a code');
});

test('L2-2: the hall guard choice no longer cites a photo the player was never shown', () => {
    const G = read('ink/m10_guards.json');
    const c = choicesAt(G, 'hall_a');
    assert.ok(c.includes("I'm going to the core. Let me through."), JSON.stringify(c));
    assert.ok(!c.some((t) => /photo/i.test(t)), JSON.stringify(c));
});

// ---- Leg 3 ----
function playKnot(json, knot, vars = {}, picks = []) {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    const run = () => { while (s.canContinue) lines.push(s.Continue().trim()); };
    run();
    for (const p of picks) {
        const c = s.currentChoices.find((x) => x.text.includes(p));
        assert.ok(c, `choice "${p}" offered; got ${s.currentChoices.map((x) => x.text).join(' | ')}`);
        s.ChooseChoiceIndex(c.index);
        run();
    }
    return { lines, choices: s.currentChoices.map((x) => x.text) };
}

test('L3-2: the 06:00 hub lets the player visit everyone it offers (no three-pick cap)', () => {
    const json = read('ink/m10_six_oclock.json');
    const three = playKnot(json, 'walkabout', {}, ['Go to Quintero', 'Go to Imran', 'Go to Wendell']);
    assert.ok(three.choices.some((c) => c.includes('Dr Asante')), 'Asante is still offered after three visits');
    assert.ok(!three.lines.some((l) => l.includes('Agent. With me.')), 'Netherton has not cut in yet');
    assert.ok(three.lines.some((l) => l.includes('Time for one more')), 'the warning comes when one person is left');
    const all = playKnot(json, 'walkabout', {}, ['Go to Quintero', 'Go to Imran', 'Go to Wendell', 'Go to Dr Asante']);
    assert.ok(all.lines.some((l) => l.includes('Agent. With me.')), 'Netherton calls the agent over when the hub is empty');
});

test('L3-2: the warning is not said while two or more people are still offered', () => {
    const json = read('ink/m10_six_oclock.json');
    const two = playKnot(json, 'walkabout', {}, ['Go to Quintero', 'Go to Imran']);
    assert.ok(!two.lines.some((l) => l.includes('Time for one more')));
});

test('L3-3: the cross-examination says which answers landed, once', () => {
    const json = read('ink/m10_tesseract.json');
    const lines = (e1, e2, e3) => playKnot(json, 'exch_3_done', { exchange_1: e1, exchange_2: e2, exchange_3: e3 }).lines.join('\n');
    const two = lines('miss', 'rebuttal', 'record');
    assert.match(two, /Two of your answers landed/);
    assert.match(two, /on the reason/);
    assert.match(two, /on who should do the hurting/);
    assert.doesNotMatch(two, /on the price/);
    const none = lines('miss', 'miss', 'miss');
    assert.doesNotMatch(none, /got through to him/);
    const all = lines('record', 'record', 'record');
    assert.match(all, /on the price[\s\S]*on the reason[\s\S]*hurting/);
    // said once: a second pass through the knot repeats only the count line
    const s = new Story(json);
    s.variablesState.exchange_1 = 'rebuttal';
    s.ChoosePathString('exch_3_done');
    while (s.canContinue) s.Continue();
    assert.equal(s.variablesState.tess_recap_said, true);
});

test('L3-1: close_the_backdoor still unlocks from flag 2 when the m07 channel is live (no change needed)', () => {
    assert.match(ERB, /global_variable_changed:flag2_submitted", "condition": "value === true && globalVars\.backdoor_channel_live === true", "onceOnly": true, "unlockTask": "close_the_backdoor"/);
    assert.match(ERB, /game_loaded", "condition": "globalVars\.flag2_submitted === true && globalVars\.backdoor_channel_live === true && !globalVars\.backdoor_closed", "unlockTask": "close_the_backdoor"/);
});
