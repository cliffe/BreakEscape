// Opt-in los.challengeOnSight: a guard who reacts when the player walks into his
// line of sight (npc-sight-challenge.js), on top of the lockpick catch.
// Run with: node --test test/js/npc-sight-challenge.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

// Just the Phaser maths npc-los.js uses
globalThis.Phaser = {
    Math: {
        Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) },
        Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) },
        RadToDeg: (r) => r * 180 / Math.PI
    }
};
globalThis.window = { gameState: { globalVariables: {} } };

const losUrl = dataUrl(readFileSync(join(js, 'systems/npc-los.js'), 'utf8'));
const src = readFileSync(join(js, 'systems/npc-sight-challenge.js'), 'utf8').split("'./npc-los.js'").join(`'${losUrl}'`);
const {
    SightChallengeWatcher, getSightChallengeConfig, DEFAULT_CHALLENGE_COOLDOWN_MS, SIGHT_CHECK_INTERVAL_MS
} = await import(dataUrl(src));

// A guard at (0,0) facing right (0°), range 100, 90° cone, in the lobby
function setup(challengeOnSight, { npcType = 'person', room = 'lobby', extra = {} } = {}) {
    const emitted = [];
    const guard = {
        id: 'guard', npcType, roomId: 'lobby', x: 0, y: 0, facingDirection: 0,
        los: { enabled: true, range: 100, angle: 90, ...(challengeOnSight === undefined ? {} : { challengeOnSight }) },
        ...extra
    };
    window.npcManager = {
        npcs: new Map([['guard', guard]]),
        eventDispatcher: { emit: (name, data) => emitted.push({ name, data }) }
    };
    window.gameState = { globalVariables: {} };
    window.currentPlayerRoom = room;
    window.player = { x: 500, y: 0 };   // out of range to start with
    window.MinigameFramework = { currentMinigame: null };
    return { emitted, guard, watcher: new SightChallengeWatcher() };
}
const inView = () => { window.player = { x: 50, y: 0 }; };
const outOfView = () => { window.player = { x: 500, y: 0 }; };
const behind = () => { window.player = { x: -50, y: 0 }; };

test('default off: no challengeOnSight, nothing emitted even in plain view', () => {
    const { emitted, watcher } = setup(undefined);
    inView();
    assert.deepEqual(watcher.update(1000, { force: true }), []);
    assert.equal(emitted.length, 0);
    assert.equal(getSightChallengeConfig({ id: 'g', los: { challengeOnSight: { enabled: false } } }), null);
    assert.equal(getSightChallengeConfig({ id: 'g', los: { challengeOnSight: false } }), null);
});

test('true means defaults: player_spotted:<id>, 10 s cooldown', () => {
    const cfg = getSightChallengeConfig({ id: 'guard', los: { challengeOnSight: true } });
    assert.equal(cfg.event, 'player_spotted:guard');
    assert.equal(cfg.cooldown, DEFAULT_CHALLENGE_COOLDOWN_MS);
    assert.equal(cfg.rooms, null);
});

test('walking into the cone emits once per sighting, with the payload', () => {
    const { emitted, watcher } = setup(true);
    assert.deepEqual(watcher.update(1000, { force: true }), []);   // out of range
    inView();
    assert.deepEqual(watcher.update(2000, { force: true }), ['guard']);
    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].name, 'player_spotted:guard');
    assert.equal(emitted[0].data.npcId, 'guard');
    assert.equal(emitted[0].data.roomId, 'lobby');
    assert.deepEqual(emitted[0].data.playerPosition, { x: 50, y: 0 });
    // Standing there long after the cooldown: still the same sighting, no spam
    watcher.update(60000, { force: true });
    assert.equal(emitted.length, 1);
});

test('outside the cone angle (behind him) is not a sighting', () => {
    const { emitted, watcher } = setup(true);
    behind();
    watcher.update(1000, { force: true });
    assert.equal(emitted.length, 0);
});

test('leaving and coming back fires again only after the cooldown', () => {
    const { emitted, watcher } = setup({ cooldown: 5000 });
    inView(); watcher.update(1000, { force: true });
    outOfView(); watcher.update(2000, { force: true });
    inView(); watcher.update(3000, { force: true });           // inside the cooldown
    assert.equal(emitted.length, 1);
    watcher.update(6500, { force: true });                     // cooldown over, same sighting not yet fired
    assert.equal(emitted.length, 2);
});

test('updates are throttled', () => {
    const { emitted, watcher } = setup({ cooldown: 0 });
    inView();
    watcher.update(10000);
    outOfView(); watcher.update(10000 + SIGHT_CHECK_INTERVAL_MS - 1);   // skipped: still "in sight"
    inView(); watcher.update(10000 + SIGHT_CHECK_INTERVAL_MS + 1);
    assert.equal(emitted.length, 1);
});

