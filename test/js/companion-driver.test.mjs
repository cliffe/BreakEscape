// Play companion slice 4: the page runner. The guide's steps run through a fake window.__test and
// a fake transport; every end rule hands back through bridge.companion.takeBack() (hold, releases,
// pending-walk clears, click-to-move cancels), control posts and their retries, the press/reply
// races, and the rule that nothing hands over again until the last step's bridge call settles.
// Run with: node test/js/companion-driver.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createDriver, stepFailureText, MESSAGES, POLL_MS, HEARTBEAT_MS, RETRY_MS, STUCK_MS } from '../../public/break_escape/js/companion/driver.js';

const rules = JSON.parse(readFileSync(fileURLToPath(new URL('../../public/break_escape/js/companion/rules.json', import.meta.url)), 'utf8'));
const TAB = '0123abcd-0123-4567-89ab-0123456789ab';
const H1 = 'aaaaaaaaaaaaaaaa';
const GOAL = { type: 'next_conversation' };

const flush = async () => { for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r)); };

function fakeClock() {
    let now = 1000;
    let ids = 0;
    const timers = new Map();
    const add = (fn, ms, every) => { timers.set(++ids, { fn, at: now + ms, every }); return ids; };
    return {
        now: () => now,
        setTimeout: (fn, ms = 0) => add(fn, ms, 0),
        setInterval: (fn, ms) => add(fn, ms, ms),
        clearTimeout: (id) => timers.delete(id),
        clearInterval: (id) => timers.delete(id),
        async advance(ms) {
            const end = now + ms;
            await flush();
            for (;;) {
                const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
                if (!due) break;
                const [id, t] = due;
                now = t.at;
                if (t.every) t.at += t.every; else timers.delete(id);
                t.fn();
                await flush();
            }
            now = end;
        }
    };
}

function deferred() {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

/** The bridge, its companion object (as piece A builds it) and the window functions it cancels. */
function fakeWorld() {
    const log = [];        // every cancel and hold call, in order
    const steps = [];      // bridge step calls: { op, args, d }
    const w = {
        held: false, pathId: 10, auto: true, ringing: null, npcs: [], hostile: new Set(),
        state: { activeMinigame: null, blockingUi: null, missionEnd: null, room: 'hall' },
        events: [], seq: 0, takeBacks: 0
    };
    const win = {
        player: { x: 100, y: 100 },
        __clearPendingTapUse: () => log.push('clearPendingTapUse'),
        __clearPendingGateWalk: () => log.push('clearPendingGateWalk'),
        cancelClickToMove: () => { w.pathId++; log.push('cancelClickToMove'); },
        npcHostileSystem: { isNPCHostile: (id) => w.hostile.has(id) }
    };
    const companion = {
        takeBack() {
            w.takeBacks++;
            if (w.held) return;
            w.held = true;
            log.push('setHeld', 'releaseAll');
            for (const fn of [win.__clearPendingTapUse, win.__clearPendingGateWalk, win.cancelClickToMove]) {
                try { fn(); } catch (e) { /* next */ }
            }
            log.push('stopClickToMove');
        },
        hold(on) { log.push(`hold:${on}`); w.held = !!on; },
        isHeld: () => w.held,
        syntheticCount: () => 0,
        pathRequestId: () => w.pathId,
        ringing: () => w.ringing
    };
    const step = (op) => (...args) => {
        const d = deferred();
        steps.push({ op, args, d, heldAtCall: w.held });
        if (w.auto) Promise.resolve().then(() => d.resolve({ ok: true }));
        return d.promise;
    };
    const bridge = {
        companion,
        moveToNear: step('moveToNear'), enterRoom: step('enterRoom'), interact: step('interact'),
        walk: step('walk'), pressKey: step('pressKey'),
        waitForMovementEnd: step('waitForMovementEnd'), waitForMinigame: step('waitForMinigame'),
        waitForDialogue: step('waitForDialogue'),
        getState: () => ({ ...w.state }),
        roomContents: () => ({ ok: true, npcs: w.npcs.map(id => ({ id })) }),
        peekLog: (n = 50) => w.events.slice(-n)
    };
    const event = (name, data = {}) => w.events.push({ seq: ++w.seq, kind: 'event', event: name, data });
    const filler = (n) => { for (let i = 0; i < n; i++) w.events.push({ seq: ++w.seq, kind: 'action', action: 'x' }); };
    return { w, win, bridge, companion, log, steps, event, filler };
}

function fakeDoc() {
    const listeners = new Map();
    const els = {};
    return {
        visibilityState: 'visible',
        frames: [],
        els,
        getElementById: (id) => els[id] || null,
        querySelectorAll(sel) { return sel === 'iframe' ? this.frames : []; },
        addEventListener: (t, fn) => { if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t).add(fn); },
        removeEventListener: (t, fn) => listeners.get(t)?.delete(fn),
        fire(t) { for (const fn of [...(listeners.get(t) || [])]) fn({ type: t }); },
        count: (t) => listeners.get(t)?.size || 0
    };
}

