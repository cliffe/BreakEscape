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
for (const f of ['systems/player-gun.js', 'systems/path-avoid.js', 'systems/npc-sight-occlusion.js', 'utils/phaser-alive.js']) {
    writeFileSync(join(dir, f), readFileSync(join(root, f), 'utf8'));
}
// The punch path, cut to what the gun uses of it
writeFileSync(join(dir, 'systems/player-combat.js'), `
export function landPunch(combat, npcId, damage) {
    window.log.push(['punch', npcId, damage]);
    window.npcHostileSystem.setNPCHostile(npcId, true);
    window.npcHostileSystem.damageNPC(npcId, damage);
}`);

globalThis.window = { log: [] };
const gun = await import(join(dir, 'systems/player-gun.js'));
const { SightOcclusion } = await import(join(dir, 'systems/npc-sight-occlusion.js'));
const { decideTap, clearShot, fireKeyTarget, ShotGate, installPlayerGun, MSG, ROUNDS } = gun;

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
    ko: (n) => !!n.ko, hostile: (n) => !!n.hostile, member: (n) => !!n.member, nonCombatant: (n) => !!n.nc
};
const tap = (people, extra = {}) => decideTap({ drawn: true, people, ...extra }, flags);

test('tap priority table', () => {
    const rows = [
        ['staff talks', [{}], 'talk'],
        ['nonCombatant talks', [{ nc: true, member: true }], 'talk'],
        ['hostile is shot', [{ hostile: true }], 'shoot'],
        ['calm member is shot', [{ member: true }], 'shoot'],
        ['a downed person alone is not ours', [{ ko: true, member: true }], 'pass'],
        ['nobody: floor, door, object', [], 'pass']
    ];
    for (const [name, people, action] of rows) assert.equal(tap(people).action, action, name);
    const behind = { member: true };
    assert.equal(tap([{ ko: true }, behind]).npc, behind, 'behind a downed body');
    assert.equal(tap([{ hostile: true }], { spotUnderTap: true }).action, 'pass', 'a search spot wins');
});

test('not drawn: every tap is untouched', () => {
    for (const people of [[], [{}], [{ hostile: true }], [{ member: true }], [{ nc: true }]]) {
        assert.equal(decideTap({ drawn: false, people }, flags).action, 'pass');
    }
});

// ---- rounds and the shot in flight ----------------------------------------

test('one shot in flight: a second is refused while the first waits', async () => {
    let answer;
    const hits = [];
    const gate = new ShotGate({ request: () => new Promise((resolve) => { answer = resolve; }) });
    const first = gate.fire('a', { onHit: (t) => hits.push(t) });
    assert.equal(await gate.fire('b', { onHit: (t) => hits.push(t) }), 'busy');
    assert.deepEqual(hits, [], 'nothing before ok');
    answer({ ok: true });
    assert.equal(await first, 'fired');
    assert.deepEqual(hits, ['a']);
    assert.equal(gate.rounds, ROUNDS - 1);
});

test('a refused or failed request costs no round and hits nothing', async () => {
    for (const request of [async () => ({ ok: false }), async () => { throw new Error('offline'); }]) {
        const gate = new ShotGate({ request });
        assert.equal(await gate.fire('a', { onHit: () => assert.fail('hit') }), 'refused');
        assert.equal(gate.rounds, ROUNDS);
        assert.equal(gate.inFlight, false);
    }
});

test('empty after six', async () => {
    const gate = new ShotGate();
    for (let i = 0; i < 6; i++) assert.equal(await gate.fire('a'), 'fired');
    let clicks = 0;
    assert.equal(await gate.fire('a', { onEmpty: () => { clicks++; } }), 'empty');
    assert.equal(clicks, 1);
});

// ---- the live wiring: F, holster on talk ----------------------------------

const sprite = (npcId, x, y = 120) => ({ npcId, x, y, body: { enable: true, center: { x, y },
    left: x - 10, right: x + 10, top: y - 6, bottom: y + 6 } });

function live({ hostile = [], sprites, suspects = [], requestShot } = {}) {
    const angry = new Set(hostile), down = new Set(), said = [];
    Object.assign(window, {
        log: [], said,
        player: { x: FROM.x, y: FROM.y, body: { center: { ...FROM }, setVelocity() {} } },
        currentPlayerRoom: 'hall',
        rooms: { hall: { npcSprites: sprites } },
        npcBehaviorManager: { getBehavior: () => ({ roomId: 'hall' }) },
        npcSightOcclusion: null,
        deductionRuntime: null,
        playerCombat: {},
        gameScenario: { social: { deduction: { suspects } } },
        gameAlert: (text) => said.push(text),
        soundManager: { play: () => {} },
        inventory: { items: [] },
        npcHostileSystem: {
            isNPCKO: (id) => down.has(id),
            isNPCHostile: (id) => angry.has(id),
            isNPCNonCombatant: () => false,
            setNPCHostile: (id) => angry.add(id),
            getState: () => ({ currentHP: 100 }),
            damageNPC: (id) => down.add(id)
        }
    });
    return { handle: installPlayerGun({}, { requestShot }), down, said };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

test('F does nothing holstered, so punching and talking keep it', () => {
    const { handle } = live({ hostile: ['h'], sprites: [sprite('h', 200)] });
    assert.equal(handle.fireKey(), false);
    assert.equal(handle.handleTap(200, 120, { people: [sprite('h', 200)] }), false);
});

test('F drawn: the nearest hostile with a clear line, never a calm member', async () => {
    const sprites = [sprite('member', 100), sprite('far', 260, 60), sprite('near', 180, 180)];
    const { handle, down } = live({ hostile: ['far', 'near'], suspects: ['member'], sprites });
    handle.draw();
    assert.equal(handle.fireKey(), true);
    await settle();
    assert.deepEqual([...down], ['near']);
    assert.equal(handle.rounds(), ROUNDS - 1);
});

test('F drawn with only calm people: says so and keeps the round', () => {
    const { handle, said } = live({ suspects: ['member'], sprites: [sprite('member', 100)] });
    handle.draw();
    assert.equal(handle.fireKey(), true);
    assert.deepEqual(said, [MSG.noTarget]);
    assert.equal(handle.rounds(), ROUNDS);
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

test('fireKeyTarget skips the blocked and the downed', () => {
    const list = [{ d: 1, hostile: true, ko: true }, { d: 2, hostile: true, wall: true }, { d: 3, hostile: true }];
    const target = fireKeyTarget(list, { hostile: (n) => n.hostile, ko: (n) => !!n.ko, distance: (n) => n.d, clear: (n) => !n.wall });
    assert.equal(target.d, 3);
});

test('a shot at a case member waits for the case: refused costs nothing, ok then knocks out', async () => {
    const asked = [];
    let ok = false;
    const { handle, down } = live({ suspects: ['member'], sprites: [sprite('member', 100)] });
    window.deductionRuntime = { shotFight: async (id) => { asked.push(id); return { ok }; } };
    handle.draw();
    assert.equal(handle.handleTap(100, 120, { people: [sprite('member', 100)] }), true);
    await settle();
    assert.equal(down.size, 0);
    assert.equal(handle.rounds(), ROUNDS);
    ok = true;
    handle.handleTap(100, 120, { people: [sprite('member', 100)] });
    await settle();
    assert.deepEqual([...down], ['member']);
    assert.deepEqual(asked, ['member', 'member']);
    assert.equal(handle.rounds(), ROUNDS - 1);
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
