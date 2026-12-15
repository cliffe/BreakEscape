// Step 0 of the combat rework: every NPC melee attack has one record (npcCombat.attacks) that one route,
// cancelAttack, can call off, and the fixed-shape outcome counters count each attack once.
// Real NPCCombat and AttackTelegraphSystem; the scene is a manual clock with a timer queue.
// Run with: bin/test-js test/js/npc-combat-attack-record.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
if (!process.env.REC_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { NPCCombat, OUTCOME_KEYS, emptyOutcomes } = await imp('systems/npc-combat.js');
const { AttackTelegraphSystem } = await imp('systems/attack-telegraph.js');

/** A scene with a manual clock: delayedCall queues, tick(ms) advances and fires due timers in order. */
function makeScene() {
    const scene = { time: { now: 0 }, timers: [] };
    scene.time.delayedCall = (ms, fn) => {
        const t = { at: scene.time.now + ms, fn, dead: false, remove() { t.dead = true; } };
        scene.timers.push(t);
        return t;
    };
    scene.tick = (ms) => {
        const end = scene.time.now + ms;
        for (;;) {
            const due = scene.timers.filter((t) => !t.dead && t.at <= end).sort((a, b) => a.at - b.at)[0];
            if (!due) break;
            scene.time.now = due.at; due.dead = true; due.fn();
        }
        scene.time.now = end;
    };
    scene.live = () => scene.timers.filter((t) => !t.dead).length;
    return scene;
}

/** A sprite that records its animation plays and listeners, and fires animationcomplete on demand. */
function makeSprite(scene, { anims = true } = {}) {
    const listeners = new Set();
    const known = new Set(anims ? ['npc-n-attack-down', 'npc-n-hit-down', 'npc-n-idle-down'] : []);
    const sprite = {
        npcId: 'n', x: 100, y: 100, active: true, destroyed: false, played: [],
        scene: { anims: { exists: (k) => known.has(k) } },
        anims: { isPlaying: false, stop() {} },
        play(k) { sprite.played.push(k); },
        once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); },
        off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
        listenerCount: () => listeners.size,
        complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } }
    };
    return sprite;
}

let dmg, scene, combat, sprite, state, telegraph;
function setup(opts = {}) {
    scene = makeScene();
    combat = new NPCCombat(scene);
    sprite = makeSprite(scene, opts);
    dmg = [];
    state = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 0, attackDamage: 10 };
    window.player = { x: 110, y: 100, lastDirection: 'left', body: null };
    window.playerHealth = { damage: (a) => dmg.push(a), isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
    window.playerCombat = {};
    window.npcHostileSystem = { getState: () => state, isNPCKO: () => state.isKO };
    window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', config: { hostile: {} } }) };
    window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
    window.rooms = {};
    window.npcAreaAttacks = null;
    window.minigameBlocksAttacks = undefined;
    telegraph = new AttackTelegraphSystem(scene);
    stubTelegraphVisuals();
    window.attackTelegraph = telegraph;
}
// The telegraph builds its visuals through Phaser scene objects: give it chainable stand-ins
const chain = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'destroy' ? () => {} : k === 'then' ? undefined : chain()), apply: () => chain() });
function stubTelegraphVisuals() {
    scene.add = { text: () => chain(), circle: () => chain() };
    scene.tweens = { add() {} };
    scene.textures = { exists: () => false };
    scene.cache = { bitmapFont: { exists: () => false } };
}

test('the outcome counters have one fixed shape', () => {
    assert.deepEqual(OUTCOME_KEYS, ['started', 'landed', 'blocked', 'parried', 'cancelledByHit', 'cancelledByPoise',
        'cancelledByGuardBreak', 'cancelledByPhase', 'missedRange', 'missedWall', 'pausedByUI', 'heldByGrace', 'timeout']);
    setup();
    assert.deepEqual(Object.keys(combat.outcomesFor('n')), OUTCOME_KEYS);
    assert.deepEqual(combat.outcomesFor('n'), emptyOutcomes());
});

