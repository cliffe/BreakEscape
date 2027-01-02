// Mail readers (PHONE_CALL_PLAN "Email reading", M1): a person in the building is seen
// reading an email the player sends, and their reply only ever comes sooner.
//
// Run with: node test/js/mail-readers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.window = { gameState: { globalVariables: {} }, addNote: () => {}, submitSECapture: () => {} };
globalThis.localStorage = { setItem: (k, v) => store.set(k, v), getItem: k => store.get(k) ?? null, removeItem: k => store.delete(k) };

const { planRead, MailReaders, lookupPerson, installMailReaders, CHECK_MS } = await import('../../public/break_escape/js/systems/mail-readers.js');
const { MailScheduler } = await import('../../public/break_escape/js/systems/mail-scheduler.js');

const T = 1_000_000;

// ── planRead ──────────────────────────────────────────────────────────────
const base = { D: T + 20000, sentAt: T, closedAt: T, state: 'free', nearDesk: false, phoneOnly: false, now: T + 1000 };
const table = [
    ['before the buzz, app closed', { now: T + 999 }, { action: 'wait' }],
    ['1 s after closing', {}, { action: 'buzz', on: 'phone', readMs: 5000 }],
    ['app open: waits to 6 s', { closedAt: null, now: T + 5999 }, { action: 'wait' }],
    ['app open: 6 s after the send', { closedAt: null, now: T + 6000 }, { action: 'buzz', on: 'phone', readMs: 5000 }],
    ['closed late: still 6 s', { closedAt: T + 30000, now: T + 6000 }, { action: 'buzz', on: 'phone', readMs: 5000 }],
    ['at their desk', { nearDesk: true }, { action: 'buzz', on: 'pc', readMs: 5000 }],
    ['readOn phone at their desk', { nearDesk: true, phoneOnly: true }, { action: 'buzz', on: 'phone', readMs: 5000 }],
    ['read shortened to end at D', { D: T + 6000 }, { action: 'buzz', on: 'phone', readMs: 4000 }],
    ['exactly 3 s of read', { D: T + 5000 }, { action: 'buzz', on: 'phone', readMs: 3000 }],
    ['under 3 s of read', { D: T + 4999 }, { action: 'skip', reason: 'too_late' }],
    ['D already past', { D: T }, { action: 'skip', reason: 'too_late' }],
    ['short D, app still open: may yet be closed', { D: T + 8000, closedAt: null, now: T + 1000 }, { action: 'wait' }],
    ['busy waits', { state: 'busy' }, { action: 'wait' }],
    ['in a chat waits', { state: 'chat' }, { action: 'wait' }],
    ['busy until too late', { state: 'busy', now: T + 16500 }, { action: 'skip', reason: 'too_late' }],
    ['free again in time', { now: T + 16000 }, { action: 'buzz', on: 'phone', readMs: 3000 }],
    ['gone', { state: 'gone' }, { action: 'skip', reason: 'away' }],
    ['unknown state', { state: undefined }, { action: 'skip', reason: 'away' }]
];
for (const [name, over, want] of table) {
    test(`planRead: ${name}`, () => assert.deepEqual(planRead({ ...base, ...over }), want));
}

// ── runtime ───────────────────────────────────────────────────────────────
const social = {
    characters: { jo: { emailReplyDelay: 40, channels: { email: 'jo_record', person: 'jo' } } },
    phishTargets: [
        { id: 'ann_mail', inRoom: 'ann' },
        { id: 'jo_mail', character: 'jo', inRoom: 'jo', emailReplyDelay: 9 },
        { id: 'slow_mail', inRoom: 'ann', emailReplyDelay: 30 },
        { id: 'quick_mail', inRoom: 'ann', emailReplyDelay: 7 }
    ]
};
const target = id => social.phishTargets.find(t => t.id === id);