test('only in the player\'s room, and only in the listed rooms', () => {
    let s = setup(true, { room: 'corridor' });
    inView(); s.watcher.update(1000, { force: true });
    assert.equal(s.emitted.length, 0, 'guard in another room never sees the player');

    s = setup({ rooms: ['vault'] });
    inView(); s.watcher.update(1000, { force: true });
    assert.equal(s.emitted.length, 0, 'lobby is not in rooms');
});

test('requireGlobal and skipIfGlobal gate it; a global set mid-sighting lets it fire', () => {
    const { emitted, watcher } = setup({ requireGlobal: 'alarm_raised', skipIfGlobal: ['badge_shown'] });
    inView(); watcher.update(1000, { force: true });
    assert.equal(emitted.length, 0);
    window.gameState.globalVariables.alarm_raised = true;
    watcher.update(2000, { force: true });
    assert.equal(emitted.length, 1);

    const s2 = setup({ requireGlobal: { alarm_level: 2 } });
    window.gameState.globalVariables.alarm_level = 1;
    inView(); s2.watcher.update(1000, { force: true });
    assert.equal(s2.emitted.length, 0);
    window.gameState.globalVariables.alarm_level = 2;
    s2.watcher.update(2000, { force: true });
    assert.equal(s2.emitted.length, 1);

    const s3 = setup({ skipIfGlobal: 'badge_shown' });
    window.gameState.globalVariables.badge_shown = true;
    inView(); s3.watcher.update(1000, { force: true });
    assert.equal(s3.emitted.length, 0);
});

test('custom event name', () => {
    const { emitted, watcher } = setup({ event: 'lobby_guard_challenge' });
    inView(); watcher.update(1000, { force: true });
    assert.equal(emitted[0].name, 'lobby_guard_challenge');
});

test('nothing while a minigame or conversation is open, and no retrigger when it closes', () => {
    const { emitted, watcher } = setup({ cooldown: 0 });
    inView(); watcher.update(1000, { force: true });
    assert.equal(emitted.length, 1);
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    watcher.update(2000, { force: true });
    window.MinigameFramework.currentMinigame = null;
    watcher.update(3000, { force: true });                     // still the same sighting
    assert.equal(emitted.length, 1);

    const s2 = setup(true);
    window.MinigameFramework.currentMinigame = { name: 'lockpicking' };
    inView(); s2.watcher.update(1000, { force: true });
    assert.equal(s2.emitted.length, 0);
});

test('hidden, KO\'d and phone NPCs never challenge', () => {
    let s = setup(true, { extra: { isVisible: false } });
    inView(); s.watcher.update(1000, { force: true });
    assert.equal(s.emitted.length, 0);

    s = setup(true, { npcType: 'phone' });
    inView(); s.watcher.update(1000, { force: true });
    assert.equal(s.emitted.length, 0);

    s = setup(true);
    window.npcHostileSystem = { isNPCKO: (id) => id === 'guard' };
    inView(); s.watcher.update(1000, { force: true });
    assert.equal(s.emitted.length, 0);
    delete window.npcHostileSystem;
});

// End to end with the real NPCManager and event dispatcher: the guard's own mapping
// on player_spotted:<id> runs (here a setGlobal, as a scenario would map it)
const { default: NPCEventDispatcher } = await import(dataUrl(readFileSync(join(js, 'systems/npc-events.js'), 'utf8')));
const { default: NPCManager } = await import(dataUrl(readFileSync(join(js, 'systems/npc-manager.js'), 'utf8')
    .split("'./npc-los.js'").join(`'${losUrl}'`)
    .split("'./talk-busy.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/talk-busy.js'), 'utf8'))}'`).split("'./timed-text-hold.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/timed-text-hold.js'), 'utf8'))}'`)
    .split("'../minigames/phone-chat/phone-chat-speaker.js'")
    .join(`'${dataUrl(readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'))}'`)));

test('a player_spotted mapping on the guard fires through NPCManager', () => {
    window.gameState = { globalVariables: { guard_challenged: false } };
    window.MinigameFramework = { currentMinigame: null };
    window.currentPlayerRoom = 'lobby';
    const dispatcher = new NPCEventDispatcher();
    const manager = new NPCManager(dispatcher, null);
    window.npcManager = manager;
    manager.registerNPC('guard', {
        npcType: 'person', roomId: 'lobby', x: 0, y: 0, facingDirection: 0,
        los: { enabled: true, range: 100, angle: 90, challengeOnSight: { cooldown: 0 } },
        eventMappings: [{ eventPattern: 'player_spotted:guard', setGlobal: { guard_challenged: true }, cooldown: 0 }]
    });
    // A guard without the attribute, in the same spot, does nothing
    manager.registerNPC('quiet_guard', {
        npcType: 'person', roomId: 'lobby', x: 0, y: 0, facingDirection: 0,
        los: { enabled: true, range: 100, angle: 90 },
        eventMappings: [{ eventPattern: 'player_spotted:quiet_guard', setGlobal: { quiet_fired: true } }]
    });
    window.player = { x: 50, y: 0 };
    const watcher = new SightChallengeWatcher();
    assert.deepEqual(watcher.update(1000, { force: true }), ['guard']);
    assert.equal(window.gameState.globalVariables.guard_challenged, true);
    assert.equal(window.gameState.globalVariables.quiet_fired, undefined);
});

