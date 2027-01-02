// systems/suspect-calls.js: who can see the player and who picks up. window.npcPhoneMoment is a
// stand-in with the contract's shape (stateOf, start, buzz, end).
// Run with: node test/js/suspect-calls.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.Phaser = {
    Math: {
        Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) },
        Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) },
        RadToDeg: (r) => r * 180 / Math.PI
    }
};
globalThis.window = {};

const { installSuspectCalls, seenBy, CALL_SIGHT_RANGE } = await import('../../public/break_escape/js/systems/suspect-calls.js');

const AHEAD = { x: 200, y: 100 };   // 100 px in front of Nadia, who faces east
const BEHIND = { x: 20, y: 100 };
const FAR = { x: 100 + CALL_SIGHT_RANGE + 1, y: 100 };

let calls;
let world;

// A fresh world: Nadia in a loaded room facing east, the player behind her
function setup({ state = 'free', why = null, moment = true, start } = {}) {
    calls = [];
    const nadia = { id: 'nadia', npcType: 'person', facingDirection: 0, _sprite: { x: 100, y: 100, visible: true, getCenter: () => ({ x: 100, y: 100 }) } };
    const npcs = {
        nadia,
        nadia_phone: { id: 'nadia_phone', npcType: 'phone', inRoom: 'nadia' },
        colin_phone: { id: 'colin_phone', npcType: 'phone' }
    };
    world = { nadia, npcs, state, why };
    let n = 0;
    globalThis.window = {
        npcManager: { getNPC: (id) => npcs[id] || null },
        player: { ...BEHIND },
        stopPlayerWalk: () => calls.push(['stopWalk']),
        npcPhoneMoment: moment ? {
            stateOf: () => ({ state: world.state, why: world.why }),
            start: (id, opts) => { calls.push(['start', id, opts]); return start ?? { n: ++n }; },
            buzz: (id, opts) => calls.push(['buzz', id, opts.sound]),
            end: (handle, reason) => calls.push(['end', handle.n, reason])
        } : undefined
    };
    return installSuspectCalls();
}
const named = (kind) => calls.filter((c) => c[0] === kind);

test('installs window.suspectCalls with the contract functions', () => {
    const api = setup();
    assert.equal(window.suspectCalls, api);
    assert.deepEqual(Object.keys(api).sort(), ['answersNow', 'check', 'linked', 'onConnected', 'onMessage', 'onRinging', 'release', 'takeLost']);
});

test('linked: the room NPC for an inRoom phone contact, else null', () => {
    const api = setup();
    assert.equal(api.linked('nadia_phone'), 'nadia');
    for (const id of ['colin_phone', 'nadia', 'nobody', undefined]) assert.equal(api.linked(id), null);
});

test('a contact without inRoom is ok and nothing is touched', () => {
    const api = setup({ state: 'ko' });
    for (const fn of ['check', 'answersNow']) assert.deepEqual(api[fn]('colin_phone'), { result: 'ok', personId: null, why: null });
    api.onRinging('colin_phone');
    api.onConnected('colin_phone');
    api.release('colin_phone');
    assert.deepEqual(calls, []);
});

// state -> [result out of sight, result with the player in front]
const TABLE = {
    free: ['ok', 'seen'],
    busy: ['busy', 'seen'],
    hostile: ['busy', 'seen'],
    ko: ['noAnswer', 'noAnswer'],
    gone: ['noAnswer', 'noAnswer'],
    offscreen: ['ok', 'ok']
};
for (const [state, [unseen, inFront]] of Object.entries(TABLE)) {
    test(`state table: ${state}`, () => {
        for (const [pos, expected] of [[BEHIND, unseen], [AHEAD, inFront]]) {
            const api = setup({ state, why: state === 'free' ? null : `${state}-why` });
            window.player = { ...pos };
            for (const fn of ['check', 'answersNow']) {
                const answer = api[fn]('nadia_phone');
                assert.equal(answer.result, expected, `${fn} ${state} at ${pos.x}`);
                assert.equal(answer.personId, 'nadia');
                const why = expected === 'seen' ? 'seen' : state === 'free' ? null : `${state}-why`;
                assert.equal(answer.why, why);
            }
        }
    });
}

