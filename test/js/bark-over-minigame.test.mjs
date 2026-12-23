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

// ---- EH1 scene cards: a scenario quiet moment (scenarioQuietLeftMs) and stale spoken cards ----
const { staleSpokenCard, STALE_CARD_MS } = await import(pathToFileURL(join(js, 'systems/npc-barks.js')).href);
function quietSystem(quietMs) {
    const sys = barkSystem();
    window.MinigameFramework = { holdsBarks: () => false, isOpen: () => false };
    const ends = Date.now() + quietMs;
    window.scenarioQuietLeftMs = () => Math.max(0, ends - Date.now());
    return sys;
}
const cardTexts = () => [...document.querySelectorAll('.npc-bark')].map(e => e.textContent);
after(() => { delete dom.window.scenarioQuietLeftMs; });

test('EH1 quiet: a phone text arriving in a quiet moment is held, then shown once it ends', async () => {
    const sys = quietSystem(150);
    sys.npcManager = { getNPC: (id) => ({ id, displayName: id, npcType: 'phone' }), getConversationHistory: () => [] };
    sys.showBark(payload({ npcId: 'handler', npcName: 'Handler', message: 'Case closed. Good work.', channel: 'phone' }));
    await sleep(40);
    assert.equal(cardTexts().length, 0, 'no card over the scene');
    assert.equal(sys.deferredBarkQueue.length, 1);
    await sleep(300);
    assert.ok(cardTexts().some(t => /Case closed/.test(t)), 'shown after the quiet moment');
    assert.equal(sys.deferredBarkQueue.length, 0);
});

test('EH1 quiet: a spoken line that would be a card (speaker out of view) waits too', async () => {
    const sys = quietSystem(150);
    sys.showBark(payload({ npcId: 'wrona', message: "I'm stepping out for some air" }));
    await sleep(40);
    assert.equal(cardTexts().length, 0);
    await sleep(300);
    assert.ok(cardTexts().some(t => /stepping out/.test(t)));
});

test('EH1 quiet: a line that goes to its speaker\'s bubble is said as usual', async () => {
    const sys = quietSystem(5000);
    sys._routeFor = () => 'bubble';
    const said = [];
    window.npcWorldBubbles = { say: (id, text) => { said.push(text); return { setAudioMs() {} }; } };
    sys.showBark(payload({ npcId: 'eddie', message: 'Lamp\'s going. Mind the step.' }));
    await sleep(40);
    assert.deepEqual(said, ['Lamp\'s going. Mind the step.']);
    assert.equal(sys.deferredBarkQueue.length, 0);
    window.npcWorldBubbles = null;
});

test('EH1 quiet: a card already in the slot queue when the moment starts is held, not drawn', async () => {
    const sys = quietSystem(150);
    let settled = null;
    const p = payload({ message: 'Queued before the lamp went.', dueReaction: { settled: false, settle(r) { this.settled = true; settled = r; } } });
    sys.barkQueue.push(p);
    await sys._processBarkQueue();
    assert.equal(cardTexts().length, 0);
    assert.equal(sys.deferredBarkQueue.length, 1);
    assert.equal(settled, null, 'its reaction is not settled while it is held');
    await sleep(300);
    assert.ok(cardTexts().some(t => /Queued before/.test(t)));
});

test('EH1 quiet: a bubble that leaves view mid-line in a quiet moment keeps its voice; the rest waits as a card', async () => {
    const sys = quietSystem(150);
    let cancelled = false;
    const voice = { live: () => true, cancel: () => { cancelled = true; }, finished: () => false };
    sys._bubbleLeft(payload({ message: 'One. Two.' }), 'Two.', { read: false, lineRest: 'Two.', followRest: '', why: 'left-view' }, voice);
    await sleep(40);
    assert.equal(cancelled, false, 'a quiet moment does not stop the voice');
    assert.equal(cardTexts().length, 0, 'no card during the quiet moment');
    assert.equal(sys.deferredBarkQueue.length, 1);
    await sleep(300);
    assert.ok(cardTexts().some(t => /Two\./.test(t)));
});