// ---- near: only while the player is close to a door / object / tile ----
function nearSetup(near, extraCfg = {}) {
    const s = setup({ event: 'player_in_view_near:guard', cooldown: 0, near, ...extraCfg });
    // A door between lobby and vault at (60,0); a desk object at (60,40)
    window.rooms = {
        lobby: {
            position: { x: -32, y: -32 },
            doorSprites: [{ x: 60, y: 0, active: true, doorProperties: { roomId: 'lobby', connectedRoom: 'vault' } }],
            objects: { desk1: { x: 60, y: 40, active: true, scenarioData: { id: 'desk_main' } } }
        },
        vault: { position: { x: 0, y: -200 }, doorSprites: [] }
    };
    return s;
}

test('near door: no event while in sight but far from the door, one event once near', () => {
    const { emitted, watcher } = nearSetup({ door: 'vault', radius: 20 });
    window.player = { x: 20, y: 0 };            // in the cone, 40px from the door
    assert.deepEqual(watcher.update(1000, { force: true }), []);
    window.player = { x: 50, y: 0 };            // 10px from the door
    assert.deepEqual(watcher.update(2000, { force: true }), ['guard']);
    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].name, 'player_in_view_near:guard');
    assert.equal(emitted[0].data.targetId, 'vault');
    assert.equal(emitted[0].data.targetType, 'door');
    // Moving away and back counts as a new sighting (cooldown 0)
    window.player = { x: 20, y: 0 };
    watcher.update(3000, { force: true });
    window.player = { x: 50, y: 0 };
    assert.deepEqual(watcher.update(4000, { force: true }), ['guard']);
});

test('near: skipIfGlobal and out-of-cone still stop it', () => {
    const { emitted, watcher } = nearSetup({ door: 'vault', radius: 64 }, { skipIfGlobal: 'disguised' });
    window.gameState.globalVariables.disguised = true;
    window.player = { x: 50, y: 0 };
    assert.deepEqual(watcher.update(1000, { force: true }), []);
    window.gameState.globalVariables.disguised = false;
    behind();                                   // near-ish the guard, but behind him
    assert.deepEqual(watcher.update(2000, { force: true }), []);
    assert.equal(emitted.length, 0);
});

test('near object and near tile resolve their points', () => {
    let s = nearSetup({ object: 'desk_main', radius: 15 });
    window.player = { x: 55, y: 35 };
    assert.deepEqual(s.watcher.update(1000, { force: true }), ['guard']);
    assert.equal(s.emitted[0].data.targetType, 'object');
    // tile (2,1) of lobby = (-32 + 80, -32 + 48) = (48, 16)
    s = nearSetup({ x: 2, y: 1, room: 'lobby', radius: 10 });
    window.player = { x: 50, y: 15 };
    assert.deepEqual(s.watcher.update(1000, { force: true }), ['guard']);
    assert.equal(s.emitted[0].data.targetId, 'lobby:2,1');
});

test('near with rooms: the player may be across the boundary from the guard', () => {
    const { watcher } = nearSetup({ door: 'vault', radius: 64 }, { rooms: ['lobby', 'vault'] });
    window.currentPlayerRoom = 'vault';
    window.player = { x: 50, y: 0 };
    assert.deepEqual(watcher.update(1000, { force: true }), ['guard']);
    // Without near, a player in another room is never challenged
    const plain = setup({ cooldown: 0, rooms: ['lobby', 'vault'] });
    window.currentPlayerRoom = 'vault';
    inView();
    assert.deepEqual(plain.watcher.update(1000, { force: true }), []);
});

test('near target missing (room not loaded): no event', () => {
    const { watcher } = nearSetup({ door: 'nowhere', radius: 64 });
    window.player = { x: 50, y: 0 };
    assert.deepEqual(watcher.update(1000, { force: true }), []);
});

test('access 9.2 C (8.2): no challenge while the NPC is distracted on its phone; once it puts it away it fires', () => {
    const { emitted, watcher } = setup({ event: 'player_in_view_near:guard' });
    let distracted = true;
    window.npcNeedsSystem = { isDistracted: (id) => id === 'guard' && distracted };
    try {
        inView();
        assert.deepEqual(watcher.update(1000, { force: true }), []);
        assert.deepEqual(watcher.update(2000, { force: true }), []);
        assert.equal(emitted.length, 0);
        distracted = false;
        assert.deepEqual(watcher.update(3000, { force: true }), ['guard']);
        assert.equal(emitted[0].name, 'player_in_view_near:guard');
    } finally { delete window.npcNeedsSystem; }
});