function rig({ person = {}, moment = true } = {}) {
    const clock = { t: T };
    const people = {};
    const calls = [];
    const listeners = new Map();
    const dispatcher = {
        on: (e, f) => listeners.set(e, [...(listeners.get(e) || []), f]),
        off: (e, f) => listeners.set(e, (listeners.get(e) || []).filter(x => x !== f)),
        emit: (e, d) => (listeners.get(e) || []).slice().forEach(f => f(d))
    };
    const scheduler = new MailScheduler({ now: () => clock.t, writeGlobal: () => {}, scenario: { social } });
    scheduler.init({ scenario: { social: { ...social, mailClient: {} } } });
    scheduler._scenario = { social };
    const answer = {};
    const shared = {};          // person id -> what the shared module's stateOf says
    const buzzes = [];
    const phoneMoment = {
        stateOf: id => ({ state: shared[id] ?? 'free', why: '' }),
        buzz: (id, opts) => buzzes.push({ id, at: clock.t - T, ...opts }),
        start: (id, opts) => { calls.push({ id, at: clock.t - T, ...opts }); return answer.value ?? { n: calls.length, id }; },
        end: (h, reason) => calls.push({ ended: h.id, reason })
    };
    const lookup = id => ({ state: 'free', nearDesk: false, noPhone: false, ...person, ...people[id] });
    const menu = { open: false };
    const ticking = new Map();  // timer id -> its period: never run here, check() is called by hand
    let made = 0;
    const timers = { setInterval: (fn, ms) => { ticking.set(++made, ms); return made; }, clearInterval: id => ticking.delete(id) };
    const readers = new MailReaders({ scheduler, phoneMoment: moment ? phoneMoment : null, lookup, now: () => clock.t, dispatcher, timers,
        isPaused: () => menu.open });
    const r = { ticking, menu, clock, people, shared, buzzes, phoneMoment, calls, answer, scheduler, readers, dispatcher, listeners };
    r.run = (ms, each = 1000) => { for (let i = 0; i < ms; i += each) { clock.t += each; r.readers.check(); scheduler.tick(); } };
    r.end = (id, extra = {}) => dispatcher.emit(`npc_phone_moment_ended:${id}`, { kind: 'read', owner: calls.filter(c => c.id === id).at(-1)?.owner, reason: 'done', ...extra });
    r.reads = () => calls.filter(c => c.kind === 'read');
    r.job = (msgId, targetId = 'ann_mail') => scheduler.scheduleTextJob({ targetId, accountId: 'a', msgId, text: 'Hi', landed: false });
    r.due = msgId => scheduler.exportJobs().find(j => j.msgId === msgId)?.remainingMs;
    return r;
}
const send = (r, targetId, msgId, extra = {}) => r.readers.onSent({ target: target(targetId), msgId, ...extra });

test('onSent keeps nothing of a result and ignores extra keys', () => {
    const r = rig();
    r.readers.onSent({ target: { ...target('ann_mail'), landed: true, replies: { landed: 'x' } }, msgId: 'm1', result: { landed: true }, landed: true, outcome: 'x' });
    assert.deepEqual(r.readers.waiting.get('ann'), { msgIds: ['m1'], sentAt: T, D: T + 20000, closedAt: null, phoneOnly: false, buzzed: null, reading: null });
});

test('nothing happens without inRoom, without a msgId or without the phone moment', () => {
    const r = rig();
    r.readers.onSent({ target: { id: 'x' }, msgId: 'm1' });
    r.readers.onSent({ target: target('ann_mail') });
    r.readers.onSent();
    assert.equal(r.readers.waiting.size, 0);
    const none = rig({ moment: false });
    none.job('m1');
    send(none, 'ann_mail', 'm1');
    none.readers.onMailClosed();
    none.run(8000);
    assert.equal(none.readers.waiting.size, 0);
    assert.equal(none.due('m1'), 12000);
});

test('D follows the data-only rule: the target delay, else 20 s', () => {
    const r = rig();
    send(r, 'slow_mail', 'm1');
    assert.equal(r.readers.waiting.get('ann').D, T + 30000);
    assert.equal(r.scheduler.replyDelayMs({ targetId: 'slow_mail' }), 30000);
});

