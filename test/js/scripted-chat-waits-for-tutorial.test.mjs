// A scripted conversation (event person-chat, video-call mapping, timedConversation) does not open
// on top of the "would you like a tutorial?" prompt, and is not lost: it waits in the scripted-call
// queue while the prompt modal is showing (tutorial-manager.js isPromptShowing) and opens once it is answered
// (npc-manager.js _tutorialPromptHold, beside _vmHold).
// NPC_MANAGER_FILE points the tests at another copy of npc-manager.js (used to prove they fail on the old code).
// Run with: node test/js/scripted-chat-waits-for-tutorial.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
// Scratch copies live in the worktree's ignored tmp/, never in the system temp dir
const scratch = join(here, '../../tmp');
mkdirSync(scratch, { recursive: true });
const dir = mkdtempSync(join(scratch, 'tutorial-hold-chat-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(src, 'utf8')));
copy(join(js, 'systems/npc-los.js'), 'npc-los.mjs');
copy(join(js, 'systems/talk-busy.js'), 'talk-busy.mjs');
copy(join(js, 'systems/timed-text-hold.js'), 'timed-text-hold.mjs');
copy(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'phone-chat-speaker.mjs');
copy(process.env.NPC_MANAGER_FILE ? resolve(process.env.NPC_MANAGER_FILE) : join(js, 'systems/npc-manager.js'), 'npc-manager.mjs',
    s => s.replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

// The prompt modal's DOM, as tutorial-prompt-holds-for-opening.test.mjs fakes it
const elements = new Map();
function fakeElement() {
    return {
        className: '', listeners: {},
        set innerHTML(html) {
            for (const [, id] of html.matchAll(/id="([^"]+)"/g)) elements.set(id, fakeElement());
        },
        addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
        click() { (this.listeners.click || []).forEach(fn => fn()); }
    };
}
globalThis.window = { innerWidth: 1280, gameState: { globalVariables: {} }, addEventListener() {}, removeEventListener() {} };
globalThis.document = {
    addEventListener() {}, removeEventListener() {}, querySelector: () => null, visibilityState: 'visible',
    createElement: () => fakeElement(),
    getElementById: (id) => elements.get(id) || null,
    body: {
        children: [],
        appendChild(el) { this.children.push(el); },
        removeChild(el) { this.children = this.children.filter(c => c !== el); }
    }
};
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true, writable: true });
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
// The real tutorial manager and its opening-screen rule, loaded as tutorial-prompt-holds-for-opening.test.mjs does
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const { TutorialManager, openingScreenUp } = await import(dataUrl(readFileSync(join(js, 'systems/tutorial-manager.js'), 'utf8')
    .split("'../ui/hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`)));
const wait = ms => new Promise(r => setTimeout(r, ms));

const live = [];
let promptShowing = false;   // what the stub tutorial manager reports (tests a-f, h)
afterEach(() => {
    for (const m of live) { m._scriptedCallQueue.length = 0; clearTimeout(m._scriptedCallTimer); }
    live.length = 0;
    promptShowing = false;
    elements.clear();
    delete window.getTutorialManager;
    delete window.npcManager;
});

function setup({ tutorial = true } = {}) {
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    const opened = [];
    const framework = {
        currentMinigame: null,
        startMinigame(type, _c, params) { opened.push({ type, params }); framework.currentMinigame = { _sceneType: type }; return framework.currentMinigame; },
        endMinigame() { opened.push({ ended: true }); framework.currentMinigame = null; }
    };
    window.MinigameFramework = framework;
    window.showNotification = () => {};
    window.playerInCombat = () => false;
    window.isVmContextActive = () => false;
    if (tutorial) window.getTutorialManager = () => ({ isPromptShowing: () => promptShowing, isPromptOpen: () => false });   // isPromptOpen false: only isPromptShowing may decide
    window.npcManager = m;
    live.push(m);
    NPCManager.SCRIPTED_CALL_RETRY_MS = 20;
    NPCManager.SCRIPTED_CALL_START_MS = 20;
    return { m, opened, framework };
}
const chat = (extra = {}) => ({ npcId: 'torres', label: 'npc_left:torres', sceneType: 'person-chat', params: () => ({ npcId: 'torres' }), startDelayMs: 20, ...extra });
const chatsOpened = (opened) => opened.filter(o => o.type === 'person-chat').map(o => o.params.npcId);

test('a) an event person-chat with a start delay does not open while the prompt is showing, and opens once it clears', async () => {
    const { m, opened } = setup();
    promptShowing = true;
    m._queueScriptedConversation(chat());
    await wait(120);
    assert.deepEqual(chatsOpened(opened), [], 'not opened over the prompt');
    assert.equal(m._scriptedCallQueue.length, 1, 'kept in the queue');
    assert.ok(!opened.some(o => o.ended), 'nothing was closed for it');
    promptShowing = false;
    await wait(120);
    assert.deepEqual(chatsOpened(opened), ['torres'], 'opens after the prompt is answered');
    assert.equal(m._scriptedCallQueue.length, 0);
});

test('a) a minigame already open is left alone while the prompt is showing', async () => {
    const { m, opened, framework } = setup();
    framework.currentMinigame = { _sceneType: 'notes' };
    promptShowing = true;
    m._queueScriptedConversation(chat());
    await wait(100);
    assert.ok(!opened.some(o => o.ended), 'the open minigame was not closed');
    assert.equal(framework.currentMinigame._sceneType, 'notes');
    assert.equal(m._scriptedCallQueue.length, 1);
});

test('b) the delay-0 path waits the same way', async () => {
    const { m, opened } = setup();
    promptShowing = true;
    m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.deepEqual(chatsOpened(opened), [], 'not opened in the same call');
    await wait(80);
    assert.deepEqual(chatsOpened(opened), []);
    assert.equal(m._scriptedCallQueue.length, 1);
    promptShowing = false;
    await wait(80);
    assert.deepEqual(chatsOpened(opened), ['torres']);
});

test('c) a prompt that starts showing during the start delay queues the chat, which then opens', async () => {
    const { m, opened } = setup();
    m._queueScriptedConversation(chat({ startDelayMs: 60 }));
    await wait(20);
    promptShowing = true;
    await wait(80);
    assert.deepEqual(chatsOpened(opened), [], 'the delay ended on a due prompt: not opened');
    assert.equal(m._scriptedCallQueue.length, 1, 'queued, not lost');
    assert.equal(m._scriptedCall, null, 'the slot is free again');
    promptShowing = false;
    await wait(100);
    assert.deepEqual(chatsOpened(opened), ['torres']);
});

test('d) an auto-challenge (dropIfBusy) met while the prompt is showing is dropped, and onDrop is called', async () => {
    const { m, opened } = setup();
    promptShowing = true;
    let dropped = 0;
    m._queueScriptedConversation(chat({ dropIfBusy: true, onDrop: () => { dropped++; } }));
    assert.equal(dropped, 1);
    promptShowing = false;
    await wait(100);
    assert.deepEqual(chatsOpened(opened), []);
    assert.equal(m._scriptedCallQueue.length, 0);
});

test('d) an auto-challenge whose prompt started showing during its delay is dropped too', async () => {
    const { m, opened } = setup();
    let dropped = 0;
    m._queueScriptedConversation(chat({ startDelayMs: 40, dropIfBusy: true, onDrop: () => { dropped++; } }));
    promptShowing = true;
    await wait(100);
    assert.equal(dropped, 1);
    assert.equal(m._scriptedCallQueue.length, 0);
    promptShowing = false;
    await wait(80);
    assert.deepEqual(chatsOpened(opened), []);
});

test('e) two beats keep their order after the prompt clears', async () => {
    const { m, opened, framework } = setup();
    promptShowing = true;
    m._queueScriptedConversation(chat({ npcId: 'first', label: 'a', startDelayMs: 0, params: () => ({ npcId: 'first' }) }));
    m._queueScriptedConversation(chat({ npcId: 'second', label: 'b', startDelayMs: 0, params: () => ({ npcId: 'second' }) }));
    await wait(60);
    assert.deepEqual(chatsOpened(opened), []);
    assert.deepEqual(m._scriptedCallQueue.map(q => q.npcId), ['first', 'second']);
    promptShowing = false;
    await wait(80);
    assert.deepEqual(chatsOpened(opened), ['first'], 'the first opens, the second waits behind it');
    framework.currentMinigame = null;   // the first closes
    m._scriptedCall = null;
    await wait(100);
    assert.deepEqual(chatsOpened(opened), ['first', 'second']);
});

test('e) a delayed beat that held the slot keeps the head of the line over one queued after it', async () => {
    const { m, opened, framework } = setup();
    m._queueScriptedConversation(chat({ npcId: 'first', label: 'a', startDelayMs: 40, params: () => ({ npcId: 'first' }) }));
    m._queueScriptedConversation(chat({ npcId: 'second', label: 'b', startDelayMs: 0, params: () => ({ npcId: 'second' }) }));   // waits: busy
    promptShowing = true;
    await wait(90);
    assert.deepEqual(chatsOpened(opened), []);
    assert.deepEqual(m._scriptedCallQueue.map(q => q.npcId), ['first', 'second']);
    promptShowing = false;
    await wait(80);
    assert.deepEqual(chatsOpened(opened), ['first']);
    framework.currentMinigame = null;
    m._scriptedCall = null;
    await wait(100);
    assert.deepEqual(chatsOpened(opened), ['first', 'second']);
});

test('f) with no tutorial manager the chat opens exactly as before', async () => {
    const { m, opened } = setup({ tutorial: false });
    m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.deepEqual(chatsOpened(opened), ['torres'], 'delay 0: open in the same call');
    const delayed = setup({ tutorial: false });
    delayed.m._queueScriptedConversation(chat({ startDelayMs: 40 }));
    assert.deepEqual(chatsOpened(delayed.opened), [], 'not yet');
    await wait(80);
    assert.deepEqual(chatsOpened(delayed.opened), ['torres'], 'after its delay');
    assert.equal(delayed.m._scriptedCallQueue.length, 0);
});

test('f) a tutorial manager that is not showing changes nothing; one that throws is ignored', async () => {
    const { m, opened } = setup();
    promptShowing = false;
    m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.deepEqual(chatsOpened(opened), ['torres']);
    const t = setup();
    window.getTutorialManager = () => { throw new Error('no manager yet'); };
    t.m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.deepEqual(chatsOpened(t.opened), ['torres']);
    // a manager without isPromptShowing falls back on isPromptOpen
    const old = setup();
    window.getTutorialManager = () => ({ isPromptOpen: () => true });
    old.m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.deepEqual(chatsOpened(old.opened), []);
    assert.equal(old.m._scriptedCallQueue.length, 1);
    // and a manager that has both methods is decided by isPromptShowing alone
    const both = setup();
    promptShowing = false;
    window.getTutorialManager = () => ({ isPromptShowing: () => promptShowing, isPromptOpen: () => { throw new Error('isPromptOpen must not be consulted'); } });
    both.m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.deepEqual(chatsOpened(both.opened), ['torres']);
});

// The tests below use the real TutorialManager and openingScreenUp, with short timings
// (settle delayMs, poll 5 ms). Every prompt is released at the end of its test so no poll loop outlives it.
const stops = [];
afterEach(async () => {
    // A prompt left unanswered (a failed assertion) is let through, so its modal opens now and
    // cannot overwrite the next test's buttons later
    const pending = stops.filter(s => !s.done);
    for (const s of stops) s.stop = true;
    stops.length = 0;
    if (pending.length) { await wait(150); elements.clear(); }
});
function realPrompt(m, opts) {
    const tm = new TutorialManager();
    const st = { stop: false, done: false };
    stops.push(st);
    window.getTutorialManager = () => tm;
    window.npcManager = m;
    const answer = tm.showTutorialPrompt({
        isBlocked: (capped) => !st.stop && openingScreenUp(window, { ignoreFlags: capped }),
        pollMs: 5, clearPolls: 2, ...opts
    });
    answer.then(() => { st.done = true; });
    return { tm, answer };
}
const modalUp = () => document.getElementById('tutorial-no') !== null;

test('g) an opening timedConversation delivered in the settle second opens at once, and the prompt waits behind it (no stall, no deadlock)', async () => {
    const { m, opened, framework } = setup();
    // game.js: checkAndShowTutorial() latches promptDue, then game_loaded delivers the opening briefing in the same tick
    const { tm, answer } = realPrompt(m, { delayMs: 100 });
    assert.equal(tm.isPromptDue(), true, 'latched through the settle second');
    assert.equal(tm.isPromptShowing(), false, 'but nothing is on screen yet');
    m._queueScriptedConversation(chat({ startDelayMs: 0, opening: true }));
    assert.deepEqual(chatsOpened(opened), ['torres'], 'opens in the same call, not after the settle second');
    await wait(160);
    assert.equal(modalUp(), false, 'the prompt waits while the chat is open');
    framework.currentMinigame = null;   // the chat closes
    await wait(60);
    assert.equal(modalUp(), true, 'the modal shows only after the chat has closed');
    document.getElementById('tutorial-no').click();
    assert.equal(await answer, false);
});

test('g) a chat with a start delay in the settle second also goes ahead, and the prompt waits for it', async () => {
    const { m, opened, framework } = setup();
    const { answer } = realPrompt(m, { delayMs: 100 });
    m._queueScriptedConversation(chat({ startDelayMs: 20 }));
    await wait(70);
    assert.deepEqual(chatsOpened(opened), ['torres'], 'opened after its own start delay, inside the settle second');
    await wait(100);
    assert.equal(modalUp(), false);
    framework.currentMinigame = null;
    await wait(60);
    assert.equal(modalUp(), true);
    document.getElementById('tutorial-yes').click();
    await answer;
});

test('m1) a chat queued while the real modal is on screen waits for the answer (delay 0 and a start delay)', async () => {
    for (const startDelayMs of [0, 20]) {
        const { m, opened } = setup();
        const { tm, answer } = realPrompt(m, { delayMs: 5 });
        await wait(40);
        assert.equal(modalUp(), true, 'the modal is up');
        assert.equal(tm.isPromptShowing(), true);
        m._queueScriptedConversation(chat({ startDelayMs }));
        await wait(100);
        assert.deepEqual(chatsOpened(opened), [], `startDelayMs ${startDelayMs}: not opened over the modal`);
        assert.equal(m._scriptedCallQueue.length, 1);
        assert.ok(!opened.some(o => o.ended), 'nothing was closed');
        document.getElementById('tutorial-no').click();
        assert.equal(await answer, false);
        await wait(100);
        assert.deepEqual(chatsOpened(opened), ['torres'], `startDelayMs ${startDelayMs}: opens after the answer`);
        assert.equal(m._scriptedCallQueue.length, 0);
        elements.clear();
    }
});

test('m1) capped path: the modal opens during a chat\'s start delay, so the chat goes back to the head of the queue and opens after the answer', async () => {
    const { m, opened } = setup();
    // The scripted call in its start delay blocks the prompt until the cap (40 ms), then the modal opens
    const { answer } = realPrompt(m, { delayMs: 5, maxWaitMs: 40 });
    const named = (npcId, label) => chat({ npcId, label, startDelayMs: 150, params: () => ({ npcId }) });
    m._queueScriptedConversation(named('first', 'a'));
    m._queueScriptedConversation(named('second', 'b'));   // waits behind the first, which holds the slot
    assert.deepEqual(m._scriptedCallQueue.map(q => q.npcId), ['second']);
    await wait(100);
    assert.equal(modalUp(), true, 'the cap let the modal open during the delay');
    await wait(120);   // the delay ends at 150 ms
    assert.deepEqual(chatsOpened(opened), [], 'the delay ended over the modal: not opened');
    assert.deepEqual(m._scriptedCallQueue.map(q => q.npcId), ['first', 'second'], 're-queued at the head, not lost');
    assert.equal(m._scriptedCall, null, 'the slot is free again');
    assert.ok(!opened.some(o => o.ended));
    document.getElementById('tutorial-no').click();
    await answer;
    await wait(100);
    assert.deepEqual(chatsOpened(opened), ['first'], 'the first opens first; the second waits behind it');
    window.MinigameFramework.currentMinigame = null;   // the first closes
    await wait(100);
    assert.deepEqual(chatsOpened(opened), ['first', 'second']);
});

test('h) the same conversation again while the prompt is showing is dropped as a duplicate, not queued twice', async () => {
    const { m, opened } = setup();
    promptShowing = true;
    let undone = 0;
    // A conversation is only matched as a duplicate when it names a knot
    m._queueScriptedConversation(chat({ knot: 'vault_scene', startDelayMs: 0, undoTrigger: () => { undone++; } }));
    m._queueScriptedConversation(chat({ knot: 'vault_scene', startDelayMs: 0, undoTrigger: () => { undone++; } }));
    assert.equal(m._scriptedCallQueue.length, 1, 'one copy waits');
    assert.equal(undone, 1, 'the repeat gave its trigger back');
    promptShowing = false;
    await wait(100);
    assert.deepEqual(chatsOpened(opened), ['torres'], 'opens once');
});