// ---- R2 m4: a challenge skipped for a fight fires (firedThisSighting stays false) after it only if the player is still in the cone ----
test('skipped sighting: skipped in a fight, fires when it ends if still in the cone; not if the player left', () => {
    const { emitted, watcher } = setup({ enabled: true });
    inView();
    window.playerInCombat = () => true;
    try {
        assert.deepEqual(watcher.update(1000, { force: true }), [], 'skipped in the fight');
        assert.equal(watcher._state.get('guard').firedThisSighting, false, 'not marked fired');
        window.playerInCombat = () => false;
        assert.deepEqual(watcher.update(2000, { force: true }), ['guard'], 'fires once the fight is over');
        assert.equal(emitted.length, 1);
        // Second case: leaves the cone during the fight
        const b = setup({ enabled: true });
        inView();
        window.playerInCombat = () => true;
        b.watcher.update(1000, { force: true });
        outOfView();
        b.watcher.update(1500, { force: true });
        window.playerInCombat = () => false;
        assert.deepEqual(b.watcher.update(2000, { force: true }), [], 'out of the cone: nothing fires');
        inView();
        assert.deepEqual(b.watcher.update(3000, { force: true }), ['guard'], 'a normal fresh sighting later');
    } finally { delete window.playerInCombat; }
});

test('sighting state tracks the cone during a fight: leaving and re-entering counts as a new sighting', () => {
    const { watcher } = setup({ enabled: true, cooldown: 0 });
    inView();
    assert.deepEqual(watcher.update(1000, { force: true }), ['guard']);
    window.playerInCombat = () => true;
    try {
        outOfView();
        watcher.update(1500, { force: true });
        inView();
        watcher.update(2000, { force: true });
    } finally { delete window.playerInCombat; }
    assert.deepEqual(watcher.update(3000, { force: true }), ['guard'], 'new sighting after the fight');
});

// Grace after a chat: the cooldown restarts when his conversation closes
test('a chat longer than the cooldown: the re-sighting right after it closes does not challenge; after the cooldown from the close it does', () => {
    const { emitted, watcher } = setup({ cooldown: 8000 });
    inView(); watcher.update(1000, { force: true });                 // challenge fires, chat opens
    assert.equal(emitted.length, 1);
    window.MinigameFramework.currentMinigame = { name: 'person-chat' };
    watcher.update(20000, { force: true });                          // 19 s chat, more than the cooldown
    window.MinigameFramework.currentMinigame = null;
    watcher.noteConversationClosed('guard', 20000);                  // chat closes at 20 s
    outOfView(); watcher.update(21000, { force: true });
    inView(); watcher.update(22000, { force: true });                // 2 s after the close
    assert.equal(emitted.length, 1, 'inside the grace from the close: no re-challenge');
    outOfView(); watcher.update(25000, { force: true });
    inView(); watcher.update(27000, { force: true });                // 7 s after the close
    assert.equal(emitted.length, 1, 'still inside the cooldown from the close');
    outOfView(); watcher.update(27500, { force: true });
    inView(); watcher.update(28500, { force: true });                // 8.5 s after the close
    assert.equal(emitted.length, 2, 'after the cooldown from the close he challenges again');
});

test('without the close note the same long chat leaves no grace (the old behaviour this guards against)', () => {
    const { emitted, watcher } = setup({ cooldown: 8000 });
    inView(); watcher.update(1000, { force: true });
    outOfView(); watcher.update(20000, { force: true });
    inView(); watcher.update(22000, { force: true });
    assert.equal(emitted.length, 2);
});

test('the close only ever extends the cooldown, and ignores an NPC with no sighting on record', () => {
    const { emitted, watcher } = setup({ cooldown: 8000 });
    watcher.noteConversationClosed('guard', 5000);                   // nothing on record: no state made up
    watcher.noteConversationClosed('nobody', 5000);
    inView(); watcher.update(10000, { force: true });
    assert.equal(emitted.length, 1);
    watcher.noteConversationClosed('guard', 2000);                   // an older close time cannot shorten it
    outOfView(); watcher.update(11000, { force: true });
    inView(); watcher.update(19000, { force: true });                // 9 s after the sighting
    assert.equal(emitted.length, 2);
});

test('chatStartsCooldown: a chat the player opened first starts the cooldown; off by default', () => {
    for (const [on, expected] of [[true, 0], [false, 1]]) {
        const { emitted, watcher } = setup(on ? { cooldown: 8000, chatStartsCooldown: true } : { cooldown: 8000 });
        outOfView(); watcher.update(1000, { force: true });
        watcher.noteConversationClosed('guard', 5000);               // the player tapped him, then left the chat
        inView(); watcher.update(11000, { force: true });            // 6 s after the close
        assert.equal(emitted.length, expected);
        outOfView(); watcher.update(13500, { force: true });
        inView(); watcher.update(14000, { force: true });            // 9 s after the close
        assert.equal(emitted.length, 1);
    }
});

test('a guard who went hostile is left alone: the close does not restart his cooldown', () => {
    window.npcHostileSystem = { isNPCHostile: (id) => id === 'guard' };
    try {
        const { emitted, watcher } = setup({ cooldown: 8000 });
        inView(); watcher.update(1000, { force: true });
        watcher.noteConversationClosed('guard', 20000);
        outOfView(); watcher.update(21000, { force: true });
        inView(); watcher.update(22000, { force: true });
        assert.equal(emitted.length, 2, 'unchanged: cooldown from the sighting, long past');
    } finally { delete window.npcHostileSystem; }
});

