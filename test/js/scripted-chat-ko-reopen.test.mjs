// A hit that cuts a scripted phone chat (an event mapping's or a timed conversation's) holds a reopen:
// after the fight, or after Respawn when it was a knock-out, the thread opens again by itself, on its
// saved story (no knot), with the chat's own disableClose, once. A second knock-out during that reopen
// does not reopen it again. Player-opened phones, ended stories, the contact list, ringer calls and
// person chats are left as before.
// Real npc-manager.js, ringer and player-damage-interrupt.js. Run with: node test/js/scripted-chat-ko-reopen.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { makeWorld, jsRoot } from './phone-ring-harness.mjs';

const dir = mkdtempSync(join(tmpdir(), 'scripted-chat-ko-reopen-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/player-damage-interrupt.js', 'events/combat-events.js', 'config/combat-config.js', 'utils/desktop-app.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(jsRoot, rel), 'utf8'));
}
const { closeMinigameOnDamage, closeMinigameForKnockout } = await import(pathToFileURL(join(dir, 'systems/player-damage-interrupt.js')).href);

console.error = () => {};

const npcs = [
    { id: 'hax', displayName: 'Agent HaX', npcType: 'phone', storyState: '{"saved":true}' },
    { id: 'vic', displayName: 'Vic', npcType: 'person' },
];
const map = (name, conversationMode, extra = {}) => ({
    eventPattern: `global_variable_changed:${name}`, onceOnly: true, cooldown: 0, conversationMode, targetKnot: name, ...extra,
});
const PHONE_MAP = { npcId: 'hax', mapping: map('text', 'phone-chat', { disableClose: true }) };
const PERSON_MAP = { npcId: 'vic', mapping: map('talk', 'person-chat') };
const PHONE_TIMED = { npcId: 'hax', timed: { targetKnot: 'checkin', delay: 0, waitForEvent: 'game_loaded', skipIfGlobal: 'checkin_done', setGlobalOnStart: 'checkin_done' } };

const store = new Map();
function world(kinds) {
    const w = makeWorld({ npcs });
    delete w.win.breakEscapeRespawning;
    Object.defineProperty(w.win, 'localStorage', {
        configurable: true,
        value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    });
    w.win.breakEscapeConfig = { gameId: 9 };
    w.win.showNotification = () => {};
    w.win.playerInCombat = () => false;
    w.ko = false;
    w.win.playerIsKnockedOut = () => w.ko;
    const real = w.fw.startMinigame;
    w.fw.forceCloseMinigame = () => w.fw.endMinigame(false);
    w.fw.startMinigame = function (type, c, params) {
        if (w.ko) return null;
        const mg = real.call(this, type, c, params);
        // What phone-chat exposes on the paths holdChatCutByDamage reads
        mg.currentNPCId = params?.npcId || null;
        mg.view = 'conversation';
        mg.ui = { getCurrentView: () => mg.view };
        mg.conversation = { storyEnded: false };
        mg.complete = () => {
            w.fw.endMinigame(false);
            w.dispatcher.emit(`conversation_closed:${params.npcId}`, { npcId: params.npcId });
        };
        return mg;
    };
    const mappings = new Map();
    for (const k of kinds) {
        if (k.mapping) mappings.set(k.npcId, [...(mappings.get(k.npcId) || []), k.mapping]);
        else w.nm.scheduleTimedConversation({ npcId: k.npcId, ...k.timed });
    }
    for (const [id, list] of mappings) {
        w.nm.npcs.get(id).eventMappings = list;
        w.nm._setupEventMappings(id, list);
    }
    w.kinds = kinds;
    return w;
}
const start = (kinds) => { store.clear(); return world(kinds); };

/** Respawn: the page reloads with the saved game (globals, fired triggers, the localStorage hold). */
async function respawn(w) {
    const globals = JSON.parse(JSON.stringify(w.win.gameState.globalVariables));
    const fired = JSON.parse(JSON.stringify(w.nm.exportTriggeredEvents()));
    w.restore();
    const next = world(w.kinds);
    Object.assign(next.win.gameState.globalVariables, globals);
    next.nm.restoreTriggeredEvents(fired);
    next.dispatcher.emit('game_loaded', {});
    await next.advance(5000);
    return next;
}
const trigger = (w, kind) => {
    if (kind.timed) { w.dispatcher.emit('game_loaded', {}); return; }
    const name = kind.mapping.eventPattern.split(':')[1];
    w.win.gameState.globalVariables[name] = true;
    w.dispatcher.emit(kind.mapping.eventPattern, { name, value: true });
};
const held = () => JSON.parse(store.get('be_held_conversations:9') || '[]');
/** The knock-out hit: KO marked, then the hit closes the open minigame (player-health.js order). */
const koHit = (w) => { w.ko = true; closeMinigameOnDamage(10, { ko: true, framework: w.fw, notify: () => {} }); };
/** The KO screen's own sweep (game-over-screen.js). */
const koScreen = (w) => { w.ko = true; closeMinigameForKnockout({ framework: w.fw }); };
const close = async (w) => { w.fw.currentMinigame?.complete(); await w.advance(3000); };

for (const [name, kind, cut] of [['phone-chat mapping', PHONE_MAP, koHit], ['timed phone conversation', PHONE_TIMED, koScreen]]) {
    test(`${name} open at the KO: reopens once after Respawn, on its saved story, own disableClose`, async () => {
        const w = start([kind]);
        let n;
        try {
            trigger(w, kind);
            await w.advance(3000);
            assert.equal(w.calls.started.length, 1);
            cut(w);
            assert.equal(w.fw.currentMinigame, null, 'the KO still closes it');
            assert.deepEqual(held().map(r => [r.npcId, r.reopen]), [['hax', true]]);
            n = await respawn(w);
            assert.equal(n.calls.started.length, 1, 'reopened by itself');
            const p = n.calls.started[0].params;
            assert.equal(p.npcId, 'hax');
            assert.equal(p.startKnot, undefined, 'no knot: the saved thread and choice come back');
            assert.equal(p.resume, true);
            assert.equal(p.disableClose, kind === PHONE_MAP, 'the chat keeps its own disableClose');
            await close(n);
            assert.deepEqual(held(), []);
            trigger(n, kind);
            await n.advance(5000);
            assert.equal(n.calls.started.length, 1, 'its trigger does not play it again');
            n = await respawn(n);
            assert.equal(n.calls.started.length, 0, 'not after another reload');
        } finally { w.restore(); n?.restore(); }
    });
}

test('a second KO during the reopened chat does not reopen it again', async () => {
    const w = start([PHONE_MAP]);
    let n;
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        koHit(w);
        n = await respawn(w);
        assert.equal(n.calls.started.length, 1);
        koHit(n);
        assert.deepEqual(held(), [], 'one reopen per knock-out chain');
        n = await respawn(n);
        assert.equal(n.calls.started.length, 0, 'resumable from the contact by hand');
    } finally { w.restore(); n?.restore(); }
});

