// "nonCombatant": true NPCs (a bed-bound patient, a child) are not punch targets. The real
// player-combat.js swing and npc-hostile.js run: a cone swing covering a non-combatant and a calm
// NPC hits only the calm one; the non-combatant takes no damage, emits no npc_attacked, never
// turns hostile, takes no cleave share and never enters the throw snapshot.
// Run with: node test/js/npc-noncombatant.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

const emitted = [];
const npcs = new Map();
globalThis.window = {
    eventDispatcher: { emit: (type, data) => emitted.push({ type, data }) },
    gameState: { globalVariables: {}, unlockedRooms: [] },
    npcManager: { getNPC: (id) => npcs.get(id) || null },
    npcBehaviorManager: { getBehavior: () => null }
};

const { initNPCHostileSystem, isNPCNonCombatant } = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'systems/npc-sprites.js': STUB_NPC_SPRITES } }));
const sys = initNPCHostileSystem();
window.npcHostileSystem = sys;
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK } }));

const quiet = (fn) => { const l = console.log; const w = console.warn; console.log = () => {}; console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };

npcs.set('patient', { id: 'patient', nonCombatant: true, globalVarOnKO: 'patient_ko' });
npcs.set('nurse', { id: 'nurse' });
npcs.set('stringly', { id: 'stringly', nonCombatant: 'true' });

function swing(ids, seen = null) {
    window.player = { x: 0, y: 0, lastDirection: 'down', isAtlas: true };
    window.rooms = { ward: { npcSprites: ids.map(npcId => ({ npcId, x: 10, y: -31, visible: true, body: { npcId } })) } };
    const damaged = [];
    const fake = {
        classifyHits: (hits) => { if (seen) seen.push(...hits.map(h => h.npcId)); return PlayerCombat.prototype.classifyHits.call(fake, hits); },
        getCurrentModeConfig: () => ({ damage: 10 }),
        bodyOverlapsCone: () => true,
        applyDamage: (id, dmg) => { damaged.push(id); sys.damageNPC(id, dmg); },
        hitboxGraphics: null
    };
    quiet(() => PlayerCombat.prototype.checkForHits.call(fake));
    return damaged;
}

test('isNPCNonCombatant reads the scenario key: only a Boolean true counts', () => {
    assert.equal(isNPCNonCombatant('patient'), true);
    assert.equal(sys.isNPCNonCombatant('patient'), true);
    assert.equal(isNPCNonCombatant('nurse'), false);
    assert.equal(isNPCNonCombatant('stringly'), false);
    assert.equal(isNPCNonCombatant('nobody'), false);
});

test('a swing covering a non-combatant and a calm NPC hits only the calm one', () => {
    emitted.length = 0;
    const damaged = swing(['patient', 'nurse']);
    assert.deepEqual(damaged, ['nurse']);
    assert.equal(sys.isNPCHostile('nurse'), true, 'the calm NPC turns hostile');
    assert.equal(sys.getState('nurse').currentHP < sys.getState('nurse').maxHP, true, 'and takes damage');
    assert.equal(sys.isNPCHostile('patient'), false);
    assert.equal(sys.getState('patient').currentHP, sys.getState('patient').maxHP);
    assert.ok(emitted.some(e => e.type === 'npc_attacked:nurse'));
    assert.ok(!emitted.some(e => e.type.includes('patient')), `no event names the patient, got ${emitted.map(e => e.type)}`);
});

test('a swing at only a non-combatant does nothing: no damage, no hostility, no events, no shrug', () => {
    emitted.length = 0;
    assert.deepEqual(swing(['patient']), []);
    assert.equal(sys.isNPCHostile('patient'), false);
    assert.equal(sys.isNPCKO('patient'), false);
    assert.deepEqual(emitted, []);
});

test('a non-Boolean nonCombatant is an ordinary NPC: it is hit', () => {
    assert.deepEqual(swing(['stringly']), ['stringly']);
});

test('the cleave count excludes a non-combatant: it is not in the hits handed to classifyHits', () => {
    const seen = [];
    swing(['patient', 'nurse'], seen);
    assert.deepEqual(seen, ['nurse']);
});

test('setNPCHostile(nonCombatant, true) is refused and logs once; calm is allowed', () => {
    const warns = [];
    const w = console.warn;
    console.warn = (m) => warns.push(m);
    try {
        assert.equal(sys.setNPCHostile('patient', true), false);
        assert.equal(sys.setNPCHostile('patient', true), false);
    } finally { console.warn = w; }
    assert.equal(sys.isNPCHostile('patient'), false);
    assert.equal(warns.length, 1, 'logged once');
    assert.notEqual(quiet(() => sys.setNPCHostile('patient', false)), false);
});

test('damageNPC refuses a non-combatant: no HP loss, no KO, no npc_ko, no globalVarOnKO', () => {
    emitted.length = 0;
    assert.equal(quiet(() => sys.damageNPC('patient', 9999)), false);
    assert.equal(sys.isNPCKO('patient'), false);
    assert.equal(window.gameState.globalVariables.patient_ko, undefined);
    assert.deepEqual(emitted, []);
});

test('landPunch on a non-combatant named directly (the deduction-fight path) returns at once', async () => {
    const { landPunch } = await import(engineModuleUrl('systems/player-combat.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK } }));
    emitted.length = 0;
    const hits = [];
    quiet(() => landPunch({ applyDamage: (id, d) => hits.push(id) }, 'patient', 10, undefined, null, 'jab'));
    quiet(() => landPunch({ applyDamage: (id, d) => hits.push(id) }, 'patient', 10, false, null, 'jab'));
    assert.deepEqual(hits, []);
    assert.deepEqual(emitted, []);
    assert.equal(sys.isNPCHostile('patient'), false);
});

test('the facing and throw-snapshot scans skip a non-combatant even if its state says hostile', () => {
    sys.getState('patient').isHostile = true; // forced: a stale restored record
    try {
        window.player = { x: 0, y: 0, lastDirection: 'down', isAtlas: true };
        window.rooms = { ward: { npcSprites: [{ npcId: 'patient', x: 10, y: 0, visible: true, body: {} }] } };
        const pc = Object.create(PlayerCombat.prototype);
        // control: the same scan does find an ordinary hostile standing there
        sys.getState('nurse').isHostile = true;
        window.rooms.ward.npcSprites.push({ npcId: 'nurse', x: 10, y: 0, visible: true, body: {} });
        assert.equal(quiet(() => pc.nearestHostile(200))?.npcId, 'nurse');
        window.rooms.ward.npcSprites.pop();
        sys.getState('nurse').isHostile = false;
        assert.equal(quiet(() => pc.nearestHostile(200)), null);
        sys.getState('patient').bystander = false;
        window.npcCombat = { isOpenNow: () => true };
        const t = quiet(() => PlayerCombat.prototype.makeThrow.call({ comboCarry: null, sceneNow: () => 0 }, 0, true));
        assert.equal(t.snapshot.has('patient'), false);
    } finally {
        sys.getState('patient').isHostile = false;
        delete window.npcCombat;
    }
});
