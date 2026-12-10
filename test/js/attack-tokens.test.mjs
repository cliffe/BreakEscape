// Combat rework slice 5: attack tokens. A crowd of authored fighters holds at most `maxAttackers` melee
// wind-ups at once (standard and hard 2, story 1, or the scenario's combat.maxAttackers). A token is taken when
// the attack record opens and given back when it closes for any reason; an audit every 2 s reclaims a leaked one.
// A fighter with no token holds at attackRange + 32 px, never in a door gap. Bystanders, area attacks and
// counter-jabs take none. Real NPCCombat on a manual clock, and the pure module alone.
// Run with: bin/test-js test/js/attack-tokens.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const root = join(here, '../..');
if (!process.env.REC_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const T = await imp('systems/attack-tokens.js');
const { NPCCombat } = await imp('systems/npc-combat.js');
const { COMBAT_CONFIG } = await imp('config/combat-config.js');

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
    return scene;
}
function makeSprite(id) {
    const listeners = new Set();
    return {
        npcId: id, x: 100, y: 100, active: true, destroyed: false, played: [],
        scene: { anims: { exists: () => true } },
        anims: { isPlaying: false, stop() {} },
        play(k) { this.played.push(k); },
        once(ev, fn) { if (ev === 'animationcomplete') listeners.add(fn); },
        off(ev, fn) { if (ev === 'animationcomplete') listeners.delete(fn); },
        complete(key) { for (const fn of [...listeners]) { listeners.delete(fn); fn({ key }); } }
    };
}

let scene, combat, states, sprites, dial;
function setup({ ids = ['a', 'b', 'c'], bystanders = [], scenarioCombat, story = false, difficulty = 'standard' } = {}) {
    scene = makeScene();
    dial = difficulty;
    states = {}; sprites = {};
    for (const id of ids) {
        states[id] = { isHostile: true, isKO: false, attackRange: 40, attackCooldown: 0, attackDamage: 10, bystander: !bystanders.includes(id) ? false : true };
        sprites[id] = makeSprite(id);
    }
    window.player = { x: 110, y: 100, lastDirection: 'left', body: null };
    window.playerHealth = { damage() {}, isKO: () => false, getHP: () => 100, getMaxHP: () => 100 };
    window.playerCombat = {};
    window.npcHostileSystem = { getState: (id) => states[id], isNPCKO: () => false, fightDifficulty: () => dial };
    window.npcBehaviorManager = { getBehavior: () => ({ direction: 'down', config: { hostile: {} } }) };
    window.npcManager = { getNPC: () => ({ displayName: 'N' }) };
    window.rooms = {}; window.npcAreaAttacks = null; window.attackTelegraph = null;
    window.gameScenario = scenarioCombat ? { combat: scenarioCombat } : {};
    window.beStoryMode = story;
    combat = new NPCCombat(scene);
}
/** Start an attack the way the engine does: gate on canAttack, then performAttack. */
function tryAttack(id, opts = {}) {
    if (!combat.canAttack(id, opts)) return false;
    combat.performAttack(id, sprites[id], states[id], opts.counter ? { kind: 'counter' } : {});
    return true;
}

test('the dial carries maxAttackers: story 1, standard 2, hard 2', () => {
    assert.deepEqual(['story', 'standard', 'hard'].map((d) => COMBAT_CONFIG.fightDifficulty[d].maxAttackers), [1, 2, 2]);
});

test('resolveMaxAttackers: story toggle 1, then the scenario value, then the dial', () => {
    assert.equal(T.resolveMaxAttackers({ storyToggle: true, scenarioValue: 4, dialValue: 2 }), 1);
    assert.equal(T.resolveMaxAttackers({ scenarioValue: 3, dialValue: 2 }), 3);
    assert.equal(T.resolveMaxAttackers({ dialValue: 1 }), 1);
    assert.equal(T.resolveMaxAttackers({ scenarioValue: 0, dialValue: 2 }), 2, 'an invalid value falls back to the dial');
    assert.equal(T.resolveMaxAttackers({}), 2);
    assert.equal(T.resolveMaxAttackers({ dialName: 'story', scenarioValue: 4, dialValue: 1 }), 1, 'a story dial beats an explicit count');
    assert.equal(T.resolveMaxAttackers({ dialName: 'hard', scenarioValue: 4, dialValue: 2 }), 4, 'hard honours it');
    assert.equal(T.resolveMaxAttackers({ dialName: 'standard', scenarioValue: 4, dialValue: 2 }), 4, 'standard honours it');
});

test('standard: two wind-ups run together and the third fighter is refused until one closes', () => {
    setup();
    assert.equal(tryAttack('a'), true);
    assert.equal(tryAttack('b'), true);
    assert.equal(tryAttack('c'), false, 'no token for the third');
    assert.deepEqual([...combat.attackTokens.holders].sort(), ['a', 'b']);
    combat.cancelAttack('a', 'hit');
    assert.equal(tryAttack('c'), true, 'the freed token goes to the third');
});

