// mail-readers.js against the real shared phone moment (systems/npc-phone-moment.js), with a
// stub world: the event name, the 'done' reason and the states that keep a person untouched.
//
// Run with: node test/js/mail-readers-moment.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { gameState: { globalVariables: {} } };
const { MailReaders } = await import('../../public/break_escape/js/systems/mail-readers.js');
const { MailScheduler } = await import('../../public/break_escape/js/systems/mail-scheduler.js');
const { NpcPhoneMoment } = await import('../../public/break_escape/js/systems/npc-phone-moment.js');

const T = 1_000_000;
const social = { phishTargets: [{ id: 'ana_mail', inRoom: 'ana' }] };

function rig() {
    const clock = { t: T };
    const f = { ko: false };
    const behavior = { sprite: { x: 10, y: 10, active: true, visible: true, scene: {}, body: { enable: true } }, roomId: 'office', _walk: null };
    const holds = [], sounds = [], ended = [], listeners = new Map();
    const dispatcher = {
        on: (e, fn) => listeners.set(e, [...(listeners.get(e) || []), fn]),
        off: (e, fn) => listeners.set(e, (listeners.get(e) || []).filter(x => x !== fn)),
        emit: (e, d) => {
            if (e.startsWith('npc_phone_moment_ended:')) ended.push(d.reason);
            (listeners.get(e) || []).slice().forEach(fn => fn(d));
        }
    };
    Object.assign(window, {
        npcHostileSystem: { isNPCKO: () => f.ko, isNPCHostile: () => false },
        npcManager: { getNPC: () => ({}), isHiddenByMapping: () => false },
        npcBehaviorManager: { getBehavior: id => (id === 'ana' ? behavior : null) },
        npcNeedsSystem: { states: new Map(), world: { inChatWith: () => false }, phoneHold: (id, on) => holds.push(on) },
        npcOfficeVisuals: { scene: {}, playAt: name => sounds.push(name) },
        eventDispatcher: dispatcher, MinigameFramework: null, currentPlayerRoom: 'office'
    });
    const moment = new NpcPhoneMoment(null);
    window.npcPhoneMoment = moment;
    const scheduler = new MailScheduler({ now: () => clock.t, writeGlobal: () => {} });
    scheduler.init({ scenario: { social: { ...social, mailClient: {} } } });
    const readers = new MailReaders({ scheduler, now: () => clock.t });
    scheduler.scheduleTextJob({ targetId: 'ana_mail', accountId: 'a', msgId: 'm1', text: 'Hi', landed: false });
    readers.onSent({ target: social.phishTargets[0], msgId: 'm1' });
    readers.onMailClosed();
    // Frames run the moment's timers; the readers check once a second
    const run = ms => { for (let i = 0; i < ms; i += 1000) { clock.t += 1000; moment.update(1000); readers.check(); } };
    const due = () => scheduler.exportJobs().find(j => j.msgId === 'm1')?.remainingMs;
    return { f, behavior, holds, sounds, ended, moment, readers, run, due };
}

test("a full read ends with 'done' and brings the reply forward", () => {
    const r = rig();
    r.run(2000);
    assert.equal(r.moment.isActive('ana'), true);
    r.run(4000);
    assert.equal(r.due(), 14000, 'nothing moves while they read');
    r.run(1000);
    assert.deepEqual(r.ended, ['done']);
    assert.equal(r.due(), 0);
    assert.deepEqual(r.holds, [true, false]);
    assert.equal(r.readers.waiting.size, 0);
});

test('a read cut short moves nothing', () => {
    const r = rig();
    r.run(4000);
    r.f.ko = true;
    r.run(1000);
    assert.deepEqual(r.ended, ['ko']);
    assert.equal(r.due(), 15000);
    assert.equal(r.readers.waiting.size, 0);
});

for (const [name, set] of [
    ['knocked out', r => { r.f.ko = true; }],
    ['in a scripted walk', r => { r.behavior._walk = { dir: 'in' }; }]
]) {
    test(`someone ${name} is not touched`, () => {
        const r = rig();
        set(r);
        r.run(8000);
        assert.deepEqual([r.holds, r.sounds, r.ended, r.moment.bubbles()], [[], [], [], []]);
        assert.equal(r.due(), 12000);
    });
}

test('an ordinary contact is read by the real phone moment too', () => {
    const r = rig();
    r.readers.waiting.clear();
    r.readers.onSentToContact({ contact: { inRoom: 'ana' }, msgId: 'm1', delayMs: 20000 });
    r.readers.onMailClosed();
    r.run(7000);
    assert.deepEqual(r.ended, ['done']);
    assert.equal(r.due(), 0);
});
