// The pretext hint ladder (pretext-hint.js): one rule for the prep card and the open-book "The call ended" panel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const { hintLine } = await import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/pretext-prep/pretext-hint.js')).href);

const spec = { callId: 'c1', hints: ['one', 'two', 'three'] };
const at = (n) => ({ pretext_c1_reports: n });

test('hint 1, 2, 3 by failure count, then the last line stays', () => {
    assert.equal(hintLine(spec, at(1)), 'one');
    assert.equal(hintLine(spec, at(2)), 'two');
    assert.equal(hintLine(spec, at(3)), 'three');
    assert.equal(hintLine(spec, at(4)), 'three');
    assert.equal(hintLine(spec, at(99)), 'three');
});

test('no line at count 0, a missing or odd counter, no hints, or no callId', () => {
    assert.equal(hintLine(spec, at(0)), '');
    assert.equal(hintLine(spec, {}), '');
    assert.equal(hintLine(spec, null), '');
    assert.equal(hintLine(spec, { pretext_c1_reports: 'x' }), '');
    assert.equal(hintLine({ callId: 'c1' }, at(2)), '');
    assert.equal(hintLine({ callId: 'c1', hints: [] }, at(2)), '');
    assert.equal(hintLine({ hints: ['a'] }, at(1)), '');
    assert.equal(hintLine(null, at(1)), '');
});

test('blank and non-string hints are skipped before indexing', () => {
    assert.equal(hintLine({ callId: 'c1', hints: ['a', '', 7, 'b'] }, at(2)), 'b');
});
