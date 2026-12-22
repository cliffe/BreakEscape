// A conversation held by a fight shows "Incoming: <name> wants to talk to you. It opens when the
// fight is over." When the fight ends the queue opens that conversation, the chat pulls the toast
// back behind it, and on close it used to replay: a promise for a talk that had already happened
// (m08: the suspect's closing debrief, then the toast over the credits). The toast now carries a
// staleIf keyed on that contact's own held conversation, so it is dropped once that conversation
// has left the queue, and still shown while it waits, whatever other chats open and close.
// Real npc-manager.js and real notifications.js; the framework stub holds toasts on start as
// minigame-manager.js does.
// Run with: node test/js/held-toast-stale.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const dir = mkdtempSync(join(tmpdir(), 'held-toast-stale-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(read(src)));
copy('systems/npc-los.js', 'npc-los.mjs');
copy('systems/talk-busy.js', 'talk-busy.mjs');
copy('systems/timed-text-hold.js', 'timed-text-hold.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('systems/npc-manager.js', 'npc-manager.mjs', s => s.replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

const appended = [];
const el = () => ({
    classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {},
    set innerHTML(v) { this.html = v; },
    querySelector: () => ({ style: {}, addEventListener() {}, appendChild() {} }),
    hasAttribute: () => false, remove() {}
});
globalThis.window = { gameState: { globalVariables: {} }, addEventListener() {}, removeEventListener() {} };
globalThis.document = {
    addEventListener() {}, removeEventListener() {}, visibilityState: 'visible',
    getElementById: (id) => (id === 'notification-container' ? {
        appendChild: (n) => appended.push(n),
        querySelectorAll: () => appended.slice(),
        children: appended
    } : null),
    createElement: el, createTextNode: (text) => ({ text }),
    querySelector: () => null, querySelectorAll: () => []
};

const notifSrc = read('systems/notifications.js')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl(read('utils/overlay-open.js'))}'`);
const T = await import(dataUrl(notifSrc));
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// info/success toasts defer their first paint by RECENT_TOAST_MS
const paint = () => wait(T.RECENT_TOAST_MS + 30);

// Toasts painted since `from`, as their message text
const shownSince = (from) => appended.slice(from).map((n) => n._toast?.message || '');
const incoming = (list, name) => list.filter((t) => t.startsWith(`${name} wants to talk to you`));

let fighting = false;
const opened = [];
const framework = {
    currentMinigame: null,
    startMinigame(type, _c, params) {
        const mg = { _sceneType: type, params: params || {} };
        this.currentMinigame = mg;
        opened.push({ type, npcId: params?.npcId });
        window.holdRecentNotifications?.();   // as minigame-manager.js does on start
        return mg;
    },
    endMinigame() { this.currentMinigame = null; },
    isOpen(s) { return this.currentMinigame?._sceneType === s; }
};

function setup() {
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set('suspect', { id: 'suspect', displayName: 'Suspect' });
    m.npcs.set('clerk', { id: 'clerk', displayName: 'Clerk' });
    // Two records under one display name (m08 has two agent_0x99 records)
    m.npcs.set('agent_a', { id: 'agent_a', displayName: 'Agent 0x99' });
    m.npcs.set('agent_b', { id: 'agent_b', displayName: 'Agent 0x99' });
    framework.currentMinigame = null;
    opened.length = 0;
    appended.length = 0;   // the stub never removes a painted toast: start each test with none on screen
    fighting = false;
    window.MinigameFramework = framework;
    window.playerInCombat = () => fighting;
    window.showNotification = T.showNotification;
    NPCManager.SCRIPTED_CALL_RETRY_MS = 20;
    NPCManager.SCRIPTED_CALL_START_MS = 20;
    return m;
}
const talk = (npcId, extra = {}) => ({ npcId, label: `${npcId}_talk`, sceneType: 'person-chat', params: () => ({ npcId }), startDelayMs: 0, ...extra });
const closeChat = () => { framework.currentMinigame = null; };

test.afterEach(async () => {
    fighting = false;
    closeChat();
    await wait(450);   // let the hold release and empty
});

test('R4 order: toast held behind the chat, the held conversation opens, the chat closes, nothing replays', async () => {
    const m = setup();
    fighting = true;
    m._queueScriptedConversation(talk('suspect'));
    await paint();
    assert.equal(incoming(shownSince(0), 'Suspect').length, 1, 'the player is told once');
    // The fight ends inside the glimpse window: the pump opens the held chat, which pulls the toast back
    fighting = false;
    await wait(80);
    assert.deepEqual(opened.map((o) => o.npcId), ['suspect'], 'the held conversation opened');
    assert.equal(m._scriptedCallQueue.length, 0);
    const mark = appended.length;
    closeChat();
    await wait(450);
    assert.equal(incoming(shownSince(mark), 'Suspect').length, 0, 'no "wants to talk" after the talk happened');
});

// The same, but the fight ends before the deferred first paint (RECENT_TOAST_MS): the invite is
// still unpainted when the chat opens, so it waits behind the chat and the staleIf drops it.
test('R4 order, before the first paint: the chat opens while the invite is unpainted, nothing shows after the talk', async () => {
    const m = setup();
    fighting = true;
    m._queueScriptedConversation(talk('suspect'));
    assert.equal(incoming(shownSince(0), 'Suspect').length, 0, 'deferred: not painted yet');
    fighting = false;
    await wait(80);
    assert.deepEqual(opened.map((o) => o.npcId), ['suspect'], 'the held conversation opened');
    assert.equal(m._scriptedCallQueue.length, 0);
    await paint();
    assert.equal(incoming(shownSince(0), 'Suspect').length, 0, 'not painted over the open chat');
    const mark = appended.length;
    closeChat();
    await wait(450);
    assert.equal(incoming(shownSince(mark), 'Suspect').length, 0, 'no "wants to talk" after the talk happened');
});

