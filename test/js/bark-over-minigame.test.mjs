// A bark mapping marked overMinigame (systems/npc-manager.js passes it, npc-barks.js honours it) is
// shown over an open minigame instead of being held until it closes. Without the flag every bark is
// held exactly as before. Used for the eh_lodge owner's return warning (npc_return_warning).
// Run with: node --test test/js/bark-over-minigame.test.mjs
import test, { after } from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

// Globals this file sets are put back afterwards (the console too)
const savedGlobals = {};
for (const k of ['window', 'document', 'requestAnimationFrame', 'AudioContext']) savedGlobals[k] = Object.getOwnPropertyDescriptor(globalThis, k);
const savedConsole = {};
for (const k of ['log', 'info', 'debug', 'warn']) { savedConsole[k] = console[k]; console[k] = () => {}; }
after(() => {
    for (const [k, d] of Object.entries(savedGlobals)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
    for (const [k, f] of Object.entries(savedConsole)) console[k] = f;
});
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.gameState = { globalVariables: {} };
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const NPCBarkSystem = (await import(pathToFileURL(join(js, 'systems/npc-barks.js')).href)).default;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function barkSystem() {
    document.body.innerHTML = '';
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    window.currentConversationMinigameType = null;
    window.npcWorldBubbles = null;
    const sys = new NPCBarkSystem({
        getNPC: (id) => ({ id, displayName: id, npcType: 'person' }),
        getConversationHistory: () => []
    });
    sys.init();
    sys.playBarkSound = () => {};
    return sys;
}
const payload = (over = {}) => ({ npcId: 'menon', npcName: 'Menon', message: 'Back to my bag.', useTTS: false, ...over });

test('default: a bark during an open minigame is held, not shown', async () => {
    const sys = barkSystem();
    sys.showBark(payload());
    await sleep(60);
    assert.equal(sys.deferredBarkQueue.length, 1);
    assert.equal(document.querySelectorAll('.npc-bark').length, 0);
});

test('overMinigame: the bark is shown at once over the open minigame, tagged for the CSS lift', async () => {
    const sys = barkSystem();
    sys.showBark(payload({ overMinigame: true }));
    await sleep(60);
    assert.equal(sys.deferredBarkQueue.length, 0);
    const shown = document.querySelectorAll('.npc-bark');
    assert.equal(shown.length, 1);
    assert.ok(shown[0].classList.contains('npc-bark--over-minigame'));
});

test('overMinigame does not push through a person-chat: that still holds the bark', async () => {
    const sys = barkSystem();
    window.currentConversationMinigameType = 'person-chat';
    sys.showBark(payload({ overMinigame: true }));
    await sleep(60);
    assert.equal(sys.deferredBarkQueue.length, 1);
    assert.equal(document.querySelectorAll('.npc-bark').length, 0);
    window.currentConversationMinigameType = null;
});

test('overMinigame does not wait behind a bark already held for the open minigame (m10 R5 case 1)', async () => {
    const sys = barkSystem();
    sys.showBark(payload({ message: 'Held first.' }));
    sys.showBark(payload({ message: 'Not my door.', overMinigame: true }));
    await sleep(60);
    assert.equal(sys.deferredBarkQueue.length, 1, 'only the plain bark stays held');
    const shown = [...document.querySelectorAll('.npc-bark')];
    assert.equal(shown.length, 1);
    assert.ok(shown[0].classList.contains('npc-bark--over-minigame'));
    assert.match(shown[0].textContent, /Not my door/);
});

test('overMinigame: the bark held earlier is still released after the minigame closes', async () => {
    const sys = barkSystem();
    sys.showBark(payload({ message: 'Held first.' }));
    sys.showBark(payload({ message: 'Not my door.', overMinigame: true }));
    await sleep(60);
    window.MinigameFramework = { currentMinigame: null, holdsBarks: () => false };
    document.querySelectorAll('.npc-bark').forEach((e) => e.remove());
    sys.drainDeferredBarks();
    await sleep(200);
    assert.equal(sys.deferredBarkQueue.length, 0, 'held bark left the queue');
    const after = [...document.querySelectorAll('.npc-bark')];
    assert.equal(after.length, 1, 'the held bark is shown once, the warning not again');
    assert.match(after[0].textContent, /Held first/);
    assert.doesNotMatch(after[0].textContent, /Not my door/);
});

test('overMinigame: mid-release with no minigame holding barks, it joins the end of the queue', async () => {
    const sys = barkSystem();
    window.MinigameFramework = { currentMinigame: null, holdsBarks: () => false };
    sys.isDrainingDeferred = true;
    sys.deferredBarkQueue.push(payload({ message: 'Already waiting.' }));
    sys.showBark(payload({ message: 'Late warning.', overMinigame: true }));
    await sleep(60);
    assert.equal(sys.deferredBarkQueue.length, 2);
    assert.match(sys.deferredBarkQueue[1].message, /Late warning/);
    assert.equal(document.querySelectorAll('.npc-bark').length, 0);
    sys.isDrainingDeferred = false;
});

// Stub a bark's voice end with a promise the test resolves
function stubVoice(sys, controls) {
    sys._voiceEnd = (npcId, started) => {
        const c = controls.shift();
        return c ? c.promise : Promise.resolve(false);
    };
}
const control = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };

