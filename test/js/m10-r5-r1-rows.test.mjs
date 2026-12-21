// m10 R5 R1 fixes: the delayed Fonoti pad bark plays over an open keypad or PIN cracker, and
// cannot play together with the third-attempt row; the isolator click chain keeps its row order.
// Run with: node test/js/m10-r5-r1-rows.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ERB = readFileSync(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'), 'utf8');
const lines = ERB.split('\n');
const parse = (l) => JSON.parse(l.trim().replace(/,$/, ''));

const padRows = lines.filter((l) => /^\s*\{ "eventPattern": "door_unlock_attempt"/.test(l)
    && /Not my door\. They pay me to watch the stair\./.test(l)).map(parse);

test('two pad-bark rows: third attempt, then the delayed one appended after it', () => {
    assert.equal(padRows.length, 2);
    assert.equal(padRows[0].delayMs, undefined);
    assert.match(padRows[0].condition, /pad_tries === 2/);
    assert.equal(padRows[1].delayMs, 12000, 'PX R6 t7: 6 s landed on top of the first bark');
});

test('delayed pad bark fires and shows over an open minigame', () => {
    const delayed = padRows[1];
    assert.equal(delayed.fireDuringMinigame, true);
    assert.equal(delayed.overMinigame, true);
});

test('old and new pad barks share pad_bark_done: each tests it and each sets it', () => {
    for (const m of padRows) {
        assert.match(m.condition, /!globalVars\.pad_bark_done/);
        assert.equal(m.setGlobal.pad_bark_done, true);
        assert.equal(m.onceOnly, true);
    }
    assert.equal(padRows[1].applyOnShow, undefined, 'the validator bars applyOnShow beside fireDuringMinigame');
    assert.match(ERB, /"pad_bark_done": false/);
});

const isoRows = lines
    .map((l, i) => ({ l, i }))
    .filter(({ l }) => /^\s*\{ "eventPattern": "object_interacted"/.test(l)
        && /Shutter Isolator/.test(l) && /isolator_armed|cut_step === [123]/.test(l)
        && /"setGlobal"/.test(l))
    .map(({ l, i }) => ({ i, m: parse(l) }));
const byGlobal = (k) => isoRows.find((r) => r.m.setGlobal && k in r.m.setGlobal);

test('isolator click chain: key, pull, toggle, arm rows with their conditions', () => {
    const key = byGlobal('cut_step') && isoRows.find((r) => r.m.setGlobal.cut_step === 2);
    const pull = isoRows.find((r) => r.m.setGlobal.cut_step === 3);
    const toggle = byGlobal('gallery_camera_blinded');
    const arm = byGlobal('isolator_armed');
    assert.equal(isoRows.length, 4);
    assert.ok(key && pull && toggle && arm);
    assert.match(key.m.condition, /cut_step === 1/);
    assert.match(pull.m.condition, /cut_step === 2/);
    assert.match(toggle.m.condition, /cut_step === 3/);
    assert.match(toggle.m.condition, /globalVars\.isolator_armed === true/);
    assert.match(arm.m.condition, /cut_step === 3/);
    assert.match(arm.m.condition, /!globalVars\.isolator_armed/);
    assert.equal(pull.m.setGlobal.gallery_shutter_cut, true);
    assert.ok(pull.i < arm.i, 'the pull row must come before the arm row');
    assert.ok(toggle.i < arm.i, 'the toggle row must come before the arm row');
    assert.ok(key.i < toggle.i);
});

test('first pad warnings show over the pad, so they never hold the delayed bark behind them', () => {
    const firstWarnings = lines.filter((l) => /^\s*\{ "eventPattern": "door_unlock_attempt"/.test(l)
        && /globalVars\.lock_guard_known === true/.test(l) && /Leave that pad alone\./.test(l)).map(parse);
    assert.equal(firstWarnings.length, 4);
    for (const m of firstWarnings) {
        assert.equal(m.overMinigame, true);
        assert.equal(m.delayMs, undefined);
    }
});