test('conversation_closed:<npcId> on the dispatcher restarts the cooldown (wired through update)', async () => {
    const { default: NPCEventDispatcher } = await import(join(js, 'systems/npc-events.js'));
    const dispatcher = new NPCEventDispatcher();
    const { emitted, watcher } = setup({ cooldown: 8000 });
    const origEmit = dispatcher.emit.bind(dispatcher);
    window.npcManager.eventDispatcher = {
        on: (...a) => dispatcher.on(...a),
        emit: (name, data) => { emitted.push({ name, data }); origEmit(name, data); }
    };
    inView(); watcher.update(1000, { force: true });
    assert.equal(emitted.filter(e => e.name === 'player_spotted:guard').length, 1);
    window.npcManager.eventDispatcher.emit('conversation_closed:guard', { npcId: 'guard', timestamp: 20000 });
    outOfView(); watcher.update(21000, { force: true });
    inView(); watcher.update(22000, { force: true });
    assert.equal(emitted.filter(e => e.name === 'player_spotted:guard').length, 1, 'grace from the close');
    // another NPC's chat does not touch him
    window.npcManager.eventDispatcher.emit('conversation_closed:someone_else', { npcId: 'someone_else', timestamp: 90000 });
    outOfView(); watcher.update(29500, { force: true });
    inView(); watcher.update(30000, { force: true });
    assert.equal(emitted.filter(e => e.name === 'player_spotted:guard').length, 2);
});

test('entryGrace: no challenge for the first moments after the player walks into the room; a sighting that holds fires when it ends', () => {
    assert.equal(getSightChallengeConfig({ id: 'g', los: { challengeOnSight: true } }).entryGrace, 0, 'off by default');
    assert.equal(getSightChallengeConfig({ id: 'g', los: { challengeOnSight: { entryGrace: 3000 } } }).entryGrace, 3000);
    const { emitted, watcher } = setup({ entryGrace: 3000 });
    window.currentPlayerRoom = 'corridor';
    inView(); watcher.update(1000, { force: true });           // not his room: nothing, but the room is noted
    window.currentPlayerRoom = 'lobby';                         // walks in, already in his cone
    assert.deepEqual(watcher.update(2000, { force: true }), [], 'in the grace');
    assert.deepEqual(watcher.update(4900, { force: true }), [], 'still in the grace');
    assert.equal(emitted.length, 0);
    assert.deepEqual(watcher.update(5100, { force: true }), ['guard'], 'grace over, still in sight: he challenges');
    assert.equal(emitted.length, 1);
});

test('entryGrace: turning straight back out is never challenged, and every new entry gets a new grace', () => {
    const { emitted, watcher } = setup({ entryGrace: 3000, cooldown: 0 });
    window.currentPlayerRoom = 'corridor'; inView(); watcher.update(1000, { force: true });
    window.currentPlayerRoom = 'lobby'; watcher.update(2000, { force: true });
    outOfView(); watcher.update(3000, { force: true });        // left his cone inside the grace
    window.currentPlayerRoom = 'corridor'; watcher.update(3500, { force: true });
    inView(); window.currentPlayerRoom = 'lobby';              // back in
    watcher.update(6000, { force: true });                      // 2.5 s after the first entry, but only 0 after this one
    assert.equal(emitted.length, 0);
    watcher.update(9100, { force: true });
    assert.equal(emitted.length, 1);
});

test('entryGrace is not applied to a guard without it (old behaviour: challenge at once on walking in)', () => {
    const { emitted, watcher } = setup({ cooldown: 0 });
    window.currentPlayerRoom = 'corridor'; inView(); watcher.update(1000, { force: true });
    window.currentPlayerRoom = 'lobby';
    assert.deepEqual(watcher.update(2000, { force: true }), ['guard']);
    assert.equal(emitted.length, 1);
});

// ---- A reload mid-chat (resumeEvent): the chat a sighting opened is cut off by the unload ----
const openChat = (id = 'guard') => { window.MinigameFramework.currentMinigame = { npcId: id }; };
function fakeStorage() {
    const m = new Map();
    return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
}

