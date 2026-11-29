// Objectives: a task that is unlocked twice (a state reset between two event mappings, sis01
// "Tell Sarah the drug library was tampered with" blind playtest R2) toasts "New Task" once.
// Run with: node test/js/objectives-no-repeat-unlock-toast.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const toasts = [];
window.gameAlert = (message, type, title) => { toasts.push(`${title}: ${message}`); };

const { ObjectivesManager } = await import(dataUrl(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8')));

function manager() {
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    toasts.length = 0;
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize([
        { aimId: 'a', title: 'Aim A', status: 'active', order: 0,
          tasks: [{ taskId: 'warn', title: 'Warn', type: 'manual', status: 'locked', optional: true },
                  { taskId: 'other', title: 'Other', type: 'manual', status: 'locked', optional: true }] }
    ]);
    return m;
}
const count = (needle) => toasts.filter((t) => t.includes(needle)).length;

test('unlocking, re-locking and unlocking again toasts once', () => {
    const m = manager();
    m.unlockTask('warn');
    m.taskIndex.warn.status = 'locked';
    m.unlockTask('warn');
    assert.equal(count('Warn'), 1);
});

test('different tasks still each toast', () => {
    const m = manager();
    m.unlockTask('warn');
    m.unlockTask('other');
    assert.equal(count('Warn'), 1);
    assert.equal(count('Other'), 1);
});