/** The transport: every control post and status read recorded; replies decided by `reply`. */
function fakeTransport(server) {
    const posts = [];
    const statusCalls = [];
    const t = {
        posts, statusCalls,
        reply: null,       // (action, body) => reply object or promise; default below
        statusReply: () => ({ holder: server.holder, epoch: server.epoch }),
        async sendControl(action, body) {
            posts.push({ action, body: JSON.parse(JSON.stringify(body)) });
            if (t.reply) { const r = await t.reply(action, body); if (r) return r; }
            if (action === 'hand_over') {
                if (body.epoch !== server.epoch || server.holder !== 'owner') return { ok: false, status: 409, error: 'stale', epoch: server.epoch };
                server.epoch++; server.holder = 'guide';
                return { ok: true, status: 200, holder: 'guide', epoch: server.epoch, handover: H1 };
            }
            if (server.holder === 'guide') { server.epoch++; server.holder = 'owner'; }
            return { ok: true, status: 200, holder: 'owner', epoch: server.epoch, handover: null };
        },
        async status(tab) {
            statusCalls.push(tab);
            return t.statusReply();
        }
    };
    return t;
}

function setup({ epoch = 3 } = {}) {
    const world = fakeWorld();
    const doc = fakeDoc();
    const clock = fakeClock();
    const server = { holder: 'owner', epoch };
    const transport = fakeTransport(server);
    const states = [];
    const driver = createDriver({ bridge: world.bridge, transport, rules, tab: TAB, win: world.win, doc, clock, onState: s => states.push(s) });
    driver.status({ holder: 'owner', epoch });
    const messages = () => states.map(s => s.message).filter(Boolean);
    const cmd = (steps, extra = {}) => ({ seq: 1, t: 1, kind: 'cmd', epoch: server.epoch, handover: H1, steps, ...extra });
    async function handOver() {
        const r = await driver.begin({ goal: GOAL, pace: 'watch' });
        await flush();
        return r;
    }
    const posted = (action) => transport.posts.filter(p => p.action === action);
    return { ...world, doc, clock, server, transport, driver, states, messages, cmd, handOver, posted };
}

/** The full hand-back happened: hold on, releases, both pending-walk clears, click-to-move cancels. */
function assertCancelled(s, pathBefore) {
    assert.equal(s.w.held, true, 'hold on');
    for (const name of ['setHeld', 'releaseAll', 'clearPendingTapUse', 'clearPendingGateWalk', 'cancelClickToMove', 'stopClickToMove']) {
        assert.ok(s.log.includes(name), `${name} ran`);
    }
    assert.ok(s.w.pathId > pathBefore, 'pathRequestId bumped');
    assert.ok(!s.log.includes('hold:true'), 'the driver never calls hold(true)');
    assert.equal(s.driver.state.driving, false);
}

const MV = { op: 'moveToNear', id: 'desk_npc' };

test('hand over: posts hand_over with the last epoch, lifts the hold, runs the steps in order', async () => {
    const s = setup();
    s.w.held = true;
    const r = await s.handOver();
    assert.deepEqual(r, { ok: true });
    assert.deepEqual(s.posted('hand_over')[0].body, { epoch: 3, tab: TAB, goal: GOAL, pace: 'watch' });
    assert.equal(s.w.held, false);
    assert.equal(s.driver.state.driving, true);
    assert.equal(s.driver.state.holder, 'guide');
    s.driver.run(s.cmd([MV, { op: 'walk', dir: 'up', ms: 300 }, { op: 'wait', for: 'dialogue' }], { note: 'Off to the desk.' }));
    await s.clock.advance(5000);
    assert.deepEqual(s.steps.map(x => x.op), ['moveToNear', 'walk', 'waitForDialogue']);
    assert.deepEqual(s.steps[0].args, ['desk_npc', { timeoutMs: 10000 }]);
    assert.deepEqual(s.steps[1].args, ['up', 300]);
    assert.deepEqual(s.steps[2].args, [{ timeoutMs: 10000 }]);
    assert.ok(s.messages().includes('Off to the desk.'));
    // The queue ran dry: hand back
    assert.equal(s.driver.state.why, 'queue-empty');
    assert.ok(s.messages().includes(MESSAGES.queueEmpty));
    assert.deepEqual(s.posted('hand_back')[0].body, { epoch: 4, tab: TAB, handover: H1, why: 'queue-empty' });
});

