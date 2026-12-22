// A toast a panel covers before it can be read is replayed once when the panel closes, and never
// again: not on the next panel, not after a newer toast has taken its place, not long after the
// moment has passed (m09 brisk route: a stale toast showed again later, PI1).
// Each sequence counts how often the same toast is drawn.
//
// Drives the real MinigameFramework and the real notifications.js, as unlock-toast-glimpse-replay.test.mjs does.
// Run with: node test/js/toast-replay-once.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

const drawn = [];
const box = {
    children: [],
    appendChild(n) { n.parentNode = box; box.children.push(n); drawn.push(n); },
    removeChild(n) { box.children = box.children.filter((c) => c !== n); n.parentNode = null; },
    querySelectorAll: () => [...box.children]
};
const el = () => ({
    classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {},
    set innerHTML(v) { this.html = v; },
    querySelector: () => ({ style: {}, addEventListener() {}, appendChild() {} }),
    hasAttribute: () => false, remove() {}
});
globalThis.window = {};
globalThis.document = {
    getElementById: (id) => (id === 'notification-container' ? box : null),
    createElement: el, createTextNode: (text) => ({ text }),
    querySelector: () => null, querySelectorAll: () => [],
    body: { appendChild() {}, classList: { toggle() {} } }
};

const overlaySrc = read('utils/overlay-open.js');
const notifSrc = read('systems/notifications.js')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl(overlaySrc)}'`);
const T = await import(dataUrl(notifSrc));
const mgrSrc = read('minigames/framework/minigame-manager.js')
    .split("'./base-minigame.js'").join(`'${dataUrl('export class MinigameScene {}')}'`);
const { MinigameFramework: MF } = await import(dataUrl(mgrSrc));
window.MinigameFramework = MF;
window.resumeKeyboardInput = () => {};

// A panel that stays open for a minute is stood in for by moving the clock on, never back
const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
const skewBy = (ms) => { skew += ms; };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const count = (message) => drawn.filter((n) => n._toast?.message === message).length;

class Panel {
    constructor(container, params) { this.container = container; this.params = params; }
    init() {}
    start() {}
    cleanup() {}
}
MF.registeredScenes.panel = Panel;

function reset() {
    drawn.length = 0;
    box.children = [];
    MF.currentMinigame = null;
    T.clearExpectedPanel();
    T.clearWaitingToasts();
}

// Wait until the toast has been drawn n times (polling), so a panel can open a fixed time after the draw
async function untilDrawn(message, n, limitMs = 4000) {
    const start = Date.now();
    while (count(message) < n) {
        if (Date.now() - start > limitMs) return false;
        await wait(5);
    }
    return true;
}

// Open a panel `afterMs` after now, keep it up `heldMs`, close it
async function panel(afterMs, heldMs) {
    await wait(afterMs);
    MF.startMinigame('panel', null, {});
    await wait(heldMs);
    MF.endMinigame(true, null);
}

const DONE = '✓ Open the salvage cage';

// Raised while a panel is open (held, never drawn), so it is drawn at the release with no deferral and
// no raisedAt: the one way a toast is drawn and then covered within RECENT_TOAST_MS.
async function toastDrawnAtRelease(message, options = {}) {
    MF.startMinigame('panel', null, {});
    T.showNotification(message, 'success', 'Task Complete', 5000, options);
    MF.endMinigame(true, null);
    assert.ok(await untilDrawn(message, 1), 'drawn at the release');
}

test('1. covered within 0.3 s, closed (replay), covered again, closed: drawn at most twice', async () => {
    reset();
    await toastDrawnAtRelease(DONE);
    await panel(100, 150);                       // covers the glimpse: pulled back
    assert.ok(await untilDrawn(DONE, 2), 'replayed once after the close');
    await panel(100, 150);                       // covers the replay
    await wait(2500);
    console.log('# t1 draws', count(DONE));
    assert.equal(count(DONE), 2, 'the replay is not pulled and replayed again');
});

test('2. five covers in a row after the first draw: still at most two draws', async () => {
    reset();
    await toastDrawnAtRelease(DONE);
    for (let i = 0; i < 5; i++) await panel(60, 80);
    await wait(2500);
    assert.ok(count(DONE) <= 2, `drawn ${count(DONE)}x`);
});