test('a swing that is left alone lands once and counts once as landed', () => {
    setup();
    combat.performAttack('n', sprite, state);
    assert.equal(combat.attackRecord('n').phase, 'windup');
    assert.equal(combat.isInWindup('n'), true);
    scene.tick(600);
    assert.equal(combat.isInSwing('n'), true, 'the wind-up turned into the swing');
    assert.deepEqual(sprite.played, ['npc-n-attack-down']);
    sprite.complete('npc-n-attack-down');
    assert.deepEqual(dmg, [10]);
    assert.equal(combat.attackRecord('n'), null);
    assert.equal(sprite.listenerCount(), 0);
    assert.equal(scene.live(), 0, 'no timer left: the safety timer was removed');
    const c = combat.outcomesFor('n');
    assert.equal(c.started, 1); assert.equal(c.landed, 1);
    assert.equal(OUTCOME_KEYS.reduce((n, k) => n + (k === 'started' ? 0 : c[k]), 0), 1);
});

test('cancelAttack during the wind-up: the swing never plays and damage is never called', () => {
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(200);
    assert.equal(combat.cancelAttack('n', 'poise'), true);
    scene.tick(5000);
    assert.deepEqual(sprite.played, []);
    assert.deepEqual(dmg, []);
    assert.equal(combat.attackRecord('n'), null);
    assert.equal(combat.npcAttacking.has('n'), false);
    assert.equal(combat.outcomesFor('n').cancelledByPoise, 1);
});

test('a punch in the swing cancels it, and a new swing afterwards lands exactly once (the double-hit)', () => {
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    assert.equal(sprite.listenerCount(), 1);
    assert.equal(combat.cancelSwingOnHit('n'), true);
    assert.equal(sprite.listenerCount(), 0, 'the old listener is gone');
    // the hit animation finishing must not land the cancelled swing
    sprite.complete('npc-n-hit-down');
    assert.deepEqual(dmg, []);
    // a second swing: its landing counts once, and the first swing's stale handler cannot add a second hit
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    sprite.complete('npc-n-attack-down');
    sprite.complete('npc-n-attack-down');
    assert.deepEqual(dmg, [10]);
    const c = combat.outcomesFor('n');
    assert.equal(c.started, 2); assert.equal(c.cancelledByHit, 1); assert.equal(c.landed, 1);
});

test('a punch in the wind-up is not a cancel (today the swing still starts)', () => {
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(200);
    assert.equal(combat.cancelSwingOnHit('n'), false);
    scene.tick(400);
    assert.equal(combat.isInSwing('n'), true);
});

test('the fallback path (no attack animation) has a landTimer and landAt, and a cancel leaves it dead', () => {
    setup({ anims: false });
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    const rec = combat.attackRecord('n');
    assert.ok(rec.landTimer, 'a landing timer is held on the record');
    assert.equal(rec.landAt, rec.startedAt + 500 + 500, 'landAt is the scene time the landing is due');
    combat.cancelAttack('n', 'hit');
    scene.tick(5000);
    assert.deepEqual(dmg, []);
    assert.equal(scene.live(), 0);
    assert.equal(combat.outcomesFor('n').cancelledByHit, 1);
});

test('the fallback path lands once when left alone', () => {
    setup({ anims: false });
    combat.performAttack('n', sprite, state);
    scene.tick(600 + 500);
    assert.deepEqual(dmg, [10]);
    assert.equal(combat.outcomesFor('n').landed, 1);
    assert.equal(scene.live(), 0);
});

test('endAttack-style exits count once under their reason, including a timer and a listener firing together', () => {
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    // the animation never completes: the 2 s safety timer ends it
    scene.tick(2000);
    assert.equal(combat.outcomesFor('n').timeout, 1);
    sprite.complete('npc-n-attack-down'); // a late completion finds no record
    assert.deepEqual(dmg, []);
    const c = combat.outcomesFor('n');
    assert.equal(c.timeout, 1); assert.equal(c.landed, 0);
    // timer and listener in the same tick: the first to run closes it, the second does nothing
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    scene.tick(1800);
    sprite.complete('npc-n-attack-down'); // lands, closing the record and removing the safety timer
    scene.tick(10);
    const d = combat.outcomesFor('n');
    assert.equal(d.landed, 1); assert.equal(d.timeout, 0);
});