test('steps wait out the pace between them, and a wait without ms uses 10 s', async () => {
    const s = setup();
    await s.handOver();
    s.driver.run(s.cmd([MV, MV]));
    await s.clock.advance(1);
    assert.equal(s.steps.length, 1);
    await s.clock.advance(800);
    assert.equal(s.steps.length, 1);
    await s.clock.advance(200);
    assert.equal(s.steps.length, 2);
});

test('the run waits for the first cmd line with no time limit of its own', async () => {
    const s = setup();
    await s.handOver();
    await s.clock.advance(60000);
    assert.equal(s.driver.state.driving, true);
    assert.equal(s.posted('hand_back').length, 0);
});

test('stale epoch, other hand-over, repeated seq and bad lines are dropped', async () => {
    const s = setup();
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([MV], { epoch: 3 }));
    s.driver.run(s.cmd([MV], { handover: 'bbbbbbbbbbbbbbbb' }));
    s.driver.run(s.cmd([{ op: 'eval' }]));
    s.driver.run({ kind: 'handback', why: 'old', epoch: 2 });
    await s.clock.advance(100);
    assert.equal(s.steps.length, 0);
    assert.equal(s.driver.state.driving, true);
    s.driver.run(s.cmd([MV], { seq: 5 }));
    s.driver.run(s.cmd([MV], { seq: 5 }));
    await s.clock.advance(100);
    assert.equal(s.steps.length, 1);
});

test('lines are refused before any hand-over from this page', async () => {
    const s = setup();
    s.driver.run(s.cmd([MV], { epoch: 3 }));
    s.driver.status({ holder: 'guide', epoch: 4 });
    s.driver.run(s.cmd([MV], { epoch: 4 }));
    await s.clock.advance(2000);
    assert.equal(s.steps.length, 0);
});

test('goal and end rules run before the first step', async () => {
    const s = setup();
    await s.handOver();
    s.w.state.activeMinigame = { id: 'person-chat' };
    const before = s.w.pathId;
    s.driver.run(s.cmd([MV]));
    await s.clock.advance(10);
    assert.equal(s.steps.length, 0);
    assert.equal(s.driver.state.why, 'goal');
    assertCancelled(s, before);
});

// Each end rule: its why, its chat line and the full cancel set; hand_back posted unless offline.
const END_RULES = [
    ['next conversation (person-chat)', 'goal', MESSAGES.goal, s => { s.w.state.activeMinigame = { id: 'person-chat' }; }],
    ['next conversation (phone-chat)', 'goal', MESSAGES.goal, s => { s.w.state.activeMinigame = { id: 'phone-chat' }; }],
    ['phone ringing', 'ringing', MESSAGES.ringing, s => { s.w.ringing = 'hax'; }],
    ['notes opened', 'minigame', 'I opened Desk notes; over to you.', s => { s.w.state.activeMinigame = { id: 'notes', title: 'Desk notes' }; }],
    ['container opened, no title', 'minigame', 'I opened a container; over to you.', s => { s.w.state.activeMinigame = { id: 'container' }; }],
    ['PIN pad', 'minigame', MESSAGES.code, s => { s.w.state.activeMinigame = { id: 'pin' }; }],
    ['an unknown new minigame', 'minigame', MESSAGES.screen, s => { s.w.state.activeMinigame = { id: 'brand-new-thing' }; }],
    ['laptop popup', 'minigame', MESSAGES.computer, s => { s.doc.els['laptop-popup'] = { style: { display: 'block' } }; }],
    ['iframe overlay', 'minigame', MESSAGES.computer, s => { s.doc.frames.push({ closest: () => null, getBoundingClientRect: () => ({ width: 800, height: 600 }) }); }],
    ['npc_became_hostile event', 'fight', MESSAGES.fight, s => { s.event('npc_became_hostile', { npcId: 'guard' }); }],
    ['npc_hostile_changed true', 'fight', MESSAGES.fight, s => { s.event('npc_hostile_changed', { npcId: 'guard', hostile: true }); }],
    ['hostile NPC in the room', 'fight', MESSAGES.fight, s => { s.w.npcs = ['guard']; s.w.hostile.add('guard'); }],
    ['credits', 'ending', MESSAGES.ending, s => { s.w.state.missionEnd = { kind: 'credits' }; }],
    ['ending check overlay', 'ending', MESSAGES.ending, s => { s.w.state.blockingUi = { kind: 'ending-check-overlay' }; }],
    ['mission_concluded event', 'ending', MESSAGES.ending, s => { s.event('mission_concluded', {}); }],
    ['session overlay', 'ending', MESSAGES.session, s => { s.w.state.blockingUi = { id: 'session-resume-overlay' }; }],
    ['page hidden', 'hidden', MESSAGES.hidden, s => { s.doc.visibilityState = 'hidden'; s.doc.fire('visibilitychange'); }]
];

