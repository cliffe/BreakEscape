// R1 m3 (ca06 Zainab reopen fix): an event mapping moves the NPC's currentKnot before it opens a
// conversation. When the scene is a scripted challenge (*_in_view, player_spotted) and the player
// is busy (a fight), the scene is dropped. It never happened, so currentKnot must go back: with the
// move left in place, a later voluntary click after an X-close (or the end of the story) entered
// the challenge knot (lab Len "tailgate_warning", m10 Fonoti "challenge").
// Run with: node test/js/mapping-dropped-scene-knot.test.mjs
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