test('D follows the character rule: the character delay, never the target one', () => {
    const r = rig();
    send(r, 'jo_mail', 'm1');
    assert.equal(r.readers.waiting.get('jo').D, T + 40000);
});

test('a read: buzz 1 s after closing, and the reply comes forward when it ends', () => {
    const r = rig();
    r.job('m1');
    send(r, 'ann_mail', 'm1');
    r.readers.onMailClosed();
    r.run(1000);
    assert.deepEqual(r.buzzes, [{ id: 'ann', at: 1000, sound: 'muffled_buzz' }]);
    assert.deepEqual(r.calls, [], 'the read starts a second after the buzz');
    r.run(1000);
    assert.deepEqual(r.calls, [{ id: 'ann', at: 2000, kind: 'read', where: 'phone', ms: 5000, sound: null, owner: 'mail:m1' }]);
    r.run(4000);
    assert.equal(r.due('m1'), 14000, 'nothing moves until the read ends');
    r.run(1000);
    r.end('ann');
    assert.equal(r.due('m1'), 0);
    r.scheduler.tick();
    assert.equal(r.due('m1'), undefined);
    assert.equal(r.readers.waiting.size, 0);
    assert.deepEqual([...r.listeners.values()].flat(), []);
});

test('at their desk they read on the computer', () => {
    const r = rig({ person: { nearDesk: true } });
    send(r, 'ann_mail', 'm1');
    r.run(7000);
    assert.equal(r.calls[0].where, 'pc');
});

test("another feature's end does not count, and an early end leaves today's timer", () => {
    const r = rig();
    r.job('m1');
    send(r, 'ann_mail', 'm1');
    r.run(7000);
    r.end('ann', { owner: 'call:ann_phone' });
    r.end('ann', { kind: 'call' });
    assert.equal(r.readers.waiting.size, 1);
    assert.equal(r.due('m1'), 13000, "somebody else's end moves nothing");
    r.run(1000);
    r.end('ann', { reason: 'ko' });
    assert.equal(r.readers.waiting.size, 0);
    assert.equal(r.due('m1'), 12000);
});

for (const reason of ['ended', 'ko', 'gone', 'hostile', 'chat', 'unloaded', 'cap', undefined]) {
    test(`a read ended with reason ${reason} moves nothing, however late`, () => {
        const r = rig();
        r.job('m1');
        send(r, 'ann_mail', 'm1');
        r.run(12000);
        r.end('ann', { reason });
        assert.equal(r.readers.waiting.size, 0);
        assert.equal(r.due('m1'), 8000);
    });
}

for (const state of ['chat', 'gone']) {
    test(`${state} mid-read ends the moment and keeps today's timer`, () => {
        const r = rig();
        r.job('m1');
        send(r, 'ann_mail', 'm1');
        r.run(7000);
        r.people.ann = { state };
        r.run(1000);
        assert.deepEqual(r.calls.at(-1), { ended: 'ann', reason: state });
        assert.equal(r.readers.waiting.size, 0);
        assert.equal(r.due('m1'), 12000);
    });
}

for (const state of ['ko', 'gone', 'hostile']) {
    test(`stateOf ${state} mid-read ends the moment`, () => {
        const r = rig();
        send(r, 'ann_mail', 'm1');
        r.run(7000);
        r.shared.ann = state;
        r.run(1000);
        assert.deepEqual(r.calls.at(-1), { ended: 'ann', reason: 'gone' });
        assert.equal(r.readers.waiting.size, 0);
    });
}

test('stateOf busy mid-read (our own moment) leaves it running', () => {
    const r = rig();
    send(r, 'ann_mail', 'm1');
    r.run(7000);
    r.shared.ann = 'busy';
    r.run(2000);
    assert.equal(r.calls.length, 1);
    assert.equal(r.readers.waiting.size, 1);
});