for (const [name, why, message, trigger] of END_RULES) {
    test(`end rule mid-step: ${name}`, async () => {
        const s = setup();
        await s.handOver();
        s.w.auto = false;
        s.driver.run(s.cmd([MV, MV]));
        await s.clock.advance(10);
        assert.equal(s.steps.length, 1);
        const before = s.w.pathId;
        trigger(s);
        await s.clock.advance(POLL_MS);
        assert.equal(s.driver.state.why, why);
        assert.ok(s.messages().includes(message), `message ${message} in ${JSON.stringify(s.messages())}`);
        assertCancelled(s, before);
        const hb = s.posted('hand_back');
        assert.equal(hb.length, 1);
        assert.deepEqual(hb[0].body, { epoch: 4, tab: TAB, handover: H1, why });
        // The step still out never resolves; nothing else runs
        await s.clock.advance(5000);
        assert.equal(s.steps.length, 1);
    });
}

test('a hostile:false change does not stop the run', async () => {
    const s = setup();
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([MV]));
    await s.clock.advance(10);
    s.event('npc_hostile_changed', { npcId: 'guard', hostile: false });
    s.w.npcs = ['guard'];
    await s.clock.advance(POLL_MS * 4);
    assert.equal(s.driver.state.driving, true);
    assert.equal(s.w.held, false);
});

test('a hostile event behind 60 filler entries is found within one poll', async () => {
    const s = setup();
    s.filler(20);
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([MV]));
    await s.clock.advance(10);
    s.event('npc_became_hostile', { npcId: 'guard' });
    s.filler(60);
    await s.clock.advance(POLL_MS);
    assert.equal(s.driver.state.why, 'fight');
});

test('events from before the hand-over do not count', async () => {
    const s = setup();
    s.event('npc_became_hostile', { npcId: 'guard' });
    s.event('mission_concluded', {});
    await s.handOver();
    s.driver.run(s.cmd([MV]));
    await s.clock.advance(10);
    assert.equal(s.steps.length, 1);
});

test('goal reached stops with steps left', async () => {
    const s = setup();
    await s.handOver();
    s.driver.run(s.cmd([MV, MV, MV]));
    await s.clock.advance(10);
    s.w.state.activeMinigame = { id: 'person-chat' };
    await s.clock.advance(5000);
    assert.equal(s.steps.length, 1);
    assert.equal(s.driver.state.why, 'goal');
});

test('a failed step hands back with the bridge reason, and the step is reported', async () => {
    const s = setup();
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([MV, MV]));
    await s.clock.advance(10);
    const before = s.w.pathId;
    s.steps[0].d.resolve({ ok: false, reason: 'no-path:desk_npc\nmore' });
    await s.clock.advance(10);
    assert.equal(s.driver.state.why, 'step-failed');
    assert.ok(s.messages().includes("I couldn't do that step; over to you."));
    assert.ok(!s.messages().some(m => m.includes('no-path')), 'no codes on screen');
    assertCancelled(s, before);
    assert.deepEqual(s.posted('hand_back')[0].body.step, { op: 'moveToNear', ok: false, reason: 'no-path:desk_npc more' });
});

test('a rejected wait counts as a failed step', async () => {
    const s = setup();
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([{ op: 'wait', for: 'minigame', ms: 500 }]));
    await s.clock.advance(10);
    assert.deepEqual(s.steps[0].args, [null, { timeoutMs: 500 }]);
    s.steps[0].d.reject(new Error('boom'));
    await s.clock.advance(10);
    assert.equal(s.driver.state.why, 'step-failed');
});

test('a walk step that does not move the player for 10 s is stuck', async () => {
    const s = setup();
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([MV]));
    await s.clock.advance(10);
    await s.clock.advance(STUCK_MS - 500);
    assert.equal(s.driver.state.driving, true);
    s.win.player.x += 5; // moved: the clock restarts
    await s.clock.advance(STUCK_MS - 500);
    assert.equal(s.driver.state.driving, true);
    await s.clock.advance(1000);
    assert.equal(s.driver.state.why, 'stuck');
    assert.deepEqual(s.posted('hand_back')[0].body.step, { op: 'moveToNear', ok: false, reason: 'stuck' });
});