const notHeld = async (setup, label) => {
    test(label, async () => {
        const w = start([PHONE_MAP, PERSON_MAP]);
        let n;
        try {
            await setup(w);
            koHit(w);
            assert.equal(w.fw.currentMinigame, null);
            assert.deepEqual(held(), []);
            n = await respawn(w);
            assert.equal(n.calls.started.length, 0);
        } finally { w.restore(); n?.restore(); }
    });
};
notHeld(async (w) => { w.fw.startMinigame('phone-chat', null, { npcId: 'hax', phoneId: 'player_phone' }); }, 'a phone the player opened is not reopened (guard)');
notHeld(async (w) => { trigger(w, PHONE_MAP); await w.advance(3000); w.fw.currentMinigame.conversation.storyEnded = true; }, 'an ended story is not reopened');
notHeld(async (w) => { trigger(w, PHONE_MAP); await w.advance(3000); w.fw.currentMinigame.view = 'contact-list'; }, 'a chat left on the contact list is not reopened');
notHeld(async (w) => { trigger(w, PHONE_MAP); await w.advance(3000); w.fw.currentMinigame.params.ringerCall = { id: 'x' }; }, 'a ringer call is left to the ringer');
notHeld(async (w) => { trigger(w, PERSON_MAP); await w.advance(3000); }, 'a person chat is unchanged (guard)');

/** An ordinary (not KO) hit mid-fight; returns the closing notices. */
const fightHit = (w) => {
    const notes = [];
    w.fight = true;
    w.win.playerInCombat = () => w.fight;
    closeMinigameOnDamage(10, { ko: false, framework: w.fw, notify: (m) => notes.push(m), now: Date.now() + 1e7 });
    return notes;
};