for (const state of ['ko', 'gone', 'hostile', 'offscreen']) {
    test(`stateOf ${state} at the buzz: no buzz, no read, today's timer`, () => {
        const r = rig();
        r.shared.ann = state;
        r.job('m1');
        send(r, 'ann_mail', 'm1');
        r.run(7000);
        assert.deepEqual([r.buzzes.length, r.calls.length, r.readers.waiting.size], [0, 0, 0]);
        assert.equal(r.due('m1'), 13000);
    });
}

test('stateOf busy waits, then buzzes once free', () => {
    const r = rig();
    r.shared.ann = 'busy';
    send(r, 'ann_mail', 'm1');
    r.run(9000);
    assert.equal(r.buzzes.length, 0);
    r.shared.ann = 'free';
    r.run(2000);
    assert.deepEqual([r.buzzes[0].at, r.calls[0].at], [10000, 11000]);
});

test('not free when the second is up: back to waiting, then buzz and read again', () => {
    const r = rig();
    r.job('m1');
    send(r, 'ann_mail', 'm1');
    r.run(6000);
    r.shared.ann = 'busy';
    r.run(3000);
    assert.deepEqual([r.buzzes.length, r.calls.length], [1, 0]);
    r.shared.ann = 'free';
    r.run(2000);
    assert.deepEqual([r.buzzes.length, r.calls.length], [2, 1]);
});

test('a module without stateOf is treated as absent', () => {
    const r = rig();
    delete r.phoneMoment.stateOf;
    send(r, 'ann_mail', 'm1');
    assert.equal(r.readers.waiting.size, 0);
});

for (const state of ['busy', 'chat']) {
    test(`${state} before the buzz: checked each second, read once free`, () => {
        const r = rig();
        r.people.ann = { state };
        send(r, 'ann_mail', 'm1');
        r.run(9000);
        assert.equal(r.calls.length, 0);
        r.people.ann = { state: 'free' };
        r.run(2000);
        assert.equal(r.calls[0].at, 11000);
    });
}

test("knocked out, gone, hostile, hidden or unloaded: no read, today's timer", () => {
    const r = rig({ person: { state: 'gone' } });
    r.job('m1');
    send(r, 'ann_mail', 'm1');
    r.run(7000);
    assert.equal(r.calls.length, 0);
    assert.equal(r.readers.waiting.size, 0);
    assert.equal(r.due('m1'), 13000);
});

test('no phone: reads only at their own computer, and not at all when readOn is phone', () => {
    const away = rig({ person: { noPhone: true } });
    send(away, 'ann_mail', 'm1');
    away.run(20000);
    assert.equal(away.calls.length + away.buzzes.length, 0);
    const atDesk = rig({ person: { noPhone: true, nearDesk: true } });
    send(atDesk, 'ann_mail', 'm1');
    atDesk.run(7000);
    assert.equal(atDesk.calls[0].where, 'pc');
    atDesk.readers.waiting.clear();
    atDesk.readers.onSent({ target: { ...target('ann_mail'), readOn: 'phone' }, msgId: 'm2' });
    atDesk.run(8000);
    assert.equal(atDesk.calls.length, 1);
});

test('a refused start is tried again; off screen is dropped', () => {
    const r = rig();
    r.answer.value = { refused: 'in_moment' };
    send(r, 'ann_mail', 'm1');
    r.run(9000);
    assert.equal(r.calls.length, 2);
    r.answer.value = { offscreen: true };
    r.run(2000);
    assert.equal(r.readers.waiting.size, 0);
});

for (const [when, ms] of [['before the buzz', 0], ['between buzz and read', 6000]]) {
    test(`a second email ${when} joins the first and both come forward`, () => {
        const r = rig();
        r.job('m1');
        send(r, 'ann_mail', 'm1');
        r.run(ms);
        r.job('m2');
        send(r, 'ann_mail', 'm2');
        r.run(12000 - ms);
        r.end('ann');
        assert.equal(r.calls.length, 1);
        assert.deepEqual([r.due('m1'), r.due('m2')], [0, 0]);
    });
}