test('sight: cone, range, walls, los.enabled false still judged', () => {
    setup();
    const person = world.nadia;
    assert.equal(seenBy(person, AHEAD), true);
    assert.equal(seenBy(person, BEHIND), false);
    assert.equal(seenBy(person, FAR), false);
    person.los = { range: CALL_SIGHT_RANGE + 50 };
    assert.equal(seenBy(person, FAR), true, 'the NPC own range');
    person.los = { enabled: false };
    assert.equal(seenBy(person, BEHIND), false);
    assert.equal(seenBy(person, AHEAD), true);
    window.npcSightOcclusion = { isSightClear: () => false };
    assert.equal(seenBy(person, AHEAD), false, 'a wall or closed door between');
});

test('sight: KO, hidden, dormant, offstage and unloaded people see nothing', () => {
    const cases = {
        ko: () => { window.npcHostileSystem = { isNPCKO: () => true }; },
        hidden: () => { world.nadia._sprite.visible = false; },
        dormant: () => { window.roomDormancy = { isNpcDormant: () => true }; },
        offstage: () => { window.npcOwnRooms = { isOffstage: () => true }; },
        unloaded: () => { delete world.nadia._sprite; }
    };
    for (const [name, apply] of Object.entries(cases)) {
        setup();
        apply();
        assert.equal(seenBy(world.nadia, AHEAD), false, name);
    }
});

test('answersNow judges the player place as it is then, and drops the hold when refused', () => {
    const api = setup();
    assert.equal(api.check('nadia_phone').result, 'ok');
    api.onRinging('nadia_phone');
    window.player = { ...AHEAD };
    assert.equal(api.answersNow('nadia_phone').result, 'seen');
    assert.deepEqual(named('end'), [['end', 1, 'seen']]);

    setup();
    window.player = { ...AHEAD };
    assert.equal(window.suspectCalls.check('nadia_phone').result, 'seen');
    window.player = { ...BEHIND };
    assert.equal(window.suspectCalls.answersNow('nadia_phone').result, 'ok');
});

test('our own moment does not read as busy; ko during the ring still fails', () => {
    const api = setup();
    api.onRinging('nadia_phone');
    world.state = 'busy';
    world.why = 'moment';
    assert.equal(api.answersNow('nadia_phone').result, 'ok');
    world.state = 'ko';
    assert.equal(api.answersNow('nadia_phone').result, 'noAnswer');
    assert.equal(named('end').length, 1);
    // another cause of busy during the ring still counts
    api.onRinging('nadia_phone');
    world.state = 'free';
    api.onRinging('nadia_phone');
    Object.assign(world, { state: 'busy', why: 'scripted_hold' });
    assert.equal(api.answersNow('nadia_phone').result, 'busy');
    // released, so a later busy is somebody else's
    Object.assign(world, { state: 'busy', why: 'moment' });
    assert.equal(api.answersNow('nadia_phone').result, 'busy');
});

test('onRinging: a held call for a free person, a buzz for ko and busy, nothing otherwise', () => {
    setup().onRinging('nadia_phone');
    assert.deepEqual(calls, [['start', 'nadia', { kind: 'call', ms: null, sound: 'phone_ringtone', owner: 'call:nadia_phone', ringing: true }]]);
    for (const [state, expected] of [
        ['ko', [['buzz', 'nadia', 'phone_ringtone']]],
        ['busy', [['buzz', 'nadia', 'muffled_buzz']]],
        ['hostile', []], ['gone', []], ['offscreen', []]
    ]) {
        setup({ state }).onRinging('nadia_phone');
        assert.deepEqual(calls, expected, state);
    }
});

test('onRinging and onConnected start one moment between them', () => {
    const api = setup();
    api.onRinging('nadia_phone');
    api.onRinging('nadia_phone');
    api.onConnected('nadia_phone');
    assert.equal(named('start').length, 1);
});