test('overMinigame voice: held barks wait for the warning\'s voice, then the pause, before they play', async () => {
    const sys = barkSystem();
    const warn = control();
    stubVoice(sys, [warn]);
    sys.showBark(payload({ message: 'Held first.', npcId: 'x' }));
    sys.showBark(payload({ message: 'Not my door.', overMinigame: true }));
    await sleep(60);
    window.MinigameFramework = { currentMinigame: null, holdsBarks: () => false };
    document.querySelectorAll('.npc-bark').forEach((e) => e.remove());
    sys.drainDeferredBarks();
    await sleep(500);
    assert.equal(document.querySelectorAll('.npc-bark').length, 0, 'nothing plays while the warning still speaks');
    assert.equal(sys.deferredBarkQueue.length, 1);
    warn.resolve(true);
    await sleep(150);
    assert.equal(document.querySelectorAll('.npc-bark').length, 0, 'the pause after the voice is kept');
    await sleep(400);
    assert.equal(sys.deferredBarkQueue.length, 0);
    assert.match(document.body.textContent, /Held first/);
});

test('overMinigame voice: a warning with no voice adds no wait before the release', async () => {
    const sys = barkSystem();
    sys.showBark(payload({ message: 'Held first.' }));
    sys.showBark(payload({ message: 'Not my door.', overMinigame: true }));
    await sleep(60);
    window.MinigameFramework = { currentMinigame: null, holdsBarks: () => false };
    document.querySelectorAll('.npc-bark').forEach((e) => e.remove());
    sys.drainDeferredBarks();
    await sleep(100);
    assert.match(document.body.textContent, /Held first/);
});

const shownText = (re) => re.test(document.body.textContent);
const closeMinigame = () => { window.MinigameFramework = { currentMinigame: null, holdsBarks: () => false }; };
const openMinigame = () => { window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true }; };

test('overMinigame: a real release is waiting on a held bark\'s voice, a warning waits for it, not for the queue', async () => {
    const sys = barkSystem();
    const held = control();
    stubVoice(sys, [held]);
    closeMinigame();
    sys.deferredBarkQueue.push(payload({ message: 'Held bark B.', npcId: 'b' }), payload({ message: 'Rest of the queue.', npcId: 'r' }));
    sys.drainDeferredBarks();
    await sleep(60);
    assert.ok(shownText(/Held bark B/), 'the release rendered B');
    openMinigame();   // the minigame reopens mid-release
    sys.showBark(payload({ message: 'Not my door.', overMinigame: true }));
    await sleep(500);
    assert.ok(!shownText(/Not my door/), 'warning does not talk over the release voice');
    held.resolve(true);
    await sleep(150);
    assert.ok(!shownText(/Not my door/), 'pause kept');
    await sleep(400);
    assert.ok(shownText(/Not my door/));
    assert.equal(sys.deferredBarkQueue.length, 1, 'the warning did not go behind the queue, nor release it');
    assert.ok(!shownText(/Rest of the queue/));
});

test('overMinigame: a second warning during the release\'s wait is waited for too', async () => {
    const sys = barkSystem();
    const w1 = control(), w2 = control();
    stubVoice(sys, [w1, w2]);
    sys.showBark(payload({ message: 'Held A.', npcId: 'a' }));
    sys.showBark(payload({ message: 'Warning one.', npcId: 'w1', overMinigame: true }));
    await sleep(60);
    closeMinigame();
    sys.drainDeferredBarks();   // waits for warning one's voice
    await sleep(60);
    openMinigame();
    sys.showBark(payload({ message: 'Warning two.', npcId: 'w2', overMinigame: true }));
    await sleep(100);
    assert.ok(!shownText(/Warning two/), 'second warning waits for the first voice');
    w1.resolve(true);
    await sleep(600);
    assert.ok(shownText(/Warning two/), 'second warning shown after the first');
    closeMinigame();
    sys.drainDeferredBarks();
    await sleep(600);
    assert.ok(!shownText(/Held A/), 'held bark does not speak over the second warning');
    w2.resolve(true);
    await sleep(700);
    assert.ok(shownText(/Held A/), 'released after the second warning\'s voice');
});

test('overMinigame: a person-chat opening during the wait sends the warning to the held queue', async () => {
    const sys = barkSystem();
    const w0 = control();
    stubVoice(sys, [w0]);
    sys.showBark(payload({ message: 'First warning.', npcId: 'w0', overMinigame: true }));
    sys.showBark(payload({ message: 'Late warning.', npcId: 'w', overMinigame: true }));
    await sleep(60);
    window.currentConversationMinigameType = 'person-chat';
    w0.resolve(true);
    await sleep(600);
    assert.ok(!shownText(/Late warning/), 'not played over the chat');
    assert.equal(sys.deferredBarkQueue.length, 1);
    assert.match(sys.deferredBarkQueue[0].message, /Late warning/);
    window.currentConversationMinigameType = null;
});