for (const [name, closed] of [['app closed', true], ['app left open', false]]) {
    test(`a second email mid-read gets its own buzz and read afterwards (${name})`, () => {
        const r = rig();
        r.job('m1');
        send(r, 'ann_mail', 'm1');
        r.readers.onMailClosed();
        r.run(3000);
        r.job('m2');
        send(r, 'ann_mail', 'm2');
        r.job('m3');
        send(r, 'ann_mail', 'm3');
        if (closed) r.readers.onMailClosed();
        r.run(4000);
        r.end('ann');
        assert.deepEqual([r.due('m1'), r.due('m2'), r.due('m3')], [0, 16000, 16000], 'only the first comes forward');
        r.run(closed ? 2000 : 4000);
        assert.equal(r.buzzes.length, 2);
        assert.equal(r.calls.length, 2);
        assert.equal(r.calls[1].owner, 'mail:m2');
        r.run(5000);
        r.end('ann');
        assert.deepEqual([r.due('m2'), r.due('m3')], [0, 0]);
        assert.equal(r.readers.waiting.size, 0);
    });
}

test("a second email mid-read with no time left keeps today's timer", () => {
    const r = rig();
    r.job('m1');
    send(r, 'ann_mail', 'm1');
    r.readers.onMailClosed();
    r.run(3000);
    r.job('m2', 'quick_mail');
    send(r, 'quick_mail', 'm2');
    r.readers.onMailClosed();
    r.run(4000);
    r.end('ann');
    const due = r.due('m2');
    r.run(2000);
    assert.deepEqual([r.calls.length, r.buzzes.length, r.readers.waiting.size], [1, 1, 0]);
    assert.equal(r.due('m2'), due - 2000);
});

test('paused by the menu: no buzz and no read until the game carries on', () => {
    const r = rig();
    r.job('m1', 'slow_mail');
    send(r, 'slow_mail', 'm1');
    r.readers.onMailClosed();
    r.menu.open = true;
    r.run(5000);
    assert.deepEqual([r.buzzes.length, r.calls.length], [0, 0]);
    r.menu.open = false;
    r.run(1000);
    assert.equal(r.buzzes.length, 1);
    r.menu.open = true;                 // between the buzz and the read
    r.run(3000);
    assert.equal(r.calls.length, 0);
    r.menu.open = false;
    r.run(2000);
    assert.deepEqual([r.buzzes.length, r.calls.length], [2, 1]);
});

test('paused mid-read past the give-up time: the read still ends and brings the reply forward', () => {
    const r = rig();
    r.job('m1', 'slow_mail');
    send(r, 'slow_mail', 'm1');
    r.readers.onMailClosed();
    r.run(3000);
    r.menu.open = true;
    r.run(18000);
    r.menu.open = false;
    r.run(2000);
    assert.equal(r.readers.waiting.size, 1);
    r.end('ann');
    assert.equal(r.due('m1'), 0);
});

test('the game menu is what pauses it by default', () => {
    const readers = new MailReaders({ scheduler: {} });
    assert.equal(readers.isPaused(), false);
    window.gameMenuOpen = true;
    try { assert.equal(readers.isPaused(), true); } finally { delete window.gameMenuOpen; }
});

test('no reply is ever later than it was', () => {
    for (const closeAt of [0, 2000, null]) {
        for (const busyFor of [0, 5000, 13000, 19000, 25000]) {
            const r = rig();
            r.job('m1');
            send(r, 'ann_mail', 'm1');
            if (closeAt === 0) r.readers.onMailClosed();
            let delivered = null;
            for (let s = 1; s <= 25 && delivered === null; s++) {
                r.people.ann = { state: s * 1000 <= busyFor ? 'busy' : 'free' };
                r.clock.t += 1000;
                if (closeAt !== 0 && s * 1000 === closeAt) r.readers.onMailClosed();
                r.readers.check();
                const c = r.reads().at(-1);
                if (c && r.clock.t - T >= c.at + c.ms) r.end('ann');
                if (r.scheduler.tick()) delivered = s * 1000;
            }
            assert.ok(delivered !== null && delivered <= 20000, `close ${closeAt} busy ${busyFor}: ${delivered}`);
        }
    }
});

