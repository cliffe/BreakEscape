// Somebody from an area not yet opened who starts the talk themselves: the conversation waits for
// firstEntry.meet() (npc-manager.js _meetThenStart), keeps its place in the queue and opens whatever
// the answer. The real NPCManager; MinigameFramework and firstEntry are fakes.
// Run with: node test/js/doorwalk-talk-wait.test.mjs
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
const dir = mkdtempSync(join(tmpdir(), 'doorwalk-talk-test-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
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


function timed(m, npcId, knot, extra = {}) {
    m.scheduleTimedConversation({ npcId, targetKnot: knot, delay: 0, ...extra });
    const conv = m.timedConversations[m.timedConversations.length - 1];
    conv.delivered = true;
    m._deliverTimedConversation(conv);
    return conv;
}

const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

// victoria is out of an unopened area; nobody else is. answer(result) settles the one meet()
function doorwalk() {
    const t = setup();
    const asked = [];
    let settle;
    let unmet = true;
    window.firstEntry = {
        needsMeet: (id) => unmet && id === 'victoria',
        meet: (id) => { asked.push(id); return new Promise((resolve) => { settle = resolve; }); }
    };
    // 'met' and 'refused' stop needsMeet; 'failed' does not
    const answer = async (result) => { if (result !== 'failed') unmet = false; settle(result); await flush(); };
    const done = () => { t.restore(); delete window.firstEntry; };
    return { ...t, asked, answer, done };
}

for (const result of ['met', 'refused', 'failed']) {
    test(`victoria speaks first: nothing opens until the server answers, then it does ('${result}')`, async () => {
        const t = doorwalk();
        try {
            fire(t.m, 'victoria', 'person-chat', 'confront');
            t.runAll();
            assert.deepEqual(t.fw.opened, []);
            assert.deepEqual(t.asked, ['victoria']);
            await t.answer(result);
            assert.deepEqual(t.fw.opened, ['person-chat:victoria']);
            t.fw.close();
            t.runAll();
            assert.equal(t.fw.opened.length, 1);
            assert.deepEqual(t.asked, ['victoria'], 'asked once');
        } finally { t.done(); }
    });
}

test('two start a talk, the first needs meeting: one at a time, in order', async () => {
    const t = doorwalk();
    try {
        fire(t.m, 'victoria', 'person-chat', 'confront');
        t.runAll(3);
        fire(t.m, 'marcus', 'person-chat', 'hello');
        t.runAll(3);
        assert.deepEqual(t.fw.opened, [], 'the second does not get in front');
        await t.answer('met');
        t.runAll(3);
        assert.deepEqual(t.fw.opened, ['person-chat:victoria']);
        t.fw.close();
        t.runAll();
        assert.deepEqual(t.fw.opened, ['person-chat:victoria', 'person-chat:marcus']);
        assert.deepEqual(t.fw.displaced, []);
    } finally { t.done(); }
});

test('the second of two needs meeting: asked only when its turn comes', async () => {
    const t = doorwalk();
    try {
        fire(t.m, 'marcus', 'person-chat', 'hello');
        fire(t.m, 'victoria', 'person-chat', 'confront');
        t.runAll(3);
        assert.deepEqual(t.fw.opened, ['person-chat:marcus']);
        assert.deepEqual(t.asked, []);
        t.fw.close();
        t.runAll(3);
        assert.deepEqual(t.asked, ['victoria']);
        assert.equal(t.fw.opened.length, 1);
        await t.answer('failed');
        assert.deepEqual(t.fw.opened, ['person-chat:marcus', 'person-chat:victoria']);
        assert.deepEqual(t.asked, ['victoria']);
    } finally { t.done(); }
});

test('a screen the player opened during the wait is not taken over; the talk opens after it', async () => {
    const t = doorwalk();
    try {
        fire(t.m, 'victoria', 'person-chat', 'confront');
        t.runAll(3);
        t.fw.startMinigame('notes', null, {});
        await t.answer('met');
        t.runAll(3);
        assert.deepEqual(t.fw.opened, []);
        assert.equal(t.fw.currentMinigame.type, 'notes');
        t.fw.close();
        t.runAll();
        assert.deepEqual(t.fw.opened, ['person-chat:victoria']);
    } finally { t.done(); }
});

test('somebody who needs no meeting opens in the same tick', () => {
    const t = doorwalk();
    try {
        timed(t.m, 'marcus', 'briefing');
        assert.deepEqual(t.fw.opened, ['person-chat:marcus']);
        assert.deepEqual(t.asked, []);
    } finally { t.done(); }
});

test('the manager torn down during the wait: nothing opens', async () => {
    const t = doorwalk();
    try {
        fire(t.m, 'victoria', 'person-chat', 'confront');
        t.runAll(3);
        t.m._scriptedCall = null;   // destroy() replaces the slot
        await t.answer('met');
        t.runAll();
        assert.deepEqual(t.fw.opened, []);
    } finally { t.done(); }
});

test('no minigame framework when the answer comes: the conversation is not lost in a throw', async () => {
    const t = doorwalk();
    try {
        let ran = 0;
        t.m._meetThenStart({ npcId: 'victoria', sceneType: 'person-chat', label: 'x' }, () => { ran += 1; }, { at: 0, wasHeld: false });
        delete window.MinigameFramework;
        await t.answer('met');
        assert.equal(ran, 1);
    } finally { t.done(); }
});
