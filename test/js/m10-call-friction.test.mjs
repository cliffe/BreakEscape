// m10 call friction: HaX's voiced calls ring (answer when ready), none is forced, the gallery
// call is short, the Ghost-handset text moves to an appended mapping, and the burn-both label is honest.
// Run with: node --test test/js/m10-call-friction.test.mjs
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

function npcMappings(npcId) {
    const start = ERB.indexOf(`"id": "${npcId}",`);
    const open = ERB.indexOf('"eventMappings": [', start);
    const close = ERB.indexOf('\n          ]', open);
    return ERB.slice(open, close).split('\n').filter((l) => /^\s*\{ "eventPattern"/.test(l));
}
const knotOf = (l) => (l.match(/"targetKnot": "([a-z_]+)"/) || [])[1];

test('every HaX voiced phone call except cut_call rings, and none is forced', () => {
    const calls = npcMappings('agent_0x99').filter((l) => /"conversationMode": "phone-chat"/.test(l) && /"voiced": true/.test(l));
    const knots = new Set(calls.map(knotOf));
    for (const k of ['breach_call', 'tripwire_call', 'inner_door_call', 'ladder_call', 'stair_call', 'gallery_open_call']) {
        assert.ok(knots.has(k), `${k} is mapped`);
    }
    for (const l of calls) {
        assert.ok(!/"disableClose": true/.test(l), `${knotOf(l)} is not forced`);
        if (knotOf(l) === 'cut_call') continue;
        assert.match(l, /"ring": \{ "onMissed": "callback"/, `${knotOf(l)} rings`);
        assert.match(l, /"ringWhile": "[^"]*!globalVars\.hax_jammed/, `${knotOf(l)} stops ringing once HaX is jammed`);
    }
    assert.ok(calls.filter((l) => knotOf(l) === 'gallery_open_call').every((l) => /!globalVars\.outer_lock_open", "ringWhile"|!globalVars\.outer_lock_open" \}/.test(l)));
});

test('the Ghost handset text is retired in place and re-sent on conversation_closed:ghost_phone, appended last', () => {
    const maps = npcMappings('agent_0x99');
    const old = maps.filter((l) => /That's Ghost on the handset/.test(l) && /"eventPattern": "object_interacted"/.test(l));
    assert.equal(old.length, 2);
    for (const l of old) assert.match(l, /"condition": "false"/);
    const moved = maps.map((l, i) => [l, i]).filter(([l]) => /conversation_closed:ghost_phone/.test(l) && /That was Ghost on the handset, after one last sale/.test(l));
    assert.equal(moved.length, 2);
    for (const [l, i] of moved) {
        assert.ok(i > maps.findIndex((x) => /npc_attacked:sofia_marchetti/.test(x)), 'after the office-life appends');
        assert.match(l, /globalVars\.ghost_sale !== 'stopped'/);
    }
});

test('gallery_open_call is at most five NPC lines on every branch', () => {
    const json = read('ink/m10_phone_agent0x99.json');
    const states = [
        {}, { m03_victoria_fate: 'recruited' }, { m03_victoria_fate: 'arrested', victoria_line_done: false },
        { officer_out: 'malhotra' }, { m03_victoria_fate: 'recruited', head_start_killed: 'x' },
    ];
    for (const st of states) {
        const s = new Story(json);
        for (const [k, v] of Object.entries(st)) s.variablesState[k] = v;
        s.ChoosePathString('gallery_open_call');
        const lines = [];
        while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); }
        // Head-start, sure-way (when a share is live), Sterling and sweep are one thought each; the jam line is last unless the console is still pending.
        assert.ok(lines.length <= 5, `${JSON.stringify(st)}: ${lines.length} lines`);
        if (!st.officer_out) {
            const pending = !st.head_start_killed;
            if (pending) assert.ok(!lines.some((l) => /Console first/.test(l)), `${JSON.stringify(st)}: no closing console-first line (PX R4 m2)`);
            else assert.ok(lines.some((l) => /The gallery jams my signal, so for one room you're on your own/.test(l)));
        }
        assert.ok(!lines.some((l) => /I'll be at the door/.test(l)));
    }
});

test('Tesseract database: the burn-both label is honest and Netherton names it back', () => {
    const ink = read('ink/m10_tesseract.ink');
    assert.ok(!/There's a third way/.test(ink));
    assert.ok(!/I know the one you mean/.test(ink));
    assert.match(ink, /\+ \[Or I burn both copies\.\]\s*\n[^\n]*\n\s*agent_0x99: If both copies die, this room purges itself\./);
});