test('3. replay held while a long panel stays open, then a second toast raised: no third draw', async () => {
    reset();
    await toastDrawnAtRelease(DONE);
    MF.startMinigame('panel', null, {});          // covers the glimpse
    await wait(150);
    T.showNotification(DONE, 'success', 'Task Complete', 5000);   // the same event announced again while covered
    await wait(1200);
    MF.endMinigame(true, null);
    await wait(2500);
    assert.ok(count(DONE) <= 2, `drawn ${count(DONE)}x`);
});

test('4. a toast pulled back is not drawn if a newer toast with the same title has replaced it', async () => {
    reset();
    const OLD = '✓ Open the salvage cage';
    const NEWER = '✓ Search the salvage cage';
    await toastDrawnAtRelease(OLD);
    MF.startMinigame('panel', null, {});          // pulls OLD back
    await wait(100);
    // the objective moves on while the panel is open: the newer completion is the one that counts
    T.showNotification(NEWER, 'success', 'Task Complete', 5000);
    await wait(300);
    MF.endMinigame(true, null);
    await wait(2500);
    // The old line is replayed once (it was covered unread); it must not be replayed after the newer one has shown
    const oldAt = drawn.map((n, i) => (n._toast.message === OLD ? i : -1)).filter((i) => i >= 0);
    const newAt = drawn.map((n, i) => (n._toast.message === NEWER ? i : -1)).filter((i) => i >= 0);
    console.log("# t4 old", oldAt, "newer", newAt);
    assert.ok(newAt.length > 0, "newer toast drawn");
    assert.ok(!oldAt.some((i) => i > newAt[0]), 'the replay of the old toast came after the newer toast: stale');
});

test('5. a replay held for over a minute (a long chat) is dropped, not shown late', async () => {
    reset();
    await toastDrawnAtRelease(DONE);
    MF.startMinigame('panel', null, {});      // pulls the glimpse back into the hold
    await wait(100);
    skewBy(60000);                            // the panel stays open for a minute
    await wait(400);
    MF.endMinigame(true, null);
    await wait(1500);
    assert.equal(count(DONE), 1, 'not replayed a minute later');
});

test('6. a replay of a toast whose staleIf turned true while it was held is dropped', async () => {
    reset();
    let stale = false;
    await toastDrawnAtRelease(DONE, { staleIf: () => stale });
    MF.startMinigame('panel', null, {});
    await wait(100);
    stale = true;
    MF.endMinigame(true, null);
    await wait(2000);
    assert.equal(count(DONE), 1, 'dropped unseen on the replay');
});

test('7. never painted (covered inside the deferral), then covered again within 0.3 s of the draw: at most two draws', async () => {
    reset();
    T.showNotification(DONE, 'success', 'Task Complete', 5000);
    await wait(100);
    MF.startMinigame('panel', null, {});          // takes it unpainted
    await wait(150);
    MF.endMinigame(true, null);
    assert.ok(await untilDrawn(DONE, 1), 'drawn once after the close');
    await panel(100, 150);                        // covers that draw within 0.3 s
    await wait(2500);
    assert.ok(count(DONE) <= 2, `drawn ${count(DONE)}x`);
});

test('8. the replay is drawn once even when the same toast is raised again after the close', async () => {
    reset();
    await toastDrawnAtRelease(DONE);
    MF.startMinigame('panel', null, {});
    await wait(100);
    MF.endMinigame(true, null);
    T.showNotification(DONE, 'success', 'Task Complete', 5000);   // re-raised in the settle window
    await wait(3000);
    assert.ok(count(DONE) <= 2, `drawn ${count(DONE)}x`);
});

// ---- PX playtest timelines (m09 postland461, r7 M_BRISK) ----
// A toast is drawn at a release, the next viewer or keypad opens within 0.3 s (the first paint is cut
// after 0.1 to 0.2 s), the panel stays open, and the replay shows when it closes. Age is read off the
// moved clock: raised at t0, each draw's shownAt minus t0.
const ages = (message, t0) => drawn.filter((n) => n._toast?.message === message).map((n) => Math.round((n._toast.shownAt - t0) / 100) / 10);

async function glimpseThenLongPanel(message, panelOpenMs, title = 'Task Complete', type = 'success') {
    const t0 = Date.now();
    MF.startMinigame('panel', null, {});               // viewer 1 is open when the task completes
    T.showNotification(message, type, title, 5000, { overEpisode: true });
    MF.endMinigame(true, null);                        // viewer 1 closes: released and drawn
    assert.ok(await untilDrawn(message, 1), 'drawn at the release');
    await wait(100);
    MF.startMinigame('panel', null, {});               // viewer 2 opens: the first paint is cut
    await wait(100);
    skewBy(panelOpenMs);
    MF.endMinigame(true, null);
    await wait(2000);
    return t0;
}