test('missed range and blocked are counted from the landing', () => {
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    window.player.x = 400; // walked away during the swing
    sprite.complete('npc-n-attack-down');
    assert.equal(combat.outcomesFor('n').missedRange, 1);
    assert.deepEqual(dmg, []);
    setup();
    window.playerCombat = { isBlocking: true, showBlockedHit() {} };
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    sprite.complete('npc-n-attack-down');
    assert.equal(combat.outcomesFor('n').blocked, 1);
});

test('the wind-up leaving range before the swing counts as missedRange and plays no swing', () => {
    setup();
    combat.performAttack('n', sprite, state);
    window.player.x = 400;
    scene.tick(600);
    assert.deepEqual(sprite.played, []);
    assert.equal(combat.outcomesFor('n').missedRange, 1);
    assert.equal(combat.attackRecord('n'), null);
});

test('a ring wind-up is not a melee wind-up', () => {
    setup();
    combat.performAttack('n', sprite, state);
    window.npcAreaAttacks = { isWindingUp: () => true };
    assert.equal(combat.isInWindup('n'), false);
    assert.equal(combat.isInSwing('n'), false);
});

test('a knockout of the NPC mid-wind-up counts as cancelledByHit, not as a phase change (R1 M1)', () => {
    setup();
    combat.performAttack('n', sprite, state);
    state.isKO = true;
    scene.tick(600);
    const c = combat.outcomesFor('n');
    assert.equal(c.cancelledByHit, 1);
    assert.equal(c.cancelledByPhase, 0);
    assert.deepEqual(sprite.played, []);
});

test('the same KO seen by canAttack closes the swing as cancelledByHit', () => {
    setup();
    combat.performAttack('n', sprite, state);
    state.isKO = true;
    assert.equal(combat.canAttack('n'), false);
    const c = combat.outcomesFor('n');
    assert.equal(c.cancelledByHit, 1); assert.equal(c.cancelledByPhase, 0);
});

test('"the player cannot be attacked" is one key, pausedByUI, at the wind-up and at the landing (R1 M1)', () => {
    setup();
    combat.performAttack('n', sprite, state);
    window.playerHealth.isKO = () => true; // knocked out during the wind-up
    scene.tick(600);
    let c = combat.outcomesFor('n');
    assert.equal(c.pausedByUI, 1); assert.equal(c.cancelledByPhase, 0);
    setup();
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    window.playerHealth.isKO = () => true; // knocked out during the swing
    sprite.complete('npc-n-attack-down');
    c = combat.outcomesFor('n');
    assert.equal(c.pausedByUI, 1); assert.equal(c.cancelledByPhase, 0);
    assert.deepEqual(dmg, []);
});

test('the wake grace is counted as heldByGrace, not pausedByUI (build review m6)', () => {
    for (const phase of ['windup', 'landing']) {
        setup();
        combat.performAttack('n', sprite, state);
        if (phase === 'landing') scene.tick(600);
        window.koWakeGrace = { pending: true, startedAt: null, held: 0 };
        try {
            if (phase === 'windup') scene.tick(600);
            else sprite.complete('npc-n-attack-down');
        } finally { window.koWakeGrace = null; }
        const c = combat.outcomesFor('n');
        assert.equal(c.heldByGrace, 1, phase);
        assert.equal(c.pausedByUI, 0, phase);
        assert.deepEqual(dmg, [], phase);
    }
});

test('a leftover record is closed and counted as cancelledByPhase (R1 m1)', () => {
    setup();
    combat.performAttack('n', sprite, state);
    combat.npcAttacking.delete('n');
    combat.performAttack('n', sprite, state); // the first record is still there
    const c = combat.outcomesFor('n');
    assert.equal(c.started, 2); assert.equal(c.cancelledByPhase, 1);
    assert.equal(scene.live() > 0, true);
    scene.tick(600);
    sprite.complete('npc-n-attack-down');
    assert.equal(combat.outcomesFor('n').landed, 1, 'the second swing lands once');
});