test('an ordinary hit holds a reopen that opens after the fight, with no toast, and the notice says so', async () => {
    const w = start([PHONE_MAP]);
    const toasts = [];
    try {
        w.win.showNotification = (m) => toasts.push(m);
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        const notes = fightHit(w);
        assert.equal(w.fw.currentMinigame, null, 'the hit closes it');
        assert.ok(notes.some(m => /The chat comes back after the fight\./.test(m)), notes.join(' | '));
        assert.deepEqual(held().map(r => [r.npcId, r.reopen, r.disableClose]), [['hax', true, true]]);
        assert.ok(!toasts.some(m => /sent a message|is calling/.test(m)), toasts.join(' | '));
        await w.advance(5000);
        assert.equal(w.calls.started.length, 1, 'nothing opens mid-fight');
        w.fight = false;
        await w.advance(5000);
        assert.equal(w.calls.started.length, 2, 'reopened after the fight');
        const p = w.calls.started[1].params;
        assert.equal(p.resume, true);
        assert.equal(p.startKnot, undefined);
        assert.equal(p.disableClose, true);
        assert.deepEqual(held(), []);
    } finally { w.restore(); }
});

test('a fight-held reopen that a knock-out then catches opens after Respawn', async () => {
    const w = start([PHONE_MAP]);
    let n;
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        fightHit(w);
        w.ko = true;
        await w.advance(1000);
        assert.deepEqual(held().map(r => r.npcId), ['hax']);
        n = await respawn(w);
        assert.equal(n.calls.started.length, 1, 'it never opened, so Respawn brings it');
        assert.equal(n.calls.started[0].params.resume, true);
    } finally { w.restore(); n?.restore(); }
});

test('a knock-out in the reopen\'s start delay saves it for one more Respawn, not for ever (B4)', async () => {
    const w = start([PHONE_MAP]);
    let n, m;
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        koHit(w);
        w.restore();
        // Reload without the auto-advance: KO again before the reopen's start delay ends
        n = world(w.kinds);
        n.dispatcher.emit('game_loaded', {});
        n.ko = true;
        await n.advance(5000);
        assert.equal(n.calls.started.length, 0);
        assert.deepEqual(held().map(r => [r.npcId, r.resumed]), [['hax', true]], 'kept for the next Respawn, marked');
        m = await respawn(n);
        assert.equal(m.calls.started.length, 0, 'a second reload drops it');
        assert.deepEqual(held(), []);
    } finally { w.restore(); n?.restore(); m?.restore(); }
});

test('the reopen goes ahead of a chat queued while the cut one was open (B5)', async () => {
    const w = start([PHONE_MAP, PERSON_MAP]);
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        trigger(w, PERSON_MAP);
        await w.advance(3000);
        fightHit(w);
        w.fight = false;
        await w.advance(5000);
        assert.equal(w.calls.started.length, 2);
        assert.equal(w.calls.started[1].params.npcId, 'hax', 'the reopen first');
        assert.equal(w.calls.started[1].params.resume, true);
    } finally { w.restore(); }
});

test('another chat with the contact waiting out the fight replaces the reopen: shown once (m10 Ghost re-tap)', async () => {
    const GHOST = { npcId: 'hax', mapping: map('ghost', 'phone-chat') };
    const w = start([PHONE_MAP, GHOST]);
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        fightHit(w);
        trigger(w, GHOST);
        await w.advance(3000);
        w.fight = false;
        await w.advance(5000);
        await close(w);
        await w.advance(5000);
        assert.equal(w.calls.started.length, 2, w.calls.started.map(c => c.params.resume ? 'reopen' : c.params.npcId).join(','));
        assert.notEqual(w.calls.started[1].params.resume, true, 'the mapping\'s own chat, not the reopen');
        assert.deepEqual(held(), []);
    } finally { w.restore(); }
});

test('a chat cut while resting on the contact\'s hub (the thread already played out) is not held (B2)', async () => {
    const w = start([PHONE_MAP]);
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        w.fw.currentMinigame.conversation.engine = { story: { currentChoices: [{ sourcePath: 'start.0.c-0' }, { sourcePath: 'start.0.c-1' }] } };
        const notes = fightHit(w);
        assert.deepEqual(held(), []);
        assert.ok(!notes.some(m => /comes back/.test(m)), 'no promise of a reopen');
    } finally { w.restore(); }
});

