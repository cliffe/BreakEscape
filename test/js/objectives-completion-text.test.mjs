// A task may carry completionText: the "Task Complete" toast shows it instead of repeating the title.
// Run with: node test/js/objectives-completion-text.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const toasts = [];
window.gameAlert = (message, type, title) => { toasts.push({ message, type, title }); };
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(root, 'public/break_escape/js/systems/objectives-manager.js'), 'utf8'))));

function mgr() {
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    window.objectivesPanel = undefined;
    toasts.length = 0;
    return new ObjectivesManager({ on() {}, emit() {} });
}

// P (R3 M2): a desktop objective toast waits one microtask for the rest of its run; a lone one is unchanged.
const batchFlush = () => Promise.resolve();

test('completionText replaces the title in the Task Complete toast', async () => {
    const m = mgr();
    m.showTaskCompleteNotification({ title: 'When the kiosk sends you: do the long thing', completionText: 'Ross\'s desk is clear.' });
    await batchFlush();
    assert.deepEqual(toasts, [{ message: '✓ Ross\'s desk is clear.', type: 'success', title: 'Task Complete' }]);
});

test('without completionText the title is shown as before', async () => {
    const m = mgr();
    m.showTaskCompleteNotification({ title: 'Plain title' });
    await batchFlush();
    assert.deepEqual(toasts, [{ message: '✓ Plain title', type: 'success', title: 'Task Complete' }]);
});

test('the phone fold toast also uses completionText', () => {
    const m = mgr();
    const folds = [];
    window.objectivesPanel = { foldToast: (k, t) => { folds.push([k, t]); return true; } };
    m.showTaskCompleteNotification({ title: 'Long title', completionText: 'Done.' });
    assert.deepEqual(folds, [['Done', 'Done.']]);
    assert.equal(toasts[0].message, '✓ Done.');
});

test('completionNeutral: no tick, no success styling, no chime', async () => {
    const m = mgr();
    const sounds = [];
    window.playUISound = (s) => sounds.push(s);
    m.showTaskCompleteNotification({ title: 'Answer Craig', completionText: 'You answered Craig.', completionNeutral: true });
    await batchFlush();
    assert.deepEqual(toasts, [{ message: 'You answered Craig.', type: 'info', title: 'Task Complete' }]);
    assert.deepEqual(sounds, []);
    delete window.playUISound;
});