test('9. postland461: "Talk to Sorensen" cut at 0.1 s, replayed 46.7 s later: the late replay is not drawn', async () => {
    reset();
    const msg = '✓ Talk to Sorensen at the cage hatch';
    const t0 = await glimpseThenLongPanel(msg, 46700);
    console.log(`# t9 draw ages (s since raised): ${ages(msg, t0)}`);
    assert.equal(count(msg), 1, `drawn at ${ages(msg, t0)} s`);
});

test('10. postland461: "Print Lifted" cut at 0.2 s, replayed 3.8 s later: that replay is kept', async () => {
    reset();
    const msg = '✓ Print Lifted';
    const t0 = await glimpseThenLongPanel(msg, 3800);
    console.log(`# t10 draw ages (s since raised): ${ages(msg, t0)}`);
    assert.equal(count(msg), 2, `drawn at ${ages(msg, t0)} s`);
});

test('11. r7 M_BRISK: "New Objective" (info) cut and replayed 39 s later: not drawn', async () => {
    reset();
    const msg = "New Objective: Take Tomb Beta's Server";
    const t0 = await glimpseThenLongPanel(msg, 39000, 'Mission Updated', 'info');
    console.log(`# t11 draw ages (s since raised): ${ages(msg, t0)}`);
    assert.equal(count(msg), 1, `drawn at ${ages(msg, t0)} s`);
});

test('12. r7 M_BRISK: done at 06:23, held 18 s behind viewers, drawn 06:41, replayed 06:47 (24 s old): the replay is not drawn', async () => {
    reset();
    const msg = '✓ Get into the tape room';
    const t0 = Date.now();
    MF.startMinigame('panel', null, {});
    T.showNotification(msg, 'success', 'Task Complete', 5000, { overEpisode: true });
    for (let i = 0; i < 3; i++) {                      // rack, field kit, note: each close hands over inside the settle window
        MF.endMinigame(true, null);
        skewBy(6000);
        MF.startMinigame('panel', null, {});
    }
    MF.endMinigame(true, null);
    assert.ok(await untilDrawn(msg, 1), 'drawn at the release');
    await wait(100);
    MF.startMinigame('panel', null, {});               // the keypad opens: first paint cut
    await wait(100);
    skewBy(6000);
    MF.endMinigame(true, null);
    await wait(2000);
    console.log(`# t12 draw ages (s since raised): ${ages(msg, t0)}`);
    assert.equal(count(msg), 1, `drawn at ${ages(msg, t0)} s`);
});

test('13. a replay of a toast the player must copy (verbatim) is kept however old it is', async () => {
    reset();
    const msg = 'The code is on the sticky note';
    const t0 = Date.now();
    MF.startMinigame('panel', null, {});
    T.showNotification(msg, 'info', 'Overheard', 5000, { verbatim: true });
    MF.endMinigame(true, null);
    assert.ok(await untilDrawn(msg, 1));
    await wait(100);
    MF.startMinigame('panel', null, {});
    await wait(100);
    skewBy(60000);
    MF.endMinigame(true, null);
    await wait(2000);
    assert.equal(count(msg), 2, `drawn at ${ages(msg, t0)} s`);
});

test('14. the "+N earlier updates" toast is as old as the newest toast it folds', () => {
    const entries = [];
    for (let i = 0; i < 6; i++) entries.push([`line ${i}`, 'info', 'Mission Updated', 4000, false, { originAt: 1000 + i * 1000 }]);
    const folded = T.collapseHeldNotifications(entries).find((e) => e[5]?.foldCount > 0);
    assert.ok(folded, 'a fold toast is made');
    assert.equal(folded[5].foldCount, 3, 'the three oldest lines are folded');
    assert.equal(folded[5].originAt, 3000, 'the newest of the three');
});

MF.registeredScenes['person-chat'] = Panel;   // the manager sets _sceneType from this name