test('EH1 quiet: a read line that loses its bubble in a quiet moment is dropped, not shown again', async () => {
    const sys = quietSystem(150);
    sys._bubbleLeft(payload({ message: 'Lamp\'s going.' }), '', { read: true, lineRest: '', followRest: '', why: 'no-room' },
        { live: () => false, cancel() {}, finished: () => false });
    await sleep(300);
    assert.equal(cardTexts().length, 0);
    assert.equal(sys.deferredBarkQueue.length, 0);
});

test('EH1 no quiet moment: a spoken card shows at once, as before', async () => {
    const sys = quietSystem(0);
    sys.showBark(payload({ message: 'Nothing quiet here.' }));
    await sleep(40);
    assert.ok(cardTexts().some(t => /Nothing quiet/.test(t)));
    assert.equal(sys.deferredBarkQueue.length, 0);
});

test('EH1 stale cards: staleSpokenCard keeps phone texts, reactions, applyOnShow and hints', () => {
    assert.equal(STALE_CARD_MS, 30000);
    assert.equal(staleSpokenCard({ waitedMs: 31000, speech: true }), true);
    assert.equal(staleSpokenCard({ waitedMs: 29000, speech: true }), false);
    assert.equal(staleSpokenCard({ waitedMs: 180000, speech: false }), false, 'phone text');
    assert.equal(staleSpokenCard({ waitedMs: 180000, speech: true, reactionPending: true }), false);
    assert.equal(staleSpokenCard({ waitedMs: 180000, speech: true, appliesOnShow: true }), false);
    assert.equal(staleSpokenCard({ waitedMs: 180000, speech: true, hint: true }), false);
});

test('EH1 stale cards: a held spoken continuation three minutes old is not drawn; a 5 s one is', async () => {
    const sys = quietSystem(0);
    const old = payload({ message: "I'm stepping out for some air", continuation: true, forceToast: true });
    const fresh = payload({ npcId: 'eddie', message: 'Back in a tick.', continuation: true, forceToast: true });
    old.heldAt = old._queuedAt = Date.now() - 180000;
    fresh.heldAt = fresh._queuedAt = Date.now() - 5000;
    await sys._renderBark(old);
    await sys._renderBark(fresh);
    assert.deepEqual(cardTexts().filter(t => /air|tick/.test(t)).map(t => (/air/.test(t) ? 'old' : 'fresh')), ['fresh']);
});

test('EH1 stale cards: a phone text and an applyOnShow line keep their cards however old', async () => {
    const sys = quietSystem(0);
    sys.npcManager = { getNPC: (id) => ({ id, displayName: id, npcType: id === 'handler' ? 'phone' : 'person' }), getConversationHistory: () => [] };
    const text = payload({ npcId: 'handler', message: 'Old text.', channel: 'phone' });
    const onShow = payload({ message: 'Applies when shown.', applyOnShow: true });
    text._queuedAt = onShow._queuedAt = Date.now() - 180000;
    await sys._renderBark(text);
    await sys._renderBark(onShow);
    const t = cardTexts();
    assert.ok(t.some(x => /Old text/.test(x)));
    assert.ok(t.some(x => /Applies when shown/.test(x)));
});

test('EH1 stale cards: a card that waits through showBark has its clock restarted (a copy inherits no age)', async () => {
    const sys = quietSystem(0);
    const p = payload({ message: 'Handed on again.', heldAt: Date.now() - 180000, _queuedAt: Date.now() - 180000 });
    sys.showBark({ ...p, continuation: true, forceToast: true, heldAt: undefined });
    await sleep(40);
    assert.ok(cardTexts().some(t => /Handed on again/.test(t)));
});

// ---- EH1 card hold: a timer's holdCardsUntil (scenarioCardsHeldMs) keeps cards past the quiet moment ----
function holdSystem(quietMs) {
    const sys = quietSystem(quietMs);
    const quietEnds = Date.now() + quietMs;
    const hold = { on: true };
    window.scenarioCardsHeldMs = () => Math.max(Math.max(0, quietEnds - Date.now()), hold.on ? 60000 : 0);
    return { sys, hold };
}
after(() => { delete dom.window.scenarioCardsHeldMs; });