test('reload mid-chat: the resumeEvent is emitted once, at once, instead of a fresh sighting, and the cooldown starts from the load', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const first = setup({ resumeEvent: 'player_resumed:guard', cooldown: 20000 });
    inView();
    assert.deepEqual(first.watcher.update(1000, { force: true }), ['guard']);
    assert.equal(first.emitted[0].name, 'player_spotted:guard');
    assert.equal(store._m.size, 0, 'no marker yet: his chat has not opened');
    openChat(); first.watcher.update(1500, { force: true });
    assert.equal(store._m.size, 1, 'a marker is kept once his chat is open');
    // reload: a new page, a new watcher, the chat never closed
    const second = setup({ resumeEvent: 'player_resumed:guard', cooldown: 20000 });
    inView();
    assert.deepEqual(second.watcher.update(5000, { force: true }), ['guard']);
    assert.equal(second.emitted.length, 1);
    assert.equal(second.emitted[0].name, 'player_resumed:guard');
    assert.equal(second.emitted[0].data.resumed, true);
    assert.equal(second.emitted[0].data.npcId, 'guard');
    // no fresh sighting follows inside the cooldown
    assert.deepEqual(second.watcher.update(9000, { force: true }), []);
    assert.equal(second.emitted.length, 1);
    delete window.sessionStorage;
});

test('a chat that closed leaves no marker: the next load starts with a normal sighting', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const first = setup({ resumeEvent: 'player_resumed:guard' });
    inView(); first.watcher.update(1000, { force: true });
    openChat(); first.watcher.update(1500, { force: true });
    assert.equal(store._m.size, 1);
    first.watcher.noteConversationClosed('guard', 2000);
    assert.equal(store._m.size, 0);
    const second = setup({ resumeEvent: 'player_resumed:guard' });
    inView();
    assert.deepEqual(second.watcher.update(5000, { force: true }), ['guard']);
    assert.equal(second.emitted[0].name, 'player_spotted:guard');
    delete window.sessionStorage;
});

test('the marker is used once: a second reload with no chat open in between is a normal sighting', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup({ resumeEvent: 'player_resumed:guard', cooldown: 0 });
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    const b = setup({ resumeEvent: 'player_resumed:guard', cooldown: 0 });
    inView(); b.watcher.update(2000, { force: true });          // resumed
    openChat(); b.watcher.update(2200, { force: true });        // its chat opens again: re-marked
    b.watcher.noteConversationClosed('guard', 2500);            // the player closed it
    const c = setup({ resumeEvent: 'player_resumed:guard', cooldown: 0 });
    inView();
    assert.deepEqual(c.watcher.update(3000, { force: true }), ['guard']);
    assert.equal(c.emitted[0].name, 'player_spotted:guard');
    delete window.sessionStorage;
});

test('without storage nothing breaks and nothing resumes', () => {
    delete window.sessionStorage;
    const { emitted, watcher } = setup({ resumeEvent: 'player_resumed:guard' });
    inView();
    assert.deepEqual(watcher.update(1000, { force: true }), ['guard']);
    assert.equal(emitted[0].name, 'player_spotted:guard');
});

// ---- Round 4: the marker is opt-in, written only once the chat opened, kept until delivered ----
const RESUME = { resumeEvent: 'player_resumed:guard', cooldown: 20000 };

test('R4 a sighting with no chat, then a reload, fires no resumeEvent and suppresses no sighting', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const first = setup(RESUME);
    inView();
    assert.deepEqual(first.watcher.update(1000, { force: true }), ['guard']);   // the mapping opened nothing
    first.watcher.update(3000, { force: true });
    assert.equal(store._m.size, 0, 'no chat opened: no marker');
    const second = setup(RESUME);
    inView();
    assert.deepEqual(second.watcher.update(5000, { force: true }), ['guard']);
    assert.equal(second.emitted.length, 1);
    assert.equal(second.emitted[0].name, 'player_spotted:guard', 'a normal sighting, not a resume');
    delete window.sessionStorage;
});

test('R4 an NPC without resumeEvent writes no marker and re-challenges after a reload as before', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const first = setup({ cooldown: 20000 });
    inView(); first.watcher.update(1000, { force: true });
    openChat(); first.watcher.update(1500, { force: true });
    assert.equal(store._m.size, 0, 'not opted in: nothing stored');
    const second = setup({ cooldown: 20000 });
    inView();
    assert.deepEqual(second.watcher.update(5000, { force: true }), ['guard'], 'a fresh sighting at once');
    assert.equal(second.emitted[0].name, 'player_spotted:guard');
    delete window.sessionStorage;
});

test('R4 a marker for an NPC that did not opt in is not honoured', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    const b = setup({ cooldown: 20000 });            // same id, but this scenario has no resumeEvent
    inView();
    assert.deepEqual(b.watcher.update(5000, { force: true }), ['guard']);
    assert.equal(b.emitted[0].name, 'player_spotted:guard');
    delete window.sessionStorage;
});

test('R4 the marker survives until delivery: a late-registered NPC still resumes, and a second reload keeps it', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    const b = setup(RESUME);                       // reload 1: his room is not loaded yet
    window.npcManager.npcs = new Map();
    inView();
    assert.deepEqual(b.watcher.update(5000, { force: true }), []);
    assert.equal(store._m.size, 1, 'not delivered: the marker stays');
    const c = setup(RESUME);                       // reload 2, still not loaded
    const npc = c.guard;
    window.npcManager.npcs = new Map();
    inView(); c.watcher.update(6000, { force: true });
    assert.equal(store._m.size, 1);
    window.npcManager.npcs.set('guard', npc);      // he registers
    assert.deepEqual(c.watcher.update(7000, { force: true }), ['guard']);
    assert.equal(c.emitted[0].name, 'player_resumed:guard');
    assert.equal(store._m.size, 0, 'removed on delivery');
    delete window.sessionStorage;
});

