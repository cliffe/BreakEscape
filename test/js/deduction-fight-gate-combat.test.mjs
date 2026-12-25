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

const hostileUrl = engineModuleUrl('systems/npc-hostile.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'systems/npc-sprites.js': STUB_NPC_SPRITES } });
const { initNPCHostileSystem, isNPCKOImmune } = await import(hostileUrl);
const sys = initNPCHostileSystem();
window.npcHostileSystem = sys;

const { PlayerCombat, punchOrigin } = await import(engineModuleUrl('systems/player-combat.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK } }));

const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const tick = () => new Promise((r) => setTimeout(r, 0));

let damaged = [];
let carried = {}; // what the PlayerCombat keeps from one swing to the next
let reach = true; // the cone check, for the punch and for the fresh hit after "Fight"
// One punch landing on every listed NPC (cone stubbed to "hit"); sprites at x = distance from the player
function punch(sprites) {
    window.player = { x: 0, y: 0, lastDirection: 'down', isAtlas: true };
    window.rooms = { hall: { npcSprites: sprites.map(([npcId, x]) => ({ npcId, x, y: -31, visible: true, body: {} })) } };
    damaged = [];
    const fake = {
        getCurrentModeConfig: () => ({ damage: 10 }),
        bodyOverlapsCone: () => reach,
        nearestHostile: PlayerCombat.prototype.nearestHostile,
        stillInReach: PlayerCombat.prototype.stillInReach, classifyHits: PlayerCombat.prototype.classifyHits,
        applyDamage: (id, dmg) => { damaged.push(id); sys.damageNPC(id, dmg); },
        hitboxGraphics: null,
        ...carried
    };
    quiet(() => PlayerCombat.prototype.checkForHits.call(fake));
    carried = { lastFoeDownAt: fake.lastFoeDownAt };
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
const reset = () => { carried = {}; held.clear(); heldNotices.length = 0; emitted.length = 0; delete window.deductionRuntime; };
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
    // the fight is on: the next swing hits the opponent and skips the calm suspect, with no new question
    punch([['ded_c', 8], ['ded_d', 25]]);
    assert.deepEqual(f.asked, ['ded_c']);
    assert.deepEqual(damaged, ['ded_c']);
    assert.equal(sys.isNPCHostile('ded_d'), false);
});

test('presses left over from a fight just won ask nothing; a punch thrown later does', () => {
    reset();
    for (const id of ['foe_ko', 'ded_ko']) npcs.set(id, { id });
    sys.setNPCHostile('foe_ko', true);
    const f = stubRuntime(new Set(['ded_ko']), { started: false, reason: 'not yet' });
    for (let i = 0; i < 100 && !sys.isNPCKO('foe_ko'); i++) punch([['foe_ko', 8]]);
    assert.equal(sys.isNPCKO('foe_ko'), true);
    assert.ok(carried.lastFoeDownAt > 0);
    punch([['ded_ko', 8]]);
    assert.deepEqual(f.asked, []);
    assert.deepEqual(damaged, []);
    assert.equal(sys.isNPCHostile('ded_ko'), false);
    assert.equal(named('ded_ko').length, 0);
    carried.lastFoeDownAt -= 2500;
    punch([['ded_ko', 8]]);
    assert.deepEqual(f.asked, ['ded_ko']);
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
    assert.deepEqual(emitted.map((e) => e.type), ['npc_shrugged_off:witness'], 'a shrug, never npc_attacked');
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
function realPunch(sprites, runtime, at = { x: 100, y: 100, lastDirection: 'down' }) {
    window.player = { ...at, height: 80 }; // no isAtlas: the live player has none
    const body = (x, y, w = 18, h = 10) => ({ left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2, width: w, height: h });
    const made = sprites.map(([npcId, x, y, w, h]) => ({ npcId, x, y, visible: true, body: body(x, y, w, h) }));
    window.rooms = { hall: { npcSprites: made } };
    window.player.body = { ...body(at.x, at.y + 31), center: { x: at.x, y: at.y + 31 }, halfHeight: 5, offset: { x: 31, y: 66 } }; // the feet, for the wall test
    window.deductionRuntime = runtime;
    damaged = [];
    const pc = Object.create(PlayerCombat.prototype);
    pc.getCurrentModeConfig = () => ({ damage: 10 });
    pc.applyDamage = (id, dmg) => { damaged.push(id); sys.damageNPC(id, dmg); };
    pc.hitboxGraphics = null;
    quiet(() => pc.checkForHits());
    return made;
}
test('the punch starts at the feet of the live player, which has no isAtlas flag', () => {
    const live = (over = {}) => ({ x: 100, y: 100, height: 80, body: { width: 18, height: 10, offset: { x: 31, y: 66 } }, ...over });
    assert.deepEqual(punchOrigin(live()), { x: 100, y: 131 });
    // legacy 64px sprite: same feet as before
    assert.deepEqual(punchOrigin(live({ height: 64, body: { width: 18, height: 10, offset: { x: 23, y: 50 } } })), { x: 100, y: 123 });
    // a body or a height that cannot be read falls back
    assert.deepEqual(punchOrigin(live({ height: undefined })), { x: 100, y: 123 });
});
test('a creature level with the feet at the edge of reach is hit (lodge terrace, west wall)', () => {
    // Measured live: player (366.5, 42.5) facing right, creature's body centre (392.5, 84.3), 20x10. HP never moved.
    reset();
    npcs.set('deep_w', { id: 'deep_w' });
    realPunch([['deep_w', 392.5, 84.3, 20]], { fightGate: () => 'pass' }, { x: 366.5, y: 42.5, lastDirection: 'right' });
    assert.deepEqual(damaged, ['deep_w']);
});
test('a foe stopped at a 40 px attack range is hit from every side, and one well past it from none', () => {
    // [facing, unit x, unit y] from the player's feet at (100, 131) to the foe's body centre; 20x10 body, 40x14 for a 128 px boss
    const sides = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
    for (const [w, h, reach] of [[20, 10, 40], [40, 14, 39]]) {
        for (const [lastDirection, ux, uy] of sides) {
            for (const [d, hit] of [[reach, true], [reach + 14, false]]) {
                reset();
                npcs.set('foe_side', { id: 'foe_side' });
                sys.setNPCHostile('foe_side', true);
                realPunch([['foe_side', 100 + ux * d, 131 + uy * d, w, h]], { fightGate: () => 'pass' }, { x: 100, y: 100, lastDirection });
                assert.deepEqual(damaged, hit ? ['foe_side'] : [], `${w}x${h} body, ${lastDirection}, ${d} px`);
            }
        }
    }
});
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

// Mid-fight: a calm suspect standing by is never asked about, hurt, turned or named in an event
test('mid-fight, hostile in the swing: the opponent is hit, the calm suspect is dropped', () => {
    reset();
    for (const id of ['ded_m', 'foe_m']) npcs.set(id, { id });
    sys.setNPCHostile('foe_m', true);
    emitted.length = 0;
    const f = stubRuntime(new Set(['ded_m']), { started: true });
    punch([['ded_m', 8], ['foe_m', 20]]);
    assert.deepEqual(damaged, ['foe_m']);
    assert.deepEqual(f.asked, []);
    assert.equal(sys.isNPCHostile('ded_m'), false);
    assert.equal(named('ded_m').length, 0);
});

test('mid-fight, the opponent close by but outside the cone: a punch at a calm suspect does nothing', () => {
    reset();
    for (const id of ['ded_n', 'foe_n']) npcs.set(id, { id });
    sys.setNPCHostile('foe_n', true);
    emitted.length = 0;
    const f = stubRuntime(new Set(['ded_n']), { started: true });
    realPunch([['ded_n', 100, 153], ['foe_n', 100, 60]], window.deductionRuntime); // foe_n is behind the player
    assert.deepEqual(damaged, []);
    assert.deepEqual(f.asked, []);
    assert.equal(sys.isNPCHostile('ded_n'), false);
    assert.equal(named('ded_n').length, 0);
});

test('an opponent far off or knocked out is no fight: the confirm opens as before', () => {
    reset();
    for (const id of ['ded_o', 'foe_far', 'foe_down']) npcs.set(id, { id });
    sys.setNPCHostile('foe_far', true);
    sys.setNPCHostile('foe_down', true);
    quiet(() => sys.damageNPC('foe_down', 10000));
    assert.equal(sys.isNPCKO('foe_down'), true);
    const f = stubRuntime(new Set(['ded_o']), 'wait');
    realPunch([['ded_o', 100, 153], ['foe_far', 100, 600], ['foe_down', 100, 60]], window.deductionRuntime);
    assert.deepEqual(f.asked, ['ded_o']);
    assert.deepEqual(damaged, []);
});

// The foe after a landed punch: knocked well past punch reach, the fight still on. The foe stands behind the
// player (at (100, 100), facing down), the calm suspect in the cone.
function besideFoe(foeDistance, npc = {}) {
    reset();
    npcs.set('ded_q', { id: 'ded_q' });
    npcs.set('foe_q', { id: 'foe_q', ...npc });
    sys.setNPCHostile('foe_q', true);
    emitted.length = 0;
    const f = stubRuntime(new Set(['ded_q']), 'wait');
    realPunch([['ded_q', 100, 153], ['foe_q', 100, 100 - foeDistance]], window.deductionRuntime);
    assert.deepEqual(damaged, []);
    assert.equal(sys.isNPCHostile('ded_q'), false);
    return f.asked;
}
for (const d of [100, 150]) {
    test(`mid-fight, the opponent knocked back to ${d} px: the calm suspect is still dropped`, () => {
        assert.deepEqual(besideFoe(d), []);
        assert.equal(named('ded_q').length, 0);
    });
}
test('an opponent 250 px off is no fight: the confirm opens', () => {
    assert.deepEqual(besideFoe(250), ['ded_q']);
});
test('an opponent behind a wall is no fight: the confirm opens', () => {
    // only the line to the foe (above the player's feet) is blocked
    window.npcSightOcclusion = { isWallClearBetween: (from, to) => to.y >= 131 };
    try { assert.deepEqual(besideFoe(100), ['ded_q']); }
    finally { delete window.npcSightOcclusion; }
});
test('a hostile held asleep is no fight: the confirm opens', () => {
    window.npcBehaviorManager.isWakeHeld = (id) => id === 'foe_q';
    try { assert.deepEqual(besideFoe(60), ['ded_q']); }
    finally { delete window.npcBehaviorManager.isWakeHeld; }
});
test('a hostile that gave up its chase is no fight; one still chasing is', () => {
    const real = window.npcBehaviorManager.getBehavior;
    let gaveUp = true;
    window.npcBehaviorManager.getBehavior = (id) => (id === 'foe_q' ? { _gaveUpChase: gaveUp } : real?.call(window.npcBehaviorManager, id));
    try {
        assert.deepEqual(besideFoe(100), ['ded_q']);
        gaveUp = false;
        assert.deepEqual(besideFoe(100), []);
    } finally { window.npcBehaviorManager.getBehavior = real; }
});
test('a koImmune hostile is no fight: the confirm opens', () => {
    assert.deepEqual(besideFoe(60, { koImmune: true }), ['ded_q']);
});
