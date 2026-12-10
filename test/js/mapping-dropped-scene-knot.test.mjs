// R1 m3 (ca06 Zainab reopen fix): an event mapping moves the NPC's currentKnot before it opens a
// conversation. When the scene is a scripted challenge (*_in_view, player_spotted) and the player
// is busy (a fight), the scene is dropped. It never happened, so currentKnot must go back: with the
// move left in place, a later voluntary click after an X-close (or the end of the story) entered
// the challenge knot (lab Len "tailgate_warning", m10 Fonoti "challenge").
// Run with: node test/js/mapping-dropped-scene-knot.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';
import { pendingKnotOnReopen } from '../../public/break_escape/js/minigames/person-chat/person-chat-reopen.js';

const store = new Map();
function world(npcs, { fighting = true } = {}) {
    store.clear();
    delete globalThis.window.npcHostileSystem;
    const w = makeWorld({ npcs });
    Object.defineProperty(w.win, 'localStorage', {
        configurable: true,
        value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    });
    w.win.breakEscapeConfig = { gameId: 9 };
    w.fight = { on: fighting };
    w.win.playerInCombat = () => w.fight.on;
    w.win.showNotification = () => {};
    w.win.sightChallengeWatcher = { rearm: () => {} };
    return w;
}
const register = (w, id, mappings) => { w.nm.npcs.get(id).eventMappings = mappings; w.nm._setupEventMappings(id, mappings); };
const mapping = (extra = {}) => ({ eventPattern: 'player_in_view:guard', cooldown: 0, conversationMode: 'person-chat', targetKnot: 'challenge', ...extra });
// What a reopen would do with the NPC record after an X-close at the hub choices
const atHub = { currentChoices: [{ sourcePath: 'hub.0.c-0' }] };

test('a challenge dropped in a fight leaves an X-closed NPC on its old knot: the reopen resumes the hub', async () => {
    const npc = { id: 'guard', displayName: 'Guard', npcType: 'person', currentKnot: 'hub', lastEnteredKnot: 'hub' };
    const w = world([npc]);
    try {
        register(w, 'guard', [mapping()]);
        w.dispatcher.emit('player_in_view:guard', {});
        await w.advance(1500);
        assert.equal(w.calls.started.length, 0, 'dropped in the fight');
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'hub', 'currentKnot unchanged');
        assert.equal(pendingKnotOnReopen({ stateRestored: true, npc: w.nm.npcs.get('guard'), story: atHub }), null, 'nothing pending');
    } finally { w.restore(); }
});

test('a challenge dropped in a fight leaves an ended story on its old knot: restartAfterEnd enters that knot', async () => {
    const npc = { id: 'guard', displayName: 'Guard', npcType: 'person', currentKnot: 'start', lastEnteredKnot: 'start' };
    const w = world([npc]);
    try {
        register(w, 'guard', [mapping({ eventPattern: 'player_spotted:guard' })]);
        w.dispatcher.emit('player_spotted:guard', {});
        await w.advance(1500);
        assert.equal(w.calls.started.length, 0, 'dropped in the fight');
        const rec = w.nm.npcs.get('guard');
        assert.equal(rec.currentKnot, 'start', 'currentKnot unchanged: an ended story restarts at start, not the challenge');
        assert.equal(rec.currentKnot, rec.lastEnteredKnot);
    } finally { w.restore(); }
});

test('a dropped scene does not undo a knot something else set meanwhile', async () => {
    const npc = { id: 'guard', displayName: 'Guard', npcType: 'person', currentKnot: 'hub', lastEnteredKnot: 'hub' };
    const w = world([npc]);
    try {
        register(w, 'guard', [mapping()]);
        const orig = w.nm._dropForCombat.bind(w.nm);
        w.nm._dropForCombat = (conv) => { w.nm.npcs.get('guard').currentKnot = 'elsewhere'; return orig(conv); };
        w.dispatcher.emit('player_in_view:guard', {});
        await w.advance(1500);
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'elsewhere');
    } finally { w.restore(); }
});

test('control: a scene that opens keeps the knot the mapping set', async () => {
    const npc = { id: 'guard', displayName: 'Guard', npcType: 'person', currentKnot: 'hub', lastEnteredKnot: 'hub' };
    const w = world([npc], { fighting: false });
    try {
        register(w, 'guard', [mapping()]);
        w.dispatcher.emit('player_in_view:guard', {});
        await w.advance(1500);
        assert.equal(w.calls.started.length, 1, 'opened');
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'challenge');
    } finally { w.restore(); }
});

// R2 m2: the other drop sites. Each one must put the knot back, so each is tested on its own.
const hubGuard = () => ({ id: 'guard', displayName: 'Guard', npcType: 'person', currentKnot: 'hub', lastEnteredKnot: 'hub' });