test('overMinigame: dismissBarksFrom drops a warning still waiting for quiet (it is in neither queue)', async () => {
    const sys = barkSystem();
    const w0 = control();
    stubVoice(sys, [w0]);
    sys.showBark(payload({ message: 'First warning.', npcId: 'w0', overMinigame: true }));
    sys.showBark(payload({ message: 'Late warning.', npcId: 'w', overMinigame: true }));
    await sleep(60);
    assert.equal(sys.dismissBarksFrom('w'), 1);
    w0.resolve(true);
    await sleep(600);
    assert.ok(!shownText(/Late warning/), 'a dismissed warning never shows');
    assert.equal(sys.deferredBarkQueue.length, 0);
    assert.equal(sys.barkQueue.length, 0);
});

test('overMinigame: the minigame closing during the wait puts the warning in the queue, released after the voice', async () => {
    const sys = barkSystem();
    const w0 = control();
    stubVoice(sys, [w0]);
    sys.showBark(payload({ message: 'First warning.', npcId: 'w0', overMinigame: true }));
    sys.showBark(payload({ message: 'Late warning.', npcId: 'w', overMinigame: true }));
    await sleep(60);
    assert.ok(!shownText(/Late warning/), 'waits for the first warning\'s voice');
    closeMinigame();
    w0.resolve(true);
    await sleep(150);
    assert.ok(!shownText(/Late warning/), 'pause kept');
    await sleep(500);
    assert.equal(sys.deferredBarkQueue.length, 0);
    assert.equal((document.body.textContent.match(/Late warning/g) || []).length, 1, 'shown once');
});

test('overMinigame: a voice that never settles is dropped from the gate after the cap', async () => {
    const sys = barkSystem();
    sys._voiceCapMs = 150;
    sys._voiceEnd = (npcId) => (npcId === 'w0' ? new Promise(() => {}) : Promise.resolve(false));
    sys.showBark(payload({ message: 'Endless warning.', npcId: 'w0', overMinigame: true }));
    sys.showBark(payload({ message: 'Next warning.', npcId: 'w', overMinigame: true }));
    await sleep(100);
    assert.ok(!shownText(/Next warning/), 'waits while the voice is live');
    await sleep(600);
    assert.ok(shownText(/Next warning/), 'shown once the cap has passed');
    assert.equal(sys._quietVoices.size, 0);
});

test('overMinigame: release under way with a minigame open and no voice waiting, it shows at once', async () => {
    const sys = barkSystem();
    sys.isDrainingDeferred = true;
    sys.deferredBarkQueue.push(payload({ message: 'Rest of the queue.' }));
    sys.showBark(payload({ message: 'Not my door.', overMinigame: true }));
    await sleep(60);
    const shown = [...document.querySelectorAll('.npc-bark')];
    assert.equal(shown.length, 1);
    assert.match(shown[0].textContent, /Not my door/);
    sys.isDrainingDeferred = false;
});

test('overMinigame: person-chat open with a bark already held, it is held too', async () => {
    const sys = barkSystem();
    window.currentConversationMinigameType = 'person-chat';
    sys.showBark(payload({ message: 'Held first.' }));
    sys.showBark(payload({ message: 'Not my door.', overMinigame: true }));
    await sleep(60);
    assert.equal(sys.deferredBarkQueue.length, 2);
    assert.equal(document.querySelectorAll('.npc-bark').length, 0);
    window.currentConversationMinigameType = null;
});

test('npc-manager passes the flag only when a mapping sets it true, and the lane is lifted in the CSS', () => {
    const mgr = readFileSync(join(js, 'systems/npc-manager.js'), 'utf8');
    assert.match(mgr, /overMinigame: mapping\.overMinigame === true/);
    assert.match(mgr, /config\.overMinigame === true \? \{ overMinigame: true \} : \{\}/);
    const css = readFileSync(join(js, '../css/npc-barks.css'), 'utf8');
    assert.match(css, /minigame-holds-barks :is\(#npc-bark-container, #npc-speech-container\):has\(\.npc-bark--over-minigame\)\s*\{\s*z-index: 2002 !important/);
    // m8: older barks in the lifted lane stay hidden
    // gone, not just invisible: the countdown text sits at the top, so only it is placed
    assert.match(css, /:has\(\.npc-bark--over-minigame\) > \.npc-bark:not\(\.npc-bark--over-minigame\)\s*\{\s*display: none/);
    // no tap can swap the lock for the phone, and Clear all stays off the lock
    assert.match(css, /body\.minigame-holds-barks \.npc-bark--over-minigame \.npc-bark-open\s*\{\s*display: none/);
    assert.match(css, /body\.minigame-holds-barks #npc-bark-container:has\(\.npc-bark--over-minigame\) \.npc-bark-clear-all\s*\{\s*display: none !important/);
});
