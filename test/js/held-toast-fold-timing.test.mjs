// The "+N earlier updates" toast comes after the kept toasts and is low priority, so the newest real
// toast is not held back behind a summary (held-toast-burst review R1 m1).
// Real notifications.js on jsdom. Run with: node test/js/held-toast-fold-timing.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '../../package.json'));
const { JSDOM } = require('jsdom');
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>', { pretendToBeVisual: true });
dom.window.PointerEvent = class extends dom.window.MouseEvent {};
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const T = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/notifications.js')).href);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const box = () => document.getElementById('notification-container');
const els = () => [...box().querySelectorAll('.notification')];

async function firstSeen(limitMs) {
    const seen = new Map();
    const t0 = Date.now();
    while (Date.now() - t0 < limitMs) {
        for (const e of els()) if (!seen.has(e._toast.message)) seen.set(e._toast.message, Date.now() - t0);
        if (seen.size >= 4 && T.waitingToastCount() === 0) break;
        await wait(50);
    }
    return seen;
}

test('five held toasts over a panel: the newest kept toast shows within 5 s, the fold toast after them', async () => {
    box().innerHTML = '';
    T.clearWaitingToasts();
    window.MinigameFramework = { currentMinigame: {} };
    ['one', 'two', 'three', 'four', 'five'].forEach((m) => T.showNotification(m, 'success', 'Update', 4000));
    delete window.MinigameFramework;
    const seen = await firstSeen(12000);
    assert.ok(!seen.has('one') && !seen.has('two'), 'the two oldest folded');
    assert.ok(seen.get('three') < 1500, `first kept toast prompt (${seen.get('three')} ms)`);
    assert.ok(seen.get('five') < 5500, `newest kept toast not held behind a summary (${seen.get('five')} ms)`);
    const foldAt = seen.get('+2 earlier updates (see Objectives)');
    assert.ok(foldAt != null, 'the fold toast is shown');
    assert.ok(foldAt >= seen.get('four'), 'after the kept toasts');
    while (els().length) { els().forEach((e) => T.removeNotification(e)); await wait(450); }
});
