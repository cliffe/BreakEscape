// mythos.js: the assistant's settings, token sums and fixed lines. Pure, so no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const file = join(here, '../../public/break_escape/js/minigames/network-view/mythos.js');
const m = await import(pathToFileURL(file));

test('no setting: null; true or {} takes the defaults', () => {
    for (const raw of [undefined, null, false, 'yes', [], 3]) assert.equal(m.assistantSettings(raw), null);
    const d = m.assistantSettings({});
    assert.deepEqual({ ...d }, { name: m.ASSISTANT_DEFAULTS.name, cry: `${m.ASSISTANT_DEFAULTS.name}!`, tokens: 3200, tokensGlobal: null });
    assert.deepEqual({ ...m.assistantSettings(true) }, { ...d });
});

test('own name, cry, tokens and global', () => {
    const s = m.assistantSettings({ name: 'Kestrel', tokens: 3000, tokensGlobal: 'kestrel_tokens' });
    assert.equal(s.name, 'Kestrel');
    assert.equal(s.cry, 'Kestrel!');
    assert.equal(s.tokens, 3000);
    assert.equal(m.assistantSettings({ cry: 'Go!' }).cry, 'Go!');
    assert.equal(m.assistantSettings({ tokens: -5 }).tokens, 3200);
});

test('tokens left: the global when it holds a count, else the start', () => {
    const s = m.assistantSettings({ tokens: 900, tokensGlobal: 't' });
    assert.equal(m.tokensLeft(s, {}), 900);
    assert.equal(m.tokensLeft(s, { t: 420 }), 420);
    assert.equal(m.tokensLeft(s, { t: 0 }), 0);
    assert.equal(m.tokensLeft(s, { t: 'lots' }), 900);
    assert.equal(m.tokensLeft(null, { t: 5 }), 0);
});

test('charging never goes below zero, and a bad cost spends nothing', () => {
    assert.equal(m.afterCharge(1000, 420), 580);
    assert.equal(m.afterCharge(300, 420), 0);
    assert.equal(m.afterCharge(300, -1), 300);
    assert.equal(m.afterCharge(300, NaN), 300);
});

test('the largest cost shown before a press', () => {
    assert.equal(m.largestCost(0), 400);
    assert.deepEqual([1, 2, 3].map(n => m.largestCost(n)), [1200, 1400, 1600]);
    assert.equal(m.largestCost(3, { started: true }), 1200);
});

test('the prices are frozen, and the nth attack is priced in one place', () => {
    assert.ok(Object.isFrozen(m.TOKEN_COSTS));
    assert.deepEqual([1, 2, 3].map(m.attackCost), [800, 200, 200]);
});

test('running out part-way: enough to begin, then each attack checked', () => {
    assert.equal(m.canStart(1199), false);
    assert.equal(m.canStart(1200), true);
    assert.equal(m.canStart(800, { looking: false }), true);
    assert.equal(m.canAttack(799), false);
    assert.equal(m.canAttack(800), true);
    assert.equal(m.canAttack(199, { made: 1 }), false);
    assert.equal(m.canAttack(200, { made: 1 }), true);
    assert.equal(m.canAttack(1199, { started: false }), false);
});

test('balance: 3200 tokens pay for 2 whole jobs, 6000 for 3 to 5', () => {
    const jobs = (tokens, attacks) => Math.floor(tokens / m.largestCost(attacks));
    for (const n of [1, 2, 3]) {
        assert.equal(jobs(m.ASSISTANT_DEFAULTS.tokens, n), 2, `${n} attacks a job`);
        assert.ok(jobs(6000, n) >= 3 && jobs(6000, n) <= 5, `${n} attacks a job`);
    }
    assert.equal(jobs(6000, 2), 4);
});

test('every line is a fixed template, filled from what the page shows', () => {
    assert.equal(m.fillLine('won', { machine: 'web01' }), "I'm in. Session open on web01.");
    assert.equal(m.consoleLine('Kestrel', 'out', { left: 0, need: 800 }), 'Kestrel: Out of Kestrel tokens: 0 left, 800 needed. Your attacks still work: pick one and press Run.');
    assert.equal(`${m.vulnsWord(3)}. ${m.fitsWord(5)}.`, '3 vulnerabilities. 5 of your attacks fit.');
    assert.equal(m.fillLine('plan', { vulns: m.vulnsWord(1), fits: m.fitsWord(1) }),
        '1 vulnerability. 1 of your attacks fits. Starting with the closest match.');
    assert.equal(m.fillLine('nope'), '');
    assert.ok(Object.isFrozen(m.MYTHOS_LINES));
    for (const t of Object.values(m.MYTHOS_LINES)) assert.doesNotMatch(t, /weak spot/i);
});

test('the name is written once, as the default', () => {
    const src = readFileSync(file, 'utf8');
    assert.equal(src.match(new RegExp(m.ASSISTANT_DEFAULTS.name, 'g')).length, 1);
});

test('each spoken step has other wordings, which keep the same blanks and come round in turn', async () => {
    const blanks = (t) => (t.match(/\{\w+\}/g) || []).sort().join();
    for (const [key, others] of Object.entries(m.MYTHOS_VARIANTS)) {
        assert.ok(others.length >= 1 && others.length <= 2, key);
        for (const t of others) assert.equal(blanks(t), blanks(m.MYTHOS_LINES[key]), `${key}: ${t}`);
    }
    assert.equal(m.fillLine('trying', { attack: 'A' }, 3), m.fillLine('trying', { attack: 'A' }));
});