test('EH1 card hold: a phone text stays held past the quiet moment, and comes out within half a second of the release', async () => {
    const { sys, hold } = holdSystem(100);
    sys.npcManager = { getNPC: (id) => ({ id, displayName: id, npcType: 'phone' }), getConversationHistory: () => [] };
    sys.showBark(payload({ npcId: 'handler', npcName: 'Handler', message: 'Bags are on the train.', channel: 'phone' }));
    await sleep(800);
    assert.equal(window.scenarioQuietLeftMs(), 0, 'the quiet moment is over');
    assert.equal(cardTexts().length, 0, 'still held: the fight is on');
    assert.equal(sys.deferredBarkQueue.length, 1);
    hold.on = false;                                 // the foe is down
    await sleep(650);
    assert.ok(cardTexts().some(t => /Bags are on the train/.test(t)), 'released without waiting for maxMs');
    assert.equal(sys.deferredBarkQueue.length, 0);
    delete window.scenarioCardsHeldMs;
});

test('EH1 card hold: a line that goes to its speaker\'s bubble is still said at once', async () => {
    const { sys } = holdSystem(0);
    sys._routeFor = () => 'bubble';
    const said = [];
    window.npcWorldBubbles = { say: (id, text) => { said.push(text); return { setAudioMs() {} }; } };
    sys.showBark(payload({ npcId: 'eddie', message: 'Mind the step.' }));
    await sleep(40);
    assert.deepEqual(said, ['Mind the step.']);
    assert.equal(sys.deferredBarkQueue.length, 0);
    window.npcWorldBubbles = null;
    delete window.scenarioCardsHeldMs;
});

test('EH1 card hold: held cards come out one after another, and a stale spoken card is dropped while a phone text is kept', async () => {
    const { sys, hold } = holdSystem(0);
    sys.npcManager = { getNPC: (id) => ({ id, displayName: id, npcType: id === 'handler' ? 'phone' : 'person' }), getConversationHistory: () => [] };
    sys.showBark(payload({ npcId: 'handler', message: 'Old text, still wanted.', channel: 'phone' }));
    sys.showBark(payload({ npcId: 'wrona', message: 'Right. Where was I?' }));
    sys.showBark(payload({ npcId: 'handler', message: 'Second text.', channel: 'phone' }));
    await sleep(60);
    assert.equal(sys.deferredBarkQueue.length, 3);
    for (const p of sys.deferredBarkQueue) p.heldAt = p._queuedAt = Date.now() - 45000;   // held through a long fight
    hold.on = false;
    const seen = [];
    const t0 = Date.now();
    while (Date.now() - t0 < 20000 && (sys.deferredBarkQueue.length > 0 || sys.isDrainingDeferred)) {
        for (const t of cardTexts()) if (!seen.includes(t)) seen.push(t);
        await sleep(50);
    }
    await sleep(300);
    for (const t of cardTexts()) if (!seen.includes(t)) seen.push(t);
    assert.ok(seen.some(t => /Old text/.test(t)), 'phone text kept');
    assert.ok(seen.some(t => /Second text/.test(t)), 'phone text kept');
    assert.ok(!seen.some(t => /Where was I/.test(t)), 'stale spoken card dropped');
    assert.ok(seen.findIndex(t => /Old text/.test(t)) < seen.findIndex(t => /Second text/.test(t)), 'in order');
    delete window.scenarioCardsHeldMs;
});

test('EH1 card hold: with no hold the poll changes nothing; cards come out when the quiet moment ends', async () => {
    const sys = quietSystem(700);
    sys.showBark(payload({ npcId: 'wrona', message: 'Back in a minute.' }));
    await sleep(500);
    assert.equal(cardTexts().length, 0, 'held through the quiet moment, past the first poll');
    await sleep(500);
    assert.ok(cardTexts().some(t => /Back in a minute/.test(t)));
});