test('R4 the marker survives a fight: a second reload mid-fight still resumes afterwards', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    window.playerInCombat = () => true;
    try {
        const b = setup(RESUME);
        inView();
        assert.deepEqual(b.watcher.update(5000, { force: true }), []);
        assert.equal(store._m.size, 1);
        const c = setup(RESUME);
        inView();
        assert.deepEqual(c.watcher.update(6000, { force: true }), []);
        window.playerInCombat = () => false;
        assert.deepEqual(c.watcher.update(7000, { force: true }), ['guard']);
        assert.equal(c.emitted[0].name, 'player_resumed:guard');
    } finally { delete window.playerInCombat; delete window.sessionStorage; }
});

test('R4 no resume across rooms: the marker waits (within its age limit) until the player is in his room', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    const b = setup(RESUME, { room: 'reception' });   // the reload respawns the player elsewhere
    inView();
    assert.deepEqual(b.watcher.update(5000, { force: true }), []);
    assert.equal(b.emitted.length, 0, 'no menu with him in another room');
    assert.equal(store._m.size, 1);
    window.currentPlayerRoom = 'lobby';
    assert.deepEqual(b.watcher.update(9000, { force: true }), ['guard']);
    assert.equal(b.emitted[0].name, 'player_resumed:guard');
    delete window.sessionStorage;
});

test('R4 a stale marker past the age limit is ignored and removed', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    const b = setup(RESUME);
    inView();
    assert.deepEqual(b.watcher.update(1500 + 11 * 60 * 1000, { force: true }), ['guard']);
    assert.equal(b.emitted[0].name, 'player_spotted:guard');
    assert.equal(store._m.size, 0);
    delete window.sessionStorage;
});

test('R4 a marker from another game id is ignored, and does not disturb that game', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    window.breakEscapeConfig = { gameId: 7 };
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    window.breakEscapeConfig = { gameId: 8 };
    const b = setup(RESUME);
    inView();
    assert.deepEqual(b.watcher.update(5000, { force: true }), ['guard']);
    assert.equal(b.emitted[0].name, 'player_spotted:guard');
    window.breakEscapeConfig = { gameId: 7 };
    const c = setup(RESUME);
    inView();
    assert.deepEqual(c.watcher.update(6000, { force: true }), ['guard']);
    assert.equal(c.emitted[0].name, 'player_resumed:guard', 'game 7 still has its own marker');
    delete window.breakEscapeConfig; delete window.sessionStorage;
});

test('R4 two NPCs keep a marker each: closing one leaves the other resumable', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    const g2 = { ...a.guard, id: 'guard2' };
    window.npcManager.npcs.set('guard2', g2);
    inView();
    a.watcher.update(1000, { force: true });                       // both sight him
    openChat('guard'); a.watcher.update(1500, { force: true });
    openChat('guard2'); a.watcher.update(1600, { force: true });
    assert.deepEqual(Object.keys(JSON.parse(store.getItem([...store._m.keys()][0]))).sort(), ['guard', 'guard2']);
    a.watcher.noteConversationClosed('guard', 1700);
    const b = setup(RESUME);
    window.npcManager.npcs.set('guard2', { ...b.guard, id: 'guard2' });
    inView();
    const fired = b.watcher.update(5000, { force: true });
    assert.deepEqual(fired.sort(), ['guard', 'guard2']);
    const byNpc = Object.fromEntries(b.emitted.map(e => [e.data.npcId, e.name]));
    assert.equal(byNpc.guard2, 'player_resumed:guard');
    assert.equal(byNpc.guard, 'player_spotted:guard', 'the closed chat was not marked: a normal sighting');
    delete window.sessionStorage;
});

test('R4 reset() removes the marker', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    assert.equal(store._m.size, 1);
    a.watcher.reset();
    assert.equal(store._m.size, 0);
    delete window.sessionStorage;
});

test('R4 resume is cleared when requireGlobal no longer holds, and a later sighting is unaffected', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const cfg = { ...RESUME, requireGlobal: 'armed', cooldown: 0 };
    const a = setup(cfg); window.gameState.globalVariables.armed = true;
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    const b = setup(cfg);                       // armed is false now
    inView();
    assert.deepEqual(b.watcher.update(5000, { force: true }), []);
    assert.equal(store._m.size, 0, 'cleared');
    window.gameState.globalVariables.armed = true;
    outOfView(); b.watcher.update(5500, { force: true });
    inView();
    assert.deepEqual(b.watcher.update(6000, { force: true }), ['guard']);
    assert.equal(b.emitted[0].name, 'player_spotted:guard');
    delete window.sessionStorage;
});

