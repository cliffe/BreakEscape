// Play companion slice 4: the page's check of the guide's `cmd` lines against rules.json, and the
// JS half of the parity test (every line of the shared fixture gets the verdict the fixture names).
// Run with: node test/js/companion-commands.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseCmdLine, checkGoal, checkStep, isEpoch } from '../../public/break_escape/js/companion/commands.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const rules = JSON.parse(readFileSync(here('../../public/break_escape/js/companion/rules.json'), 'utf8'));
const fixture = JSON.parse(readFileSync(here('../fixtures/companion_cmd_lines.json'), 'utf8'));

const line = (steps, extra = {}) => ({ kind: 'cmd', epoch: 7, handover: '0123456789abcdef', steps, ...extra });

test('parity: every fixture line gets the shared verdict', () => {
    assert.ok(fixture.length > 40);
    for (const { name, line: l, accept } of fixture) {
        const r = parseCmdLine(l, rules);
        assert.equal(r.ok, accept, `${name}: ${JSON.stringify(r)}`);
    }
});

test('parity: the fixture holds both verdicts and only the send-only flag case is marked', () => {
    assert.ok(fixture.some(f => f.accept) && fixture.some(f => !f.accept));
    for (const f of fixture) {
        assert.ok(typeof f.name === 'string' && f.line && typeof f.accept === 'boolean');
        assert.ok(!('seq' in f.line) && !('t' in f.line), `${f.name} carries seq or t`);
        if (f.refuse_in) assert.deepEqual(f.refuse_in, ['send']);
    }
});

test('an accepted line comes back as epoch, handover, note, goal and copied steps', () => {
    const step = { op: 'moveToNear', id: 'desk_npc' };
    const r = parseCmdLine(line([step], { seq: 4, t: 12.5, note: 'Off to the desk.' }), rules);
    assert.equal(r.ok, true);
    assert.deepEqual(r.cmd, { epoch: 7, handover: '0123456789abcdef', note: 'Off to the desk.', goal: null, steps: [step] });
    assert.notEqual(r.cmd.steps[0], step);
    const g = parseCmdLine(line([step], { goal: { type: 'next_conversation' } }), rules);
    assert.deepEqual(g.cmd.goal, { type: 'next_conversation' });
    assert.equal(parseCmdLine(line([step], { note: null }), rules).error, 'bad_note');
    assert.equal(parseCmdLine(line([step], { goal: null }), rules).error, 'bad_goal');
    assert.equal(parseCmdLine(line([step], { note: 'a\u0007b' }), rules).error, 'bad_note');
    assert.equal(parseCmdLine(line([step], { note: 'a\tb\nc' }), rules).ok, true);
});

test('forbidden and unknown ops are refused, inherited names included', () => {
    for (const op of ['eval', 'mg', 'clickAt', 'debugKO', 'combat', 'toString', 'hasOwnProperty', 'constructor', '', null, 5]) {
        assert.equal(checkStep({ op }, rules), 'bad_op', String(op));
    }
});

test('keys outside the arrows and e are refused', () => {
    for (const key of ['Enter', 'Escape', ' ', 'space', 'E', 'q', 'Shift', 'F8', 'arrowup']) {
        assert.equal(checkStep({ op: 'pressKey', key }, rules), 'bad_value', key);
    }
    for (const key of rules.keys) assert.equal(checkStep({ op: 'pressKey', key }, rules), null);
});

test('field edges', () => {
    assert.equal(checkStep({ op: 'walk', dir: 'left', ms: 60 }, rules), null);
    assert.equal(checkStep({ op: 'walk', dir: 'left', ms: 1500 }, rules), null);
    assert.equal(checkStep({ op: 'walk', dir: 'left', ms: 1500.0001 }, rules), 'bad_value');
    assert.equal(checkStep({ op: 'walk', dir: 'left', ms: Infinity }, rules), 'bad_value');
    assert.equal(checkStep({ op: 'wait', for: 'movement' }, rules), null);
    assert.equal(checkStep({ op: 'wait', for: 'movement', ms: 10000 }, rules), null);
    assert.equal(checkStep({ op: 'wait', for: 'movement', ms: undefined }, rules), 'bad_value');
    assert.equal(checkStep({ op: 'wait', ms: 100 }, rules), 'missing_field');
    assert.equal(checkStep({ op: 'interact', id: 'x', approach: false }, rules), 'bad_field');
    assert.equal(checkStep({ op: 'moveToNear', id: 'a'.repeat(80) }, rules), null);
    assert.equal(checkStep({ op: 'moveToNear', id: 'a'.repeat(81) }, rules), 'bad_value');
    assert.equal(checkStep({ op: 'moveToNear', id: 'x\n' }, rules), 'bad_value');
    assert.equal(checkStep(['moveToNear'], rules), 'bad_step');
    assert.equal(checkStep(null, rules), 'bad_step');
});

test('one bad step refuses the whole line', () => {
    const good = { op: 'moveToNear', id: 'a' };
    assert.equal(parseCmdLine(line([good, good, { op: 'pressKey', key: 'Enter' }]), rules).ok, false);
    assert.equal(parseCmdLine(line([{ op: 'eval' }, good]), rules).ok, false);
});

test('step count, note length in characters, epoch and hand-over shapes', () => {
    const good = { op: 'moveToNear', id: 'a' };
    assert.equal(parseCmdLine(line(Array(12).fill(good)), rules).ok, true);
    assert.equal(parseCmdLine(line(Array(13).fill(good)), rules).ok, false);
    // 200 emoji are 400 UTF-16 units but 200 characters, as the server counts them
    assert.equal(parseCmdLine(line([good], { note: '\u{1F600}'.repeat(200) }), rules).ok, true);
    assert.equal(parseCmdLine(line([good], { note: '\u{1F600}'.repeat(201) }), rules).ok, false);
    assert.equal(isEpoch(0), true);
    assert.equal(isEpoch(10 ** 17), true);
    assert.equal(isEpoch(-1), false);
    assert.equal(isEpoch(1.5), false);
    assert.equal(isEpoch('7'), false);
    assert.equal(parseCmdLine(line([good], { handover: '0123456789ABCDEF' }), rules).ok, false);
    assert.equal(parseCmdLine(null, rules).ok, false);
    assert.equal(parseCmdLine([], rules).ok, false);
    assert.equal(parseCmdLine(line([good]), null).ok, false);
});

test('checkGoal takes the 4a goal and pace only', () => {
    assert.equal(checkGoal({ type: 'next_conversation' }, 'watch', rules), true);
    assert.equal(checkGoal({ type: 'next_conversation' }, 'brisk', rules), false);
    assert.equal(checkGoal({ type: 'next_conversation' }, 'toString', rules), false);
    assert.equal(checkGoal({ type: 'next_room' }, 'watch', rules), false);
    assert.equal(checkGoal({ type: 'next_conversation', id: 'aim:x' }, 'watch', rules), false);
    assert.equal(checkGoal({ type: 'next_conversation', extra: 1 }, 'watch', rules), false);
    assert.equal(checkGoal('next_conversation', 'watch', rules), false);
    assert.equal(checkGoal(null, 'watch', rules), false);
    assert.equal(checkGoal({ type: 'next_conversation' }, 'watch', null), false);
});