test('a status that moves the epoch mid-step takes back before the step settles, and posts nothing', async () => {
    const s = setup();
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([MV]));
    await s.clock.advance(10);
    const before = s.w.pathId;
    s.driver.status({ holder: 'owner', epoch: 5 });
    assertCancelled(s, before);
    assert.equal(s.driver.state.why, 'other-tab');
    assert.ok(s.messages().includes(MESSAGES.outside));
    await s.clock.advance(3000);
    assert.equal(s.posted('hand_back').length + s.posted('take_back').length, 0);
});

test('an older status is ignored mid-run', async () => {
    const s = setup();
    await s.handOver();
    s.driver.status({ holder: 'owner', epoch: 3 });
    assert.equal(s.driver.state.driving, true);
});

test('a handback line with the current epoch takes back at once and posts hand_back', async () => {
    const s = setup();
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([MV]));
    await s.clock.advance(10);
    const before = s.w.pathId;
    s.driver.run({ seq: 2, t: 1, kind: 'handback', why: 'Stopping here.', epoch: 4 });
    assertCancelled(s, before);
    assert.equal(s.driver.state.why, 'queue-empty');
    await flush();
    assert.equal(s.posted('hand_back')[0].body.why, 'queue-empty');
});

test('the owner takes back mid-step: cancels first, then take_back posted with the run epoch', async () => {
    const s = setup();
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([MV]));
    await s.clock.advance(10);
    const before = s.w.pathId;
    s.driver.takeBack('key');
    assertCancelled(s, before);
    assert.ok(s.messages().includes('You took over (key).'));
    await flush();
    assert.deepEqual(s.posted('take_back')[0].body, { epoch: 4, tab: TAB, why: 'key' });
    assert.equal(s.driver.state.holder, 'owner');
});

test('a step that settles only after a second press: the press is refused and the hold stays on until then', async () => {
    const s = setup();
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([MV]));
    await s.clock.advance(10);
    s.driver.takeBack('key');
    await s.clock.advance(10);
    assert.equal(s.driver.state.busy, true);
    const r = await s.driver.begin({ goal: GOAL, pace: 'watch' });
    assert.deepEqual(r, { ok: false, error: 'busy' });
    assert.equal(s.posted('hand_over').length, 1);
    assert.ok(!s.log.includes('hold:false') || s.log.lastIndexOf('hold:false') < s.log.indexOf('setHeld'));
    assert.equal(s.w.held, true);
    s.steps[0].d.resolve({ ok: true });
    await s.clock.advance(10);
    assert.equal(s.driver.state.busy, false);
    // The late result started nothing
    assert.equal(s.steps.length, 1);
    assert.deepEqual(await s.driver.begin({ goal: GOAL, pace: 'watch' }), { ok: true });
    assert.equal(s.w.held, false);
});

test('a status at epoch+1 holder guide arriving before the hand_over reply does not stop the run', async () => {
    const s = setup();
    const gate = deferred();
    s.transport.reply = async (action) => { if (action === 'hand_over') await gate.promise; return null; };
    const p = s.driver.begin({ goal: GOAL, pace: 'watch' });
    await flush();
    assert.equal(s.driver.state.driving, true);
    assert.equal(s.driver.state.busy, true);
    s.driver.status({ holder: 'guide', epoch: 4 });
    s.driver.status({ holder: 'owner', epoch: 3 });
    s.driver.run(s.cmd([MV], { epoch: 4 }));
    gate.resolve();
    assert.deepEqual(await p, { ok: true });
    await s.clock.advance(10);
    assert.equal(s.driver.state.driving, true);
    assert.equal(s.steps.length, 1, 'the line held during the press ran');
});

test('a status showing owner at the reply epoch while the reply was out is a take-back from outside', async () => {
    const s = setup();
    const gate = deferred();
    s.transport.reply = async (action) => { if (action === 'hand_over') await gate.promise; return null; };
    const p = s.driver.begin({ goal: GOAL, pace: 'watch' });
    await flush();
    s.driver.status({ holder: 'owner', epoch: 5 });
    gate.resolve();
    assert.deepEqual(await p, { ok: false, error: 'taken-back' });
    assert.ok(!s.log.includes('hold:false'));
    assert.equal(s.w.held, true);
    assert.equal(s.posted('take_back').length, 0);
});