test('onConnected holds someone whose room loaded during the ring, without a ring sound', () => {
    const api = setup({ state: 'offscreen' });
    api.onRinging('nadia_phone');
    world.state = 'free';
    api.onConnected('nadia_phone');
    assert.equal(named('start')[0][2].sound, null);
});

test('release is safe twice after every route, and check clears a stale hold', () => {
    for (const route of [
        (api) => api.onRinging('nadia_phone'),
        (api) => { api.onRinging('nadia_phone'); api.onConnected('nadia_phone'); },
        (api) => api.onConnected('nadia_phone')
    ]) {
        const api = setup();
        route(api);
        api.release('nadia_phone', 'closed');
        api.release('nadia_phone', 'closed');
        assert.deepEqual(named('end'), [['end', 1, 'closed']]);
    }
    for (const refused of [{ refused: 'busy' }, { offscreen: true }]) {
        const api = setup({ start: refused });
        api.onRinging('nadia_phone');
        api.release('nadia_phone');
        assert.equal(named('end').length, 0);
    }
    const api = setup();
    api.onRinging('nadia_phone');
    api.check('nadia_phone');
    assert.deepEqual(named('end'), [['end', 1, 'newCall']]);
    assert.equal(named('stopWalk').length, 1);
});

test('without npcPhoneMoment: sight and KO, hidden, hostile still judged; the drive calls do nothing', () => {
    const api = setup({ moment: false });
    assert.equal(api.check('nadia_phone').result, 'ok');
    api.onRinging('nadia_phone');
    api.onConnected('nadia_phone');
    api.release('nadia_phone');
    window.player = { ...AHEAD };
    assert.equal(api.check('nadia_phone').result, 'seen');
    window.npcHostileSystem = { isNPCKO: () => false, isNPCHostile: () => true };
    window.player = { ...BEHIND };
    assert.equal(api.check('nadia_phone').result, 'busy');
    window.npcHostileSystem = { isNPCKO: () => true };
    assert.equal(api.check('nadia_phone').result, 'noAnswer');
    delete window.npcHostileSystem;
    world.nadia._sprite.visible = false;
    assert.equal(api.check('nadia_phone').result, 'noAnswer');
    delete world.nadia._sprite;
    assert.equal(api.check('nadia_phone').result, 'ok');
});

test('who the person is changes nothing', () => {
    const run = (decorate) => {
        const out = [];
        for (const pos of [BEHIND, AHEAD]) {
            for (const state of Object.keys(TABLE)) {
                const api = setup({ state });
                decorate();
                window.player = { ...pos };
                out.push(api.check('nadia_phone').result, api.answersNow('nadia_phone').result);
                api.onRinging('nadia_phone');
                out.push(JSON.stringify(calls));
            }
        }
        return out;
    };
    const plain = run(() => {});
    const loaded = run(() => {
        Object.assign(world.nadia, { role: 'insider', guilty: true, influence: -100, failedCalls: 9 });
        Object.assign(world.npcs.nadia_phone, { guilty: true, suspicion: 100 });
        window.gameState = { globalVariables: { culprit: 'nadia', nadia_guilty: true, call_failed_nadia: 5, player_role: 'con_artist' } };
    });
    assert.deepEqual(loaded, plain);
});

test('onConnected on a held person tells the moment they answered, and starts no second hold', () => {
    const api = setup();
    window.npcPhoneMoment.answered = (handle) => calls.push(['answered', handle.n]);
    api.onRinging('nadia_phone');
    api.onConnected('nadia_phone');
    assert.deepEqual(named('answered'), [['answered', 1]]);
    assert.equal(named('start').length, 1);
});

test('our moment ends by itself and someone else\'s read starts: check says busy', () => {
    const api = setup();
    let live = true;
    window.npcPhoneMoment.owns = () => live;
    api.onRinging('nadia_phone');
    world.state = 'busy';
    world.why = 'moment';
    assert.equal(api.answersNow('nadia_phone').result, 'ok', 'our own ringing');
    live = false;   // ended by itself; the read holding them now is another owner's
    assert.equal(api.check('nadia_phone').result, 'busy');
    assert.equal(api.answersNow('nadia_phone').result, 'busy');
});