test('control: the held conversation never opened, so the toast still replays after the chat', async () => {
    const m = setup();
    fighting = true;
    // An unrelated panel is up when the toast is raised: it is held behind it
    framework.currentMinigame = { _sceneType: 'person-chat', params: {} };
    m._queueScriptedConversation(talk('suspect'));
    assert.equal(incoming(shownSince(0 + appended.length), 'Suspect').length, 0);
    const mark = appended.length;
    closeChat();   // the fight goes on: the suspect's conversation is still waiting
    await wait(450);
    assert.equal(incoming(shownSince(mark), 'Suspect').length, 1, 'the waiting invite is shown');
    assert.equal(m._scriptedCallQueue.length, 1);
});

test('another NPC\'s chat opening and closing leaves a pending invite alone', async () => {
    const m = setup();
    fighting = true;
    m._queueScriptedConversation(talk('suspect'));          // A: held by the fight, toast shown
    // B: an exempt conversation (its own knock-out scene) opens through the same queue mid-fight,
    // inside the glimpse window, so it pulls A's toast back behind it
    m._queueScriptedConversation(talk('clerk', { combatExempt: true }));
    await wait(80);   // the pump takes it ahead of the held one
    assert.deepEqual(opened.map((o) => o.npcId), ['clerk']);
    const mark = appended.length;
    assert.equal(T.conversationHoldsToasts(), true);
    closeChat();
    await wait(1400);   // B came through _queueScriptedConversation, which expects a panel for 1 s (expectPanelWithin)
    assert.equal(incoming(shownSince(mark), 'Suspect').length, 1, 'A\'s invite still shows after B\'s talk');
    assert.equal(m._scriptedCallQueue.length, 1, 'A is still waiting');
});

test('the held conversation is dropped at open (recheck false): its held toast goes too', async () => {
    const m = setup();
    fighting = true;
    // A panel is open; the toast is held behind it. interrupt lets the pump take the conversation
    // while the panel stays up, and its recheck drops it there.
    framework.currentMinigame = { _sceneType: 'container', params: {} };
    const mark = appended.length;
    m._queueScriptedConversation(talk('suspect', { interrupt: true, recheck: () => false }));
    fighting = false;
    await wait(80);
    assert.equal(m._scriptedCallQueue.length, 0, 'dropped from the queue');
    assert.equal(opened.length, 0, 'never opened');
    closeChat();
    await wait(450);
    assert.equal(incoming(shownSince(mark), 'Suspect').length, 0, 'no invite for a talk that will not come');
});

// The first held one opens (pulling the shared toast behind its chat), and the fight flares up
// again so the second keeps waiting. Returns the mark taken before that chat closes.
async function openFirstOfTwo(m, first, second) {
    fighting = true;
    m._queueScriptedConversation(first);
    m._queueScriptedConversation(second);
    assert.equal(m._scriptedCallQueue.length, 2, 'both held');
    fighting = false;
    await wait(80);
    fighting = true;
    assert.deepEqual(opened.map((o) => o.npcId), [first.npcId], 'only the first opened');
    assert.equal(T.conversationHoldsToasts(), true);
    return appended.length;
}

async function openSecond(m, npcId) {
    fighting = false;
    await wait(80);
    assert.equal(opened.at(-1)?.npcId, npcId, 'the second opened');
    assert.equal(m._scriptedCallQueue.length, 0);
    const mark = appended.length;
    closeChat();
    await wait(450);
    return mark;
}

test('two held conversations from one contact share one toast: one opening leaves it, both opening drops it', async () => {
    const m = setup();
    const mark = await openFirstOfTwo(m, talk('suspect', { label: 'a1' }), talk('suspect', { label: 'a2' }));
    closeChat();
    await wait(450);
    assert.equal(incoming(shownSince(mark), 'Suspect').length, 1, 'a2 still waits: the invite shows');
    const mark2 = await openSecond(m, 'suspect');
    assert.equal(incoming(shownSince(mark2), 'Suspect').length, 0, 'both have opened: nothing replays');
});

test('two contacts with one display name share one toast: it stays until neither is held', async () => {
    const m = setup();
    const mark = await openFirstOfTwo(m, talk('agent_a'), talk('agent_b'));
    closeChat();
    await wait(450);
    assert.equal(incoming(shownSince(mark), 'Agent 0x99').length, 1, 'agent_b still waits: the invite shows');
    const mark2 = await openSecond(m, 'agent_b');
    assert.equal(incoming(shownSince(mark2), 'Agent 0x99').length, 0, 'both have opened: nothing replays');
});

test('a toast without staleIf is held and replayed as before', async () => {
    setup();
    framework.currentMinigame = { _sceneType: 'person-chat', params: {} };
    T.showNotification('Plain held toast', 'info', 'Note', 4000);
    const mark = appended.length;
    closeChat();
    await wait(450);
    assert.deepEqual(shownSince(mark), ['Plain held toast']);
});