test('EH1 card hold: a held spoken card whose speaker has gone, been knocked out or turned hostile is not drawn; phone texts are', async () => {
    for (const how of ['hidden', 'sprite', 'ko', 'hostile']) {
        const { sys, hold } = holdSystem(0);
        const visibility = new Map();
        sys.npcManager = { getNPC: (id) => ({ id, displayName: id, npcType: id === 'handler' ? 'phone' : 'person', isVisible: visibility.get(id) !== false }),
            getConversationHistory: () => [] };
        sys.showBark(payload({ npcId: 'eddie', message: 'Lamp is going.' }));
        sys.showBark(payload({ npcId: 'handler', message: 'Text kept.', channel: 'phone' }));
        sys.showBark(payload({ npcId: 'wrona', message: 'Still here.' }));
        await sleep(60);
        assert.equal(sys.deferredBarkQueue.length, 3, how);
        if (how === 'hidden') visibility.set('eddie', false);
        if (how === 'sprite') window.npcBehaviorManager = { getBehavior: (id) => (id === 'eddie' ? { sprite: { visible: false } } : null) };
        if (how === 'ko') window.npcHostileSystem = { isNPCKO: (id) => id === 'eddie', isNPCHostile: () => false };
        if (how === 'hostile') window.npcHostileSystem = { isNPCKO: () => false, isNPCHostile: (id) => id === 'eddie' };
        hold.on = false;
        const seen = [];
        const t0 = Date.now();
        while (Date.now() - t0 < 20000 && !seen.some(t => /Still here/.test(t))) {
            for (const t of cardTexts()) if (!seen.includes(t)) seen.push(t);
            await sleep(50);
        }
        assert.ok(!seen.some(t => /Lamp is going/.test(t)), `${how}: dropped`);
        assert.ok(seen.some(t => /Still here/.test(t)), `${how}: a speaker still there is drawn`);
        assert.ok(seen.some(t => /Text kept/.test(t)), `${how}: phone text kept`);
        delete window.npcHostileSystem; delete window.npcBehaviorManager; delete window.scenarioCardsHeldMs;
    }
});

test('EH1 card hold: with a card already held, a line for its speaker\'s bubble is still said at once', async () => {
    const { sys } = holdSystem(0);
    sys.npcManager = { getNPC: (id) => ({ id, displayName: id, npcType: id === 'handler' ? 'phone' : 'person' }), getConversationHistory: () => [] };
    sys._routeFor = (p) => (p?.npcId === 'eddie' ? 'bubble' : 'toast');
    const said = [];
    window.npcWorldBubbles = { say: (id, text) => { said.push(text); return { setAudioMs() {} }; } };
    sys.showBark(payload({ npcId: 'handler', message: 'Text held.', channel: 'phone' }));
    await sleep(40);
    assert.equal(sys.deferredBarkQueue.length, 1, 'the card waits');
    sys.showBark(payload({ npcId: 'eddie', message: 'Mind the step.' }));
    await sleep(40);
    assert.deepEqual(said, ['Mind the step.'], 'said now, not behind the card');
    assert.equal(sys.deferredBarkQueue.length, 1, 'the card still waits');
    window.npcWorldBubbles = null;
    delete window.scenarioCardsHeldMs;
});

test('EH1 speaker gone: only a card the card hold kept is dropped; a walk-out, a reaction or a continuation is not', () => {
    const { sys } = holdSystem(0);
    let visible = false;
    // a walk-out at its trigger: saved as hidden, the NPC still on screen
    sys.npcManager = { getNPC: (id) => ({ id, npcType: 'person', isVisible: visible }), _npcVisibility: new Map([['eddie', false]]) };
    const held = (over) => payload({ npcId: 'eddie', message: 'I am off, then.', heldAt: Date.now(), ...over });
    assert.equal(sys._speakerGoneCard(held({})), false, 'held behind a chat only: kept');
    assert.equal(sys._speakerGoneCard(held({ _cardHeld: true })), true, 'hidden, held by the card hold: dropped');
    assert.equal(sys._speakerGoneCard(held({ _cardHeld: true, continuation: true })), false);
    assert.equal(sys._speakerGoneCard(held({ _cardHeld: true, overMinigame: true })), false);
    assert.equal(sys._speakerGoneCard(held({ _cardHeld: true, dueReaction: { settled: false } })), false);
    visible = true;
    assert.equal(sys._speakerGoneCard(held({ _cardHeld: true })), false, 'still walking out: kept');
    delete window.scenarioCardsHeldMs;
});
