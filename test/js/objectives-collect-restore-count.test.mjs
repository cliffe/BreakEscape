// A completed collect_items task restores with its full count. The server's completion record
// ({status, completedAt}) replaces the saved progress, so a reload used to read 0 of 6 (m01
// collect_investigation_docs). Run with: node --test test/js/objectives-collect-restore-count.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
window.gameAlert = () => {};

const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))));

const scenario = () => [{
    aimId: 'build', title: 'Build the case', status: 'active', order: 0,
    tasks: [{ taskId: 'docs', title: 'Docs', type: 'collect_items', targetItems: ['notes2'], targetCount: 6, currentCount: 0, status: 'active', showProgress: true }]
}];

function manager(saved) {
    window.gameState = { globalVariables: {}, objectives: saved };
    window.breakEscapeConfig = {};
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize(scenario());
    return m;
}

test('completed collect_items task restores at its target count', () => {
    const m = manager({ aims: {}, tasks: { docs: { status: 'completed', completedAt: '2026-12-03T00:59:29Z' } } });
    assert.equal(m.taskIndex.docs.status, 'completed');
    assert.equal(m.taskIndex.docs.currentCount, 6);
});

test('an open collect_items task keeps its saved partial count', () => {
    const m = manager({ aims: {}, tasks: { docs: { status: 'active', progress: 3 } } });
    assert.equal(m.taskIndex.docs.currentCount, 3);
});

test('no saved record leaves the count at 0', () => {
    const m = manager({ aims: {}, tasks: {} });
    assert.equal(m.taskIndex.docs.currentCount, 0);
});
