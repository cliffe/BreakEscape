// EP1 (lodge plan §8.1, d17): the first-punch confirm, combat's side (player-combat.js checkForHits).
// A swing with a gated case suspect in it is held whole (no damage, no hostility, no npc_attacked for
// anyone), one confirm for the nearest gated suspect; on started: true a fresh hit lands on that suspect
// only. No deduction runtime (a scenario without a case, m01's Derek), a hostile suspect, a koImmune
// witness: the punch is unchanged. The runtime is stubbed here; deduction-fight-gate.test.mjs tests it.
// Run with: bin/test-js test/js/deduction-fight-gate-combat.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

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

const configUrl = dataUrl(readFileSync(join(js, 'config/combat-config.js'), 'utf8'));
const eventsUrl = dataUrl(readFileSync(join(js, 'events/combat-events.js'), 'utf8'));
const hostileSrc = readFileSync(join(js, 'systems/npc-hostile.js'), 'utf8')
    .split("'../config/combat-config.js'").join(`'${configUrl}'`)
    .split("'../utils/constants.js'").join(`'${dataUrl('export const overheadLift = () => 0;')}'`)
    .split("'../events/combat-events.js'").join(`'${eventsUrl}'`)
    .split("'../utils/global-condition.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/utils/global-condition.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-config.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-config.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
    .split("'./interaction-walls.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/interaction-walls.js'), 'utf8'))}'`);
const { initNPCHostileSystem, isNPCKOImmune } = await import(dataUrl(hostileSrc));
const sys = initNPCHostileSystem();
window.npcHostileSystem = sys;

const combatSrc = readFileSync(join(js, 'systems/player-combat.js'), 'utf8')
    .split("'../config/combat-config.js'").join(`'${configUrl}'`)
    .split("'../utils/constants.js'").join(`'${dataUrl('export const overheadLift = () => 0;')}'`)
    .split("'../utils/knockback.js'").join(`'${dataUrl('export function applyKnockback() {} export function punchKnockbackFor() { return null; }')}'`)
    .split("'./fight-styles.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/fight-styles.js'), 'utf8'))}'`)
    .split("'./combat-feedback.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/combat-feedback.js'), 'utf8'))}'`)
    .split("'./npc-attack-guard.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/npc-attack-guard.js'), 'utf8'))}'`)
    .split("'./interaction-walls.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/interaction-walls.js'), 'utf8'))}'`);
const { PlayerCombat, punchOrigin } = await import(dataUrl(combatSrc));

const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const tick = () => new Promise((r) => setTimeout(r, 0));

let damaged = [];
let reach = true; // the cone check, for the punch and for the fresh hit after "Fight"
// One punch landing on every listed NPC (cone stubbed to "hit"); sprites at x = distance from the player
function punch(sprites) {
    window.player = { x: 0, y: 0, lastDirection: 'down', isAtlas: true };
    window.rooms = { hall: { npcSprites: sprites.map(([npcId, x]) => ({ npcId, x, y: -31, visible: true, body: {} })) } };
    damaged = [];
    const fake = {
        getCurrentModeConfig: () => ({ damage: 10 }),
        bodyOverlapsCone: () => reach,
        stillInReach: PlayerCombat.prototype.stillInReach,
        applyDamage: (id, dmg) => { damaged.push(id); sys.damageNPC(id, dmg); },
        hitboxGraphics: null
    };
    quiet(() => PlayerCombat.prototype.checkForHits.call(fake));
}
// A stub deduction runtime: the gate from a set of suspects, startFight answering as told
const held = new Set();
const heldNotices = [];
function stubRuntime(suspects, answer) {
    const asked = [];
    let resolveFight;
    window.deductionRuntime = {
        fightGate: (id) => (held.has(id) ? 'hold' : suspects.has(id) && !sys.isNPCHostile(id) ? 'confirm' : 'pass'),
        fightHeld: (id) => heldNotices.push(id),
        startFight: (id) => { asked.push(id); return answer === 'wait' ? new Promise((r) => { resolveFight = r; }) : Promise.resolve(answer); }
    };
    return { asked, resolve: (v) => resolveFight(v) };
}
const reset = () => { held.clear(); heldNotices.length = 0; emitted.length = 0; delete window.deductionRuntime; };
const named = (id) => emitted.filter((e) => e.type.includes(id)).map((e) => e.type);

test('no case (no deduction runtime): a calm NPC turns hostile and is hurt at once, as before (m01 Derek)', () => {
    reset();
    npcs.set('derek', { id: 'derek' });
    punch([['derek', 10]]);
    assert.deepEqual(damaged, ['derek']);
    assert.equal(sys.isNPCHostile('derek'), true);
    assert.ok(emitted.some((e) => e.type === 'npc_attacked:derek' && e.data.wasFriendly === true));
});

test('a case, but not a suspect: unchanged, and startFight is never called', () => {
    reset();
    npcs.set('porter', { id: 'porter' });
    const f = stubRuntime(new Set(['ded_a']), { started: true });
    punch([['porter', 10]]);
    assert.deepEqual(damaged, ['porter']);
    assert.deepEqual(f.asked, []);
});

test('a suspect in the swing holds it whole: no damage, no hostility, no npc_attacked for anyone; one confirm, for the nearest', async () => {
    reset();
    for (const id of ['ded_a', 'ded_b', 'bystander']) npcs.set(id, { id });
    const f = stubRuntime(new Set(['ded_a', 'ded_b']), 'wait');
    punch([['bystander', 5], ['ded_b', 30], ['ded_a', 12]]);
    assert.deepEqual(damaged, []);
    for (const id of ['ded_a', 'ded_b', 'bystander']) assert.equal(sys.isNPCHostile(id), false, id);
    assert.equal(emitted.filter((e) => e.type.startsWith('npc_attacked')).length, 0);
    assert.deepEqual(f.asked, ['ded_a']);
    // "Not yet": nothing lands
    f.resolve({ started: false, reason: 'not yet' });
    await tick(); await tick();
    assert.deepEqual(damaged, []);
    assert.equal(sys.isNPCHostile('ded_a'), false);
});

test('"Fight" recorded: a fresh hit lands on that suspect only (hostile, npc_attacked, damage)', async () => {
    reset();
    for (const id of ['ded_c', 'ded_d']) npcs.set(id, { id });
    const f = stubRuntime(new Set(['ded_c', 'ded_d']), 'wait');
    punch([['ded_d', 25], ['ded_c', 8]]);
    assert.deepEqual(f.asked, ['ded_c']);
    f.resolve({ started: true });
    await tick(); await tick();
    assert.deepEqual(damaged, ['ded_c']);
    assert.equal(sys.isNPCHostile('ded_c'), true);
    assert.equal(sys.isNPCHostile('ded_d'), false);
    assert.deepEqual(named('npc_attacked:ded_c'), ['npc_attacked:ded_c']);
    assert.equal(named('npc_attacked:ded_d').length, 0);
    // the next swing asks about the next one; the hostile one is no longer gated
    punch([['ded_c', 8], ['ded_d', 25]]);
    assert.deepEqual(f.asked, ['ded_c', 'ded_d']);
    assert.deepEqual(damaged, []);
});

test('a refused or unanswered verdict: no fight', async () => {
    reset();
    npcs.set('ded_e', { id: 'ded_e' });
    const f = stubRuntime(new Set(['ded_e']), { started: false, reason: 'case closed' });
    punch([['ded_e', 8]]);
    await tick(); await tick();
    assert.deepEqual(f.asked, ['ded_e']);
    assert.deepEqual(damaged, []);
    assert.equal(sys.isNPCHostile('ded_e'), false);
});

test('a suspect already hostile is hit as before, with no confirm', () => {
    reset();
    npcs.set('ded_f', { id: 'ded_f' });
    sys.setNPCHostile('ded_f', true);
    emitted.length = 0;
    const f = stubRuntime(new Set(['ded_f']), { started: true });
    punch([['ded_f', 8]]);
    assert.deepEqual(damaged, ['ded_f']);
    assert.deepEqual(f.asked, []);
});

test('a koImmune witness never reaches the gate', () => {
    reset();
    npcs.set('witness', { id: 'witness', koImmune: true });
    let gated = 0;
    window.deductionRuntime = { fightGate: () => { gated++; return 'confirm'; }, startFight: () => Promise.resolve({ started: true }) };
    punch([['witness', 8]]);
    assert.equal(gated, 0);
    assert.deepEqual(damaged, []);
    assert.equal(emitted.length, 0);
});

test('EP1-R1-3: "Fight" recorded but the suspect has moved out of reach: hostile and npc_attacked, no damage', async () => {
    reset();
    npcs.set('ded_g', { id: 'ded_g' });
    const f = stubRuntime(new Set(['ded_g']), 'wait');
    punch([['ded_g', 8]]);
    reach = false;
    try {
        f.resolve({ started: true });
        await tick(); await tick();
    } finally { reach = true; }
    assert.deepEqual(damaged, []);
    assert.equal(sys.isNPCHostile('ded_g'), true);
    assert.deepEqual(named('npc_attacked:ded_g'), ['npc_attacked:ded_g']);
});

// EP1-R2-1: the fresh hit after "Fight" measures from the feet with the REAL cone (no stub): nobody moved, it lands;
// moved out of reach, it does not. A real PlayerCombat instance, so bodyOverlapsCone / isInCone are the shipped code.
function realPunch(sprites, runtime) {
    window.player = { x: 100, y: 100, lastDirection: 'down', isAtlas: true };
    const body = (x, y) => ({ left: x - 9, right: x + 9, top: y - 5, bottom: y + 5, width: 18, height: 10 });
    const made = sprites.map(([npcId, x, y]) => ({ npcId, x, y, visible: true, body: body(x, y) }));
    window.rooms = { hall: { npcSprites: made } };
    window.deductionRuntime = runtime;
    damaged = [];
    const pc = Object.create(PlayerCombat.prototype);
    pc.getCurrentModeConfig = () => ({ damage: 10 });
    pc.applyDamage = (id, dmg) => { damaged.push(id); sys.damageNPC(id, dmg); };
    pc.hitboxGraphics = null;
    quiet(() => pc.checkForHits());
    return made;
}
test('EP1-R2-1: real cone, nobody moved: the hit after "Fight" lands; the origin is the feet', async () => {
    reset();
    npcs.set('ded_h', { id: 'ded_h' });
    assert.deepEqual(punchOrigin({ x: 100, y: 100, isAtlas: true }), { x: 100, y: 131 });
    assert.deepEqual(punchOrigin({ x: 100, y: 100 }), { x: 100, y: 123 });
    let resolve;
    // 22 px below the feet, facing down: in the cone from the feet, outside it from the sprite centre
    realPunch([['ded_h', 100, 153]], { fightGate: () => 'confirm', startFight: () => new Promise((r) => { resolve = r; }) });
    assert.deepEqual(damaged, []);
    resolve({ started: true });
    await tick(); await tick();
    assert.deepEqual(damaged, ['ded_h']);
    assert.equal(sys.isNPCHostile('ded_h'), true);
});
test('EP1-R2-1: real cone, the suspect stepped 40 px away during the confirm: hostile, npc_attacked, no damage', async () => {
    reset();
    npcs.set('ded_i', { id: 'ded_i' });
    let resolve;
    const made = realPunch([['ded_i', 100, 153]], { fightGate: () => 'confirm', startFight: () => new Promise((r) => { resolve = r; }) });
    const s = made[0];
    s.y += 40; s.body = { left: 91, right: 109, top: 188, bottom: 198, width: 18, height: 10 };
    resolve({ started: true });
    await tick(); await tick();
    assert.deepEqual(damaged, []);
    assert.equal(sys.isNPCHostile('ded_i'), true);
    assert.deepEqual(named('npc_attacked:ded_i'), ['npc_attacked:ded_i']);
});

test('EP1-R3-2: a suspect whose fight is pending is dropped from the swing; a hostile NPC beside them is still hit, no new confirm', () => {
    reset();
    for (const id of ['ded_p', 'foe']) npcs.set(id, { id });
    sys.setNPCHostile('foe', true);
    const f = stubRuntime(new Set(['ded_p']), 'wait');
    held.add('ded_p');
    punch([['ded_p', 8], ['foe', 20]]);
    assert.deepEqual(damaged, ['foe']);
    assert.deepEqual(f.asked, []);
    assert.deepEqual(heldNotices, ['ded_p']);
    assert.equal(sys.isNPCHostile('ded_p'), false);
    assert.equal(named('npc_attacked:ded_p').length, 0);
});