test('a key during the press followed by a 409 reply posts no take_back', async () => {
    const s = setup();
    const gate = deferred();
    s.transport.reply = async (action) => {
        if (action === 'hand_over') { await gate.promise; return { ok: false, status: 409, error: 'stale', epoch: 3 }; }
        return null;
    };
    const p = s.driver.begin({ goal: GOAL, pace: 'watch' });
    await flush();
    s.driver.takeBack('key');
    assert.equal(s.driver.state.driving, false);
    assert.equal(s.w.held, true);
    gate.resolve();
    assert.deepEqual(await p, { ok: false, error: 'taken-back' });
    await s.clock.advance(3000);
    assert.equal(s.posted('take_back').length, 0);
    assert.ok(!s.log.includes('hold:false'));
});

test('a take-back between the press and a successful reply keeps the hold and posts take_back', async () => {
    const s = setup();
    const gate = deferred();
    s.transport.reply = async (action) => { if (action === 'hand_over') await gate.promise; return null; };
    const p = s.driver.begin({ goal: GOAL, pace: 'watch' });
    await flush();
    s.driver.takeBack('tap');
    gate.resolve();
    assert.deepEqual(await p, { ok: false, error: 'taken-back' });
    await flush();
    assert.ok(!s.log.includes('hold:false'));
    assert.equal(s.w.held, true);
    assert.deepEqual(s.posted('take_back')[0].body, { epoch: 4, tab: TAB, why: 'tap' });
    assert.equal(s.server.holder, 'owner');
});

test('a take-back during a press with no reply (network) posts take_back at the press epoch', async () => {
    const s = setup();
    const gate = deferred();
    s.transport.reply = async (action) => {
        if (action === 'hand_over') { await gate.promise; return { ok: false, status: 0, error: 'network' }; }
        return null;
    };
    const p = s.driver.begin({ goal: GOAL, pace: 'watch' });
    await flush();
    s.driver.takeBack('key');
    gate.resolve();
    await p;
    await flush();
    assert.deepEqual(s.posted('take_back')[0].body, { epoch: 3, tab: TAB, why: 'key' });
});

test('failed take_back and hand_back posts retry every second until they land', async () => {
    for (const [action, stop] of [['take_back', s => s.driver.takeBack('key')], ['hand_back', s => s.driver.run({ kind: 'handback', why: 'x', epoch: 4 })]]) {
        const s = setup();
        await s.handOver();
        let fails = 2;
        s.transport.reply = (a) => (a === action && fails-- > 0) ? { ok: false, status: 0, error: 'network' } : null;
        stop(s);
        await flush();
        assert.equal(s.posted(action).length, 1);
        assert.equal(s.driver.state.busy, true);
        await s.clock.advance(RETRY_MS);
        assert.equal(s.posted(action).length, 2);
        await s.clock.advance(RETRY_MS);
        assert.equal(s.posted(action).length, 3);
        assert.equal(s.driver.state.busy, false);
        await s.clock.advance(RETRY_MS * 3);
        assert.equal(s.posted(action).length, 3, action);
    }
});

test('a retry ends when a status shows the owner, and a 409 ends it silently', async () => {
    const s = setup();
    await s.handOver();
    s.transport.reply = (a) => a === 'take_back' ? { ok: false, status: 503, error: 'http_503' } : null;
    s.driver.takeBack('button');
    await flush();
    s.driver.status({ holder: 'owner', epoch: 5 });
    await s.clock.advance(RETRY_MS * 3);
    assert.equal(s.posted('take_back').length, 1);
    assert.equal(s.driver.state.busy, false);

    const s2 = setup();
    await s2.handOver();
    s2.transport.reply = (a) => a === 'hand_back' ? { ok: false, status: 409, error: 'stale' } : null;
    s2.driver.run({ kind: 'handback', why: 'x', epoch: 4 });
    await s2.clock.advance(RETRY_MS * 3);
    assert.equal(s2.posted('hand_back').length, 1);
    assert.ok(!s2.messages().includes(MESSAGES.postFailed));
});

test('a take_back refused with another 4xx ends the retry with a chat line', async () => {
    const s = setup();
    await s.handOver();
    s.transport.reply = (a) => a === 'take_back' ? { ok: false, status: 422, error: 'bad_control' } : null;
    s.driver.takeBack('key');
    await s.clock.advance(RETRY_MS * 3);
    assert.equal(s.posted('take_back').length, 1);
    assert.ok(s.messages().includes(MESSAGES.postFailed));
});

test('the heartbeat reads status?tab= every second while driving, and never after a local stop', async () => {
    const s = setup();
    await s.handOver();
    await s.clock.advance(HEARTBEAT_MS * 3);
    assert.equal(s.transport.statusCalls.length, 3);
    assert.ok(s.transport.statusCalls.every(t => t === TAB));
    s.driver.takeBack('key');
    const n = s.transport.statusCalls.length;
    await s.clock.advance(HEARTBEAT_MS * 5);
    assert.equal(s.transport.statusCalls.length, n);
});