test('dropped in the start delay because the player opened a minigame: knot restored', async () => {
    const w = world([hubGuard()], { fighting: false });
    try {
        register(w, 'guard', [mapping()]);
        w.dispatcher.emit('player_in_view:guard', {});
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'challenge', 'moved while the scene waits');
        await w.advance(100);
        w.fw.currentMinigame = { npcId: 'someone_else' };
        await w.advance(1500);
        assert.equal(w.calls.started.length, 0, 'dropped');
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'hub');
    } finally { w.restore(); }
});

test('dropped because another scene is already starting: knot restored', async () => {
    const w = world([hubGuard()], { fighting: false });
    try {
        register(w, 'guard', [mapping()]);
        w.nm._scriptedCall = { npcId: 'other', minigame: null };
        w.dispatcher.emit('player_in_view:guard', {});
        await w.advance(1500);
        assert.equal(w.calls.started.length, 0, 'dropped');
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'hub');
    } finally { w.restore(); }
});

test('dropped because the ending modal opened in the start delay: knot restored', async () => {
    const w = world([hubGuard()], { fighting: false });
    try {
        register(w, 'guard', [mapping()]);
        w.dispatcher.emit('player_in_view:guard', {});
        await w.advance(100);
        w.nm._endingModalOpen = () => true;
        await w.advance(1500);
        assert.equal(w.calls.started.length, 0, 'dropped');
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'hub');
    } finally { w.restore(); }
});

test('held for a fight, then no longer valid at open (recheck): knot restored', async () => {
    const w = world([hubGuard()], { fighting: true });
    try {
        register(w, 'guard', [mapping({ eventPattern: 'conversation_closed:guard' })]);
        w.dispatcher.emit('conversation_closed:guard', {});
        await w.advance(200);
        assert.equal(w.calls.started.length, 0, 'held by the fight');
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'challenge', 'still moved while held');
        w.win.npcHostileSystem = { isNPCKO: () => true, isNPCHostile: () => false };
        w.fight.on = false;
        await w.advance(5000);
        assert.equal(w.calls.started.length, 0, 'dropped at open');
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'hub');
    } finally { w.restore(); }
});

test('m1: the player chatting with this NPC during the start delay keeps the knot they entered', async () => {
    const w = world([hubGuard()], { fighting: false });
    try {
        register(w, 'guard', [mapping()]);
        w.dispatcher.emit('player_in_view:guard', {});
        await w.advance(100);
        // The player's own click opened a chat with the same NPC, which entered the set knot
        w.fw.currentMinigame = { npcId: 'guard' };
        w.nm.npcs.get('guard').lastEnteredKnot = 'challenge';
        await w.advance(1500);
        assert.equal(w.calls.started.length, 0, 'dropped');
        const rec = w.nm.npcs.get('guard');
        assert.equal(rec.currentKnot, 'challenge', 'currentKnot stays with lastEnteredKnot');
        assert.equal(pendingKnotOnReopen({ stateRestored: true, npc: rec, story: atHub }), null, 'reopen resumes, no re-entry');
    } finally { w.restore(); }
});

// R1 m1/m2/n1: only a chat that entered (or is about to enter) the set knot keeps it.
test('m2: a non-chat minigame tied to this NPC (container) open at the drop: knot restored', async () => {
    const w = world([hubGuard()], { fighting: false });
    try {
        register(w, 'guard', [mapping()]);
        w.dispatcher.emit('player_in_view:guard', {});
        await w.advance(100);
        w.fw.currentMinigame = { npcId: 'guard' }; // container-minigame style: no conversation
        await w.advance(1500);
        assert.equal(w.calls.started.length, 0, 'dropped');
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'hub');
    } finally { w.restore(); }
});

test('n1: a chat resumed without entering the set knot (one-shot, restartOnRetalk false): knot restored', async () => {
    const w = world([hubGuard()], { fighting: false });
    try {
        register(w, 'guard', [mapping()]);
        w.dispatcher.emit('player_in_view:guard', {});
        await w.advance(100);
        w.fw.currentMinigame = { npcId: 'guard', conversation: {} }; // loaded, never entered the set knot
        await w.advance(1500);
        assert.equal(w.calls.started.length, 0, 'dropped');
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'hub');
    } finally { w.restore(); }
});

test('n2: a chat constructed but not yet loaded keeps the set knot, it will enter it', async () => {
    const w = world([hubGuard()], { fighting: false });
    try {
        register(w, 'guard', [mapping()]);
        w.dispatcher.emit('player_in_view:guard', {});
        await w.advance(100);
        w.fw.currentMinigame = { npcId: 'guard', conversation: null };
        await w.advance(1500);
        assert.equal(w.nm.npcs.get('guard').currentKnot, 'challenge');
    } finally { w.restore(); }
});
