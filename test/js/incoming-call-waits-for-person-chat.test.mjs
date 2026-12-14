// PQ S8 U2: an incoming phone call used to close the player's own person-chat (even at a confirm choice, a hand-in).
// It now waits in the scripted-conversation queue and opens once the chat has closed. A call that sets interrupt, a
// person-chat mapping and every other kind keep the old behaviour. Aims: fun with minimal friction; stakes through action.
// Run with: node test/js/incoming-call-waits-for-person-chat.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

// The engine logs emoji-heavy lines; quiet them (bin/test-js: runner IPC mis-framing)
console.log = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'incoming-call-wait-test-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

// MinigameFramework as the real one where it matters: startMinigame ends whatever is
// running (cleanup only, no complete()) and opens the new one.
function makeFramework(dispatcher) {
    return {
        currentMinigame: null,
        opened: [],      // "<scene>:<npcId>" of each conversation opened, in order
        displaced: [],   // the same for each conversation ended by another opening over it
        startMinigame(type, container, params) {
            if (this.currentMinigame && !this.currentMinigame._ending) {
                const cur = this.currentMinigame;
                if (cur.params?.npcId) this.displaced.push(`${cur.type}:${cur.params.npcId}`);
                this.endMinigame(false, null);
            }
            const mg = { type, params, _ending: false };
            this.currentMinigame = mg;
            if (params?.npcId) this.opened.push(`${type}:${params.npcId}`);
            return mg;
        },
        endMinigame() {
            const m = this.currentMinigame;
            if (!m) return;
            m._ending = true;
            this.currentMinigame = null;
            // person-chat and phone-chat cleanup() emit this (persistOnClose listens)
            if (m.params?.npcId) dispatcher.emit(`conversation_closed:${m.params.npcId}`, { npcId: m.params.npcId });
        },
        close() { this.endMinigame(false, null); }   // the player finishes the conversation
    };
}

function setup() {
    const timers = [];
    const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
    globalThis.setTimeout = (cb, ms) => { const t = { cb, ms, live: true }; timers.push(t); return t; };
    globalThis.clearTimeout = (t) => { if (t) t.live = false; };
    const dispatcher = makeDispatcher();
    const fw = makeFramework(dispatcher);
    window.MinigameFramework = fw;
    window.gameState = { globalVariables: {} };
    const m = new NPCManager(dispatcher, null);
    m.npcs.set('agent_0x99', { id: 'agent_0x99', npcType: 'phone', displayName: 'Agent HaX', phoneId: 'player_phone', currentKnot: 'start' });
    m.npcs.set('victoria', { id: 'victoria', npcType: 'person', displayName: 'Victoria Sterling', currentKnot: 'start' });
    m.npcs.set('marcus', { id: 'marcus', npcType: 'person', displayName: 'Marcus', currentKnot: 'start' });
    m.npcs.set('ghost', { id: 'ghost', npcType: 'phone', displayName: 'Ghost', phoneId: 'player_phone', currentKnot: 'start' });
    m.npcs.set('len', { id: 'len', npcType: 'person', displayName: 'Len Okafor', currentKnot: 'start' });
    const runDue = () => {
        const due = timers.filter(t => t.live);
        due.forEach(t => { t.live = false; t.cb(); });
        return due.length;
    };
    const runAll = (max = 20) => { for (let i = 0; i < max && runDue(); i++); };
    const restore = () => {
        globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear;
        delete window.MinigameFramework;
    };
    return { m, fw, timers, runDue, runAll, restore };
}

const fire = (m, npcId, mode, knot) => m._handleEventMapping(npcId, 'game_loaded',
    { conversationMode: mode, targetKnot: knot, once: true, cooldown: 0, handlerIndex: knot }, {});

// An auto-challenge: an NPC noticing the player (an LOS `*_in_view` event), not a story
// beat. These drop rather than barge over / open after a player-opened minigame.
const fireIV = (m, npcId, knot) => m._handleEventMapping(npcId, `player_in_view_near:${npcId}`,
    { conversationMode: 'person-chat', targetKnot: knot, once: true, cooldown: 0, handlerIndex: knot }, {});

function timed(m, npcId, knot, extra = {}) {
    m.scheduleTimedConversation({ npcId, targetKnot: knot, delay: 0, ...extra });
    const conv = m.timedConversations[m.timedConversations.length - 1];
    conv.delivered = true;
    m._deliverTimedConversation(conv);
    return conv;
}


const playerChat = (t, npcId) => { const mg = t.fw.startMinigame('person-chat', null, { npcId }); mg._sceneType = 'person-chat'; return mg; };

test('a call arriving while the player is in a person-chat waits, then opens after it closes', () => {
    const t = setup();
    try {
        playerChat(t, 'victoria');
        fire(t.m, 'agent_0x99', 'phone-chat', 'gallery_call');
        t.runAll(6);
        assert.equal(t.fw.currentMinigame.params.npcId, 'victoria', 'the chat is still open');
        assert.deepEqual(t.fw.displaced, [], 'nothing closed the chat');
        assert.equal(t.m._scriptedCallQueue.length, 1, 'the call is queued, not lost');
        t.fw.close();
        t.runAll();
        assert.deepEqual(t.fw.opened, ['person-chat:victoria', 'phone-chat:agent_0x99']);
    } finally { t.restore(); }
});

test('a call that sets interrupt still cuts in, as before (m02)', () => {
    const t = setup();
    try {
        playerChat(t, 'victoria');
        t.m._queueScriptedPhoneCall({ npcId: 'agent_0x99', label: 'x', interrupt: true, params: () => ({ npcId: 'agent_0x99' }) });
        t.runAll(6);
        assert.deepEqual(t.fw.opened.slice(-1), ['phone-chat:agent_0x99']);
    } finally { t.restore(); }
});

test('a call over a non-chat minigame is unchanged: it closes it and opens after the delay', () => {
    const t = setup();
    try {
        const mg = t.fw.startMinigame('notes', null, { npcId: 'player_pc' }); mg._sceneType = 'notes';
        fire(t.m, 'agent_0x99', 'phone-chat', 'gallery_call');
        assert.equal(t.fw.currentMinigame, null, 'closed at once');
        t.runAll();
        assert.deepEqual(t.fw.opened.slice(-1), ['phone-chat:agent_0x99']);
    } finally { t.restore(); }
});

test('Space does nothing while choices show; a number key or click still picks', () => {
    const src = readFileSync(join(here, '../../public/break_escape/js/minigames/person-chat/person-chat-minigame.js'), 'utf8');
    const i = src.indexOf("if (e.key === ' ' || e.code === 'Space') {");
    const block = src.slice(i, src.indexOf('return;', src.indexOf('this.handleContinueButtonClick();', i)));
    assert.ok(block.indexOf('getChoiceButtons().length > 0') > 0 && block.indexOf('getChoiceButtons().length > 0') < block.indexOf('this.handleContinueButtonClick()'), 'the choices guard comes before the continue');
    assert.match(src, /'keyup', \(e\) => \{[\s\S]*?Space[\s\S]*?getChoiceButtons\(\)\.length > 0\) \{ e\.preventDefault\(\)/, 'key-up swallowed too');
});
