// Review item 2 (urgent toasts over a panel): showNotification records options.neverWait on the toast for
// ui/hud-lanes.js waitsBehindPanel, and keeps it when a panel pulls the toast back and replays it. A held
// toast whose staleIf() is true when the lanes let it go is dropped, not shown: a timed one already was,
// and now one with no timeout too. Drives the real notifications.js in jsdom.
// Run with: node test/js/toast-never-wait.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

const dom = new JSDOM('<body><div id="notification-container"></div></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
window.MinigameFramework = { currentMinigame: null };

const stub = (src, map) => Object.entries(map).reduce((s, [k, v]) => s.split(`'${k}'`).join(`'${dataUrl(v)}'`), src);
const T = await import(dataUrl(stub(read('systems/notifications.js'), {
    '../utils/display-dashes.js': 'export const displayDashes = (s) => s;',
    '../ui/modal-stack.js': 'export const registerModal = () => () => {};',
    '../utils/overlay-open.js': read('utils/overlay-open.js')
})));

const up = (msg) => [...document.querySelectorAll('.notification')].filter((n) => n._toast?.message === msg && !n._toast.closing);

function reset() {
    window.MinigameFramework = { currentMinigame: null };
    T.clearWaitingToasts();
    T.clearExpectedPanel();
    T.flushHeldNotifications();
    document.getElementById('notification-container').innerHTML = '';
}

test('options.neverWait is recorded on the toast; a toast without it has false', () => {
    reset();
    T.showNotification('You were attacked! Get clear first.', 'warning', '', 5000, { neverWait: true });
    T.showNotification('A plain case file line.', 'warning', 'Case file', 5000);
    assert.equal(up('You were attacked! Get clear first.')[0]._toast.neverWait, true);
    assert.equal(up('A plain case file line.')[0]._toast.neverWait, false);
});

test('a held toast with no timeout that went stale while held is dropped when let go', () => {
    reset();
    let stale = false;
    T.showNotification('Guard turns on you!', 'warning', '', 0, { staleIf: () => stale });
    const el = up('Guard turns on you!')[0];
    el._onLaneYield(true);   // held by the lanes
    stale = true;            // the guard went down meanwhile
    el._onLaneYield(false);  // let go
    assert.equal(up('Guard turns on you!').length, 0, 'dropped, not shown late');
});

test('a held toast with no timeout still current when let go shows', () => {
    reset();
    T.showNotification('Still true.', 'warning', '', 0, { staleIf: () => false });
    const el = up('Still true.')[0];
    el._onLaneYield(true);
    el._onLaneYield(false);
    assert.equal(up('Still true.').length, 1);
});

test('a timed held toast that went stale is dropped when let go (as before)', () => {
    reset();
    let stale = false;
    T.showNotification('Timed advice.', 'warning', '', 5000, { staleIf: () => stale });
    const el = up('Timed advice.')[0];
    el._onLaneYield(true);
    stale = true;
    el._onLaneYield(false);
    assert.equal(up('Timed advice.').length, 0);
});