test('15. a "...Complete" toast released at a chat close (carries immediate), covered 0.1 s later for 46.7 s: not replayed', async () => {
    reset();
    const msg = '✓ Talk to the guard';
    MF.startMinigame('person-chat', null, {});
    T.showNotification(msg, 'success', 'Task Complete', 5000);       // held over the chat
    MF.endMinigame(true, null);                                       // chat closes: released with immediate written in
    assert.ok(await untilDrawn(msg, 1), 'drawn at the chat close');
    await wait(100);
    MF.startMinigame('panel', null, {});                              // a viewer pulls it back
    await wait(100);
    skewBy(46700);
    MF.endMinigame(true, null);
    await wait(2000);
    assert.equal(count(msg), 1, 'the stale replay is dropped');
});

test('16. a replay held behind a long panel, raised again fresh while the panel is open: the fresh toast shows after the close', async () => {
    reset();
    await toastDrawnAtRelease(DONE);
    MF.startMinigame('panel', null, {});                              // pulls the glimpse back as a replay
    await wait(100);
    skewBy(20000);                                                    // the panel stays up 20 s
    T.showNotification(DONE, 'success', 'Task Complete', 5000);       // the same news, raised again now
    MF.endMinigame(true, null);
    assert.ok(await untilDrawn(DONE, 2), 'the fresh raise is drawn after the close');
});

test('17. an owner replay (asReplay) of a toast first raised 20 s ago, held and released: dropped, not drawn again', async () => {
    reset();
    const t0 = Date.now();
    await toastDrawnAtRelease(DONE);
    skewBy(20000);
    MF.startMinigame('panel', null, {});
    T.asReplay(t0, () => T.showNotification(DONE, 'success', 'Task Complete', 5000));
    MF.endMinigame(true, null);
    await wait(2000);
    assert.equal(count(DONE), 1, 'the old replay is dropped');
});

test('18. an owner replay inside the age limit is drawn once and, if covered, not pulled back again', async () => {
    reset();
    const t0 = Date.now();
    T.asReplay(t0, () => T.showNotification(DONE, 'success', 'Task Complete', 5000));
    assert.ok(await untilDrawn(DONE, 1), 'drawn');
    await panel(100, 150);                                            // covers it within 0.3 s
    await wait(2000);
    assert.equal(count(DONE), 1, 'a replay is never pulled back and replayed again');
});

MF.registeredScenes['episode-runner'] = Panel;

test('19. n1: a stale replay waiting in the toast line (screen full) is dropped when its turn comes', async () => {
    reset();
    T.showNotification('filler one', 'info', 'Note', 700);
    T.showNotification('filler two', 'info', 'Note', 700);
    assert.ok(await untilDrawn('filler two', 1), 'the screen is full');
    const old = Date.now() - 20000;
    T.asReplay(old, () => T.showNotification(DONE, 'success', 'Task Complete', 5000));
    await wait(4000);                                                 // the fillers go, the line moves on
    assert.equal(count(DONE), 0, 'a replay 20 s old is not drawn from the line');
});

test('20. n2: a stale replay held behind a panel and released over an episode kiosk is dropped', async () => {
    reset();
    const old = Date.now() - 20000;
    MF.startMinigame('panel', null, {});
    T.asReplay(old, () => T.showNotification(DONE, 'success', 'Task Complete', 5000, { overEpisode: true }));
    MF.endMinigame(true, null);
    MF.startMinigame('episode-runner', null, {});                     // the kiosk opens straight after
    await wait(1500);                                                 // kiosk still open: the kiosk release path has run
    assert.equal(count(DONE), 0, 'the old replay is dropped on the kiosk release path too');
    MF.endMinigame(true, null);
    await wait(1500);                                                 // the hold poll sees an empty queue and stops
});

test('21. a second replay of a toast whose replay is already held does not make it fresh again', async () => {
    reset();
    const t0 = Date.now();
    await toastDrawnAtRelease(DONE);
    MF.startMinigame('panel', null, {});                              // pulls the glimpse back as a replay
    await wait(100);
    T.asReplay(t0, () => T.showNotification(DONE, 'success', 'Task Complete', 5000));
    skewBy(20000);
    MF.endMinigame(true, null);
    await wait(2000);
    assert.equal(count(DONE), 1, 'still a replay, so it is dropped when old');
});

test('22. asReplay ends with the raise, even when the raise throws', async () => {
    reset();
    assert.throws(() => T.asReplay(Date.now() - 20000, () => { throw new Error('raise failed'); }), /raise failed/);
    MF.startMinigame('panel', null, {});
    T.showNotification(DONE, 'success', 'Task Complete', 5000);
    MF.endMinigame(true, null);
    assert.ok(await untilDrawn(DONE, 1), 'the next toast is fresh, not an old replay');
});
