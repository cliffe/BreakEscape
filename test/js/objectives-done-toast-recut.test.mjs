// A done toast that a later pickup toast cuts short is replayed once after the pickup wave
// (objectives-manager.js _cutCurrentDoneToast). The replay is itself a queue entry, so a second
// pickup wave arriving while it is on screen cut it again and queued another replay, without limit
// (m09 brisk route: pickups come one after another). One toast, one replay.
//
// Nothing here is a panel: _cutCurrentDoneToast is only reached from _expediteDoneToast, when a
// pickup (playerAction) toast of another wave is waiting behind the done toast on screen.
// Harness as objectives-done-toast-queue.test.mjs. Run with: node test/js/objectives-done-toast-recut.test.mjs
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
const drawn = [];   // every toast the queue puts on screen, by label
window.gameAlert = (message) => { drawn.push(message); return { style: {} }; };
window.removeNotification = () => {};
const { ObjectivesManager } = await import(dataUrl(shimAim(src)));

const count = (label) => drawn.filter((d) => d.includes(label)).length;
const draw = (label) => () => { drawn.push(label); return { style: {} }; };

// A pickup toast of its own wave, as a pickup raises one (playerAction)
function pickup(m, wave, label) {
    m._pickupWaveId = wave;
    m.queueDesktopToast(draw(label), { playerAction: true, kind: 'pickup', text: label, title: label });
}

async function run(fn) {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        drawn.length = 0;
        const m = new ObjectivesManager({ on() {}, emit() {} });
        await fn(m, (ms) => { for (let t = 0; t < ms; t += 100) mock.timers.tick(100); });
        return m;
    } finally { mock.timers.reset(); }
}

// P (R3 M2): an objective toast outside episodes waits one microtask for the rest of its run
// (the batch); a lone member then shows exactly as before.
const batchFlush = () => Promise.resolve();

const TURN = 7000;   // past one toast's 5.4 s turn, so the replay is the toast on screen

test('1. done toast cut by pickup wave 1 (replay), cut again by wave 2, again by wave 3: drawn at most twice', async () => {
    await run(async (m, tick) => {
        m.showTaskCompleteNotification({ taskId: 't1', aimId: 'a1', title: 'Get into the tape room', status: 'completed' });
        await batchFlush();
        pickup(m, 1, 'Pickup one');
        tick(TURN);
        pickup(m, 2, 'Pickup two');
        tick(TURN);
        pickup(m, 3, 'Pickup three');
        tick(60000);
        console.log(`# t1 'tape room' drawn ${count('tape room')}x`);
        assert.equal(count('Pickup one') + count('Pickup two') + count('Pickup three'), 3);
        assert.ok(count('tape room') <= 2, `drawn ${count('tape room')}x`);
    });
});

test('2. a done toast with no id (never deduplicated, never "kept" by the panel): same sequence, at most twice', async () => {
    await run(async (m, tick) => {
        m.queueDesktopToast(draw('Anonymous done'), { kind: 'task', text: 'Anonymous done', title: 'Task Complete' });
        pickup(m, 1, 'Pickup one');
        tick(TURN);
        pickup(m, 2, 'Pickup two');
        tick(TURN);
        pickup(m, 3, 'Pickup three');
        tick(60000);
        console.log(`# t2 'Anonymous done' drawn ${count('Anonymous done')}x`);
        assert.ok(count('Anonymous done') <= 2, `drawn ${count('Anonymous done')}x`);
    });
});

test('3. cut once by one pickup wave: replayed exactly once (the rule worth keeping)', async () => {
    await run(async (m, tick) => {
        m.showTaskCompleteNotification({ taskId: 't1', aimId: 'a1', title: 'Get into the tape room', status: 'completed' });
        await batchFlush();
        pickup(m, 1, 'Pickup one');
        tick(60000);
        assert.equal(count('tape room'), 2);
    });
});

test('4. a toast the panel already holds (completed task) is cut and never replayed', async () => {
    await run(async (m, tick) => {
        m.taskIndex = { t1: { status: 'completed' } };
        m.showTaskCompleteNotification({ taskId: 't1', aimId: 'a1', title: 'Get into the tape room', status: 'completed' });
        await batchFlush();
        pickup(m, 1, 'Pickup one');
        tick(60000);
        assert.equal(count('tape room'), 1);
    });
});

test('5. a replay whose staleIf turned true before its turn is not drawn', async () => {
    await run(async (m, tick) => {
        let stale = false;
        m.queueDesktopToast(draw('Fading done'), { kind: 'task', text: 'Fading done', title: 'Task Complete', staleIf: () => stale });
        pickup(m, 1, 'Pickup one');
        tick(2000);   // cut, replay queued behind the pickup
        stale = true;
        tick(60000);
        assert.equal(count('Fading done'), 1);
    });
});

test('6. a replay is raised as a replay with the original raise time; the first show is not', async () => {
    const calls = [];
    window.asToastReplay = (originAt, raise) => { calls.push(originAt); return raise(); };
    try {
        await run(async (m, tick) => {
            const t0 = Date.now();
            m.queueDesktopToast(draw('Done once'), { kind: 'task', text: 'Done once', title: 'Task Complete' });
            pickup(m, 1, 'Pickup one');
            tick(60000);
            assert.equal(count('Done once'), 2);
            assert.equal(calls.length, 1, 'only the replay goes through asToastReplay');
            assert.equal(calls[0], t0, 'with the time of the first show');
        });
    } finally { delete window.asToastReplay; }
});