test('a held reopen is dropped when the player played the thread back to the hub meanwhile (B2)', async () => {
    const w = start([PHONE_MAP]);
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        w.fw.currentMinigame.conversation.engine = { story: { currentChoices: [{ sourcePath: 'text.0.c-0' }] } };
        fightHit(w);
        assert.deepEqual(held().map(r => [r.npcId, r.knot]), [['hax', 'text']]);
        w.nm.getNPC('hax').storyState = JSON.stringify({ currentFlowName: 'DEFAULT_FLOW',
            flows: { DEFAULT_FLOW: { currentChoices: [{ originalChoicePath: 'start.0.c-0' }] } } });
        w.fight = false;
        await w.advance(5000);
        assert.equal(w.calls.started.length, 1, 'not reopened');
        assert.deepEqual(held(), []);
    } finally { w.restore(); }
});

test('a hit on the Notepad opened from the chat (save to notepad) holds the chat\'s reopen (B3)', async () => {
    const w = start([PHONE_MAP]);
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        const chat = w.fw.currentMinigame;
        w.win.pendingPhoneReturn = { params: chat.params, returnToNPC: 'hax' };
        chat.complete();
        await w.advance(200);
        w.fw.startMinigame('notes', null, { title: 'Chat: Agent HaX' });
        assert.equal(w.fw.currentMinigame.params.title, 'Chat: Agent HaX');
        const notes = fightHit(w);
        assert.equal(w.fw.currentMinigame, null);
        assert.ok(notes.some(m => /comes back after the fight/.test(m)), notes.join(' | '));
        assert.deepEqual(held().map(r => r.npcId), ['hax']);
        delete w.win.pendingPhoneReturn;
        w.fight = false;
        await w.advance(5000);
        const last = w.calls.started[w.calls.started.length - 1].params;
        assert.equal(last.npcId, 'hax');
        assert.equal(last.resume, true);
    } finally { w.restore(); }
});

test('a hit on a Notepad not opened from the chat holds nothing (B3 guard)', async () => {
    const w = start([PHONE_MAP]);
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        await close(w);
        w.fw.startMinigame('notes', null, { title: 'Notes' });
        fightHit(w);
        assert.deepEqual(held(), []);
    } finally { w.restore(); }
});

test('a hit on a Notepad opened from the contact list holds nothing', async () => {
    const w = start([PHONE_MAP]);
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        const chat = w.fw.currentMinigame;
        w.win.pendingPhoneReturn = { params: chat.params };   // saved from the list: no returnToNPC
        chat.complete();
        chat.conversation = null;
        chat.ui = { getCurrentView: () => 'contact-list' };
        await w.advance(200);
        w.fw.startMinigame('notes', null, { title: 'Contact List' });
        fightHit(w);
        assert.deepEqual(held(), []);
    } finally { delete w.win.pendingPhoneReturn; w.restore(); }
});

test('a pretext call is held closable', async () => {
    const w = start([PHONE_MAP]);
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        w.fw.currentMinigame.params.pretextCallId = 'p1';
        fightHit(w);
        assert.deepEqual(held().map(r => r.disableClose), [false]);
    } finally { w.restore(); }
});

test('a saved reopen whose contact has no story yet is dropped, not opened blank', async () => {
    store.clear();
    store.set('be_held_conversations:9', JSON.stringify([{ npcId: 'hax', reopen: true, sceneType: 'phone-chat', at: Date.now() }]));
    const w = world([]);
    try {
        w.nm.npcs.get('hax').storyState = null;
        w.nm.resumeHeldConversations();
        await w.advance(3000);
        assert.equal(w.calls.started.length, 0);
        assert.deepEqual(held(), []);
    } finally { w.restore(); }
});

const savedOn = (choices, cPath) => JSON.stringify({ currentFlowName: 'DEFAULT_FLOW', flows: { DEFAULT_FLOW: {
    currentChoices: choices.map(originalChoicePath => ({ originalChoicePath })),
    callstack: { threads: [{ callstack: [{ ...(cPath ? { cPath, idx: 0 } : {}), exp: false, type: 0 }], threadIndex: 0 }] } } } });