test('with no record, the safety timer still frees the NPC (R1 m2)', () => {
    setup();
    combat.npcAttacking.add('n');
    combat.playAttackAnimation(sprite, 'n', state); // no performAttack, so no record
    assert.equal(combat.attackRecord('n'), null);
    scene.tick(2100);
    assert.equal(combat.npcAttacking.has('n'), false);
    setup({ anims: false });
    combat.npcAttacking.add('n');
    combat.playAttackAnimation(sprite, 'n', state);
    scene.tick(2100);
    assert.equal(combat.npcAttacking.has('n'), false);
});

test('resetOutcomes zeroes one NPC or all', () => {
    setup();
    combat.countOutcome('n', 'landed'); combat.countOutcome('m', 'landed');
    combat.resetOutcomes('n');
    assert.equal(combat.outcomesFor('n').landed, 0); assert.equal(combat.outcomesFor('m').landed, 1);
    combat.resetOutcomes();
    assert.equal(combat.outcomesFor('m').landed, 0);
});

test('a stale telegraph timer does not hide a newer telegraph', () => {
    setup();
    telegraph.show('n', sprite, 500);
    scene.tick(300);
    telegraph.show('n', sprite, 500); // the first timer would fire at 500, the second at 800
    scene.tick(250);                  // now 550: the first timer's time has passed
    assert.equal(telegraph.isActive('n'), true, 'the first telegraph\'s timer was removed with it');
    scene.tick(300);
    assert.equal(telegraph.isActive('n'), false, 'the newer one hides at its own time');
});

test('cancelAttack hides the telegraph', () => {
    setup();
    combat.performAttack('n', sprite, state);
    assert.equal(telegraph.isActive('n'), true);
    combat.cancelAttack('n', 'phase');
    assert.equal(telegraph.isActive('n'), false);
});

// The PlayerCombat.applyDamage wiring with the real NPCCombat (R1 m8)
const { PlayerCombat } = await imp('systems/player-combat.js');

function wirePlayerCombat(hostile) {
    setup();
    window.npcCombat = combat;
    window.rooms = { r: { npcSprites: [sprite] } };
    state.hp = 50;
    window.npcHostileSystem = {
        getState: () => state, isNPCKO: () => state.isKO,
        damageNPC: (id, d) => { state.hp -= d; if (state.hp <= 0) state.isKO = true; }
    };
    window.spriteEffects = { flashDamage() {} };
    window.player.x = 100; window.player.y = 140;
    return Object.create(PlayerCombat.prototype);
}

test('PlayerCombat.applyDamage: a hit animation that plays calls the swing off as cancelledByHit', () => {
    const pc = wirePlayerCombat();
    combat.performAttack('n', sprite, state);
    scene.tick(600); // the swing is under way
    assert.equal(combat.isInSwing('n'), true);
    pc.applyDamage('n', 5);
    assert.equal(combat.attackRecord('n'), null);
    const c = combat.outcomesFor('n');
    assert.equal(c.cancelledByHit, 1); assert.equal(c.landed, 0);
    assert.ok(sprite.played.includes('npc-n-hit-down'));
    sprite.complete('npc-n-hit-down');
    assert.deepEqual(dmg, []);
});

test('PlayerCombat.applyDamage: a punch in the wind-up does not cancel (today\'s behaviour)', () => {
    const pc = wirePlayerCombat();
    combat.performAttack('n', sprite, state);
    scene.tick(200);
    pc.applyDamage('n', 5);
    assert.equal(combat.isInWindup('n'), true);
    assert.equal(combat.outcomesFor('n').cancelledByHit, 0);
});

test('PlayerCombat.applyDamage: the knockout punch defuses the swing in flight as cancelledByHit', () => {
    const pc = wirePlayerCombat();
    combat.performAttack('n', sprite, state);
    scene.tick(600);
    pc.applyDamage('n', 60); // knocks the NPC out
    assert.equal(state.isKO, true);
    assert.equal(combat.attackRecord('n'), null);
    const c = combat.outcomesFor('n');
    assert.equal(c.cancelledByHit, 1); assert.equal(c.cancelledByPhase, 0); assert.equal(c.landed, 0);
    sprite.complete('npc-n-attack-down');
    assert.deepEqual(dmg, []);
});
