// Finale engine trial (F14): NPC "koImmune", the door_unlocked event's payload,
// and object text chosen by a global (observationVariants / textVariants).
// Run with: node --test test/js/npc-ko-immune-and-door-event.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const emitted = [];
const npcs = new Map();
globalThis.window = {
    eventDispatcher: { emit: (type, data) => emitted.push({ type, data }) },
    gameState: { globalVariables: {}, unlockedRooms: [] },
    npcManager: { getNPC: (id) => npcs.get(id) || null },
    npcBehaviorManager: { getBehavior: () => null }
};

const { initNPCHostileSystem, isNPCKOImmune } = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'systems/npc-sprites.js': STUB_NPC_SPRITES } }));
const sys = initNPCHostileSystem();
window.npcHostileSystem = sys;

const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK } }));

const actionsSrc = readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`);
const { applyActions } = await import(dataUrl(actionsSrc));

const { resolveObjectField } = await import(dataUrl(readFileSync(join(js, 'utils/conditional-text.js'), 'utf8')
    .split("'./parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`)));

const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };

// One punch landing on every NPC sprite in the room (cone check stubbed to "hit")
function punchEveryone(ids, { inCone = () => true } = {}) {
    window.player = { x: 0, y: 0, lastDirection: 'down', isAtlas: true };
    window.rooms = { office: { npcSprites: ids.map(npcId => ({ npcId, x: 10, y: -31, visible: true, body: { npcId } })) } };
    const damaged = [];
    const fake = { classifyHits: PlayerCombat.prototype.classifyHits, nearestHostile: PlayerCombat.prototype.nearestHostile,
        getCurrentModeConfig: () => ({ damage: 10 }),
        bodyOverlapsCone: (body) => inCone(body.npcId),
        applyDamage: (id, dmg) => { damaged.push(id); sys.damageNPC(id, dmg); },
        hitboxGraphics: null
    };
    quiet(() => PlayerCombat.prototype.checkForHits.call(fake));
    return damaged;
}

test('isNPCKOImmune reads the scenario key, true only for koImmune: true', () => {
    npcs.set('director', { id: 'director', koImmune: true });
    npcs.set('guard', { id: 'guard' });
    npcs.set('odd', { id: 'odd', koImmune: 'yes' });
    assert.equal(isNPCKOImmune('director'), true);
    assert.equal(sys.isNPCKOImmune('director'), true);
    assert.equal(isNPCKOImmune('guard'), false);
    assert.equal(isNPCKOImmune('odd'), false);
    assert.equal(isNPCKOImmune('nobody'), false);
});

test('a punch passes over a koImmune NPC: no damage, no hostility, only npc_shrugged_off', () => {
    emitted.length = 0;
    const damaged = punchEveryone(['director']);
    assert.deepEqual(damaged, []);
    assert.equal(sys.isNPCHostile('director'), false);
    assert.equal(sys.isNPCKO('director'), false);
    assert.deepEqual(emitted.map(e => e.type), ['npc_shrugged_off:director']);
    assert.deepEqual(emitted[0].data, { npcId: 'director' });
});

test('a koImmune NPC outside the cone or behind a wall emits nothing', () => {
    emitted.length = 0;
    punchEveryone(['director'], { inCone: () => false });
    assert.equal(emitted.length, 0, 'outside the cone');
    window.npcSightOcclusion = { isWallClearBetween: () => false };
    try { punchEveryone(['director']); } finally { delete window.npcSightOcclusion; }
    assert.equal(emitted.length, 0, 'behind a wall');
});

test('a koImmune NPC shrugs once per swing, and a held suspect swing emits no shrug', () => {
    emitted.length = 0;
    punchEveryone(['director', 'director']);
    assert.equal(emitted.filter(e => e.type === 'npc_shrugged_off:director').length, 1);
    emitted.length = 0;
    window.deductionRuntime = { fightGate: () => 'confirm', startFight: () => new Promise(() => {}) };
    try { punchEveryone(['director', 'guard']); } finally { delete window.deductionRuntime; }
    assert.equal(emitted.length, 0, `held swing, got ${emitted.map(e => e.type).join(', ')}`);
});

test('the same punch still turns and hurts an ordinary NPC beside it', () => {
    emitted.length = 0;
    const damaged = punchEveryone(['director', 'guard']);
    assert.deepEqual(damaged, ['guard']);
    assert.equal(sys.isNPCHostile('guard'), true);
    assert.ok(emitted.some(e => e.type === 'npc_attacked:guard'));
    assert.ok(!emitted.some(e => e.type === 'npc_attacked:director'));
    assert.ok(emitted.some(e => e.type === 'npc_shrugged_off:director'));
});

test('damageNPC refuses a koImmune NPC, so no npc_ko, globalVarOnKO or taskOnKO', () => {
    npcs.set('director', { id: 'director', koImmune: true, globalVarOnKO: 'director_ko', taskOnKO: 't' });
    emitted.length = 0;
    const r = quiet(() => sys.damageNPC('director', 9999));
    assert.equal(r, false);
    assert.equal(sys.isNPCKO('director'), false);
    assert.equal(window.gameState.globalVariables.director_ko, undefined);
    assert.deepEqual(emitted, []);
});

test('the unlock_door action emits door_unlocked with connectedRoom, as a player unlock does', () => {
    emitted.length = 0;
    quiet(() => applyActions([{ type: 'unlock_door', room_id: 'vault' }], { source: 'flag' }));
    const e = emitted.find(x => x.type === 'door_unlocked');
    assert.ok(e, 'door_unlocked emitted');
    assert.equal(e.data.connectedRoom, 'vault');
    assert.equal(e.data.roomId, 'vault');
});

test('player door unlocks emit door_unlocked with roomId and connectedRoom (unlock-system.js)', () => {
    const src = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
    assert.match(src, /emit\('door_unlocked', \{\s*roomId: doorProps\.roomId,\s*connectedRoom: doorProps\.connectedRoom/);
});

test('a countdown display: observationVariants pick the text from a global', () => {
    const obj = {
        observations: 'RELEASE IN 04:00',
        observationVariants: [
            { condition: "globalVars.release_clock === 'released'", value: 'RELEASED' },
            { condition: "globalVars.release_clock === 'short'", value: 'RELEASE IN 01:45' }
        ],
        text: 'Timer idle.',
        textVariants: [{ condition: "globalVars.release_clock === 'released'", value: 'Timer expired.' }]
    };
    assert.equal(resolveObjectField(obj, 'observations', null, { release_clock: 'long' }), 'RELEASE IN 04:00');
    assert.equal(resolveObjectField(obj, 'observations', null, { release_clock: 'short' }), 'RELEASE IN 01:45');
    assert.equal(resolveObjectField(obj, 'observations', null, { release_clock: 'released' }), 'RELEASED');
    assert.equal(resolveObjectField(obj, 'text', null, { release_clock: 'released' }), 'Timer expired.');
    assert.equal(resolveObjectField(obj, 'text', null, {}), 'Timer idle.');
});