test('story gives 1: the Story toggle and a story dial both serialise the crowd', () => {
    setup({ story: true });
    assert.equal(tryAttack('a'), true);
    assert.equal(tryAttack('b'), false);
    setup({ difficulty: 'story' });
    assert.equal(tryAttack('a'), true);
    assert.equal(tryAttack('b'), false);
});

test('a scenario combat.maxAttackers changes the count (3 allows three, 1 only one)', () => {
    setup({ scenarioCombat: { maxAttackers: 3 } });
    assert.deepEqual(['a', 'b', 'c'].map((id) => tryAttack(id)), [true, true, true]);
    setup({ scenarioCombat: { maxAttackers: 1 } });
    assert.deepEqual(['a', 'b'].map((id) => tryAttack(id)), [true, false]);
    setup({ scenarioCombat: { maxAttackers: 3 }, story: true });
    assert.deepEqual(['a', 'b'].map((id) => tryAttack(id)), [true, false], 'the Story toggle still wins');
});

for (const reason of ['hit', 'poise', 'guardBreak', 'phase', 'ko', 'ui', 'range', 'wall', 'timeout']) {
    test(`the token is released when the record closes by cancelAttack(${reason})`, () => {
        setup({ scenarioCombat: { maxAttackers: 1 } });
        assert.equal(tryAttack('a'), true);
        assert.equal(combat.attackTokens.holds('a'), true);
        combat.cancelAttack('a', reason);
        assert.equal(combat.attackTokens.count(), 0);
        assert.equal(tryAttack('b'), true);
    });
}

test('the token is released by a landed swing, a swing cancelled by a punch, and a wind-up that ends out of range', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    tryAttack('a');
    scene.tick(600);
    assert.equal(combat.attackTokens.holds('a'), true, 'still held through the swing');
    sprites.a.complete('npc-a-attack-down');
    assert.equal(combat.attackTokens.count(), 0, 'landed');
    scene.time.now += 5000;
    tryAttack('a');
    scene.tick(600);
    combat.cancelSwingOnHit('a');
    assert.equal(combat.attackTokens.count(), 0, 'cancelled by a punch');
    scene.time.now += 5000;
    tryAttack('b');
    window.player.x = 900; // walks away during the wind-up
    scene.tick(600);
    assert.equal(combat.attackTokens.count(), 0, 'missed by range');
});

test('a parried swing gives its token back through the real parry close path (applyAttackDamage -> consumeParry)', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    window.player.lastDirection = 'left'; // the NPC (x 100) is to the left of the player (x 110)
    window.playerCombat = { consumeParry: () => true };
    combat.resolveParry = () => {};
    assert.equal(tryAttack('a'), true);
    scene.tick(600);
    assert.equal(combat.attackTokens.holds('a'), true, 'held through the swing');
    sprites.a.complete('npc-a-attack-down');
    assert.equal(combat.outcomes.get('a').parried, 1, 'the swing was counted as parried');
    assert.equal(combat.attackTokens.count(), 0, 'and its token is back');
    assert.equal(tryAttack('b'), true);
});

test('a stagger or KO that cancels the record gives the token back, and so does resetArrival (a leash)', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    tryAttack('a');
    combat.cancelAttack('a', 'poise'); // what a poise break does
    assert.equal(combat.attackTokens.count(), 0);
    combat.attackTokens.acquire('a');
    combat.resetArrival('a');
    assert.equal(combat.attackTokens.count(), 0, 'resetArrival');
});

test('the audit reclaims a token whose holder has no open record, once 2 s have passed', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    assert.equal(combat.attackTokens.canAcquire('a'), true); // first audit, at 0
    combat.attackTokens.holders.add('ghost');                  // a leak: no record behind it
    scene.tick(1000);
    assert.equal(tryAttack('a'), false, 'not yet audited');
    scene.tick(1000);
    assert.equal(tryAttack('a'), true, 'reclaimed at the audit');
    assert.equal(combat.attackTokens.holds('ghost'), false);
    assert.equal(combat.attackTokens.reclaimed, 1);
    // an open record is never reclaimed
    combat.attackTokens.audit();
    assert.equal(combat.attackTokens.holds('a'), true, 'a holder with an open record keeps its token');
});

test('bystanders, counter-jabs and area attacks take no token', () => {
    setup({ ids: ['a', 'b', 'bys'], bystanders: ['bys'], scenarioCombat: { maxAttackers: 1 } });
    assert.equal(tryAttack('a'), true);
    assert.equal(tryAttack('b'), false);
    assert.equal(tryAttack('bys'), true, 'a bystander swings with every token held');
    assert.equal(combat.attackTokens.holds('bys'), false);
    combat.counterDueAt.set('b', scene.time.now);
    assert.equal(tryAttack('b', { counter: true }), true, 'a counter-jab needs none');
    assert.equal(combat.attackTokens.holds('b'), false);
    const area = readFileSync(join(js, 'systems/npc-area-attack.js'), 'utf8');
    assert.doesNotMatch(area, /attackTokens|canAcquire/, 'ring attacks never touch the tokens');
});

