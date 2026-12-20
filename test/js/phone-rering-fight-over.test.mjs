// A call cut off by a hit is held, then rings again. The hold used to last 4 s after the last hit
// even when the player had just knocked out the last attacker. phone-ringer-dom.js lastHitAt now
// answers null once player-damage-interrupt.js playerInCombat says the fight is over, so the call
// comes back as soon as the fight is really over, and stays held while it is not.
// Real adapter (phone-ring-harness) with the real player-damage-interrupt.js functions and injected
// behaviours, hostile system and clock.
import './helpers/phaser-alive-fs.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { makeWorld, endCall, jsRoot } from './phone-ring-harness.mjs';

const I = await import(pathToFileURL(join(jsRoot, 'systems/player-damage-interrupt.js')).href);

const npc = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const ringConfig = (extra = {}) => ({
    handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0, ...extra,
});

beforeEach(() => I.resetCombatState());

/** An answered call, hit and cut off, with the real hit stamp and the real fight measure wired onto the window. */
async function cutByRealHit(w, fight, attackers = {}, { presample = true } = {}) {
    const clock = () => w.win.performance.now();
    const deps = () => ({
        behaviors: fight.behaviors, hostileSystem: fight.hostileSystem, playerRoom: 'r1', now: clock(),
        canReach: () => true, positionOf: () => ({ x: 0, y: 0 }), inAttackRange: () => false,
    });
    w.win.lastPlayerHitAt = I.lastPlayerHitAt;
    w.win.playerInCombat = () => I.playerInCombat(deps());
    w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
    await w.advance(300);
    w.click('.incoming-call-answer');
    await w.advance(700);
    assert.equal(w.ringer.stateOf('caller'), 'connected');
    for (const [id, b] of Object.entries(attackers)) fight.behaviors.set(id, b);   // the attacker arrives mid-call
    // The hit: stamp it as player-health.js does (the stamp comes before the close), then the close
    I.closeMinigameOnDamage(10, { framework: {}, notify: () => {}, perfNow: clock() });
    if (presample) w.win.playerInCombat();   // a held ring samples the fight each tick; the first sample sees the chaser
    w.ringer.noteHitCut();
    endCall(w, {});
    await w.advance(200);
}

const guard = (over = {}) => ({ npcId: 'guard', roomId: 'r1', currentState: 'chase', ...over });
const world = (ko = []) => ({
    behaviors: new Map(),
    hostileSystem: { isNPCHostile: () => true, isNPCKO: (id) => ko.includes(id) },
});

test('(a) the last attacker is knocked out: the held call rings again at once, not 4 s after the hit', async () => {
    const w = makeWorld({ npcs: [{ ...npc, storyState: '{"saved":1}' }] });
    try {
        const ko = [];
        const fight = world(ko);
        await cutByRealHit(w, fight, { guard: guard() });
        await w.advance(1000);
        assert.notEqual(w.ringer.stateOf('caller'), 'ringing', 'the guard is still on the player: held');
        ko.push('guard');                 // the player drops the last attacker, about 1.2 s after the hit
        await w.advance(500);             // well inside the 4 s from the last hit
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'rings as soon as the fight is over');
        assert.ok(w.win.performance.now() - I.lastPlayerHitAt() < 4000, 'the 4 s quiet time had not run out');
    } finally { w.restore(); }
});

test('(b) a hostile still chasing, or still awake in the room, keeps the call held for the whole quiet time', async () => {
    const w = makeWorld({ npcs: [{ ...npc, storyState: '{"saved":1}' }] });
    try {
        const fight = world();
        await cutByRealHit(w, fight, { guard: guard() });
        await w.advance(3000);
        assert.notEqual(w.ringer.stateOf('caller'), 'ringing', 'chasing: held');
        // It stops chasing but stands in the room: still a threat, the hit window holds
        fight.behaviors.get('guard').currentState = 'idle';
        await w.advance(500);
        assert.notEqual(w.ringer.stateOf('caller'), 'ringing', 'awake in the room: held');
        // Another hit restarts the quiet time while it is still there
        I.closeMinigameOnDamage(10, { framework: {}, notify: () => {}, perfNow: w.win.performance.now() });
        await w.advance(3500);
        assert.notEqual(w.ringer.stateOf('caller'), 'ringing', 'a new hit restarts the quiet time');
        await w.advance(1000);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'with nothing new, the old rule still lets it ring after 4 s');
    } finally { w.restore(); }
});

test('(c) a chaser that only dropped out of chase (alive, in another room) does not end the hold early', async () => {
    const w = makeWorld({ npcs: [{ ...npc, storyState: '{"saved":1}' }] });
    try {
        const fight = world();
        await cutByRealHit(w, fight, { guard: guard() });
        await w.advance(500);
        // The leashed guard flips to patrol out of the player's room: no threat in the room, but it is
        // still up, so the fight is not over by the KO measure and the 4 s from the hit still holds
        fight.behaviors.get('guard').currentState = 'patrol';
        fight.behaviors.get('guard').roomId = 'r2';
        await w.advance(1500);
        assert.equal(I.playerInCombat({
            behaviors: fight.behaviors, hostileSystem: fight.hostileSystem, playerRoom: 'r1', now: w.win.performance.now(),
        }), true, 'combat measure still true inside the quiet window');
        assert.notEqual(w.ringer.stateOf('caller'), 'ringing', 'held while the quiet time runs');
        await w.advance(2500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'rings once the 4 s have passed');
    } finally { w.restore(); }
});

test('(d) no fight sample before the hit, attacker awake but not chasing in the room: held for the quiet time', async () => {
    // In the game nothing samples the fight during a connected call, so the first sample comes
    // after the cut. A hostile standing in the room (mid-swing, between swings) still holds.
    const w = makeWorld({ npcs: [{ ...npc, storyState: '{"saved":1}' }] });
    try {
        const fight = world();
        await cutByRealHit(w, fight, { guard: guard({ currentState: 'idle' }) }, { presample: false });
        await w.advance(3000);
        assert.notEqual(w.ringer.stateOf('caller'), 'ringing', 'awake hostile in the room: held');
        await w.advance(1500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'rings once the 4 s have passed');
    } finally { w.restore(); }
});

test('no fight measure on the window: the plain 4 s quiet time applies as before', async () => {
    const w = makeWorld({ npcs: [{ ...npc, storyState: '{"saved":1}' }] });
    try {
        let hitAt = null;
        w.win.lastPlayerHitAt = () => hitAt;
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        hitAt = w.win.performance.now();
        w.ringer.noteHitCut();
        endCall(w, {});
        await w.advance(3000);
        assert.notEqual(w.ringer.stateOf('caller'), 'ringing');
        await w.advance(1500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
    } finally { w.restore(); }
});