test('nothing is saved: after a reload the reply keeps its saved time', () => {
    const r = rig();
    r.job('m1');
    const before = JSON.stringify(r.scheduler.exportMailState());
    send(r, 'ann_mail', 'm1');
    r.readers.onMailClosed();
    r.run(3000);
    const exported = r.scheduler.exportMailState();
    assert.deepEqual(Object.keys(exported), Object.keys(JSON.parse(before)));
    assert.equal(exported.jobs[0].remainingMs, 17000);
    assert.deepEqual(Object.keys(exported.jobs[0]).sort(), Object.keys(JSON.parse(before).jobs[0]).sort());
    assert.equal(store.size, 0);
});

// ── the timer ─────────────────────────────────────────────────────────────
for (const [name, closed, due] of [['after closing', true, 1000], ['with mail left open', false, 6000]]) {
    test(`the buzz is within ${CHECK_MS} ms of its time ${name}, wherever the timer falls`, () => {
        for (const phase of [1, 60, 130, 199, 249]) {
            const r = rig();
            send(r, 'ann_mail', 'm1');
            const closedAfter = 400;
            r.clock.t += closedAfter;
            if (closed) r.readers.onMailClosed();
            const want = closed ? closedAfter + due : due;
            r.clock.t += phase;
            while (!r.buzzes.length && r.clock.t < T + 10000) { r.readers.check(); r.clock.t += CHECK_MS; }
            assert.ok(r.buzzes[0].at >= want && r.buzzes[0].at <= want + 250, `phase ${phase}: ${r.buzzes[0].at}, due ${want}`);
        }
    });
}

test('no timer before a send, one after, none once the last entry goes', () => {
    const r = rig();
    assert.equal(r.ticking.size, 0);
    send(r, 'ann_mail', 'm1');
    send(r, 'jo_mail', 'm2');
    assert.deepEqual([...r.ticking.values()], [250]);
    r.run(7000, 250);
    r.end('ann');
    assert.equal(r.ticking.size, 1, 'jo is still waiting');
    r.end('jo');
    assert.equal(r.ticking.size, 0);
    send(r, 'ann_mail', 'm3');
    assert.equal(r.ticking.size, 1, 'and it starts again');
});

test('no timer is left after a skip', () => {
    const r = rig();
    r.shared.ann = 'ko';
    send(r, 'ann_mail', 'm1');
    r.run(7000, 250);
    assert.deepEqual([r.readers.waiting.size, r.ticking.size], [0, 0]);
});

test('a queued second mail keeps the timer until it too is done', () => {
    const r = rig();
    send(r, 'ann_mail', 'm1');
    r.readers.onMailClosed();
    r.run(3000, 250);
    send(r, 'ann_mail', 'm2');
    r.readers.onMailClosed();
    r.end('ann');
    assert.deepEqual([r.readers.waiting.size, r.ticking.size], [1, 1]);
    r.run(3000, 250);
    r.end('ann');
    assert.deepEqual([r.readers.waiting.size, r.ticking.size], [0, 0]);
});

for (const [name, set] of [['busy', r => { r.shared.ann = 'busy'; }], ['refusing the moment', r => { r.answer.value = { refused: 'in_moment' }; }]]) {
    test(`somebody ${name} is looked at about once a second`, () => {
        const r = rig();
        set(r);
        let looks = 0;
        const stateOf = r.phoneMoment.stateOf;
        r.phoneMoment.stateOf = id => { looks++; return stateOf(id); };
        send(r, 'slow_mail', 'm1');
        r.run(6000 - 250, 250);
        assert.equal(looks, 0, 'not looked at before the buzz is due');
        r.run(10250, 250);
        // busy: one look a second; refused: a look at the buzz and one at the read, each 2 s round
        assert.ok(looks >= 9 && looks <= 12, `${looks} looks in 10 s`);
    });
}