const HUB = savedOn(['start.0.c-0'], 'start.0');
const ENDED = savedOn([]);
const MID = savedOn(['text.0.c-0'], 'text.0');

/** Save to notepad as in the game: the chat is torn down (no conversation left), then a hit lands. */
async function hitOnNotepad(w, storyState, unread = false) {
    trigger(w, PHONE_MAP);
    await w.advance(3000);
    const chat = w.fw.currentMinigame;
    w.win.pendingPhoneReturn = { params: chat.params, returnToNPC: 'hax' };
    chat.complete();
    chat.conversation = null;
    chat.ui = { getCurrentView: () => 'contact-list' };   // phone-chat-ui.js cleanup() resets the view
    w.nm.getNPC('hax').storyState = storyState;
    w.nm.conversationHistory.set('hax', [{ type: 'npc', text: 'Get out of there.', read: !unread }]);
    await w.advance(200);
    w.fw.startMinigame('notes', null, { title: 'Chat: Agent HaX' });
    return fightHit(w);
}
for (const [label, state, unread, want] of [
    ['on the hub: not held', HUB, false, 0], ['at its END: not held', ENDED, false, 0],
    ['mid-thread: held', MID, false, 1], ['on the hub with an unread line: held', HUB, true, 1],
]) {
    test(`a hit on the chat's Notepad with the torn-down chat ${label} (R2 m1)`, async () => {
        const w = start([PHONE_MAP]);
        const before = w.nm.getNPC('hax').storyState;
        try {
            const notes = await hitOnNotepad(w, state, unread);
            assert.equal(held().length, want);
            assert.equal(notes.some(m => /comes back/.test(m)), want === 1);
        } finally { w.nm.getNPC('hax').storyState = before; delete w.win.pendingPhoneReturn; w.restore(); }
    });
}

test('a held reopen is dropped when the player read the thread to its END meanwhile (R2 m2)', async () => {
    const w = start([PHONE_MAP]);
    const before = w.nm.getNPC('hax').storyState;
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        fightHit(w);
        assert.equal(held().length, 1);
        w.nm.getNPC('hax').storyState = ENDED;
        w.fight = false;
        await w.advance(5000);
        assert.equal(w.calls.started.length, 1, 'not reopened');
        assert.deepEqual(held(), []);
    } finally { w.nm.getNPC('hax').storyState = before; w.restore(); }
});

test('a hit while the last lines are still typing holds the reopen though the story is on the hub (R2 m3)', async () => {
    const w = start([PHONE_MAP]);
    const before = w.nm.getNPC('hax').storyState;
    try {
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        const chat = w.fw.currentMinigame;
        chat.conversation.engine = { story: { currentChoices: [{ sourcePath: 'start.0.c-0' }] } };
        chat._pendingNpcMessages = ['Get out of there.'];
        fightHit(w);
        // what the chat's cleanup does with them: into the thread unread, the position saved
        w.nm.getNPC('hax').storyState = HUB;
        w.nm.conversationHistory.set('hax', [{ type: 'npc', text: 'Get out of there.', read: false }]);
        assert.equal(held().length, 1);
        w.fight = false;
        await w.advance(5000);
        assert.equal(w.calls.started.length, 2, 'reopened: the line was never read');
    } finally { w.nm.getNPC('hax').storyState = before; w.restore(); }
});

test('the notice that promises the chat back stays up 5 s, the bare one 3 s (R2 n1)', async () => {
    const w = start([PHONE_MAP, PERSON_MAP]);
    const shown = [];
    const hit = (t) => closeMinigameOnDamage(10, { ko: false, framework: w.fw, notify: (m, k, title, ms) => shown.push([/comes back/.test(m), ms]), now: Date.now() + t });
    try {
        w.win.playerInCombat = () => true;
        w.fw.startMinigame('notes', null, { title: 'Notes' });
        hit(1e7);
        w.win.playerInCombat = () => false;
        trigger(w, PHONE_MAP);
        await w.advance(3000);
        w.win.playerInCombat = () => true;
        hit(3e7);
        assert.deepEqual(shown.map(([back, ms]) => ms), shown.map(([back]) => (back ? 5000 : 3000)));
        assert.ok(shown.some(([back]) => !back));
        assert.ok(shown.some(([back]) => back));
    } finally { w.restore(); }
});