test('R4 after the ending is committed a resume emits nothing', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    window.endingStoodDown = () => true;
    try {
        const b = setup(RESUME);
        inView();
        assert.deepEqual(b.watcher.update(5000, { force: true }), []);
        assert.equal(b.emitted.length, 0);
    } finally { delete window.endingStoodDown; delete window.sessionStorage; }
});

test('R4 a chat that never opens does not write a marker later when some other chat opens', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat('somebody_else'); a.watcher.update(1500, { force: true });
    assert.equal(store._m.size, 0, 'a different NPC chat is not his');
    openChat(); a.watcher.update(60000, { force: true });
    assert.equal(store._m.size, 0, 'the wait for his chat has run out');
    delete window.sessionStorage;
});

// ---- Round 5 (R2 review of round 4) ----
const RESUME_GRACE = { ...RESUME, entryGrace: 3000 };

test('R5 m2 the resume honours entryGrace: after a reload he re-offers the menu only once the grace has passed', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME_GRACE);
    inView(); a.watcher.update(5000, { force: true });                 // in the grace of a first entry: nothing yet
    assert.deepEqual(a.watcher.update(9000, { force: true }), ['guard']);
    openChat(); a.watcher.update(9500, { force: true });
    assert.equal(store._m.size, 1);
    const b = setup(RESUME_GRACE);                                      // the reload: the player appears in his room
    inView();
    assert.deepEqual(b.watcher.update(20000, { force: true }), [], 'the 3 s breath after a reload');
    assert.deepEqual(b.watcher.update(22900, { force: true }), [], 'still in the grace');
    assert.equal(b.emitted.length, 0);
    assert.equal(store._m.size, 1, 'the marker is held, not dropped');
    assert.deepEqual(b.watcher.update(23100, { force: true }), ['guard']);
    assert.equal(b.emitted[0].name, 'player_resumed:guard');
    delete window.sessionStorage;
});

test('R5 m3 closing his chat while the resume is held (a fight) leaves nothing to deliver afterwards', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat(); a.watcher.update(1500, { force: true });
    window.playerInCombat = () => true;
    try {
        const b = setup(RESUME);
        inView();
        assert.deepEqual(b.watcher.update(5000, { force: true }), []);   // held through the fight
        b.watcher.noteConversationClosed('guard', 5100);
        assert.equal(store._m.size, 0, 'storage clean');
        window.playerInCombat = () => false;
        b.watcher.update(30000, { force: true });
        assert.ok(!b.emitted.some(e => e.name === 'player_resumed:guard'), 'no stale resume after a finished chat');
    } finally { delete window.playerInCombat; delete window.sessionStorage; }
});

test('R5 another NPC\'s chat open at the sighting, and his own opening 10 s later, writes his marker once', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    openChat('somebody_else'); a.watcher.update(1500, { force: true });
    assert.equal(store._m.size, 0);
    openChat(); a.watcher.update(11000, { force: true });
    assert.equal(store._m.size, 1);
    const markers = JSON.parse(store.getItem([...store._m.keys()][0]));
    assert.deepEqual(Object.keys(markers), ['guard']);
    assert.equal(markers.guard, 11000);
    a.watcher.update(12000, { force: true });
    assert.equal(JSON.parse(store.getItem([...store._m.keys()][0])).guard, 11000, 'written once');
    delete window.sessionStorage;
});

test('R5b the resume grace restarts when the player leaves his room and comes back during the hold', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME_GRACE);
    inView(); a.watcher.update(5000, { force: true });
    assert.deepEqual(a.watcher.update(9000, { force: true }), ['guard']);
    openChat(); a.watcher.update(9500, { force: true });
    assert.equal(store._m.size, 1);
    const b = setup(RESUME_GRACE);                                      // the reload: in his room, grace starts at 20000
    inView();
    assert.deepEqual(b.watcher.update(20000, { force: true }), []);
    window.currentPlayerRoom = 'corridor';                              // steps out at 22000, 2 s into the grace
    assert.deepEqual(b.watcher.update(22000, { force: true }), []);
    window.currentPlayerRoom = 'lobby';                                 // and back at 22500: a new grace from here
    assert.deepEqual(b.watcher.update(22500, { force: true }), []);
    assert.deepEqual(b.watcher.update(25400, { force: true }), [], 'the old grace would have ended at 23000; the new one runs to 25500');
    assert.equal(b.emitted.length, 0);
    assert.equal(store._m.size, 1, 'the marker is still held');
    assert.deepEqual(b.watcher.update(25600, { force: true }), ['guard']);
    assert.equal(b.emitted[0].name, 'player_resumed:guard');
    delete window.sessionStorage;
});

test('R5 a phone chat (currentNPCId) with him counts as his chat open and writes the marker', () => {
    const store = fakeStorage();
    window.sessionStorage = store;
    const a = setup(RESUME);
    inView(); a.watcher.update(1000, { force: true });
    window.MinigameFramework.currentMinigame = { currentNPCId: 'guard' };
    a.watcher.update(1500, { force: true });
    assert.equal(store._m.size, 1);
    delete window.sessionStorage;
});
