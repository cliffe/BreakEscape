// __test.pickLock (test-bridge/pick-lock.js) with the engine stubbed.
// Run with: bin/test-js test/js/test-bridge-pick-lock.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickLock } from '../../public/break_escape/js/systems/test-bridge/pick-lock.js';

function rig({ open = null, door = true, keyMode = false, hasSwitch = true, completeResult, fire = true } = {}) {
    let mg = open === 'other' ? { getTestState: () => ({}) } : null;
    const lock = { getTestState: () => ({ nestedCanvas: true }), keyMode, params: { lockable: door ? { doorProperties: {} } : {} } };
    if (open === 'lock') mg = lock;
    const listeners = {};
    const log = [];
    const deps = {
        interact: async (id) => { log.push(['interact', id]); mg = lock; return { ok: true }; },
        active: () => mg,
        summary: () => ({ id: mg ? 'x' : null }),
        complete: async () => {
            log.push(['complete']);
            if (completeResult) return completeResult;
            if (fire) setTimeout(() => listeners[door ? 'door_unlocked' : 'item_unlocked']?.({ roomId: 'r' }), 0);
            mg = null;
            return { ok: true, assisted: true, lockable: 'cloak' };
        },
        waitForMinigame: async () => ({ ok: !!mg }),
        waitForEvent: (name, { timeoutMs }) => new Promise((res) => {
            listeners[name] = (data) => res({ ok: true, event: name, data });
            setTimeout(() => res({ ok: false, reason: 'timeout' }), Math.min(timeoutMs, 60));
        }),
        waitUntil: async (fn) => ({ ok: !!fn() }),
        sleepFrames: async () => { if (lock.keyMode && log.some(l => l[0] === 'switch')) lock.keyMode = false; },
        clickSwitch: () => { if (!hasSwitch) return false; log.push(['switch']); return true; }
    };
    return { deps, log };
}

test('opens the minigame from a target, completes, and waits for the door event', async () => {
    const { deps, log } = rig();
    const r = await pickLock(deps, 'lodge_cloak_door');
    assert.equal(r.ok, true);
    assert.equal(r.kind, 'door');
    assert.equal(r.assisted, true);
    assert.deepEqual(r.unlocked, { roomId: 'r' });
    assert.deepEqual(log.map(l => l[0]), ['interact', 'complete']);
});

test('an object lock waits for item_unlocked', async () => {
    const { deps } = rig({ open: 'lock', door: false });
    const r = await pickLock(deps);
    assert.equal(r.ok, true);
    assert.equal(r.event, 'item_unlocked');
});

test('key mode presses the switch button first', async () => {
    const { deps, log } = rig({ open: 'lock', keyMode: true });
    const r = await pickLock(deps);
    assert.equal(r.ok, true);
    assert.deepEqual(log.map(l => l[0]), ['switch', 'complete']);
});

test('key mode without a switch button is refused', async () => {
    const { deps } = rig({ open: 'lock', keyMode: true, hasSwitch: false });
    assert.equal((await pickLock(deps)).reason, 'lock-is-in-key-mode');
});

test('no minigame and no target', async () => {
    const { deps } = rig();
    assert.equal((await pickLock(deps)).reason, 'no-active-minigame');
});

test('another minigame open is not closed or driven', async () => {
    const { deps, log } = rig({ open: 'other' });
    assert.equal((await pickLock(deps, 'x')).reason, 'not-the-lockpicking-minigame');
    assert.deepEqual(log, []);
});

test("completeLockpick's refusal comes back unchanged", async () => {
    const { deps } = rig({ open: 'lock', completeResult: { ok: false, reason: 'no-lockpick-in-inventory' } });
    assert.equal((await pickLock(deps)).reason, 'no-lockpick-in-inventory');
});

test('no unlock event is reported, not assumed', async () => {
    const { deps } = rig({ open: 'lock', fire: false });
    assert.equal((await pickLock(deps, null, { timeoutMs: 30 })).reason, 'unlock-event-timeout');
});

test('a pick seen by an NPC (person-chat opens instead) reports caught-in-view', async () => {
    const { deps } = rig();
    deps.interact = async () => ({ ok: true });
    deps.waitForMinigame = async () => ({ ok: false });
    deps.summary = () => ({ id: 'person-chat' });
    const r = await pickLock(deps, 'oduya_briefcase');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'caught-in-view');
});

test('no minigame at all still reports lockpicking-never-opened', async () => {
    const { deps } = rig();
    deps.interact = async () => ({ ok: true });
    deps.waitForMinigame = async () => ({ ok: false });
    deps.summary = () => null;
    const r = await pickLock(deps, 'x');
    assert.equal(r.reason, 'lockpicking-never-opened');
});