test('holdSpot: on the ring at attackRange + 32, off the NPC bearing when a door gap is there, never in a gap', () => {
    const player = { x: 500, y: 500 };
    const npc = { x: 500 + 72, y: 500 };
    const free = T.holdSpot(npc, player, 40);
    assert.ok(Math.abs(Math.hypot(free.x - 500, free.y - 500) - 72) < 1e-6);
    assert.ok(Math.abs(free.y - 500) < 1e-6, 'the NPC bearing is kept when it is clear');
    const gap = { left: 540, right: 600, top: 470, bottom: 530 };
    const moved = T.holdSpot(npc, player, 40, { gapRects: [gap] });
    assert.ok(moved && !T.inAnyRect(moved.x, moved.y, [gap]), 'moved out of the gap');
    assert.ok(Math.abs(Math.hypot(moved.x - 500, moved.y - 500) - 72) < 1e-6, 'still on the ring');
    // ring wholly in gaps: no spot
    const all = { left: 0, right: 2000, top: 0, bottom: 2000 };
    assert.equal(T.holdSpot(npc, player, 40, { gapRects: [all] }), null);
    assert.equal(T.holdDistance(40), 72);
});

test('holdPlan: only a token-less authored fighter holds; far off it keeps chasing; in a gap it moves out', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    const player = { x: 500, y: 500 };
    assert.equal(combat.holdPlan('a', { x: 572, y: 500 }, player, 40, 'r'), null, 'a token is free: no hold');
    tryAttack('a');
    assert.equal(combat.holdPlan('a', { x: 572, y: 500 }, player, 40, 'r'), null, 'the holder never holds');
    const wait = combat.holdPlan('b', { x: 572, y: 500 }, player, 40, 'r');
    assert.deepEqual(wait, { spot: null, atSpot: true }, 'on the ring: stand and face the player');
    assert.equal(combat.holdPlan('b', { x: 700, y: 500 }, player, 40, 'r'), null, 'still on its way in');
    const closeIn = combat.holdPlan('b', { x: 520, y: 500 }, player, 40, 'r');
    assert.equal(closeIn.atSpot, false, 'too close: steps back to the ring');
    assert.ok(Math.abs(Math.hypot(closeIn.spot.x - 500, closeIn.spot.y - 500) - 72) < 1e-6);
});

test('no reserved token: a token-less fighter inside attackRange (or short of the ring) steps back, it never stands in range', () => {
    setup({ scenarioCombat: { maxAttackers: 1 } });
    const player = { x: 500, y: 500 };
    assert.equal(tryAttack('a'), true);
    for (const d of [5, 20, 39, 40, 50, 63]) {
        const plan = combat.holdPlan('b', { x: 500 + d, y: 500 }, player, 40, 'r');
        assert.ok(plan, `distance ${d}: a plan`);
        assert.equal(plan.atSpot, false, `distance ${d} is not a place to stand and wait`);
        assert.ok(Math.abs(Math.hypot(plan.spot.x - 500, plan.spot.y - 500) - 72) < 1e-6, `distance ${d}: the spot is the hold ring`);
    }
    assert.deepEqual(combat.holdPlan('b', { x: 572, y: 500 }, player, 40, 'r'), { spot: null, atSpot: true }, 'on the ring it waits');
    assert.equal(tryAttack('b'), false, 'and it cannot swing without a token');
});

test('holdPlan uses the room door gaps (doorGapRects) so a waiting fighter is never in a doorway', async () => {
    const W = await imp('systems/interaction-walls.js');
    W.setDoorwayProvider(() => [{ to: 'x', direction: 'east', x: 572, y: 500 }]);
    setup({ scenarioCombat: { maxAttackers: 1 } });
    tryAttack('a');
    const plan = combat.holdPlan('b', { x: 572, y: 500 }, { x: 500, y: 500 }, 40, 'r');
    assert.equal(plan.atSpot, false, 'standing in the gap: it has to move');
    const gaps = W.doorGapRects('r', 8);
    assert.ok(plan.spot && !T.inAnyRect(plan.spot.x, plan.spot.y, gaps), 'the new spot is outside every gap');
    W.setDoorwayProvider(null);
});

test('the schema declares maxAttackers as an integer from 1 to 8', () => {
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
    const prop = schema.properties.combat.properties.maxAttackers;
    assert.deepEqual([prop.type, prop.minimum, prop.maximum], ['integer', 1, 8]);
});
