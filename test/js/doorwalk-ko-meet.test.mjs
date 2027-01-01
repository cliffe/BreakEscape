// Knocking out somebody from an area not yet opened: the server is told only after firstEntry.meet(),
// and the state sync does not carry the knock-out before then (the server would drop it for good).
// Run with: node test/js/doorwalk-ko-meet.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = async (fn) => {
    const saved = [console.log, console.warn, console.error];
    console.log = console.warn = console.error = () => {};
    try { return await fn(); } finally { [console.log, console.warn, console.error] = saved; }
};

const rooms = { office: { position: { x: 0, y: 0 }, map: { widthInPixels: 320, heightInPixels: 320 }, objects: {} } };
globalThis.window = { rooms };

const swap = (src) => src
    .split("'../config/combat-config.js'").join(`'${dataUrl(read('config/combat-config.js'))}'`)
    .split("'./interaction-walls.js'").join(`'${dataUrl(read('systems/interaction-walls.js'))}'`)
    .split("'../events/combat-events.js'").join(`'${dataUrl(read('events/combat-events.js'))}'`)
    .split("'../utils/global-condition.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/utils/global-condition.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-config.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-config.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./glancing-hits.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/glancing-hits.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-phases.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-phases.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`);
const hostile = await import(dataUrl(swap(read('systems/npc-hostile.js'))));
const waits = [];
hostile.setRetryWait(async (ms) => { waits.push(ms); });
const sys = await quiet(() => hostile.initNPCHostileSystem());


const settle = () => new Promise(r => setTimeout(r, 30));
function setup(id, { scenarioRoom }) {
    const posts = [];
    const body = { center: { x: 120, y: 180 }, setVelocity() {}, checkCollision: {} };
    const npc = { id, roomId: 'walked_to_room', itemsHeld: [],
        _sprite: { npcId: id, x: 120, y: 150, body, once() {}, anims: {}, play() {} } };
    Object.assign(window, {
        game: { textures: { exists: () => true }, add: { sprite: () => { const s = { x: 0, y: 0, texture: {}, setOrigin() { return s; }, setInteractive() { return s; }, setDepth() { return s; } }; return s; } } },
        npcManager: { getNPC: () => npc },
        npcBehaviorManager: { getBehavior: () => null, ...(scenarioRoom ? { scenarioRoomOf: () => scenarioRoom } : {}) },
        eventDispatcher: { emit() {} },
        gameState: { globalVariables: {} },
        RoomStateSync: { updateNpcState: async (room, npcId) => { posts.push([room, npcId]); return true; }, addItemToRoom: async () => true }
    });
    return posts;
}


// answers: what each meet() in turn resolves to; held: the first one waits for release()
function walker(id, answers) {
    const posts = setup(id, { scenarioRoom: 'shed' });
    let release, asked = 0, unmet = true, soon = 0;
    window.stateSync = { requestSoon: () => { soon += 1; } };
    window.firstEntry = {
        needsMeet: () => unmet,
        meet: () => {
            const result = answers[asked++];
            return new Promise((resolve) => {
                const go = () => { if (result !== 'failed') unmet = false; resolve(result); };
                if (asked === 1) release = go; else go();
            });
        }
    };
    const ko = () => { sys.setNPCHostile(id, true); sys.damageNPC(id, 10_000); };
    return { posts, ko, release: () => release(), asked: () => asked, soon: () => soon };
}

test('the server hears of the knock-out only after meet()', async () => {
    const w = walker('runner', ['met']);
    await quiet(async () => { w.ko(); await settle(); });
    assert.deepEqual(w.posts, []);
    assert.equal(sys.isNPCKO('runner'), true, 'nothing on screen waits');
    assert.equal(hostile.exportHostility().runner.ko, false);
    assert.equal(hostile.pendingKoSyncPromises().length, 1, 'a body search waits on it');
    const before = w.soon();
    await quiet(async () => { w.release(); await settle(); });
    assert.deepEqual(w.posts, [['shed', 'runner']]);
    assert.equal(hostile.exportHostility().runner.ko, true);
    assert.ok(w.soon() > before, 'the changed record is sent again');
    assert.equal(hostile.pendingKoSyncPromises().length, 0);
});

test('no answer: asked again before the server is told', async () => {
    const w = walker('runner2', ['failed', 'met']);
    await quiet(async () => { w.ko(); w.release(); await settle(); });
    assert.equal(w.asked(), 2);
    assert.deepEqual(w.posts, [['shed', 'runner2']]);
});

test('no answer at all: nothing is posted and the record is not held back for ever', async () => {
    const w = walker('runner3', Array(20).fill('failed'));
    await quiet(async () => { w.ko(); w.release(); await settle(); });
    assert.deepEqual(w.posts, []);
    assert.equal(hostile.exportHostility().runner3.ko, true);
});

test('somebody already met: posted in the same tick', async () => {
    const posts = setup('local', { scenarioRoom: 'reception' });
    window.firstEntry = { needsMeet: () => false, meet: () => assert.fail('not asked') };
    await quiet(async () => {
        sys.setNPCHostile('local', true);
        sys.damageNPC('local', 10_000);
        assert.deepEqual(posts, [['reception', 'local']]);
        await settle();
    });
});
