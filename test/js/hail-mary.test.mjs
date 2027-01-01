// hail-mary.js: the order of a machine's runs, and every reason to stop. Pure, so no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

const nv = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/minigames/network-view');
const tmp = mkdtempSync(join(tmpdir(), 'hail-mary-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
cpSync(nv, join(tmp, 'network-view'), { recursive: true });
const { hailMaryRuns, stopReason } = await import(pathToFileURL(join(tmp, 'network-view/hail-mary.js')));

const card = (over = {}) => ({ name: 'n', itemId: 'i', ...over });
const view = { techniques: { a: card(), b: card(), c: card(), noItem: card({ itemId: null }) } };
const finding = (id, over = {}) => ({ id, alias: id, service: 'web', status: 'confirmed', ...over });
const row = (findings) => ({ id: 'h', kind: 'pc', services: [{ name: 'web' }], findings });
const pairs = (runs) => runs.map(r => `${r.findingId}.${r.attackId}`);

test('the best attack of every weak spot first, then the second best', () => {
    assert.deepEqual(pairs(hailMaryRuns(view, row([finding('x'), finding('y')]))),
        ['x.a', 'y.a', 'x.b', 'y.b', 'x.c', 'y.c']);
});

test('weak spots already won, false or fixed are left out; so is a card with no item', () => {
    const r = row([finding('won', { workedWith: 'a' }), finding('no', { status: 'false' }),
        finding('done', { fixed: true }), finding('x')]);
    // The machine holds the technique session the worked weak spot gave
    r.session = { via: 'technique' };
    assert.deepEqual(pairs(hailMaryRuns(view, r)), ['x.a', 'x.b', 'x.c']);
    assert.deepEqual(hailMaryRuns(view, r, { workedBy: new Map([['x', { grant: 'credential' }]]) }), []);
});

test('a weak spot with an unmet need is left out', () => {
    const r = row([finding('x', { needs: [{ kind: 'fact', label: 'a', met: false }] }), finding('y', { needs: [{ label: 'b', met: true }] })]);
    assert.deepEqual(pairs(hailMaryRuns(view, r)), ['y.a', 'y.b', 'y.c']);
});

test('every stop reason', () => {
    const sent = (answer) => ({ sent: true, answer });
    for (const grant of ['session', 'credential', 'record']) assert.equal(stopReason(sent({ success: true, grant }), { stopped: true }), 'won');
    assert.equal(stopReason(sent({ success: true, grant: 'record', already: true })), 'won');
    assert.equal(stopReason(sent({ success: false, reason: 'wrong_version' })), null);
    assert.equal(stopReason(sent({ success: false, reason: 'wrong_version' }), { last: true }), 'end');
    assert.equal(stopReason(sent({ success: true, finding: { status: 'false' } })), null);
    assert.equal(stopReason(sent({ success: false, reason: 'wrong_class' }), { stopped: true }), 'stopped');
    assert.equal(stopReason(sent({ success: false, reason: 'not_responding' })), 'refused');
    assert.equal(stopReason(sent({ success: false, reason: 'need_unmet' })), null);
    assert.equal(stopReason(sent({ success: false, reason: 'no_grant' })), null);
    assert.equal(stopReason(sent({ success: false, reason: 'no_grant' }), { last: true }), 'end');
    assert.equal(stopReason(sent(null)), 'failed');
    assert.equal(stopReason({ sent: false }), 'failed');
    assert.equal(stopReason({ sent: false, turnedAway: 'after-check' }), 'failed');
});
