// A scripted conversation (event person-chat, video-call mapping, timedConversation) does not open
// on top of the "would you like a tutorial?" prompt, and is not lost: it waits in the scripted-call
// queue while the prompt is due (tutorial-manager.js isPromptDue) and opens once it is answered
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
copy(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'phone-chat-speaker.mjs');
copy(process.env.NPC_MANAGER_FILE ? resolve(process.env.NPC_MANAGER_FILE) : join(js, 'systems/npc-manager.js'), 'npc-manager.mjs',
    s => s.replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} }, addEventListener() {}, removeEventListener() {} };
globalThis.document = { addEventListener() {}, removeEventListener() {}, querySelector: () => null, visibilityState: 'visible' };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const wait = ms => new Promise(r => setTimeout(r, ms));

const live = [];
let promptDue = false;
afterEach(() => {
    for (const m of live) { m._scriptedCallQueue.length = 0; clearTimeout(m._scriptedCallTimer); }
    live.length = 0;
    promptDue = false;
    delete window.getTutorialManager;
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
    if (tutorial) window.getTutorialManager = () => ({ isPromptDue: () => promptDue, isPromptOpen: () => promptDue });
    live.push(m);
    NPCManager.SCRIPTED_CALL_RETRY_MS = 20;
    NPCManager.SCRIPTED_CALL_START_MS = 20;
    return { m, opened, framework };
}
const chat = (extra = {}) => ({ npcId: 'torres', label: 'npc_left:torres', sceneType: 'person-chat', params: () => ({ npcId: 'torres' }), startDelayMs: 20, ...extra });
const chatsOpened = (opened) => opened.filter(o => o.type === 'person-chat').map(o => o.params.npcId);

test('a) an event person-chat with a start delay does not open while the prompt is due, and opens once it clears', async () => {
    const { m, opened } = setup();
    promptDue = true;
    m._queueScriptedConversation(chat());
    await wait(120);
    assert.deepEqual(chatsOpened(opened), [], 'not opened over the prompt');
    assert.equal(m._scriptedCallQueue.length, 1, 'kept in the queue');
    assert.ok(!opened.some(o => o.ended), 'nothing was closed for it');
    promptDue = false;
    await wait(120);
    assert.deepEqual(chatsOpened(opened), ['torres'], 'opens after the prompt is answered');
    assert.equal(m._scriptedCallQueue.length, 0);
});

test('a) a minigame already open is left alone while the prompt is due', async () => {
    const { m, opened, framework } = setup();
    framework.currentMinigame = { _sceneType: 'notes' };
    promptDue = true;
    m._queueScriptedConversation(chat());
    await wait(100);
    assert.ok(!opened.some(o => o.ended), 'the open minigame was not closed');
    assert.equal(framework.currentMinigame._sceneType, 'notes');
    assert.equal(m._scriptedCallQueue.length, 1);
});

test('b) the delay-0 path waits the same way', async () => {
    const { m, opened } = setup();
    promptDue = true;
    m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.deepEqual(chatsOpened(opened), [], 'not opened in the same call');
    await wait(80);
    assert.deepEqual(chatsOpened(opened), []);
    assert.equal(m._scriptedCallQueue.length, 1);
    promptDue = false;
    await wait(80);
    assert.deepEqual(chatsOpened(opened), ['torres']);
});

test('c) a prompt that becomes due during the start delay queues the chat, which then opens', async () => {
    const { m, opened } = setup();
    m._queueScriptedConversation(chat({ startDelayMs: 60 }));
    await wait(20);
    promptDue = true;
    await wait(80);
    assert.deepEqual(chatsOpened(opened), [], 'the delay ended on a due prompt: not opened');
    assert.equal(m._scriptedCallQueue.length, 1, 'queued, not lost');
    assert.equal(m._scriptedCall, null, 'the slot is free again');
    promptDue = false;
    await wait(100);
    assert.deepEqual(chatsOpened(opened), ['torres']);
});

test('d) an auto-challenge (dropIfBusy) met while the prompt is due is dropped, and onDrop is called', async () => {
    const { m, opened } = setup();
    promptDue = true;
    let dropped = 0;
    m._queueScriptedConversation(chat({ dropIfBusy: true, onDrop: () => { dropped++; } }));
    assert.equal(dropped, 1);
    promptDue = false;
    await wait(100);
    assert.deepEqual(chatsOpened(opened), []);
    assert.equal(m._scriptedCallQueue.length, 0);
});

test('d) an auto-challenge whose prompt became due during its delay is dropped too', async () => {
    const { m, opened } = setup();
    let dropped = 0;
    m._queueScriptedConversation(chat({ startDelayMs: 40, dropIfBusy: true, onDrop: () => { dropped++; } }));
    promptDue = true;
    await wait(100);
    assert.equal(dropped, 1);
    assert.equal(m._scriptedCallQueue.length, 0);
    promptDue = false;
    await wait(80);
    assert.deepEqual(chatsOpened(opened), []);
});

test('e) two beats keep their order after the prompt clears', async () => {
    const { m, opened, framework } = setup();
    promptDue = true;
    m._queueScriptedConversation(chat({ npcId: 'first', label: 'a', startDelayMs: 0, params: () => ({ npcId: 'first' }) }));
    m._queueScriptedConversation(chat({ npcId: 'second', label: 'b', startDelayMs: 0, params: () => ({ npcId: 'second' }) }));
    await wait(60);
    assert.deepEqual(chatsOpened(opened), []);
    assert.deepEqual(m._scriptedCallQueue.map(q => q.npcId), ['first', 'second']);
    promptDue = false;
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
    promptDue = true;
    await wait(90);
    assert.deepEqual(chatsOpened(opened), []);
    assert.deepEqual(m._scriptedCallQueue.map(q => q.npcId), ['first', 'second']);
    promptDue = false;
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

test('f) a tutorial manager whose prompt is not due changes nothing; one that throws is ignored', async () => {
    const { m, opened } = setup();
    promptDue = false;
    m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.deepEqual(chatsOpened(opened), ['torres']);
    const t = setup();
    window.getTutorialManager = () => { throw new Error('no manager yet'); };
    t.m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.deepEqual(chatsOpened(t.opened), ['torres']);
    // a manager without isPromptDue falls back on isPromptOpen
    const old = setup();
    window.getTutorialManager = () => ({ isPromptOpen: () => true });
    old.m._queueScriptedConversation(chat({ startDelayMs: 0 }));
    assert.deepEqual(chatsOpened(old.opened), []);
    assert.equal(old.m._scriptedCallQueue.length, 1);
});

test('g) an opening timedConversation queued during the settle second makes the prompt wait, so it opens (no deadlock)', async () => {
    const { m, opened } = setup();
    // The real wiring (tutorial-manager.js): the prompt's isBlocked is openingScreenUp, which is true
    // for hasPendingOpeningConversation, and the check sets promptDue = !blocked. Stubbed here.
    let settling = true;
    window.getTutorialManager = () => ({
        isPromptDue: () => settling && !m.hasPendingOpeningConversation(),
        isPromptOpen: () => true
    });
    assert.equal(window.getTutorialManager().isPromptDue(), true, 'the prompt is due before anything is queued');
    m._queueScriptedConversation(chat({ startDelayMs: 0, opening: true }));
    assert.equal(m.hasPendingOpeningConversation(), true, 'the held opening chat is still to come');
    assert.equal(window.getTutorialManager().isPromptDue(), false, 'so the prompt waits');
    await wait(80);
    assert.deepEqual(chatsOpened(opened), ['torres'], 'and the chat opens');
    assert.equal(m._scriptedCallQueue.length, 0);
});

test('h) the same conversation again while the prompt is due is dropped as a duplicate, not queued twice', async () => {
    const { m, opened } = setup();
    promptDue = true;
    let undone = 0;
    // A conversation is only matched as a duplicate when it names a knot
    m._queueScriptedConversation(chat({ knot: 'vault_scene', startDelayMs: 0, undoTrigger: () => { undone++; } }));
    m._queueScriptedConversation(chat({ knot: 'vault_scene', startDelayMs: 0, undoTrigger: () => { undone++; } }));
    assert.equal(m._scriptedCallQueue.length, 1, 'one copy waits');
    assert.equal(undone, 1, 'the repeat gave its trigger back');
    promptDue = false;
    await wait(100);
    assert.deepEqual(chatsOpened(opened), ['torres'], 'opens once');
});
