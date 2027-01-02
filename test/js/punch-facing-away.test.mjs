// A punch thrown at air while a foe it could hit (hostile, or calm authored fighter) stands within reach to the side or behind says
// "Turn to face them", not more than once every 2.5 s. The real player-combat.js cueFacingAway runs;
// the hit test itself (swingReaches) is stubbed, since it is the same one the swing uses.
// Run with: node test/js/punch-facing-away.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD } from './helpers/engine-module-url.mjs';

globalThis.window = {};
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK } }));

const shown = [];
window.damageNumbers = { show: (...a) => shown.push(a) };
window.player = { x: 0, y: 0, lastDirection: 'up' };
const ko = new Set();
const nonCombatant = new Set();
const hostileIds = new Set(['gwen', 'ravi']);
window.npcHostileSystem = { isNPCKO: (id) => ko.has(id), isNPCNonCombatant: (id) => nonCombatant.has(id), isNPCHostile: (id) => hostileIds.has(id) };
const behind = { npcId: 'gwen', visible: true, x: 0, y: 30, active: true, scene: {} };
const far = { npcId: 'ravi', visible: true, x: 0, y: 300, active: true, scene: {} };
const setRoom = (...sprites) => { window.rooms = { hall: { npcSprites: sprites } }; };

// reach: the sprites a punch thrown their own way would reach
const cue = ({ hit = false, reach = [behind], combat = {}, calm = [] } = {}) => {
    combat.swingHasTarget = () => hit;
    combat.isCalmFoe = (sprite) => calm.includes(sprite);
    combat.directionTo = PlayerCombat.prototype.directionTo;
    combat.swingReaches = (sprite) => reach.includes(sprite);
    PlayerCombat.prototype.cueFacingAway.call(combat);
    return combat;
};

test('someone within reach behind the player gets the cue at the player, once within the gap', () => {
    shown.length = 0;
    setRoom(behind);
    const combat = cue();
    cue({ combat });
    assert.deepEqual(shown, [[0, -40, 'Turn to face them', 'blocked']]);
    combat.facingAwayAt -= 2500;
    cue({ combat });
    assert.equal(shown.length, 2);
});

test('no cue with something in the swing, nobody in reach, a KO or non-combatant NPC, a hidden one, or a practice punch', () => {
    shown.length = 0;
    setRoom(behind, far);
    cue({ hit: true });
    cue({ reach: [] });
    ko.add('gwen'); cue(); ko.clear();
    nonCombatant.add('gwen'); cue(); nonCombatant.clear();
    behind.visible = false; cue(); behind.visible = true;
    window.roomDormancy = { isDormant: () => true }; cue(); delete window.roomDormancy;
    window.getTutorialManager = () => ({ isPractisingAttack: () => true }); cue(); delete window.getTutorialManager;
    assert.equal(shown.length, 0);
});

test('someone the player already faces is not "behind": that is a wall or a near miss, not the facing', () => {
    shown.length = 0;
    setRoom(behind);
    window.player.lastDirection = 'down';
    cue();
    window.player.lastDirection = 'up';
    assert.equal(shown.length, 0);
});

test('a friendly or staff NPC beside the player gets no cue; a calm authored foe does', () => {
    shown.length = 0;
    setRoom(behind);
    hostileIds.delete('gwen');
    const combat = cue();
    assert.equal(shown.length, 0, 'friendly colleague behind: no sign');
    cue({ combat, calm: [behind] });
    hostileIds.add('gwen');
    assert.deepEqual(shown, [[0, -40, 'Turn to face them', 'blocked']]);
});

test('attack() asks only on a fresh throw, and only when "Too far away" stayed quiet', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/systems/player-combat.js', import.meta.url), 'utf8');
    assert.match(src, /if \(thrown && !queued && !this\.cueTooFar\(\)\) this\.cueFacingAway\(\);/);
});

// attack() as far as the calm turn: the press that only turns the player
const turningCombat = () => Object.assign(Object.create(PlayerCombat.prototype), {
    isBlocking: false, isPunching: false, queuedPress: false, comboStep: 0, lastPunchEndedAt: 0, pressLog: [], pressSeq: 0,
    fightingPaused: () => false, isStunned: () => false, registerPress: () => {}, dropQueuedPress: () => {},
    settleStrain: () => {}, canPunch: () => true, faceNearestHostile: () => false,
    faceCalmFoe() { this.calmTurnAt = Date.now(); return true; },
});

test('the press that only turns the player says "Facing them. Press again", once within the gap, and never with the other cue', () => {
    shown.length = 0;
    setRoom(behind);
    const combat = turningCombat();
    assert.equal(PlayerCombat.prototype.attack.call(combat), false);
    assert.deepEqual(shown, [[0, -40, 'Facing them. Press again', 'blocked']]);
    assert.equal(PlayerCombat.prototype.attack.call(combat), false, 'a double tap is ignored');
    assert.equal(shown.length, 1);
    combat.calmTurnAt = 0;
    PlayerCombat.prototype.attack.call(combat);
    assert.equal(shown.length, 1, 'within the gap');
    cue({ combat });
    assert.equal(shown.length, 1, '"Turn to face them" does not stack on it');
    combat.calmTurnAt = 0;
    combat.facingAwayAt -= 2500;
    combat.turnedCueAt -= 2500;
    PlayerCombat.prototype.attack.call(combat);
    assert.equal(shown.length, 2);
});

test('a turn straight after "Turn to face them" still says so', () => {
    shown.length = 0;
    setRoom(behind);
    const combat = turningCombat();
    combat.facingAwayAt = Date.now();
    PlayerCombat.prototype.attack.call(combat);
    assert.deepEqual(shown.map(s => s[2]), ['Facing them. Press again']);
});

test('no words when the settle time swallows the press, or there is no calm foe to turn to', () => {
    shown.length = 0;
    const combat = turningCombat();
    combat.calmTurnAt = Date.now();
    assert.equal(PlayerCombat.prototype.attack.call(combat), false);
    assert.equal(shown.length, 0);
});