test('no successful heartbeat for 5 s: hand back with no post; other status sources do not count', async () => {
    const s = setup();
    await s.handOver();
    s.transport.statusReply = () => null;
    await s.clock.advance(3000);
    s.driver.status({ holder: 'guide', epoch: 4 }); // an outbox header: not the driver's own heartbeat
    await s.clock.advance(2500);
    assert.equal(s.driver.state.why, 'offline');
    assert.equal(s.w.held, true);
    assert.equal(s.posted('hand_back').length + s.posted('take_back').length, 0);
});

test('a reload while the server says guide posts take_back why reload, retried only without a reply', async () => {
    const world = fakeWorld();
    const server = { holder: 'guide', epoch: 9 };
    const transport = fakeTransport(server);
    transport.reply = (a) => a === 'take_back' ? { ok: false, status: 0, error: 'network' } : null;
    const clock = fakeClock();
    const d = createDriver({ bridge: world.bridge, transport, rules, tab: TAB, win: world.win, doc: fakeDoc(), clock });
    d.status({ holder: 'guide', epoch: 9 });
    await flush();
    assert.deepEqual(transport.posts[0], { action: 'take_back', body: { epoch: 9, tab: TAB, why: 'reload' } });
    transport.reply = (a) => a === 'take_back' ? { ok: true, status: 200, holder: 'guide', epoch: 9, handover: H1 } : null;
    await clock.advance(RETRY_MS);
    assert.equal(transport.posts.length, 2);
    await clock.advance(RETRY_MS * 3);
    assert.equal(transport.posts.length, 2, '"unchanged" is a valid answer');
    assert.equal(d.state.holder, 'guide');
    assert.equal(d.state.driving, false);
});

test('begin refuses until ready, and refuses goals and paces outside the rules', async () => {
    const world = fakeWorld();
    const transport = fakeTransport({ holder: 'owner', epoch: 0 });
    const d = createDriver({ bridge: world.bridge, transport, rules, tab: TAB, win: world.win, doc: fakeDoc(), clock: fakeClock() });
    assert.deepEqual(await d.begin({ goal: GOAL, pace: 'watch' }), { ok: false, error: 'not-ready' });
    d.status({ holder: 'owner', epoch: 0 });
    assert.deepEqual(await d.begin({ goal: { type: 'next_room' }, pace: 'watch' }), { ok: false, error: 'bad_control' });
    assert.deepEqual(await d.begin({ goal: GOAL, pace: 'fast' }), { ok: false, error: 'bad_control' });
    const bare = createDriver({ bridge: {}, transport, rules, tab: TAB, win: world.win, doc: fakeDoc(), clock: fakeClock() });
    bare.status({ holder: 'owner', epoch: 0 });
    assert.deepEqual(await bare.begin({ goal: GOAL, pace: 'watch' }), { ok: false, error: 'not-ready' });
    assert.equal(transport.posts.length, 0);
});

test('a refused hand-over leaves the hold as it was and stops driving', async () => {
    const s = setup();
    s.w.held = true;
    s.server.holder = 'guide';
    const r = await s.handOver();
    assert.deepEqual(r, { ok: false, error: 'stale' });
    assert.equal(s.w.held, true);
    assert.equal(s.driver.state.driving, false);
    assert.ok(!s.log.includes('hold:false'));
});

test('a cancel that throws in the bridge does not stop the hand-back', async () => {
    const s = setup();
    await s.handOver();
    s.win.__clearPendingTapUse = () => { throw new Error('gone'); };
    s.driver.run(s.cmd([MV]));
    s.w.ringing = 'hax';
    await s.clock.advance(POLL_MS);
    assert.ok(s.log.includes('cancelClickToMove'));
    assert.equal(s.driver.state.why, 'ringing');
});

test('destroy while driving takes back and stops every timer', async () => {
    const s = setup();
    await s.handOver();
    s.driver.destroy();
    assert.equal(s.w.held, true);
    await flush();
    assert.equal(s.posted('take_back').length, 1);
    const n = s.transport.statusCalls.length;
    await s.clock.advance(5000);
    assert.equal(s.transport.statusCalls.length, n);
    assert.equal(s.doc.count('visibilitychange'), 0);
});

