// NPC walk fixes M4: the KO sync posts under the NPC's scenario room (scenarioRoomOf), not the room a
// walk-in or walk-out has moved npc.roomId to, which the server refuses with a 422.
// Run with: node --test test/js/npc-ko-scenario-room.test.mjs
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

test('M4: a KO is synced under the scenario room, not the room a walk moved the NPC to', async () => {
    const posts = setup('walker', { scenarioRoom: 'reception' });
    await quiet(async () => { sys.setNPCHostile('walker', true); sys.damageNPC('walker', 10_000); await settle(); });
    assert.deepEqual(posts, [['reception', 'walker']]);
});

test('M4: with no behaviour manager answer the KO sync falls back to npc.roomId', async () => {
    const posts = setup('plain', { scenarioRoom: null });
    await quiet(async () => { sys.setNPCHostile('plain', true); sys.damageNPC('plain', 10_000); await settle(); });
    assert.deepEqual(posts, [['walked_to_room', 'plain']]);
});
