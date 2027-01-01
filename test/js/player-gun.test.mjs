// The grey-box revolver (systems/player-gun.js): clear line, tap priority, one shot in flight, F, empty.
// The clear line runs against the real npc-sight-occlusion grid, so "a tall shelf blocks, a table does not" is the
// game's rule and not a stub's. Run with: node test/js/player-gun.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'player-gun-'));
mkdirSync(join(dir, 'systems'));
mkdirSync(join(dir, 'utils'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
for (const f of ['systems/player-gun.js', 'systems/fight-witness.js', 'systems/path-avoid.js', 'systems/npc-sight-occlusion.js', 'utils/phaser-alive.js']) {
    writeFileSync(join(dir, f), readFileSync(join(root, f), 'utf8'));
}
// The punch path, cut to what the gun uses of it
writeFileSync(join(dir, 'systems/player-combat.js'), `
export function landPunch(combat, npcId, damage, wasHostile, sprite, kind, info) {
    window.log.push(['punch', npcId, damage, info?.exact === true]);
    window.npcHostileSystem.setNPCHostile(npcId, true);
    window.npcHostileSystem.damageNPC(npcId, damage);
}`);

globalThis.window = { log: [] };
const gun = await import(join(dir, 'systems/player-gun.js'));
const { SightOcclusion } = await import(join(dir, 'systems/npc-sight-occlusion.js'));
const { decideTap, clearShot, fireKeyTarget, ShotGate, installPlayerGun, MSG, ROUNDS, isAuthoredFighter, tapBelowFeet } = gun;

// ---- clear line -----------------------------------------------------------

// A 10x6-tile room: wall ring, plus any extra wall tiles
function makeRoom({ walls = [], objects = {} } = {}) {
    const data = [];
    for (let y = 0; y < 6; y++) {
        data.push([]);
        for (let x = 0; x < 10; x++) {
            const wall = y < 2 || y === 5 || x === 0 || x === 9 || walls.some(([a, b]) => a === x && b === y);
            data[y].push({ index: wall ? 1 : -1 });
        }
    }
    return { position: { x: 0, y: 0 }, map: { width: 10, height: 6, tileWidth: 32, tileHeight: 32 },
        wallsLayers: [{ layer: { data } }], objects, doorSprites: [], collisionBodies: [] };
}
const prop = (key, x, y, w, h) => ({ texture: { key }, x, y, width: w, height: h, displayWidth: w, displayHeight: h,
    originX: 0, originY: 0, active: true });
const FROM = { x: 56, y: 120 };
const TO = { x: 264, y: 120 };
const body = (x, y, npcId) => ({ left: x - 10, right: x + 10, top: y - 6, bottom: y + 6, npcId });

function shot(room, { rects = [], passesThrough, targetId = 'mark', targetRect = body(TO.x, TO.y, targetId),
    targetRoom = 'hall' } = {}) {
    window.rooms = { hall: room };
    return clearShot({ from: FROM, to: TO, playerRoom: 'hall', targetRoom, targetRect, targetId },
        { sight: new SightOcclusion(), bodyRects: () => rects, passesThrough });
}

test('clear line: an open floor is clear, another room is not', () => {
    assert.equal(shot(makeRoom()), true);
    assert.equal(shot(makeRoom(), { targetRoom: 'archive' }), false);
});

test('clear line: a wall and a tall shelf block; a table does not', () => {
    assert.equal(shot(makeRoom({ walls: [[5, 3]] })), false, 'wall');
    assert.equal(shot(makeRoom({ objects: { a: prop('bookshelf1', 144, 64, 32, 64) } })), false, 'tall shelf');
    assert.equal(shot(makeRoom({ objects: { a: prop('table1', 144, 64, 32, 64) } })), true, 'table');
});

test('clear line: another standing person blocks', () => {
    assert.equal(shot(makeRoom(), { rects: [body(160, 120, 'bystander')] }), false);
});

test('clear line: a nonCombatant, a downed body and the target\'s own body do not block', () => {
    assert.equal(shot(makeRoom(), { rects: [body(160, 120, 'medic')], passesThrough: (id) => id === 'medic' }), true);
    assert.equal(shot(makeRoom(), { rects: [body(TO.x, TO.y, 'mark')] }), true, 'own body by id');
    const seat = body(250, 120, null);
    assert.equal(shot(makeRoom(), { rects: [seat], targetRect: { ...seat }, targetId: null }), true, 'own seated rect');
});

// ---- tap priority ---------------------------------------------------------

const flags = {
    ko: (n) => !!n.ko, hostile: (n) => !!n.hostile, member: (n) => !!n.member, nonCombatant: (n) => !!n.nc,
    sameRoom: (n) => !n.away, staff: (n) => !!n.staff, fighter: (n) => !!n.fighter,
    calmTarget: (n) => !!n.declared, untouchable: (n) => !!n.untouchable,
    eligible: (n) => !n.settled, finale: () => false
};
const tap = (people, extra = {}, is = flags) => decideTap({ drawn: true, people, ...extra }, is);

test('tap priority table', () => {
    const rows = [
        ['townsfolk talk', [{}], 'talk'],
        ['staff talk', [{ staff: true }], 'talk'],
        ['staff with a fight block still talk while calm', [{ staff: true, fighter: true }], 'talk'],
        ['nonCombatant talks', [{ nc: true, member: true }], 'talk'],
        ['a hostile member is shot', [{ hostile: true, member: true }], 'shoot'],
        ['a hostile authored fighter is shot', [{ hostile: true, fighter: true }], 'shoot'],
        ['a hostile the server would refuse: holster and punch', [{ hostile: true }], 'punch'],
        ['calm member is shot', [{ member: true }], 'shoot'],
        ['a settled calm member is talked to', [{ member: true, settled: true }], 'talk'],
        ['a declared calm target is shot', [{ fighter: true, declared: true }], 'shoot'],
        ['a calm fighter nobody declared is talked to', [{ fighter: true }], 'talk'],
        ['a declared calm target the server would refuse is talked to', [{ declared: true }], 'talk'],
        ['an unhurtable hostile is refused before sending', [{ hostile: true, fighter: true, untouchable: true }], 'refuse'],
        ['a downed person alone is not ours', [{ ko: true, member: true }], 'pass'],
        ['a person in another room is not ours', [{ away: true, member: true }], 'pass'],
        ['nobody: floor, door, object', [], 'pass']
    ];
    for (const [name, people, action] of rows) assert.equal(tap(people).action, action, name);
    const behind = { member: true };
    assert.equal(tap([{ ko: true }, behind]).npc, behind, 'behind a downed body');
    assert.equal(tap([{ away: true }, behind]).npc, behind, 'past a figure spilling in from the next room');
    assert.equal(tap([{ hostile: true }], { spotUnderTap: true }).action, 'pass', 'a search spot wins');
});

test('the finale refuses a calm member before asking anyone; a hostile is still shot', () => {
    const fin = { ...flags, finale: () => true };
    assert.deepEqual(tap([{ member: true }], {}, fin).action, 'refuse');
    assert.equal(tap([{ member: true }], {}, fin).reason, 'finale_calm');
    assert.equal(tap([{ member: true, hostile: true }], {}, fin).action, 'shoot');
});

test('floor under a person\'s feet walks; a door or object there keeps the tap', () => {
    assert.equal(tap([], { underFeet: true }).action, 'walk');
    assert.equal(tap([], { underFeet: true, thingUnderTap: true }).action, 'pass');
    assert.equal(tap([{ member: true }], { underFeet: true }).action, 'shoot', 'a figure on her pixels still wins');
    const s = { body: { bottom: 100 } };
    assert.equal(tapBelowFeet(s, 99), true, 'the shoe line');
    assert.equal(tapBelowFeet(s, 104), true, 'just under');
    assert.equal(tapBelowFeet(s, 90), false, 'her legs');
    assert.equal(tapBelowFeet({ ...s, _staticNpc: true }, 104), false, 'a static prop has no feet');
});

test('isAuthoredFighter mirrors the server rule', () => {
    assert.equal(isAuthoredFighter({ behavior: { hostile: { hp: 30 } } }), true);
    assert.equal(isAuthoredFighter({ behavior: { hostile: { bystander: true } } }), false, 'bystander');
    assert.equal(isAuthoredFighter({ behavior: { hostile: true } }), false, 'not a block');
    assert.equal(isAuthoredFighter({ behavior: {} }), false, 'staff');
    assert.equal(isAuthoredFighter({ nonCombatant: true, behavior: { hostile: {} } }), false);
    assert.equal(isAuthoredFighter({ npcType: 'phone', behavior: { hostile: {} } }), false);
    assert.equal(isAuthoredFighter({ accountOnly: true, behavior: { hostile: {} } }), false);
    assert.equal(isAuthoredFighter(null), false);
});

test('not drawn: every tap is untouched', () => {
    for (const people of [[], [{}], [{ hostile: true }], [{ member: true }], [{ nc: true }]]) {
        assert.equal(decideTap({ drawn: false, people }, flags).action, 'pass');
    }
});

// ---- rounds and the shot in flight ----------------------------------------

const netErr = (status) => Object.assign(new Error('net'), status ? { status } : {});
const refusal = (reason, status = 422) => Object.assign(new Error('refused'), { status, body: { ok: false, reason } });
const noWait = () => Promise.resolve();

test('one shot in flight: a second is refused while the first waits; nothing lands before ok', async () => {
    let answer;
    const hits = [];
    const gate = new ShotGate({ request: () => new Promise((resolve) => { answer = resolve; }), rounds: () => 6 });
    const first = gate.fire('a', { onHit: (t) => hits.push(t) });
    assert.equal(await gate.fire('b', { onHit: (t) => hits.push(t) }), 'busy');
    assert.deepEqual(hits, [], 'nothing before ok');
    answer({ ok: true, rounds: 5 });
    assert.equal(await first, 'fired');
    assert.deepEqual(hits, ['a']);
});

test('a network failure resends the same shotId; a 4xx is never resent', async () => {
    const sent = [];
    let fails = 2;
    const gate = new ShotGate({ rounds: () => 6, wait: noWait,
        request: async (body) => { sent.push(body.shotId); if (fails-- > 0) throw netErr(fails ? undefined : 502); return { ok: true, rounds: 5 }; } });
    assert.equal(await gate.fire('a', { body: { target: 'a' } }), 'fired');
    assert.equal(sent.length, 3);
    assert.equal(new Set(sent).size, 1, 'one id for every copy');
    assert.match(sent[0], /^[A-Za-z0-9_-]{1,64}$/);
    sent.length = 0;
    const g2 = new ShotGate({ rounds: () => 6, wait: noWait, request: async (body) => { sent.push(body.shotId); throw refusal('bad_target'); } });
    const why = [];
    assert.equal(await g2.fire('a', { onRefused: (r) => why.push(r), onHit: () => assert.fail('hit') }), 'refused');
    assert.deepEqual([sent.length, why], [1, ['bad_target']]);
});

test('no answer at all: nothing lands, and the next shot at that target reuses the id; another target gets a new one', async () => {
    const sent = [];
    let down = true;
    const gate = new ShotGate({ rounds: () => 6, wait: noWait,
        request: async (body) => { sent.push(body.shotId); if (down) throw netErr(); return { ok: true, rounds: 5 }; } });
    let lost = 0;
    assert.equal(await gate.fire('a', { body: { target: 'a' }, onLost: () => lost++, onHit: () => assert.fail('hit') }), 'lost');
    assert.equal(lost, 1);
    down = false;
    assert.equal(await gate.fire('a', { body: { target: 'a' } }), 'fired');
    assert.equal(new Set(sent).size, 1);
    await gate.fire('b', { body: { target: 'b' } });
    assert.equal(new Set(sent).size, 2);
});

test('empty: no request at 0, and the server saying empty clicks too; 410 drops quietly', async () => {
    let asked = 0;
    let clicks = 0;
    const g0 = new ShotGate({ rounds: () => 0, request: async () => { asked++; return { ok: true }; } });
    assert.equal(await g0.fire('a', { onEmpty: () => clicks++ }), 'empty');
    assert.equal(asked, 0);
    const g1 = new ShotGate({ rounds: () => 1, request: async () => { throw refusal('empty'); } });
    assert.equal(await g1.fire('a', { onEmpty: () => clicks++ }), 'empty');
    assert.equal(clicks, 2);
    const said = [];
    const g2 = new ShotGate({ rounds: () => 3, request: async () => { throw refusal('restarted', 410); } });
    assert.equal(await g2.fire('a', { onRefused: (r) => said.push(r), onLost: () => said.push('lost'), onEmpty: () => said.push('e') }), 'stale');
    assert.deepEqual(said, []);
});

test('roundsLeft reads the saved global, never a count of its own', () => {
    const cfg = { roundsGlobal: 'bs_rounds', rounds: 6 };
    assert.equal(gun.roundsLeft(cfg, { bs_rounds: 2 }), 2);
    assert.equal(gun.roundsLeft(cfg, { bs_rounds: -1 }), 0);
    assert.equal(gun.roundsLeft(cfg, {}), 6, 'not yet seeded: the config count');
});

// ---- the live wiring: F, holster on talk ----------------------------------

const sprite = (npcId, x, y = 120) => ({ npcId, x, y, body: { enable: true, center: { x, y },
    left: x - 10, right: x + 10, top: y - 6, bottom: y + 6 } });

/** The case's shot route, as deduction-runtime.js answers: the count from the saved global, every body logged. */
function fakeRuntime(globals, suspects, angry, { answer = null } = {}) {
    const posts = [];
    return {
        posts,
        shot: async (body) => {
            posts.push(body);
            if (answer) return answer(body);
            globals.bs_rounds -= 1;
            return { ok: true, rounds: globals.bs_rounds, serverGlobals: { bs_rounds: globals.bs_rounds } };
        },
        shotMembers: (ids) => [...new Set(ids)].filter((id) => suspects.includes(id) && !angry.has(id))
    };
}

function live({ hostile = [], sprites, suspects = [], requestShot, answer = null, rounds = ROUNDS, confirm = async () => true, staff = [], names = {}, fighters = hostile, riteFigures = [], finale = false, items = [],
    states = {}, held = [], finaleBoss = [], bossBars = [], shotExtra = {}, tide = [] } = {}) {
    const angry = new Set(hostile), down = new Set(), said = [];
    const globals = { bs_rounds: rounds };
    const rt = fakeRuntime(globals, suspects, angry, { answer });
    rt.inFinale = () => finale;
    Object.assign(window, {
        log: [], said,
        player: { x: FROM.x, y: FROM.y, body: { center: { ...FROM }, setVelocity() {} } },
        currentPlayerRoom: 'hall',
        rooms: { hall: { npcSprites: sprites } },
        npcBehaviorManager: { getBehavior: () => ({ roomId: 'hall' }) },
        npcSightOcclusion: null,
        deductionRuntime: rt,
        stateSync: { runStamp: () => ({ runId: 'run-1' }) },
        gameState: { globalVariables: globals },
        playerCombat: {},
        gameScenario: { social: { deduction: { suspects, accusation: { finaleBoss }, shot: { roundsGlobal: 'bs_rounds', rounds: 6, ...shotExtra } } } },
        gameAlert: (text) => said.push(text),
        soundManager: { play: () => {} },
        inventory: { items },
        deductionStrings: undefined,
        npcManager: { getNPC: (id) => ({ ...(names[id] ? { displayName: names[id] } : {}), ...(riteFigures.includes(id) ? { riteFigure: true } : {}),
            ...(tide.includes(id) ? { tideCreature: true } : {}),
            ...(fighters.includes(id) ? { behavior: { hostile: { hp: 30, ...(bossBars.includes(id) ? { bossBar: true } : {}) } } } : {}) }) },
        socialInfluence: { isSocialCharacter: (id) => staff.includes(id) },
        npcHostileSystem: {
            isNPCKO: (id) => down.has(id),
            isNPCHostile: (id) => angry.has(id),
            isNPCNonCombatant: () => false,
            setNPCHostile: (id) => angry.add(id),
            isNPCWakeHeld: (id) => held.includes(id),
            getState: (id) => states[id] || ({ currentHP: 100 }),
            damageNPC: (id, amount) => {
                const st = states[id];
                if (!st) { down.add(id); return true; }
                if (st.isKO) return false;
                st.currentHP = Math.max(0, st.currentHP - amount);
                if (st.currentHP <= 0) { st.isKO = true; down.add(id); }
                return true;
            }
        }
    });
    return { handle: installPlayerGun({}, { requestShot, confirm }), down, said, rt, globals, angry };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

test('F does nothing holstered, so punching and talking keep it', () => {
    const { handle } = live({ hostile: ['h'], sprites: [sprite('h', 200)] });
    assert.equal(handle.fireKey(), false);
    assert.equal(handle.handleTap(200, 120, { people: [sprite('h', 200)] }), false);
});

test('F drawn: the nearest hostile with a clear line, never a calm member; the count is the server\'s', async () => {
    const sprites = [sprite('far', 260, 60), sprite('near', 180, 180)];
    const { handle, down, rt } = live({ hostile: ['far', 'near'], sprites });
    handle.draw();
    assert.equal(handle.fireKey(), true);
    await settle();
    assert.deepEqual([...down], ['near']);
    assert.equal(handle.rounds(), ROUNDS - 1);
    assert.equal(rt.posts.length, 1);
    const { shotId, ...rest } = rt.posts[0];
    assert.deepEqual(rest, { target: 'near', members: [], runId: 'run-1' });
});

test('F drawn with only calm people: says so and keeps the round', () => {
    const { handle, said, rt } = live({ suspects: ['member'], sprites: [sprite('member', 100)] });
    handle.draw();
    assert.equal(handle.fireKey(), true);
    assert.deepEqual(said, [MSG.noTarget]);
    assert.equal(handle.rounds(), ROUNDS);
    assert.equal(rt.posts.length, 0);
});

test('a tap on staff holsters and lets the tap go on; a minigame holsters', () => {
    const { handle } = live({ sprites: [sprite('staff', 100)] });
    handle.draw();
    assert.equal(handle.handleTap(100, 120, { people: [sprite('staff', 100)] }), false);
    assert.equal(handle.isDrawn(), false);
    handle.draw();
    handle.onMinigameStart();
    assert.equal(handle.isDrawn(), false);
});

test('drawn taps go to the scene\'s own paths: staff talk ahead of what is behind her, floor walks', () => {
    const talked = [], walked = [];
    const paths = { talk: (n) => talked.push(n.npcId), walk: () => walked.push(1) };
    const { handle, rt } = live({ staff: ['clerk'], sprites: [sprite('clerk', 100)] });
    handle.draw();
    assert.equal(handle.handleTap(100, 120, { people: [sprite('clerk', 100)], ...paths }), true);
    assert.deepEqual(talked, ['clerk']);
    assert.equal(handle.isDrawn(), false);
    handle.draw();
    assert.equal(handle.handleTap(100, 130, { people: [], underFeet: true, ...paths }), true);
    assert.deepEqual(walked, [1]);
    assert.equal(handle.isDrawn(), true, 'a walk keeps it drawn');
    assert.equal(rt.posts.length, 0);
});

test('a hostile the server would refuse: holstered, the tap goes on, nothing sent or said', async () => {
    const { handle, rt, said } = live({ hostile: ['drunk'], fighters: [], sprites: [sprite('drunk', 100)] });
    handle.draw();
    assert.equal(handle.handleTap(100, 120, { people: [sprite('drunk', 100)] }), false);
    assert.equal(handle.isDrawn(), false);
    handle.draw();
    assert.equal(handle.fireKey(), true);
    await settle();
    assert.deepEqual(said, [MSG.noTarget]);
    assert.equal(rt.posts.length, 0);
});

test('a robed figure at the rite: shot once hostile, by a tap or F; talked to while calm', async () => {
    for (const fire of ['tap', 'key']) {
        const { handle, rt } = live({ hostile: ['robed'], fighters: [], riteFigures: ['robed'], sprites: [sprite('robed', 100)], finale: true });
        handle.draw();
        if (fire === 'tap') handle.handleTap(100, 120, { people: [sprite('robed', 100)] });
        else handle.fireKey();
        await settle();
        assert.equal(rt.posts.length, 1, fire);
    }
    const { handle, rt } = live({ fighters: [], riteFigures: ['robed'], sprites: [sprite('robed', 100)], finale: true });
    handle.draw();
    assert.equal(handle.handleTap(100, 120, { people: [sprite('robed', 100)] }), false);
    await settle();
    assert.equal(rt.posts.length, 0);
});

test('in the finale a calm member is refused in the browser: no confirm, no request, the round kept', async () => {
    let asked = 0;
    const { handle, rt, said } = live({ suspects: ['member'], sprites: [sprite('member', 100)], finale: true,
        confirm: async () => { asked++; return true; } });
    handle.draw();
    assert.equal(handle.handleTap(100, 120, { people: [sprite('member', 100)] }), true);
    await settle();
    assert.deepEqual(said, [MSG.refused.finale_calm]);
    assert.equal(asked, 0);
    assert.equal(rt.posts.length, 0);
    assert.equal(handle.rounds(), ROUNDS);
});

test('fireKeyTarget skips the blocked and the downed', () => {
    const list = [{ d: 1, hostile: true, ko: true }, { d: 2, hostile: true, wall: true }, { d: 3, hostile: true }];
    const target = fireKeyTarget(list, { hostile: (n) => n.hostile, ko: (n) => !!n.ko, distance: (n) => n.d, clear: (n) => !n.wall });
    assert.equal(target.d, 3);
});

test('a refused shot costs nothing and lands nothing; ok then knocks out, and the rounds follow the saved global', async () => {
    let ok = false;
    const { handle, down, said, globals } = live({ suspects: ['member'], sprites: [sprite('member', 100)], answer: () => {
        if (!ok) throw refusal('busy');
        globals.bs_rounds = 3; // the server's count, whatever the browser thought
        return { ok: true, rounds: 3 };
    } });
    handle.draw();
    assert.equal(handle.handleTap(100, 120, { people: [sprite('member', 100)] }), true);
    await settle();
    assert.equal(down.size, 0);
    assert.deepEqual(said, [MSG.refused.busy]);
    assert.equal(handle.rounds(), ROUNDS);
    ok = true;
    handle.handleTap(100, 120, { people: [sprite('member', 100)] });
    await settle();
    assert.deepEqual([...down], ['member']);
    assert.equal(handle.rounds(), 3);
});

// Gun fault A: a failed topic deal refuses the shot at the server; the case file says the accusation's own refusal
// line (deduction-runtime.js shot()), so the gun adds none of its own and nothing is fired, heard or knocked down.
test('not_dealt: no shot on screen or heard, no line from the gun, the round kept', async () => {
    const sounds = [];
    const { handle, down, said, globals } = live({ suspects: ['member'], sprites: [sprite('member', 100)],
        answer: () => ({ ok: false, reason: 'not_dealt' }) });
    window.soundManager = { play: (k) => sounds.push(k) };
    const shotEvents = [];
    window.eventDispatcher = { emit: (name) => shotEvents.push(name) };
    handle.draw();
    assert.equal(handle.handleTap(100, 120, { people: [sprite('member', 100)] }), true);
    await settle();
    assert.equal(down.size, 0);
    assert.deepEqual(said, []);
    assert.equal(sounds.includes('revolver_shot'), false);
    assert.deepEqual(shotEvents, []);
    assert.equal(globals.bs_rounds, ROUNDS);
    delete window.eventDispatcher;
});

// Gun fault B: an answer that came back with the rite screen up (deduction-runtime.js shot() marks it dropped): the
// round is the server's, but nothing lands behind the screen, so no knock-out reaches what the finale counts.
test('a shot answered behind the rite screen lands nothing and is not heard; the rounds still follow the server', async () => {
    const sounds = [];
    const { handle, down, said, globals } = live({ suspects: ['member'], sprites: [sprite('member', 100)],
        answer: () => { globals.bs_rounds = 5; return { ok: true, rounds: 5, dropped: 'rite' }; } });
    window.soundManager = { play: (k) => sounds.push(k) };
    const shotEvents = [];
    window.eventDispatcher = { emit: (name) => shotEvents.push(name) };
    handle.draw();
    handle.handleTap(100, 120, { people: [sprite('member', 100)] });
    await settle();
    assert.equal(down.size, 0);
    assert.deepEqual(said, []);
    assert.equal(sounds.includes('revolver_shot'), false);
    assert.deepEqual(shotEvents, []);
    assert.equal(handle.rounds(), 5);
    delete window.eventDispatcher;
});

test('empty: a dry click and "Empty.", and no request', async () => {
    const { handle, said, rt } = live({ hostile: ['h'], sprites: [sprite('h', 200)], rounds: 0 });
    handle.draw();
    handle.fireKey();
    await settle();
    assert.deepEqual(said, [MSG.empty]);
    assert.equal(rt.posts.length, 0);
});

// ---- the tray redraw -------------------------------------------------------

test('a tray redraw keeps the DRAWN tag and frame on a rebuilt slot', async () => {
    // inventory.js with its imports stubbed (as wearable-hooks.test.mjs does)
    const stubs = {
        '../core/rooms.js': 'export const rooms = {};',
        './ink/ink-engine.js': 'export default class InkEngine {}',
        '../config.js': "export const CSRF_TOKEN = 'c'; export function getApiBase() { return ''; } export function getCsrfToken() { return 'c'; }",
        '../ui/info-label.js': 'export function setHudLabel() {} export function clearHudLabel() {}'
    };
    let code = readFileSync(join(root, 'systems/inventory.js'), 'utf8');
    Object.entries(stubs).forEach(([from, src], i) => {
        assert.ok(code.includes(`'${from}'`), from);
        writeFileSync(join(dir, `systems/stub${i}.js`), src);
        code = code.split(`'${from}'`).join(`'./stub${i}.js'`);
    });
    writeFileSync(join(dir, 'systems/inventory.js'), code);
    // The rest of its imports as they are; force: false keeps the stubs and the rewritten files
    for (const d of ['systems', 'utils']) cpSync(join(root, d), join(dir, d), { recursive: true, force: false });
    const { document } = new JSDOM('<div id="tray"></div>').window;
    globalThis.document = document;
    const { handle } = live({ sprites: [] });
    const inventory = await import(join(dir, 'systems/inventory.js'));
    const img = document.createElement('img');
    img.scenarioData = { id: 'bs_revolver', type: 'revolver', name: 'Revolver' };
    const newSlot = () => {
        const slot = document.createElement('div');
        slot.className = 'inventory-slot';
        slot.appendChild(img);
        document.getElementById('tray').replaceChildren(slot);
        return slot;
    };
    newSlot();
    window.inventory = { items: [img] };
    handle.draw();
    const slot = newSlot();
    inventory.refreshInventoryTray();
    assert.ok(slot.classList.contains('tray-gun-drawn'));
    assert.equal(slot.querySelector('.tray-gun-label')?.textContent, 'DRAWN 6');
    handle.holster();
    inventory.refreshInventoryTray();
    assert.equal(slot.classList.contains('tray-gun-drawn'), false);
    assert.equal(slot.querySelector('.tray-gun-label'), null);
    delete globalThis.document;
});

test('a fresh install (reload, Start over) clears a DRAWN frame left on the slot', () => {
    const { document } = new JSDOM('<div id="tray"><div class="inventory-slot tray-gun-drawn"><img><span class="tray-gun-label">DRAWN 4</span></div></div>').window;
    globalThis.document = document;
    const img = document.querySelector('img');
    img.scenarioData = { id: 'bs_revolver', type: 'revolver' };
    const { handle } = live({ sprites: [], items: [img] });
    const slot = document.querySelector('.inventory-slot');
    assert.equal(handle.isDrawn(), false);
    assert.equal(slot.classList.contains('tray-gun-drawn'), false);
    assert.equal(slot.querySelector('.tray-gun-label'), null);
    delete globalThis.document;
});

test('holstered after a shot that leaves nobody standing to fight; drawn while one is', async () => {
    const one = live({ hostile: ['h'], sprites: [sprite('h', 200)] });
    one.handle.draw();
    one.handle.fireKey();
    await settle();
    assert.deepEqual([...one.down], ['h']);
    assert.equal(one.handle.isDrawn(), false);
    const two = live({ hostile: ['a', 'b'], sprites: [sprite('a', 160), sprite('b', 240, 60)] });
    two.handle.draw();
    two.handle.fireKey();
    await settle();
    assert.equal(two.down.size, 1);
    assert.equal(two.handle.isDrawn(), true, 'the fight goes on');
    two.handle.fireKey();
    await settle();
    assert.equal(two.down.size, 2);
    assert.equal(two.handle.isDrawn(), false);
});

test('staff who see an accepted shot cool one step each, once; a refused shot cools nobody', async () => {
    let refuse = true;
    const { handle, globals } = live({ hostile: ['h'], staff: ['clerk', 'cook'], sprites: [sprite('h', 200), sprite('clerk', 120, 60), sprite('cook', 120, 180)],
        answer: () => { if (refuse) throw refusal('busy'); globals.bs_rounds -= 1; return { ok: true, rounds: globals.bs_rounds }; } });
    const acts = [];
    window.applyActions = (list) => acts.push(...list);
    window.gameScenario.social.deduction.shot.staffCool = -15;
    handle.draw();
    handle.fireKey();
    await settle();
    assert.deepEqual(acts, []);
    refuse = false;
    handle.fireKey();
    await settle();
    assert.deepEqual(acts, ['clerk', 'cook'].map(npc => ({ type: 'influence', npc, delta: -15, reason: 'shot_seen', oneStage: true, notPastCold: true })));
    delete window.applyActions;
});

test('the seen-fight watcher hears of each accepted shot once, and of no refused one', async () => {
    let refuse = true;
    const { handle, globals } = live({ hostile: ['h'], sprites: [sprite('h', 200)],
        answer: () => { if (refuse) throw refusal('busy'); globals.bs_rounds -= 1; return { ok: true, rounds: globals.bs_rounds }; } });
    const calls = [];
    window.fightWitness = { shot: (n) => calls.push(n.npcId) };
    handle.draw();
    handle.fireKey();
    await settle();
    assert.deepEqual(calls, []);
    refuse = false;
    handle.draw();
    handle.fireKey();
    await settle();
    delete window.fightWitness;
    assert.deepEqual(calls, ['h']);
});

test('shotRecently: true for two seconds after an accepted shot, never after a refused one', async () => {
    const sprites = [sprite('h', 200)];
    let t = 1000;
    window.log = [];
    const { handle } = live({ hostile: ['h'], sprites });
    const h2 = installPlayerGun({}, { now: () => t, requestShot: async () => { throw refusal('busy'); } });
    h2.draw();
    h2.fireKey();
    await settle();
    assert.equal(h2.shotRecently(), false);
    const h3 = installPlayerGun({}, { now: () => t });
    assert.equal(h3.shotRecently(), false);
    h3.draw();
    h3.fireKey();
    await settle();
    assert.equal(h3.shotRecently(), true);
    t += 1999;
    assert.equal(h3.shotRecently(), true);
    t += 1;
    assert.equal(h3.shotRecently(), false);
    assert.ok(handle);
});

test('hud.css: the DRAWN tag is 16px GNF with a 2px border and no radius, and sits inside the slot on an upright phone', () => {
    const css = readFileSync(join(root, '../css/hud.css'), 'utf8');
    const base = css.slice(css.indexOf('.inventory-slot .tray-gun-label {'));
    const rule = base.slice(0, base.indexOf('}'));
    assert.match(rule, /font-size: 16px/);
    assert.match(rule, /border: 2px solid/);
    assert.match(rule, /border-radius: 0/);
    const upright = /@media \(max-width: 899\.98px\) and \(orientation: portrait\),\s*\(max-width: 899\.98px\) and \(min-height: 500\.02px\) \{\s*\.inventory-slot \.tray-gun-label \{\s*top: auto;\s*bottom: 0;/;
    assert.match(css, upright, 'never above the strip, where the Block caption is');
});

test('the first draw sets shot.warnGlobal once; a set global is left alone', () => {
    const { handle, globals } = live({ sprites: [] });
    window.gameScenario.social.deduction.shot.warnGlobal = 'bs_gun_warned';
    const acts = [];
    window.applyActions = (list) => { for (const a of list) { acts.push(a); globals[a.key] = a.value; } };
    globals.bs_gun_warned = false;
    handle.draw();
    handle.holster();
    handle.draw();
    assert.deepEqual(acts, [{ type: 'set_global', key: 'bs_gun_warned', value: true }]);
    const again = live({ sprites: [] });
    window.gameScenario.social.deduction.shot.warnGlobal = 'bs_gun_warned';
    window.applyActions = (list) => acts.push(...list);
    again.globals.bs_gun_warned = true;   // remembered in the saved game
    again.handle.draw();
    assert.equal(acts.length, 1);
    delete window.applyActions;
});

// ---- the room confirm (T4 4.3) ---------------------------------------------

test('joinNames and the confirm text: one line for the members, one for the staff', () => {
    assert.equal(gun.joinNames(['Ana']), 'Ana');
    assert.equal(gun.joinNames(['Ana', 'Bram']), 'Ana and Bram');
    assert.equal(gun.joinNames(['Ana', 'Bram', 'Cole']), 'Ana, Bram and Cole');
    assert.equal(gun.confirmText(gun.CONFIRM_DEFAULTS, ['Ana', 'Bram', 'Cole'], ['Gwen', 'Kwame']),
        'Fire here? Ana, Bram and Cole will take it as an accusation.\nGwen and Kwame will see it.');
    assert.equal(gun.confirmText(gun.CONFIRM_DEFAULTS, ['Ana']), 'Fire here? Ana will take it as an accusation.');
});

test('npc_shot:<id> is emitted once, after ok; a refused shot emits nothing', async () => {
    let ok = false;
    const { handle, globals } = live({ suspects: ['member'], sprites: [sprite('member', 100)], answer: () => {
        if (!ok) throw refusal('busy');
        globals.bs_rounds = 5;
        return { ok: true, rounds: 5 };
    } });
    const events = [];
    window.eventDispatcher = { emit: (name) => events.push(name) };
    handle.draw();
    handle.handleTap(100, 120, { people: [sprite('member', 100)] });
    await settle();
    assert.deepEqual(events, []);
    ok = true;
    handle.handleTap(100, 120, { people: [sprite('member', 100)] });
    await settle();
    assert.deepEqual(events.filter((e) => e.startsWith('npc_shot')), ['npc_shot:member']);
    delete window.eventDispatcher;
});

test('a shot with calm members in the room asks first, "Not yet" first and no X; every calm member is sent', async () => {
    const asked = [];
    let held = null;
    const sprites = [sprite('ana', 100, 40), sprite('bram', 140, 60), sprite('gwen', 60, 200), sprite('h', 200, 180)];
    const { handle, rt } = live({ suspects: ['ana', 'bram'], hostile: ['h'], staff: ['gwen'], sprites,
        names: { ana: 'Ana', bram: 'Bram', gwen: 'Gwen' },
        confirm: async (...a) => { asked.push(a); held = window.playerGun.holdsAttacks(); return false; } });
    handle.draw();
    assert.equal(await handle._fireAt(sprites[3]), 'not yet', 'a hostile target still asks while calm members stand');
    assert.equal(held, true, 'attackers hold while it is open');
    assert.equal(handle.holdsAttacks(), false);
    assert.equal(rt.posts.length, 0, 'Not yet spends nothing');
    assert.deepEqual(asked[0], ['Fire here? Ana and Bram will take it as an accusation.\nGwen will see it.', 'Fire', 'Not yet', { safeFirst: true }]);
});

test('Fire sends the named members; one who turned hostile meanwhile is dropped; nobody calm means no confirm', async () => {
    const sprites = [sprite('ana', 100), sprite('bram', 140, 60)];
    let angry;
    const { handle, rt, angry: a } = live({ suspects: ['ana', 'bram'], sprites, confirm: async () => { angry.add('bram'); return true; } });
    angry = a;
    handle.draw();
    assert.equal(await handle._fireAt(sprites[0]), 'fired');
    assert.deepEqual(rt.posts[0].members, ['ana']);
    const lone = live({ hostile: ['h'], sprites: [sprite('h', 200)], confirm: async () => assert.fail('asked') });
    lone.handle.draw();
    assert.equal(await lone.handle._fireAt(sprite('h', 200)), 'fired');
});

test('someone who has left the room (hidden sprite, or hidden by mapping) is neither named nor sent', async () => {
    const gone = { ...sprite('bram', 160), visible: false };
    const sprites = [sprite('ana', 200), gone, sprite('cole', 230)];
    const asked = [];
    const { handle, rt } = live({ suspects: ['ana', 'bram', 'cole'], sprites, names: { ana: 'Ana', bram: 'Bram', cole: 'Cole' },
        confirm: async (...a) => { asked.push(JSON.stringify(a)); return true; } });
    window.npcManager.isHiddenByMapping = (id) => id === 'cole';
    handle.draw();
    assert.equal(await handle._fireAt(sprites[0]), 'fired');
    await settle();
    assert.equal(asked.length, 1);
    assert.match(asked[0], /Ana/);
    assert.doesNotMatch(asked[0], /Bram|Cole/);
    assert.deepEqual(rt.posts[0].members, ['ana']);
});

test('tide creature: a shot with calm members and staff by it asks nothing, accuses nobody and cools no staff', async () => {
    const sprites = [sprite('ana', 100, 40), sprite('bram', 140, 60), sprite('gwen', 60, 200), sprite('deep', 200, 180)];
    const { handle, rt, angry } = live({ suspects: ['ana', 'bram'], hostile: ['deep'], staff: ['gwen'], tide: ['deep'], sprites,
        names: { ana: 'Ana', bram: 'Bram', gwen: 'Gwen' }, confirm: async () => assert.fail('asked') });
    const acts = [];
    window.applyActions = (list) => acts.push(...list);
    window.gameScenario.social.deduction.shot.staffCool = -15;
    handle.draw();
    assert.equal(await handle._fireAt(sprites[3]), 'fired');
    await settle();
    assert.equal(rt.posts.length, 1);
    assert.deepEqual(rt.posts[0].members, [], 'nobody is sent as accused');
    assert.deepEqual(acts, [], 'no staff cooled');
    assert.equal(angry.has('ana') || angry.has('bram'), false, 'no suspect turned hostile');
    delete window.applyActions;
});

// ---- slice 5: bosses, the finale, declared calm targets -------------------

test('roundDamage: a boss takes its fraction of the scaled maximum, rounded up, never past what it has left', () => {
    const { roundDamage, BOSS_FRACTION } = gun;
    assert.equal(BOSS_FRACTION, 0.2);
    assert.equal(roundDamage({ boss: false, maxHP: 30, currentHP: 30 }), 30, 'anyone else: one round');
    assert.equal(roundDamage({ boss: false, maxHP: 30, currentHP: 7 }), 7);
    assert.equal(roundDamage({ boss: true, fraction: 0.2, maxHP: 100, currentHP: 100 }), 20);
    assert.equal(roundDamage({ boss: true, fraction: 0.2, maxHP: 85, currentHP: 85 }), 17, '0.2 * 85 stays 17 in floats');
    assert.equal(roundDamage({ boss: true, fraction: 0.2, maxHP: 83, currentHP: 83 }), 17, '16.6 rounds up');
    assert.equal(roundDamage({ boss: true, fraction: 0.2, maxHP: 96, currentHP: 96 }), 20, 'scaled by one wrong KO (80 * 1.2)');
    assert.equal(roundDamage({ boss: true, fraction: 0.2, maxHP: 100, currentHP: 9 }), 9, 'no leftover into the next stage');
    assert.equal(roundDamage({ boss: true, maxHP: 100, currentHP: 100 }), 20, 'absent: 0.2');
    assert.equal(roundDamage({ boss: true, fraction: 'x', maxHP: 100, currentHP: 100 }), 20, 'not a number: 0.2');
    assert.equal(roundDamage({ boss: true, fraction: 0.25, maxHP: 100, currentHP: 100 }), 25, 'read from data');
    for (const max of [80, 85, 96, 102, 117]) {
        let hp = max, n = 0;
        while (hp > 0) { hp -= roundDamage({ boss: true, fraction: 0.2, maxHP: max, currentHP: hp }); n++; }
        assert.equal(n, 5, `five rounds empty a full ${max} stage`);
    }
});

test('isBossTarget and calmTargetIds read only scenario data', () => {
    const { isBossTarget, calmTargetIds } = gun;
    const ded = { accusation: { finaleBoss: ['stage_a'] } };
    assert.equal(isBossTarget('stage_a', {}, ded), true, 'listed');
    assert.equal(isBossTarget('big', { behavior: { hostile: { bossBar: 'The Thing' } } }, {}), true, 'a boss bar');
    assert.equal(isBossTarget('big', { behavior: { hostile: { bossBar: false } } }, {}), false);
    assert.equal(isBossTarget('grunt', { behavior: { hostile: {} } }, ded), false);
    assert.deepEqual(calmTargetIds({ calmTargets: ['a', 3, '', 'b'] }), ['a', 'b']);
    assert.deepEqual(calmTargetIds({}), [], 'default none');
});

const bossState = (hp, max = hp, phase = 1) => ({ currentHP: hp, maxHP: max, phase, isKO: false });
async function shootTimes(handle, n) { for (let i = 0; i < n; i++) { handle.fireKey(); await settle(); } }

test('finale: five rounds empty a full boss stage, each exact with its stagger path; the bar reads the state', async () => {
    const states = { stage_a: bossState(100) };
    const { handle, down, rt, said } = live({ hostile: ['stage_a'], sprites: [sprite('stage_a', 200)], finale: true,
        states, finaleBoss: ['stage_a'], shotExtra: { bossFraction: 0.2 } });
    handle.draw();
    await shootTimes(handle, 4);
    assert.equal(states.stage_a.currentHP, 20);
    assert.equal(down.size, 0);
    await shootTimes(handle, 1);
    assert.deepEqual([...down], ['stage_a']);
    assert.deepEqual(window.log.filter(e => e[0] === 'punch').map(e => [e[2], e[3]]), Array(5).fill([20, true]));
    assert.equal(rt.posts.length, 5);
    assert.deepEqual(said, []);
});

test('a boss scaled by wrong knock-outs (96 max) takes 20 a round; one with a boss bar and no list counts too', async () => {
    const states = { stage_b: bossState(96) };
    const { handle, down } = live({ hostile: ['stage_b'], sprites: [sprite('stage_b', 200)], finale: true,
        states, bossBars: ['stage_b'] });
    handle.draw();
    await shootTimes(handle, 5);
    assert.deepEqual(window.log.filter(e => e[0] === 'punch').map(e => e[2]), [20, 20, 20, 20, 16]);
    assert.deepEqual([...down], ['stage_b']);
});

test('a non-boss in the finale still goes down to one round', async () => {
    const states = { deep: { currentHP: 39, maxHP: 39, isKO: false } };
    const { handle, down } = live({ hostile: ['deep'], sprites: [sprite('deep', 200)], finale: true, states,
        finaleBoss: ['stage_a'] });
    handle.draw();
    await shootTimes(handle, 1);
    assert.deepEqual([...down], ['deep']);
});

test('finale: no confirm, no accusation, no staff cooling, even with a calm member and staff watching', async () => {
    let asked = 0;
    const acts = [];
    const { handle, rt } = live({ hostile: ['deep'], suspects: ['member'], staff: ['cook'], finale: true,
        sprites: [sprite('deep', 200), sprite('member', 100, 60), sprite('cook', 120, 200)],
        confirm: async () => { asked++; return true; } });
    window.applyActions = (list) => acts.push(...list);
    handle.draw();
    await shootTimes(handle, 1);
    delete window.applyActions;
    assert.equal(asked, 0);
    assert.equal(rt.posts.length, 1);
    assert.deepEqual(rt.posts[0].members, []);
    assert.deepEqual(acts, []);
});

test('finale: a calm member tapped is refused and nothing is sent', async () => {
    const { handle, rt, said } = live({ suspects: ['member'], finale: true, sprites: [sprite('member', 100)] });
    handle.draw();
    assert.equal(handle.handleTap(100, 120, { people: [sprite('member', 100)] }), true);
    await settle();
    assert.equal(rt.posts.length, 0);
    assert.deepEqual(said, [MSG.refused.finale_calm]);
    assert.equal(handle.rounds(), ROUNDS);
});

test('an intro or a held boss refuses before sending: nothing spent, a neutral line', async () => {
    const hidden = { ...sprite('stage_a', 200), visible: false };
    const a = live({ hostile: ['stage_a'], sprites: [hidden], finale: true, states: { stage_a: bossState(100) }, finaleBoss: ['stage_a'] });
    a.handle.draw();
    assert.equal(a.handle.handleTap(200, 120, { people: [hidden] }), true);
    await settle();
    assert.equal(a.rt.posts.length, 0);
    assert.deepEqual(a.said, [MSG.refused.not_now]);
    const b = live({ hostile: ['stage_a'], sprites: [sprite('stage_a', 200)], finale: true, held: ['stage_a'],
        states: { stage_a: bossState(100) }, finaleBoss: ['stage_a'] });
    b.handle.draw();
    b.handle.fireKey();
    await settle();
    assert.equal(b.rt.posts.length, 0, 'F with only a held boss sends nothing');
    assert.deepEqual(b.said, [MSG.refused.not_now]);
    assert.equal(b.handle.rounds(), ROUNDS);
});

test('a reply that arrives after a stage change or a knock-out lands nothing, and never on the next stage', async () => {
    const states = { stage_a: bossState(100, 100, 1), stage_b: bossState(100) };
    let during = null;
    const { handle, globals } = live({ hostile: ['stage_a', 'stage_b'], sprites: [sprite('stage_a', 200), sprite('stage_b', 260, 60)],
        finale: true, states, finaleBoss: ['stage_a', 'stage_b'], answer: () => {
            during?.();
            globals.bs_rounds -= 1;
            return { ok: true, rounds: globals.bs_rounds, serverGlobals: { bs_rounds: globals.bs_rounds } };
        } });
    handle.draw();
    during = () => { states.stage_a.phase = 2; states.stage_a.currentHP = 49; };   // a punch crossed a phase mid-flight
    await handle._fireAt(sprite('stage_a', 200));
    await settle();
    assert.equal(states.stage_a.currentHP, 49, 'the round does not land on the new phase');
    during = () => { states.stage_a.currentHP = 0; states.stage_a.isKO = true; };    // the stage fell mid-flight
    await handle._fireAt(sprite('stage_a', 200));
    await settle();
    assert.equal(states.stage_b.currentHP, 100, 'the next stage is untouched');
    assert.equal(window.log.filter(e => e[0] === 'punch').length, 0);
    assert.equal(handle.rounds(), ROUNDS - 2, 'the server spent both rounds');
});

test('declared calm targets: listed and a fighter is shot; any other calm fighter is talked to', async () => {
    const talked = [];
    const { handle, rt } = live({ fighters: ['decoy', 'guard'], sprites: [sprite('decoy', 200), sprite('guard', 100, 220)],
        shotExtra: { calmTargets: ['decoy'] } });
    handle.draw();
    assert.equal(handle.handleTap(100, 220, { people: [sprite('guard', 100, 220)], talk: (n) => talked.push(n.npcId) }), true);
    assert.deepEqual(talked, ['guard']);
    handle.draw();
    assert.equal(handle.handleTap(200, 120, { people: [sprite('decoy', 200)] }), true);
    await settle();
    assert.equal(rt.posts.length, 1);
    assert.equal(rt.posts[0].target, 'decoy');
});

// ---- K0: shot.accuses "target" (opt-in): the confirm names the target alone; no members are sent ----------------

test('accuses target: the confirm names only the calm target (staff line kept), and no members are sent', async () => {
    const asked = [];
    const sprites = [sprite('ana', 100, 40), sprite('bram', 140, 60), sprite('gwen', 60, 200)];
    const { handle, rt, globals } = live({ suspects: ['ana', 'bram'], staff: ['gwen'], sprites, shotExtra: { accuses: 'target' },
        names: { ana: 'Ana', bram: 'Bram', gwen: 'Gwen' }, confirm: async (...a) => { asked.push(a[0]); return true; } });
    handle.draw();
    assert.equal(await handle._fireAt(sprites[0]), 'fired');
    assert.deepEqual(asked, ['Fire here? Ana will take it as an accusation.\nGwen will see it.']);
    assert.equal(rt.posts.length, 1);
    assert.equal('members' in rt.posts[0], false, 'no members key at all');
    assert.equal(rt.posts[0].target, 'ana');
    assert.equal(globals.bs_rounds, 5);
});

test('accuses target: a hostile target with calm members by it asks nothing; without the setting it still asks', async () => {
    const sprites = [sprite('ana', 100, 40), sprite('bram', 140, 60), sprite('h', 200, 180)];
    const on = live({ suspects: ['ana', 'bram'], hostile: ['h'], sprites, shotExtra: { accuses: 'target' }, confirm: async () => assert.fail('asked') });
    on.handle.draw();
    assert.equal(await on.handle._fireAt(sprites[2]), 'fired');
    assert.equal('members' in on.rt.posts[0], false);
    let asked = 0;
    const off = live({ suspects: ['ana', 'bram'], hostile: ['h'], sprites, confirm: async () => { asked++; return true; } });
    off.handle.draw();
    assert.equal(await off.handle._fireAt(sprites[2]), 'fired');
    assert.equal(asked, 1);
    assert.deepEqual(off.rt.posts[0].members, ['ana', 'bram'], 'the lodge path sends every calm member');
    await settle(); // the round lands before the next test swaps the window
});

test('accuses target: not_here, sync and bad_target each say their line, keep the rounds and land nothing', async () => {
    for (const [reason, answer] of [
        ['not_here', () => { throw refusal('not_here'); }],
        ['bad_target', () => { throw refusal('bad_target'); }],
        ['sync', () => ({ ok: false, reason: 'sync' })]
    ]) {
        const sprites = [sprite('ana', 100, 40)];
        const { handle, said, globals, down, angry } = live({ suspects: ['ana'], sprites, shotExtra: { accuses: 'target' }, answer });
        handle.draw();
        assert.equal(await handle._fireAt(sprites[0]), 'refused', reason);
        await settle();
        assert.deepEqual(said, [MSG.refused[reason]], reason);
        assert.equal(globals.bs_rounds, ROUNDS, `${reason}: the rounds are kept`);
        assert.deepEqual([[...down], [...angry]], [[], []], `${reason}: no knock-out drawn, nobody turned`);
        assert.equal(handle.inFlight(), false, `${reason}: the gate is ready again`);
    }
    assert.equal(MSG.refused.not_here, 'Not from here. The round stays in the gun.');
    assert.equal(MSG.refused.sync, 'Not now. The round stays in the gun.');
});

test('ShotGate: lost, then a failed sync, then a retry: one shotId throughout', async () => {
    const sent = [];
    let mode = 'down';
    const gate = new ShotGate({ rounds: () => 6, wait: noWait, request: async (body) => {
        sent.push(body.shotId);
        if (mode === 'down') throw netErr();
        if (mode === 'sync') return { ok: false, reason: 'sync' };
        return { ok: true, rounds: 5 };
    } });
    assert.equal(await gate.fire('a', { body: { target: 'a' } }), 'lost');
    mode = 'sync';
    const why = [];
    assert.equal(await gate.fire('a', { body: { target: 'a' }, onRefused: (r) => why.push(r) }), 'refused');
    assert.deepEqual(why, ['sync']);
    mode = 'up';
    assert.equal(await gate.fire('a', { body: { target: 'a' } }), 'fired');
    assert.equal(new Set(sent).size, 1, 'the same id every time');
    assert.equal(gate.unsent, null);
});

test('drawing the gun puts an armed Mythos cast away', () => {
    const { handle } = live();
    let disarmed = 0;
    window.mythosCast = { disarm: () => disarmed++ };
    try { handle.draw(); assert.equal(disarmed, 1); } finally { delete window.mythosCast; handle.holster(); }
});
