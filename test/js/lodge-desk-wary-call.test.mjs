// eh_lodge PQ S8 R3: while the desk is wary the call connects to the ink knot no_answer (the "Engaged" narrator line).
// `unavailable` is a ring-out mode, never a knot, so the wary state is its own call entry.
// Run with: node test/js/lodge-desk-wary-call.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { normaliseCall, pickButtonCall, pickPlacedCall } from '../../public/break_escape/js/minigames/phone-chat/phone-ring-config.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { cwd: root, input: src, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const line = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_secretary_line');
const entries = normaliseCall(line.call, { warn: (m) => assert.fail(m), homeKnot: 'start' });
const inkSrc = fs.readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_secretary_line.ink'), 'utf8');
const holdsWith = (wary) => (when) => {
    const neg = when.startsWith('!');
    const key = when.replace(/^!?globalVars\./, '');
    assert.equal(key, 'lodge_desk_wary');
    return neg ? !wary : wary;
};

test('every call entry names a real call knot, none is a mode', () => {
    assert.equal(entries.length, 2);
    for (const e of entries) assert.ok(new RegExp(`^=== ${e.knot} ===\\s*\\n// lint: call-knot`, 'm').test(inkSrc), e.knot);
});

test('not wary: the button dials desk_call', () => {
    const pick = pickButtonCall(entries, holdsWith(false), null);
    assert.equal(pick.kind, 'connect');
    assert.equal(pick.entry.knot, 'desk_call');
});

test('wary: the button connects to the no_answer knot, no ring-out', () => {
    const pick = pickButtonCall(entries, holdsWith(true), null);
    assert.equal(pick.kind, 'connect');
    assert.equal(pick.entry.knot, 'no_answer');
});

test('a placed desk_call while wary rings out instead of running the pretext', () => {
    assert.equal(pickPlacedCall(entries, holdsWith(true), 'desk_call', null).kind, 'no_answer');
    assert.equal(pickPlacedCall(entries, holdsWith(false), 'no_answer', null).kind, 'no_answer');
});

test('the room-change clearing trigger still exists', () => {
    const t = sc.triggers.find((m) => m.id === 't_lodge_desk_wary_clear');
    assert.ok(t, 'clear trigger present');
});
