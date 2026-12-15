// 7.1d (m05 D5, m07 U11): Respawn after a knockout resets hostile NPCs that
// aren't knocked out (calm, full health; back at their posts after the reload).
// A KO'd NPC stays down, so its dropped items stay dropped; an NPC that wasn't
// KO'd keeps its itemsHeld. game-over-screen.js saves the reset before reloading.
// Run with: node --test test/js/npc-respawn-reset.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { saveKoSpot, takeKoSpot, createKoTrail, npcWakeEntry } from '../../public/break_escape/js/core/ko-respawn.js';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const emitted = [];
const behaviors = new Map();
const npcs = new Map();
globalThis.window = {
    eventDispatcher: { emit: (name, data) => emitted.push({ name, data }) },
    gameState: { globalVariables: {} },
    npcBehaviorManager: { getBehavior: (id) => behaviors.get(id) || null },
    npcManager: { getNPC: (id) => npcs.get(id) || null }
};
const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };

const configUrl = dataUrl(readFileSync(join(js, 'config/combat-config.js'), 'utf8'));
const eventsUrl = dataUrl(readFileSync(join(js, 'events/combat-events.js'), 'utf8'));
const hostileSrc = readFileSync(join(js, 'systems/npc-hostile.js'), 'utf8')
    .split("'../config/combat-config.js'").join(`'${configUrl}'`)
    .split("'../events/combat-events.js'").join(`'${eventsUrl}'`)
    .split("'../utils/global-condition.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/utils/global-condition.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-config.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-config.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./glancing-hits.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/glancing-hits.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-phases.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-phases.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
    .split("'./interaction-walls.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/interaction-walls.js'), 'utf8'))}'`);
const { initNPCHostileSystem } = await import(dataUrl(hostileSrc));
const { parseHostileConfig } = await import(dataUrl(readFileSync(join(js, 'systems/hostile-config.js'), 'utf8')));
// sessionStorage stand-in for the keep list (node has none)
const memory = new Map();
globalThis.sessionStorage = {
    getItem: (k) => (memory.has(k) ? memory.get(k) : null),
    setItem: (k, v) => memory.set(k, String(v)),
    removeItem: (k) => memory.delete(k)
};
window.breakEscapeConfig = { gameId: 7 };
const KEEP_KEY = 'break_escape_keep_hostile_on_respawn';
const sys = quiet(() => initNPCHostileSystem());

test('a hurt hostile that is not KO is calm and at full health after the reset', () => {
    const hollis = { config: { hostile: {} }, hostile: true };
    behaviors.set('hollis', hollis);
    npcs.set('hollis', { id: 'hollis', itemsHeld: [{ id: 'ops_keycard', type: 'keycard' }] });
    quiet(() => { sys.setNPCHostile('hollis', true); sys.damageNPC('hollis', 40); });

    // Knocked out (its items were dropped at the KO): it must stay down
    npcs.set('park', { id: 'park', itemsHeld: [] });
    quiet(() => { sys.setNPCHostile('park', true); sys.damageNPC('park', 10_000); });

    sys.setNPCHostile('calm_clerk', false);

    emitted.length = 0;
    const reset = quiet(() => sys.resetHostilesForRespawn());

    assert.deepEqual(reset, ['hollis']);
    assert.equal(sys.isNPCHostile('hollis'), false);
    assert.equal(hollis.hostile, false, 'the behavior agrees');
    assert.equal(sys.getState('hollis').currentHP, sys.getState('hollis').maxHP);
    assert.deepEqual(sys.exportHostility().hollis, { hostile: false, ko: false }, 'saved calm, no stale HP');
    assert.deepEqual(npcs.get('hollis').itemsHeld, [{ id: 'ops_keycard', type: 'keycard' }], 'still holds its items');

    assert.equal(sys.isNPCKO('park'), true, 'a KO stays down');
    assert.deepEqual(sys.exportHostility().park, { hostile: true, ko: true });
    assert.deepEqual(emitted, [
        { name: 'npc_hostile_state_changed', data: { npcId: 'hollis', isHostile: false, reset: true } }
    ], 'one calm event for the NPC that was reset; none for the KO or the calm clerk');
});

test('an NPC the scenario starts hostile goes back to hostile, at full health', () => {
    behaviors.set('sentry', { config: { hostile: { startHostile: true } }, hostile: true });
    quiet(() => { sys.setNPCHostile('sentry', true); sys.damageNPC('sentry', 30); });
    emitted.length = 0;
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(emitted.some((e) => e.data.npcId === 'sentry'), false, 'still hostile: no event');
    assert.equal(sys.isNPCHostile('sentry'), true);
    assert.deepEqual(sys.exportHostility().sentry, { hostile: true, ko: false });
});

test('hostility restored from a save but never loaded is reset too', () => {
    quiet(() => sys.restoreHostility({ vault_guard: { hostile: true, ko: false, hp: 20, maxHP: 100 } }));
    quiet(() => sys.resetHostilesForRespawn());
    assert.deepEqual(sys.exportHostility().vault_guard, { hostile: false, ko: false });
});

test('game-over Respawn resets and saves before it reloads', () => {
    const screen = readFileSync(join(js, 'ui/game-over-screen.js'), 'utf8');
    const restart = screen.slice(screen.indexOf('async restart() {'), screen.indexOf('mainMenu() {'));
    const resetAt = restart.indexOf('resetHostilesForRespawn');
    const syncAt = restart.indexOf('window.stateSync.sync()');
    const reloadAt = restart.indexOf('window.location.href = url.toString()');
    assert.ok(resetAt > 0 && syncAt > resetAt && reloadAt > syncAt);
});

// Boss phases (combat slice 7): a respawn and the phase a boss is in
const phased = (extra = {}) => ({ authored: true, maxHP: 100, attackDamage: 10,
    phases: [{ atHPFraction: 0.66, set: { attackDamage: 12 } }, { atHPFraction: 0.33, set: { attackDamage: 14 } }], ...extra });
const bossBehavior = (base) => ({ config: { hostile: base, hostileBase: base }, hostile: true });

test('keepDamageOnRespawn: the hurt boss keeps its HP and its phase; a non-flagged one goes back to phase 1 at full HP, in process', () => {
    const kept = phased({ keepDamageOnRespawn: true });
    const plain = phased();
    behaviors.set('kept_boss', bossBehavior(kept));
    behaviors.set('plain_boss', bossBehavior(plain));
    quiet(() => {
        for (const id of ['kept_boss', 'plain_boss']) { sys.setNPCHostile(id, true, id === 'kept_boss' ? kept : plain); sys.damageNPC(id, 70); }
    });
    assert.equal(sys.getState('kept_boss').phase, 3);
    assert.equal(sys.getState('plain_boss').phase, 3);
    const phase3Damage = sys.getState('kept_boss').attackDamage;
    assert.ok(phase3Damage > 0);
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(sys.getState('kept_boss').currentHP, 30, 'kept damage');
    assert.equal(sys.getState('kept_boss').phase, 3);
    assert.equal(sys.getState('plain_boss').currentHP, 100);
    assert.equal(sys.getState('plain_boss').phase, 1);
    assert.equal(behaviors.get('plain_boss').config.hostile.phase, 1, 'the working config is phase 1 too');
    assert.notEqual(sys.getState('plain_boss').attackDamage, phase3Damage, 'no phase-3 damage left in phase 1');
    assert.equal(sys.getState('kept_boss').attackDamage, phase3Damage, 'the kept boss still hits at phase 3');
});

test('a startHostile add stays hostile at full HP after a respawn, and a KO\'d one stays down', () => {
    const add = phased({ startHostile: true, phases: undefined });
    behaviors.set('lodge_add', bossBehavior(add));
    behaviors.set('lodge_add_ko', bossBehavior(add));
    quiet(() => {
        sys.setNPCHostile('lodge_add', true, add); sys.damageNPC('lodge_add', 40);
        sys.setNPCHostile('lodge_add_ko', true, add); sys.damageNPC('lodge_add_ko', 10_000);
    });
    emitted.length = 0;
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(sys.isNPCHostile('lodge_add'), true);
    assert.equal(sys.getState('lodge_add').currentHP, 100);
    assert.equal(sys.isNPCKO('lodge_add_ko'), true);
    assert.equal(emitted.some((e) => e.data?.npcId === 'lodge_add'), false, 'no event: still hostile');
});

test('keepHostileOnRespawn passes through parseHostileConfig', () => {
    const deps = { combatConfig: { npc: {} }, resolveChaseRange: () => 100 };
    assert.equal(parseHostileConfig({ hostile: { keepHostileOnRespawn: true } }, deps).keepHostileOnRespawn, true);
    assert.equal(parseHostileConfig({ hostile: {} }, deps).keepHostileOnRespawn, undefined);
});

test('keepHostileOnRespawn: the NPC stays hostile with no event, attack cleared, and lands on the keep list', () => {
    const base = phased({ keepHostileOnRespawn: true, phases: undefined });
    behaviors.set('keeper', bossBehavior(base));
    quiet(() => { sys.setNPCHostile('keeper', true, base); sys.damageNPC('keeper', 40); });
    memory.clear();
    emitted.length = 0;
    const cancelled = [];
    window.npcCombat = { cancelAttack: (id) => cancelled.push(id), clearHold() {}, resetGlancing() {}, clearBeat() {} };
    const reset = quiet(() => sys.resetHostilesForRespawn());
    delete window.npcCombat;
    assert.ok(reset.includes('keeper'));
    assert.equal(sys.isNPCHostile('keeper'), true);
    assert.equal(behaviors.get('keeper').hostile, true, 'the behavior agrees');
    assert.ok(cancelled.includes('keeper'));
    assert.equal(emitted.some((e) => e.data?.npcId === 'keeper'), false, 'nothing changed, so no event');
    assert.equal(sys.getState('keeper').currentHP, 100, 'HP resets without keepDamageOnRespawn');
    assert.equal(JSON.parse(memory.get(KEEP_KEY)).gameId, '7');
    assert.ok(JSON.parse(memory.get(KEEP_KEY)).ids.includes('keeper'));
});

test('keepHostileOnRespawn with keepDamageOnRespawn keeps the damage too', () => {
    const base = phased({ keepHostileOnRespawn: true, keepDamageOnRespawn: true, phases: undefined });
    behaviors.set('keeper2', bossBehavior(base));
    quiet(() => { sys.setNPCHostile('keeper2', true, base); sys.damageNPC('keeper2', 40); });
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(sys.isNPCHostile('keeper2'), true);
    assert.equal(sys.getState('keeper2').currentHP, 60);
});

test('a hostile state with no behaviour stays hostile when its id is on this game\'s keep list, else goes calm', () => {
    behaviors.delete('orphan'); behaviors.delete('orphan_other'); behaviors.delete('orphan_nolist');
    quiet(() => { sys.setNPCHostile('orphan', true); sys.setNPCHostile('orphan_other', true); sys.setNPCHostile('orphan_nolist', true); });
    memory.set(KEEP_KEY, JSON.stringify({ gameId: '7', ids: ['orphan'] }));
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(sys.isNPCHostile('orphan'), true);
    assert.equal(sys.isNPCHostile('orphan_other'), false);
    assert.equal(sys.isNPCHostile('orphan_nolist'), false);

    quiet(() => sys.setNPCHostile('orphan', true));
    memory.set(KEEP_KEY, JSON.stringify({ gameId: '8', ids: ['orphan'] }));
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(sys.isNPCHostile('orphan'), false, 'another gameId does not count');
});

test('with no sessionStorage the orphan goes calm and nothing throws', () => {
    const saved = globalThis.sessionStorage;
    delete globalThis.sessionStorage;
    try {
        quiet(() => sys.setNPCHostile('orphan', true));
        quiet(() => sys.resetHostilesForRespawn());
        assert.equal(sys.isNPCHostile('orphan'), false);
        const base = phased({ keepHostileOnRespawn: true, phases: undefined });
        behaviors.set('keeper3', bossBehavior(base));
        quiet(() => sys.setNPCHostile('keeper3', true, base));
        quiet(() => sys.resetHostilesForRespawn());
        assert.equal(sys.isNPCHostile('keeper3'), true);
    } finally { globalThis.sessionStorage = saved; }
});

test('hasHostileState reads without creating a state', () => {
    assert.equal(sys.hasHostileState('never_seen'), false);
    assert.equal(sys.hasHostileState('never_seen'), false, 'still none after asking');
    sys.isNPCHostile('never_seen');
    assert.equal(sys.hasHostileState('never_seen'), false, 'isNPCHostile creates none');
    quiet(() => sys.setNPCHostile('seen_now', false));
    assert.equal(sys.hasHostileState('seen_now'), true);
});

test('keep list is pruned: the story calms the NPC, or its behaviour no longer has keepHostileOnRespawn (build review m3)', () => {
    const kept = phased({ keepHostileOnRespawn: true, phases: undefined });
    behaviors.set('pruned', bossBehavior(kept));
    memory.clear();
    const mine = () => JSON.parse(memory.get(KEEP_KEY)).ids.filter((id) => id === 'pruned'); // other tests' kept NPCs share the list
    quiet(() => { sys.setNPCHostile('pruned', true, kept); sys.resetHostilesForRespawn(); });
    assert.deepEqual(mine(), ['pruned']);
    // the story calms it (an ink or mapping call): off the list, even though the behaviour still says keep
    quiet(() => sys.setNPCHostile('pruned', false));
    assert.deepEqual(mine(), []);
    // it goes hostile again with a phase-change that dropped the flag: the next reset takes it off the list too
    quiet(() => { sys.setNPCHostile('pruned', true, kept); sys.resetHostilesForRespawn(); });
    assert.deepEqual(mine(), ['pruned']);
    behaviors.set('pruned', bossBehavior(phased({ phases: undefined })));
    quiet(() => sys.resetHostilesForRespawn());
    assert.equal(sys.isNPCHostile('pruned'), false, 'no longer kept');
    assert.deepEqual(mine(), []);
    // another game's list is left alone
    memory.set(KEEP_KEY, JSON.stringify({ gameId: '8', ids: ['pruned'] }));
    quiet(() => sys.setNPCHostile('pruned', false));
    assert.deepEqual(JSON.parse(memory.get(KEEP_KEY)), { gameId: '8', ids: ['pruned'] });
});

test('the KO respawn path writes nothing into gameState (M1: player_state sync carries no KO field)', () => {
    const deepFreeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; };
    const state = { globalVariables: { met_keeper: true, nested: { n: 1 } }, player_state: { currentRoom: 'office' }, unlockedRooms: ['lobby'] };
    const before = JSON.parse(JSON.stringify(state));
    const savedState = window.gameState;
    window.gameState = deepFreeze(state); // frozen: a write throws in these strict modules, and the compare below catches the rest
    try {
        const kept = phased({ keepHostileOnRespawn: true, phases: undefined });
        behaviors.set('ko_keeper', bossBehavior(kept));
        memory.clear();
        quiet(() => { sys.setNPCHostile('ko_keeper', true, kept); sys.resetHostilesForRespawn(); }); // keep list write
        assert.equal(saveKoSpot({ fightRooms: ['office'], rooms: ['hall', 'lobby'] }, globalThis.sessionStorage, 7), true);
        createKoTrail({ on() {} }).push('hall');
        assert.deepEqual(takeKoSpot(globalThis.sessionStorage, 7), { fightRooms: ['office'], rooms: ['hall', 'lobby'] });
    } finally { window.gameState = savedState; }
    assert.deepEqual(state, before, 'gameState is exactly as it was');
    assert.equal(JSON.stringify(state).includes('ko'), false, 'no KO key anywhere in the synced state');
    assert.ok(memory.has(KEEP_KEY), 'the keep list lives in sessionStorage instead');
});

test('the KO card preview rule matches the real reset, for all 128 combinations of NPC state (build review m2)', () => {
    const bools = [true, false];
    let n = 0;
    // reads the system the way core/game.js koWakeInputs does
    const entry = (id, afterReset, cfg) => {
        const hasState = sys.hasHostileState(id);
        return npcWakeEntry({
            id, afterReset, hasState,
            isHostile: hasState && sys.isNPCHostile(id) === true,
            isKO: hasState && sys.isNPCKO(id) === true,
            startHostile: cfg.startHostile, hasBehavior: cfg.hasBehavior,
            onKeepList: sys.onKeepHostileList(id) === true, keepHostile: cfg.keepHostile,
            postRoom: 'office', routeRooms: []
        });
    };
    for (const hasState of bools) for (const isHostile of bools) for (const isKO of bools) for (const startHostile of bools)
        for (const hasBehavior of bools) for (const keepHostile of bools) for (const onKeepList of bools) {
            const id = `combo_${n}`;
            if (hasBehavior) behaviors.set(id, { config: { hostile: { startHostile }, hostileBase: { keepHostileOnRespawn: keepHostile } }, hostile: isHostile });
            else behaviors.delete(id);
            if (hasState) {
                quiet(() => {
                    sys.setNPCHostile(id, true);
                    if (isKO) sys.damageNPC(id, 10_000);
                    if (!isHostile) sys.setNPCHostile(id, false);
                });
            }
            memory.set(KEEP_KEY, JSON.stringify({ gameId: '7', ids: onKeepList ? [id] : [] }));
            const cfg = { startHostile, hasBehavior, keepHostile };
            const preview = entry(id, false, cfg);
            quiet(() => sys.resetHostilesForRespawn());
            const after = entry(id, true, cfg);
            assert.equal(preview.willBeHostile, after.willBeHostile, JSON.stringify({ hasState, isHostile, isKO, startHostile, hasBehavior, keepHostile, onKeepList }));
            n++;
        }
    assert.equal(n, 128);
});