test('a pause is noticed between looks at a busy person', () => {
    const r = rig();
    send(r, 'slow_mail', 'm1');
    r.run(6000, 250);               // buzzed
    r.menu.open = true;
    r.run(250, 250);
    assert.equal(r.readers.waiting.get('ann').buzzed, null);
});

test('installing twice leaves one timer', () => {
    const real = [globalThis.setInterval, globalThis.clearInterval];
    const live = new Set();
    let made = 0;
    globalThis.setInterval = () => { live.add(++made); return made; };
    globalThis.clearInterval = id => live.delete(id);
    try {
        const deps = { scheduler: { replyDelayMs: () => 20000 }, phoneMoment: { stateOf: () => ({ state: 'free' }) } };
        const first = installMailReaders(deps);
        assert.equal(live.size, 0, 'none until something is sent');
        first.onSent({ target: target('ann_mail'), msgId: 'm1' });
        const second = installMailReaders(deps);
        assert.equal(live.size, 0);
        second.onSent({ target: target('ann_mail'), msgId: 'm2' });
        assert.equal(live.size, 1);
        assert.equal(window.mailReaders, second);
        second.stopTimer();
    } finally {
        [globalThis.setInterval, globalThis.clearInterval] = real;
        delete window.mailReaders;
    }
});

// ── hastenReplies ─────────────────────────────────────────────────────────
test('hastenReplies moves only queued text and ink jobs with that id, and never later', () => {
    const r = rig();
    const s = r.scheduler;
    r.job('m1');
    s.addJob({ jobId: 'ink1', kind: 'ink', msgId: 'm1' }, 30000);
    s.addJob({ jobId: 'seed1', kind: 'seed', msgId: 'm1', messageId: 'x' }, 30000);
    r.job('m2');
    assert.equal(s.hastenReplies('m1', T + 5000), 2);
    assert.deepEqual(s.exportJobs().map(j => j.remainingMs), [5000, 5000, 30000, 20000]);
    assert.equal(s.hastenReplies('m1', T + 9000), 0, 'never moved later');
    assert.equal(s.hastenReplies('nothing', T), 0);
    assert.equal(s.hastenReplies(undefined, T), 0);
    assert.equal(s.state.jobs.length, 4);
});

test('hastenReplies leaves a chaser on its own delay', () => {
    const r = rig();
    r.scheduler.addJob({ jobId: 'chase1', kind: 'ink', msgId: 'm1', chaser: true }, 30000);
    assert.equal(r.scheduler.hastenReplies('m1', T), 0);
    assert.equal(r.due('m1'), 30000);
});

test('hastenReplies adds no job for an unopened send', () => {
    const r = rig();
    assert.equal(r.scheduler.hastenReplies('m1', T), 0);
    assert.equal(r.scheduler.state.jobs.length, 0);
});

test('hastenReplies on a silent job completes it sooner with no message', () => {
    const r = rig();
    r.scheduler.scheduleTextJob({ targetId: 'ann_mail', accountId: 'a', msgId: 'm1', text: '', landed: false });
    r.scheduler.hastenReplies('m1', T);
    assert.equal(r.scheduler.tick(), 1);
    assert.equal(r.scheduler.state.mailboxes.a, undefined);
});

test('hastenReplies leaves a scenario stop holding the reply', () => {
    const r = rig();
    r.job('m1');
    window.scenarioTimersStoppedSince = () => Date.now() - 1; // jobs are stamped with the real clock
    r.scheduler._armedAt.set(r.scheduler.state.jobs[0].jobId, Date.now() - 1000);
    try {
        r.clock.t = T + 2000;
        assert.equal(r.scheduler.hastenReplies('m1', r.clock.t), 1);
        assert.equal(r.scheduler.tick(), 0);
    } finally { delete window.scenarioTimersStoppedSince; }
});

