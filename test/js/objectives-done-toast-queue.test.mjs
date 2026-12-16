// Task-complete toasts show one at a time (m09 blind run: tasks completed one per event stacked
// on top of each other). The first shows at once; each next one waits for the gap after it.
// Run with: bin/test-js test/js/objectives-done-toast-queue.test.mjs
import test, { mock } from 'node:test';
import { shimAim } from './helpers/aim-shim.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/systems/objectives-manager.js'), 'utf8');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const toasts = [];
window.gameAlert = (message, type, title) => { toasts.push({ message, type, title }); };
const { ObjectivesManager } = await import(dataUrl(shimAim(src)));

test('three tasks done together: one toast now, the rest one gap apart, in order', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        m.showTaskCompleteNotification({ title: 'One' });
        m.showTaskCompleteNotification({ title: 'Two' });
        m.showTaskCompleteNotification({ title: 'Three' });
        assert.equal(toasts.length, 1);
        assert.match(toasts[0].message, /One/);
        mock.timers.tick(5399);
        assert.equal(toasts.length, 1, 'still the first toast\'s turn');
        mock.timers.tick(1);
        assert.equal(toasts.length, 2);
        assert.match(toasts[1].message, /Two/);
        mock.timers.tick(5400);
        assert.equal(toasts.length, 3);
        assert.match(toasts[2].message, /Three/);
        mock.timers.tick(5400);
        // the line is free again: a later task shows at once
        m.showTaskCompleteNotification({ title: 'Four' });
        assert.equal(toasts.length, 4);
    } finally { mock.timers.reset(); }
});

test('a bare `this` still works (callers invoke it that way)', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        toasts.length = 0;
        ObjectivesManager.prototype.showTaskCompleteNotification.call({}, { title: 'Bare' });
        assert.equal(toasts.length, 1);
    } finally { mock.timers.reset(); }
});