test('onState carries the step being run and drops repeats', async () => {
    const s = setup();
    await s.handOver();
    s.w.auto = false;
    s.driver.run(s.cmd([MV, { op: 'pressKey', key: 'e' }]));
    await s.clock.advance(10);
    assert.deepEqual(s.driver.state.step, { op: 'moveToNear', index: 0, total: 2 });
    const n = s.states.length;
    await s.clock.advance(POLL_MS * 4);
    assert.equal(s.states.length, n);
});

test('every failure reason has plain words; unknown ones get the general line', () => {
    assert.equal(stepFailureText('blocking-ui'), "I couldn't do that: something was in the way.");
    assert.equal(stepFailureText('unknown-entity:desk'), "I couldn't do that: I couldn't find what I was looking for.");
    for (const r of ['timeout', 'stuck', 'door-locked', 'movement-prevented', 'still-out-of-range']) {
        const text = stepFailureText(r);
        assert.match(text, /^I couldn't do that: /);
        assert.ok(!text.includes('-'), text);
    }
    for (const r of ['constructor', 'brand-new-code', 'Error: held', undefined]) {
        assert.equal(stepFailureText(r), "I couldn't do that step; over to you.");
    }
});

test('a take_back refused as folder_refused says so once', async () => {
    const s = setup();
    await s.handOver();
    s.transport.reply = (a) => a === 'take_back' ? { ok: false, status: 409, error: 'folder_refused' } : null;
    s.driver.takeBack('key');
    await s.clock.advance(RETRY_MS * 3);
    assert.equal(s.posted('take_back').length, 1);
    assert.equal(s.messages().filter(m => m === MESSAGES.refused).length, 1);
});

test('destroy for pagehide sends that reason with the take_back', async () => {
    const s = setup();
    await s.handOver();
    s.driver.destroy('pagehide');
    await flush();
    assert.deepEqual(s.posted('take_back')[0].body, { epoch: 4, tab: TAB, why: 'pagehide' });
    assert.ok(rules.take_back_why.includes('pagehide'));
});

test('a take_back refused with any other 409 says so, whatever the server put in it; a stale hand_back stays quiet', async () => {
    for (const error of ['<img src=x onerror=alert(1)>', 'x'.repeat(5000), undefined]) {
        const s = setup();
        await s.handOver();
        s.transport.reply = (a) => a === 'take_back' ? { ok: false, status: 409, error } : null;
        s.driver.takeBack('button');
        await s.clock.advance(RETRY_MS * 3);
        assert.equal(s.posted('take_back').length, 1);
        assert.deepEqual(s.messages().slice(-1), [MESSAGES.postFailed]);
    }
});

test('destroy for pagehide while the hand_over reply is out gives the game back at once', async () => {
    const s = setup();
    const gate = deferred();
    s.transport.reply = (a) => a === 'hand_over' ? gate.promise : null;
    const pressed = s.driver.begin({ goal: GOAL, pace: 'watch' });
    await flush();
    s.driver.destroy('pagehide');
    assert.equal(s.posted('take_back').length, 1);
    assert.equal(s.posted('take_back')[0].body.why, 'pagehide');
    assert.equal(s.w.held, true);
    gate.resolve({ ok: true, holder: 'guide', epoch: 4, handover: H1 });
    await pressed;
    await flush();
    // The page lived on: posted again at the reply's epoch
    assert.deepEqual(s.posted('take_back')[1].body, { epoch: 4, tab: TAB, why: 'pagehide' });
});

test('a key then pagehide while the reply is out gives the game back at once, as a key', async () => {
    const s = setup();
    const gate = deferred();
    s.transport.reply = (a) => a === 'hand_over' ? gate.promise : null;
    const pressed = s.driver.begin({ goal: GOAL, pace: 'watch' });
    await flush();
    s.driver.takeBack('key');
    assert.equal(s.posted('take_back').length, 0);
    s.driver.destroy('pagehide');
    assert.equal(s.posted('take_back')[0].body.why, 'key');
    gate.resolve({ ok: true, holder: 'guide', epoch: 4, handover: H1 });
    await pressed;
    await flush();
    assert.deepEqual(s.posted('take_back')[1].body, { epoch: 4, tab: TAB, why: 'key' });
});

test('a locked door that needs a code says so; other locks and odd values say locked', () => {
    for (const t of ['pin', 'password']) assert.match(stepFailureText('door-locked', t), /the door needs a code/);
    for (const t of ['key', 'rfid', 'biometric', null, undefined, '__proto__', 'constructor', '<b>pin</b>', {}, ['pin']]) {
        assert.equal(stepFailureText('door-locked', t), "I couldn't do that: the door's locked.", String(t));
    }
    assert.equal(stepFailureText('timeout', 'pin'), "I couldn't do that: it took too long.");
});