// ── lookupPerson ──────────────────────────────────────────────────────────
function world(over = {}) {
    const sprite = { active: true, visible: true, body: { enable: true, center: { x: 100, y: 100 } } };
    const desk = { id: 'pc', roomId: 'r', x: 130, y: 90, desk: true };
    const s = { lockedOut: new Set() };
    return {
        sprite, desk, s,
        w: {
            npcManager: { getNPC: () => ({ needsHome: 'pc', _sprite: sprite }) },
            npcNeedsSystem: { states: new Map([['ann', s]]), world: { getObject: () => desk, inChatWith: () => false } },
            ...over
        }
    };
}
const states = [
    ['free at their desk', () => {}, 'free', true],
    ['more than two tiles off', x => { x.desk.x = 200; }, 'free', false],
    ['a wall between', x => { x.w.npcSightOcclusion = { isClearBetween: () => false }; }, 'free', false],
    ['locked out', x => { x.s.lockedOut.add('pc'); }, 'free', false],
    ['computer off', x => { x.w.npcNeedsSystem._isOff = () => true; }, 'free', false],
    ['not a computer', x => { x.desk.desk = false; }, 'free', false],
    ['in a doorway', x => { x.w.rooms = { r: { doorSprites: [{ x: 100, y: 100 }] } }; }, 'busy', true],
    ['chasing', x => { x.w.npcBehaviorManager = { getBehavior: () => ({ sprite: x.sprite, currentState: 'chase' }) }; }, 'busy', true],
    ['in a chat', x => { x.w.npcNeedsSystem.world.inChatWith = () => true; }, 'chat', true],
    ['no sprite', x => { x.w.npcManager.getNPC = () => ({}); }, 'free', false],
    ['mission stopped', x => { x.w.scenarioTimersStoppedSince = () => 5; }, 'gone', true]
];
for (const [name, set, state, nearDesk] of states) {
    test(`lookupPerson: ${name}`, () => {
        const x = world();
        set(x);
        const got = lookupPerson('ann', x.w);
        assert.equal(got.state, state);
        assert.equal(got.nearDesk, nearDesk);
    });
}

// ── ordinary contacts ─────────────────────────────────────────────────────
test('onSentToContact: own link, then the delay given, the contact delay, else 20 s', () => {
    for (const [contact, delayMs, want] of [
        [{ inRoom: 'ann', replyDelaySeconds: 40 }, 15000, 15000],
        [{ inRoom: 'ann', replyDelaySeconds: 40 }, undefined, 40000],
        [{ inRoom: 'ann', replyDelaySeconds: -1 }, undefined, 20000],
        [{ inRoom: 'ann' }, undefined, 20000]
    ]) {
        const r = rig();
        r.readers.onSentToContact({ contact, msgId: 'm1', delayMs, landed: true });
        assert.deepEqual(r.readers.waiting.get('ann'), { msgIds: ['m1'], sentAt: T, D: T + want, closedAt: null, phoneOnly: false, buzzed: null, reading: null });
    }
});

test('onSentToContact: no link, no read; an npc alone is not a link', () => {
    const r = rig();
    for (const contact of [null, { npc: 'ann' }, { targetId: 'nobody' }]) r.readers.onSentToContact({ contact, msgId: 'm1' });
    r.readers.onSentToContact();
    assert.equal(r.readers.waiting.size, 0);
});

test("onSentToContact shares the target's joining and queueing", () => {
    const r = rig();
    send(r, 'ann_mail', 'm1');
    r.readers.onSentToContact({ contact: { targetId: 'ann_mail' }, msgId: 'm2' });
    assert.deepEqual(r.readers.waiting.get('ann').msgIds, ['m1', 'm2']);
    r.run(7000);
    r.readers.onSentToContact({ contact: { inRoom: 'ann' }, msgId: 'm3' });
    assert.deepEqual(r.readers.waiting.get('ann').next.msgIds, ['m3']);
});
