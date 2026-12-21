// The "would you like a tutorial?" prompt waits for the opening cutscene, title screen and
// Mission Brief (backlog row 57): after its settle delay it opens only once none is up, and
// opens anyway after a cap. isPromptOpen stays true through the wait; isPromptShowing is true
// only while the modal is on screen.
// Run with: node test/js/tutorial-prompt-holds-for-opening.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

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
globalThis.document = {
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
globalThis.window = { innerWidth: 1280, gameState: { globalVariables: {} } };

const { TutorialManager, openingScreenUp } = await import(dataUrl(readFileSync(join(js, 'systems/tutorial-manager.js'), 'utf8')
    .split("'../ui/hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`)));

const { dialogLayerOpen } = await import(dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8')));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const FAST = { pollMs: 5, clearPolls: 2 };
const modalUp = () => document.getElementById('tutorial-no') !== null;
function reset() {
    elements.clear();
    window.MinigameFramework = { currentMinigame: null };
    window.missionBriefPending = false;
    window.breakEscapeSessionOverlayShowing = false;
    window.npcManager = { hasPendingOpeningConversation: () => false, scriptedConversationActive: () => false, _scriptedCallQueue: [] };
}

test('openingScreenUp: a minigame, a pending brief, a queued opening chat or the resume overlay', () => {
    reset();
    assert.equal(openingScreenUp(window), false);
    window.MinigameFramework.currentMinigame = { _sceneType: 'person-chat' };
    assert.equal(openingScreenUp(window), true, 'cutscene / title screen / brief are minigames');
    window.MinigameFramework.currentMinigame = { _ending: true };
    assert.equal(openingScreenUp(window), false, 'a minigame that is closing no longer counts');
    window.MinigameFramework.currentMinigame = null;
    window.missionBriefPending = true;
    assert.equal(openingScreenUp(window), true, 'brief about to open');
    window.missionBriefPending = false;
    window.npcManager.hasPendingOpeningConversation = () => true;
    assert.equal(openingScreenUp(window), true, 'opening conversation still to come');
    window.npcManager.hasPendingOpeningConversation = () => { throw new Error('boom'); };
    assert.equal(openingScreenUp(window), false, 'a failing check does not hold the prompt');
    window.npcManager = null;
    window.breakEscapeSessionOverlayShowing = true;
    assert.equal(openingScreenUp(window), true, 'resume overlay');
});

test('opens on time when nothing is up', async () => {
    reset();
    const tm = new TutorialManager();
    const answer = tm.showTutorialPrompt({ delayMs: 20, isBlocked: (capped) => openingScreenUp(window, { ignoreFlags: capped }), ...FAST });
    assert.equal(tm.isPromptOpen(), true);
    assert.equal(tm.isPromptShowing(), false, 'not on screen during the delay');
    await sleep(30);
    assert.equal(modalUp(), true, 'opened right after the delay, no extra poll wait');
    assert.equal(tm.isPromptShowing(), true);
    document.getElementById('tutorial-yes').click();
    assert.equal(await answer, true);
    assert.equal(tm.isPromptOpen(), false);
    assert.equal(tm.isPromptShowing(), false);
});

test('waits while a cutscene is up, opens after it closes', async () => {
    reset();
    window.MinigameFramework.currentMinigame = { _sceneType: 'person-chat' };
    const tm = new TutorialManager();
    const answer = tm.showTutorialPrompt({ delayMs: 10, isBlocked: (capped) => openingScreenUp(window, { ignoreFlags: capped }), ...FAST });
    await sleep(60);
    assert.equal(modalUp(), false, 'held behind the cutscene');
    assert.equal(tm.isPromptOpen(), true, 'still counts as open for sight challenges during the wait');
    assert.equal(tm.isPromptShowing(), false);
    window.MinigameFramework.currentMinigame = null;
    await sleep(40);
    assert.equal(modalUp(), true, 'opens once the cutscene has closed');
    document.getElementById('tutorial-no').click();
    assert.equal(await answer, false);
});

test('a cutscene then the brief: a gap between them does not let the prompt in', async () => {
    reset();
    window.MinigameFramework.currentMinigame = { _sceneType: 'person-chat' };
    const tm = new TutorialManager();
    const answer = tm.showTutorialPrompt({ delayMs: 5, isBlocked: (capped) => openingScreenUp(window, { ignoreFlags: capped }), pollMs: 10, clearPolls: 3 });
    await sleep(30);
    window.MinigameFramework.currentMinigame = null;       // cutscene closes
    await sleep(15);                                        // brief not open yet: shorter than the debounce
    window.MinigameFramework.currentMinigame = { _sceneType: 'notes' }; // brief opens
    await sleep(80);
    assert.equal(modalUp(), false, 'held behind the brief');
    window.MinigameFramework.currentMinigame = null;       // brief closed
    await sleep(80);
    assert.equal(modalUp(), true);
    document.getElementById('tutorial-yes').click();
    await answer;
});

test('the cap ends flag holds, not an open minigame', async () => {
    reset();
    window.missionBriefPending = true;                     // a stuck flag
    const tm = new TutorialManager();
    const answer = tm.showTutorialPrompt({ delayMs: 5, isBlocked: (capped) => openingScreenUp(window, { ignoreFlags: capped }), pollMs: 5, maxWaitMs: 60 });
    await sleep(30);
    assert.equal(modalUp(), false, 'still held before the cap');
    await sleep(80);
    assert.equal(modalUp(), true, 'a stuck flag no longer holds once the cap has passed');
    document.getElementById('tutorial-no').click();
    assert.equal(await answer, false);
});

test('cap passed with a minigame still open: no prompt until it closes', async () => {
    reset();
    window.MinigameFramework.currentMinigame = { _sceneType: 'person-chat' };
    window.missionBriefPending = true;
    const tm = new TutorialManager();
    const answer = tm.showTutorialPrompt({ delayMs: 5, isBlocked: (capped) => openingScreenUp(window, { ignoreFlags: capped }), pollMs: 5, maxWaitMs: 40 });
    await sleep(120);
    assert.equal(modalUp(), false, 'cap passed, minigame open: still held');
    assert.equal(tm.isPromptOpen(), true);
    window.MinigameFramework.currentMinigame = null;
    await sleep(40);
    assert.equal(modalUp(), true, 'opens after the minigame closes');
    document.getElementById('tutorial-yes').click();
    await answer;
});

test('brief closes, a follow-on chat starts then opens: the prompt waits until that chat closes', async () => {
    reset();
    window.MinigameFramework.currentMinigame = { _sceneType: 'notes' };   // the brief
    const tm = new TutorialManager();
    const answer = tm.showTutorialPrompt({ delayMs: 5, isBlocked: (capped) => openingScreenUp(window, { ignoreFlags: capped }), pollMs: 10, clearPolls: 2 });
    await sleep(30);
    // Brief closes; an event mapping queues a chat, which sits in its start delay (no minigame yet)
    window.MinigameFramework.currentMinigame = null;
    window.npcManager.scriptedConversationActive = () => true;
    await sleep(80);                                       // longer than the debounce
    assert.equal(modalUp(), false, 'held through the chat start delay');
    const chat = { _sceneType: 'person-chat' };
    window.MinigameFramework.currentMinigame = chat;        // chat opens
    await sleep(40);
    assert.equal(modalUp(), false, 'held behind the chat');
    window.MinigameFramework.currentMinigame = null;        // chat closes
    window.npcManager.scriptedConversationActive = () => false;
    await sleep(60);
    assert.equal(modalUp(), true, 'opens after the chat closes');
    document.getElementById('tutorial-no').click();
    await answer;
});

test('a queued scripted conversation holds the prompt', () => {
    reset();
    window.npcManager._scriptedCallQueue = [{ opening: false }];
    assert.equal(openingScreenUp(window), true);
    assert.equal(openingScreenUp(window, { ignoreFlags: true }), false, 'the cap lifts the queue hold');
});

test('no isBlocked: behaves as before (delay only)', async () => {
    reset();
    window.MinigameFramework.currentMinigame = { _sceneType: 'person-chat' };
    const tm = new TutorialManager();
    const answer = tm.showTutorialPrompt({ delayMs: 10 });
    await sleep(25);
    assert.equal(modalUp(), true);
    document.getElementById('tutorial-yes').click();
    await answer;
});

test('game.js passes the detector to the prompt', () => {
    const src = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(src, /import \{[^}]*openingScreenUp[^}]*\} from '\.\.\/systems\/tutorial-manager\.js'/);
    assert.match(src, /showTutorialPrompt\(\{ delayMs: 1000, isBlocked: \(capped\) => openingScreenUp\(window, \{ ignoreFlags: capped \}\) \}\)/);
});

test('isPromptDue: false behind a flag hold, true in the settle delay, the debounce and while showing, false after the answer', async () => {
    reset();
    window.missionBriefPending = true;
    const tm = new TutorialManager();
    window.getTutorialManager = () => tm;
    const answer = tm.showTutorialPrompt({ delayMs: 20, isBlocked: (capped) => openingScreenUp(window, { ignoreFlags: capped }), pollMs: 20, clearPolls: 4 });
    assert.equal(tm.isPromptDue(), true, 'settle delay');
    assert.equal(dialogLayerOpen(null, window), true, 'barks held in the settle delay');
    await sleep(50);
    assert.equal(tm.isPromptOpen(), true, 'isPromptOpen unchanged: open through the wait');
    assert.equal(tm.isPromptDue(), false, 'held by a flag: not due');
    assert.equal(dialogLayerOpen(null, window), false, 'a flag hold does not hold barks');
    window.missionBriefPending = false;                     // blockers clear: debounce starts
    await sleep(35);                                        // one clear poll in, debounce needs ~80 ms
    assert.equal(modalUp(), false);
    assert.equal(tm.isPromptDue(), true, 'debounce: the prompt is about to show');
    assert.equal(dialogLayerOpen(null, window), true);
    await sleep(120);
    assert.equal(modalUp(), true);
    assert.equal(tm.isPromptDue(), true, 'while showing');
    document.getElementById('tutorial-no').click();
    await answer;
    assert.equal(tm.isPromptDue(), false, 'after the answer');
    assert.equal(dialogLayerOpen(null, window), false, 'barks released');
    delete window.getTutorialManager;
});

test('dialogLayerOpen falls back to isPromptOpen for a manager without isPromptDue', () => {
    window.getTutorialManager = () => ({ isPromptOpen: () => true });
    assert.equal(dialogLayerOpen(null, window), true);
    delete window.getTutorialManager;
});

test('stuck flag: barks still flow after the settle delay (ring side: tutorial-prompt-stuck-flag-rings.test.mjs)', async () => {
    reset();
    window.npcManager.hasPendingOpeningConversation = () => true;   // never delivered: stays true
    const tm = new TutorialManager();
    window.getTutorialManager = () => tm;
    const answer = tm.showTutorialPrompt({ delayMs: 10, isBlocked: (capped) => openingScreenUp(window, { ignoreFlags: capped }), pollMs: 5 });
    await sleep(40);
    assert.equal(tm.isPromptOpen(), true, 'the wait is on');
    assert.equal(tm.isPromptDue(), false);
    assert.equal(dialogLayerOpen(null, window), false, 'barks flow');
    window.npcManager.hasPendingOpeningConversation = () => false;
    await sleep(40);
    document.getElementById('tutorial-no').click();
    await answer;
    delete window.getTutorialManager;
});
