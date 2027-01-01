// Calls to someone in the building, review fixes: suspect-calls.js with the real NpcPhoneMoment
// behind it, and the CSS for the "can see you" notice.
// Run with: node test/js/phone-suspect-review.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

globalThis.Phaser = {
    Scale: {},
    Math: {
        Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) },
        Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) },
        RadToDeg: (r) => r * 180 / Math.PI
    }
};
globalThis.window = {};
const { NpcPhoneMoment, HANG_UP_LINGER_MS } = await import('../../public/break_escape/js/systems/npc-phone-moment.js');
const { installSuspectCalls } = await import('../../public/break_escape/js/systems/suspect-calls.js');

// Ana in a loaded room facing east, the player behind her
function world() {
    const f = { ko: false, hostile: false, hidden: false, partner: null };
    const sprite = { x: 100, y: 100, active: true, visible: true, scene: {}, body: { enable: true }, getCenter: () => ({ x: 100, y: 100 }) };
    const npcs = {
        ana: { id: 'ana', npcType: 'person', facingDirection: 0, _sprite: sprite },
        ana_phone: { id: 'ana_phone', npcType: 'phone', inRoom: 'ana' }
    };
    const listeners = new Map();
    const holds = [], ended = [], buzzed = [];
    let closed = 0;
    globalThis.window = {
        npcManager: { getNPC: (id) => npcs[id] || null, isHiddenByMapping: () => f.hidden },
        player: { x: 20, y: 100 },
        npcHostileSystem: { isNPCKO: () => f.ko, isNPCHostile: () => f.hostile },
        npcBehaviorManager: { getBehavior: (id) => (id === 'ana' ? { sprite, roomId: 'office', _walk: null } : null) },
        npcNeedsSystem: { states: new Map(), world: { inChatWith: () => false }, _chatPartner: () => f.partner, phoneHold: (id, on) => holds.push(on) },
        eventDispatcher: {
            on: (n, fn) => listeners.set(n, [...(listeners.get(n) || []), fn]),
            off: (n, fn) => listeners.set(n, (listeners.get(n) || []).filter((x) => x !== fn)),
            emit: (n, d) => { if (n.startsWith('npc_phone_moment_ended')) ended.push(d.reason); for (const fn of listeners.get(n) || []) fn(d); }
        },
        MinigameFramework: { currentMinigame: { endLostCall: () => { closed++; } } }
    };
    const pm = new NpcPhoneMoment(null);
    window.npcPhoneMoment = pm;
    const buzz = pm.buzz.bind(pm);
    pm.buzz = (id, o) => { buzzed.push(o.sound); return buzz(id, o); };
    const calls = installSuspectCalls();
    const watching = () => (listeners.get('npc_phone_moment_ended:ana') || []).length;
    return { f, pm, calls, holds, ended, buzzed, watching, closed: () => closed };
}

const connect = (w) => {
    w.calls.check('ana_phone');
    w.calls.onRinging('ana_phone');
    assert.equal(w.calls.answersNow('ana_phone').result, 'ok');
    w.calls.onConnected('ana_phone');
};

test('talking with a colleague is busy: muffled buzz, no hold', () => {
    const w = world();
    w.f.partner = 'bo';
    assert.deepEqual(w.calls.check('ana_phone'), { result: 'busy', personId: 'ana', why: 'talking' });
    w.calls.onRinging('ana_phone');
    assert.deepEqual(w.buzzed, ['muffled_buzz']);
    assert.equal(w.calls.answersNow('ana_phone').result, 'busy');
    assert.deepEqual(w.holds, []);
});

test('a call that will not be answered only buzzes; one that will is held', () => {
    const w = world();
    w.calls.onRinging('ana_phone', { willAnswer: false });
    assert.deepEqual(w.buzzed, ['muffled_buzz']);
    assert.deepEqual(w.holds, []);
    w.calls.onRinging('ana_phone', { willAnswer: true });
    assert.deepEqual(w.holds, [true]);
});

test('the moment cut short during an open call ends the call, once, and the listener goes', () => {
    const cuts = { ko: (w) => { w.f.ko = true; }, gone: (w) => { w.f.hidden = true; }, hostile: (w) => { w.f.hostile = true; } };
    for (const [reason, cut] of Object.entries(cuts)) {
        const w = world();
        connect(w);
        assert.equal(w.watching(), 1);
        cut(w);
        w.pm.update(16);
        w.pm.update(16);
        assert.deepEqual(w.ended, [reason]);
        assert.equal(w.closed(), 1, reason);
        assert.equal(w.watching(), 0, reason);
        assert.equal(w.calls.takeLost('ana_phone'), true, reason);
        assert.equal(w.calls.takeLost('ana_phone'), false, reason);
        w.calls.release('ana_phone', 'callEnded');
        assert.deepEqual(w.holds, [true, true, false], `${reason}: ringing, picked up, released once`);
    }
});

test('scripted and unloaded cut the call too', () => {
    for (const reason of ['scripted', 'unloaded']) {
        const w = world();
        connect(w);
        w.pm.endAll(reason);
        assert.equal(w.closed(), 1, reason);
        assert.equal(w.calls.takeLost('ana_phone'), true, reason);
    }
});

test('ordinary endings do not end the call from this side', () => {
    const w = world();
    connect(w);
    w.calls.release('ana_phone', 'callEnded');
    w.pm.update(HANG_UP_LINGER_MS);
    assert.equal(w.watching(), 0);
    assert.equal(w.closed(), 0);
    assert.equal(w.calls.takeLost('ana_phone'), false);
    for (const reason of ['cap', 'chat', 'scene']) {
        const other = world();
        connect(other);
        other.pm.endAll(reason);
        assert.equal(other.closed(), 0, reason);
    }
});

test('ring, connect, end, ring again inside the hang-up tail: answered', () => {
    const w = world();
    connect(w);
    w.calls.release('ana_phone', 'callEnded');
    w.pm.update(HANG_UP_LINGER_MS / 2);
    assert.equal(w.pm.holds('ana'), true, 'still in the tail');
    connect(w);
    assert.equal(w.pm.isActive('ana'), true);
    assert.equal(w.closed(), 0, 'the old hold letting go is no cut');
    w.pm.update(HANG_UP_LINGER_MS * 2);
    assert.equal(w.pm.isActive('ana'), true, 'the old tail does not release the new call');
});

test('the "can see you" notice shows on a short screen without needing call choices', () => {
    const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css/phone-chat-minigame.css'), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '');
    const shown = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, sel, body]) => sel.includes('.phone-seen-notice') && /display:\s*block/.test(body))
        .flatMap(([, sel]) => sel.split(',').map((s) => s.trim()));
    assert.ok(shown.some((s) => s.includes('.phone-call-mode') && !s.includes('.call-has-choices')), shown.join(' | '));
});
