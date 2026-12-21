// B1: a bark carrying a due-reaction token (npc-manager.js) settles it only once the line has been
// seen and heard (systems/npc-barks.js): the voice's end plus REACTION_TAIL_MS, or the reading time
// with no voice. Drops of every kind settle it too.
// Run with: node --test test/js/b1-bark-reactions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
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
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const NPCBarkSystem = (await imp('systems/npc-barks.js')).default;
const { REACTION_TAIL_MS } = await imp('systems/npc-barks.js');
const { barkLifetimeMs } = await imp('systems/bark-lifetime.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function token() {
    const t = { claimed: false, settled: false, reason: null, claim() { t.claimed = true; }, settle(r) { if (!t.settled) { t.settled = true; t.reason = r; } } };
    return t;
}
function barkSystem() {
    document.body.innerHTML = '';
    window.MinigameFramework = { currentMinigame: null };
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
function fakeVoice(sys, npcId, ms = 60) {
    const audio = new EventTarget();
    audio.paused = true; audio.ended = false;
    const m = { audio, playing: false, async play() { m.playing = true; audio.paused = false; return ms; },
        stop() { m.playing = false; audio.paused = true; audio.dispatchEvent(new Event('pause')); },
        end() { m.playing = false; audio.paused = true; audio.ended = true; audio.dispatchEvent(new Event('ended')); } };
    sys.ttsManagers.set(npcId, m);
    sys._speakBark = async () => { m.playing = true; audio.paused = false; return ms; };
    return m;
}
const payload = (over = {}) => ({ npcId: 'fatima', npcName: 'Fatima', message: 'Nice catch.', useTTS: false, dueReaction: token(), ...over });

test('the tail is 800 ms, the same as the bubble layer keeps a last page up', () => {
    assert.equal(REACTION_TAIL_MS, 800);
});

test('a voiced toast settles only after the audio ended event plus the tail', async () => {
    const sys = barkSystem();
    const v = fakeVoice(sys, 'fatima', 60);
    const p = payload({ useTTS: true });
    sys.showBark(p);
    await sleep(40);
    assert.equal(p.dueReaction.claimed, true);
    assert.equal(p.dueReaction.settled, false, 'voice still playing');
    v.end();
    await sleep(REACTION_TAIL_MS - 200);
    assert.equal(p.dueReaction.settled, false, 'inside the tail');
    await sleep(400);
    assert.equal(p.dueReaction.settled, true);
    assert.equal(p.dueReaction.reason, 'heard');
});

test('an unvoiced toast settles after its reading time', async () => {
    const sys = barkSystem();
    const p = payload();
    const t0 = Date.now();
    sys.showBark(p);
    await sleep(300);
    assert.equal(p.dueReaction.settled, false);
    const want = barkLifetimeMs('Fatima: Nice catch.');
    await sleep(Math.max(0, want - 300) + 200);
    assert.equal(p.dueReaction.settled, true);
    assert.ok(Date.now() - t0 >= want - 50);
});

test('a continuation built by _toastRemainder or _toastFollowUp carries no token', () => {
    const sys = barkSystem();
    const seen = [];
    sys.showBark = (p) => seen.push(p);
    const p = payload();
    p._reactionRender = 2;
    sys._toastRemainder(p, 'the rest');
    sys._toastFollowUp(p, 'a hint');
    assert.equal(seen.length, 2);
    for (const c of seen) { assert.equal(c.dueReaction, undefined); assert.equal(c._reactionRender, undefined); assert.equal(c.continuation, true); }
});

test('showBark ignores a token on a continuation payload', () => {
    const sys = barkSystem();
    const t = token();
    sys.showBark({ npcId: 'fatima', message: 'rest', continuation: true, forceToast: true, dueReaction: t });
    assert.equal(t.claimed, false);
    assert.equal(t.settled, false);
});

test('a held bark whose stillValid turns false settles stale on release', async () => {
    const sys = barkSystem();
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    let ok = true;
    const p = payload({ stillValid: () => ok });
    sys.showBark(p);
    assert.equal(sys.deferredBarkQueue.length, 1);
    assert.equal(p.dueReaction.claimed, true);
    ok = false;
    window.MinigameFramework = { currentMinigame: null, holdsBarks: () => false };
    await sys.drainDeferredBarks();
    assert.equal(p.dueReaction.reason, 'stale');
    assert.equal(sys.deferredBarkQueue.length, 0);
});

test('a held bark released after the panel closes is shown and settles once heard', async () => {
    const sys = barkSystem();
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    const p = payload();
    sys.showBark(p);
    assert.equal(p.dueReaction.settled, false);
    window.MinigameFramework = { currentMinigame: null, holdsBarks: () => false };
    sys.drainDeferredBarks();
    await sleep(100);
    assert.equal(p.dueReaction.settled, false, 'shown, still being read');
    assert.equal(document.querySelectorAll('.npc-bark').length, 1);
});

test('silence() settles every tagged payload in both queues', () => {
    const sys = barkSystem();
    const a = payload(), b = payload();
    a.dueReaction.claim(); b.dueReaction.claim();
    sys.barkQueue.push(a);
    sys.deferredBarkQueue.push(b);
    sys.silence();
    assert.equal(a.dueReaction.reason, 'silenced');
    assert.equal(b.dueReaction.reason, 'silenced');
    const c = payload();
    sys.showBark(c);
    assert.equal(c.dueReaction.reason, 'silenced');
});

test('an empty line settles not shown', async () => {
    const sys = barkSystem();
    const p = payload({ message: '' });
    await sys._renderBark(p);
    assert.equal(p.dueReaction.reason, 'not shown');
});

test('a tagged bubble cut by a panel keeps its token; the cancelled voice tracker settles nothing', async () => {
    const sys = barkSystem();
    const m = fakeVoice(sys, 'fatima', 5000);
    const p = payload();
    p.dueReaction.claim();
    const n = sys._nextRender(p);
    assert.equal(n, 1);
    // The first render's tracker is waiting on a voice that the cut will pause
    const started = Promise.resolve(5000);
    m.playing = true; m.audio.paused = false;
    const tracking = sys._trackReaction(p, started, n);
    const voice = { live: () => true, cancel: () => m.stop() };
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    sys._bubbleLeft(p, 'rest', {}, voice);
    assert.equal(p._reactionRender, 2, 'the render number moved before the voice was cancelled');
    assert.equal(sys.deferredBarkQueue[0], p, 'back at the head of the hold queue');
    await tracking;
    await sleep(REACTION_TAIL_MS + 100);
    assert.equal(p.dueReaction.settled, false, 'the first tracker settles nothing');
});

test('an untagged ambient toast leaves no reaction behind', () => {
    const sys = barkSystem();
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    sys.showBark({ npcId: 'fatima', message: 'chatter' });
    assert.equal(sys._reactionPayloads.size, 0);
});

// ---------------------------------------------------------------- m5: the bubble route and the drop paths

const bubbleHandle = () => ({ setAudioMs() {}, cancel() {} });
function bubbleSystem(say) {
    const sys = barkSystem();
    window.npcWorldBubbles = { say };
    sys._routeFor = () => 'bubble';
    return sys;
}

test('a voiced bubble settles only after its voice ended plus the tail', async () => {
    const sys = bubbleSystem(() => bubbleHandle());
    const v = fakeVoice(sys, 'fatima', 60);
    const p = payload({ useTTS: true });
    sys.showBark(p);
    await sleep(60);
    assert.equal(sys.lastRoute?.route, 'bubble');
    assert.equal(p.dueReaction.settled, false, 'voice still playing');
    v.end();
    await sleep(REACTION_TAIL_MS - 200);
    assert.equal(p.dueReaction.settled, false, 'inside the tail');
    await sleep(400);
    assert.equal(p.dueReaction.reason, 'heard');
});

test('an unvoiced bubble settles after its reading time', async () => {
    const sys = bubbleSystem(() => bubbleHandle());
    const p = payload();
    sys.showBark(p);
    await sleep(300);
    assert.equal(sys.lastRoute?.route, 'bubble');
    assert.equal(p.dueReaction.settled, false);
    await sleep(Math.max(0, barkLifetimeMs('Fatima: Nice catch.') - 300) + 200);
    assert.equal(p.dueReaction.reason, 'heard');
});

test('a bubble cut synchronously inside say() goes on as a toast and the original tracker settles once', async () => {
    const sys = bubbleSystem((id, text, opts) => { opts.onRemainder('the rest', {}); return bubbleHandle(); });
    const p = payload();
    sys.showBark(p);
    await sleep(300);
    assert.equal(p.dueReaction.settled, false, 'not settled early by the cut');
    assert.equal(sys.deferredBarkQueue.length, 0);
    assert.equal(document.querySelectorAll('.npc-bark').length, 1, 'the rest is a toast');
    await sleep(Math.max(0, barkLifetimeMs('Fatima: Nice catch.') - 300) + 200);
    assert.equal(p.dueReaction.reason, 'heard');
});

test('_dropStaleVisibleBarks settles a visible tagged bark stale', async () => {
    const sys = barkSystem();
    let ok = true;
    const p = payload({ stillValid: () => ok });
    sys.showBark(p);
    await sleep(100);
    assert.equal(document.querySelectorAll('.npc-bark').length, 1);
    ok = false;
    sys._dropStaleVisibleBarks();
    assert.equal(p.dueReaction.reason, 'stale');
});

test('a held phone text over the cap with a copy in its thread settles capped', async () => {
    const sys = barkSystem();
    const history = [{ text: 'Old text.' }];
    sys.npcManager = { getNPC: (id) => ({ id, displayName: id, npcType: 'phone' }), getConversationHistory: (id) => (id === 'pal' ? history : []) };
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    const first = payload({ npcId: 'pal', message: 'Old text.' });
    sys.showBark(first);
    for (let i = 0; i < 4; i++) sys.showBark({ npcId: `other${i}`, message: `Line ${i}.` });
    window.MinigameFramework = { currentMinigame: null, holdsBarks: () => false };
    sys.drainDeferredBarks();
    assert.equal(first.dueReaction.reason, 'capped');
    sys.silence();
});

test('a held text whose thread opens meanwhile is folded into it and settles in thread', () => {
    const sys = barkSystem();
    sys.npcManager = { getNPC: (id) => ({ id, displayName: id, npcType: 'phone' }), getConversationHistory: () => [] };
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    const p = payload({ npcId: 'pal', message: 'See you at six.' });
    sys.showBark(p);
    assert.equal(sys.deferredBarkQueue.length, 1);
    const added = [];
    window.MinigameFramework = { currentMinigame: { _sceneType: 'phone-chat', currentNPCId: 'pal', ui: { addMessage: (...a) => added.push(a), getCurrentView: () => 'conversation', historyDrawn: true } },
        holdsBarks: () => false };
    sys._foldHeldIntoOpenThread();
    assert.equal(p.dueReaction.reason, 'in thread');
    assert.equal(sys.deferredBarkQueue.length, 0);
    assert.equal(added.length, 1);
});

// ---------------------------------------------------------------- R2: voicePlaying, supersede, expiry

test('R2 m2: voicePlaying is true while the real tracker waits on the voice and false once it ends', async () => {
    const sys = barkSystem();
    const v = fakeVoice(sys, 'fatima', 60);
    const p = payload({ useTTS: true });
    sys.showBark(p);
    await sleep(40);
    assert.equal(p.dueReaction.voicePlaying, true, 'set while the voice plays');
    v.end();
    await sleep(40);
    assert.equal(p.dueReaction.voicePlaying, false, 'cleared when the voice ends');
    assert.equal(p.dueReaction.settled, false, 'still inside the tail');
    await sleep(REACTION_TAIL_MS);
    assert.equal(p.dueReaction.reason, 'heard');
});

test('R2 n1: a superseded render\'s tracker does not clear voicePlaying for the newer voice', async () => {
    const sys = barkSystem();
    const ends = [];
    sys._voiceEnd = () => new Promise((r) => { ends.push(r); });
    const p = payload();
    p.dueReaction.claim();
    const n1 = sys._nextRender(p);
    const first = sys._trackReaction(p, Promise.resolve(1), n1);
    const n2 = sys._nextRender(p);
    const second = sys._trackReaction(p, Promise.resolve(1), n2);
    assert.equal(p.dueReaction.voicePlaying, true);
    ends[0](true);   // the first voice's end arrives after the second began
    await first;
    assert.equal(p.dueReaction.voicePlaying, true, 'the new voice still owns the flag');
    ends[1](false);
    await sleep(10);
    assert.equal(p.dueReaction.voicePlaying, false, 'the current render clears it');
    p.dueReaction.settle('test');
    await second;
});

test('R2 m1: a reaction expired while it waited in the hold queue is dropped when released', async () => {
    const sys = barkSystem();
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    const p = payload();
    sys.showBark(p);
    assert.equal(sys.deferredBarkQueue.length, 1);
    p.dueReaction.settle('cap');   // the end question's cap expired it
    window.MinigameFramework = { currentMinigame: null, holdsBarks: () => false };
    await sys.drainDeferredBarks();
    await sleep(50);
    assert.equal(document.querySelectorAll('.npc-bark').length, 0, 'no toast over the question');
    assert.equal(sys._reactionPayloads.size, 0);
});

test('R2 m1: a reaction expired while queued behind another bark is dropped, and one that arrives already expired too', async () => {
    const sys = barkSystem();
    const p = payload();
    p.dueReaction.settle('cap');
    sys.showBark(p);
    await sleep(50);
    assert.equal(document.querySelectorAll('.npc-bark').length, 0);
    const q = payload();
    q.dueReaction.claim();
    sys.barkQueue.push(q);
    q.dueReaction.settle('cap');
    await sys._processBarkQueue();
    assert.equal(document.querySelectorAll('.npc-bark').length, 0);
});

test('R3 m1: a bubble cut by a dialog hold stops reporting a playing voice until it is released', async () => {
    const sys = barkSystem();
    const m = fakeVoice(sys, 'fatima', 5000);
    const p = payload();
    p.dueReaction.claim();
    const n = sys._nextRender(p);
    m.playing = true; m.audio.paused = false;
    const tracking = sys._trackReaction(p, Promise.resolve(5000), n);
    await sleep(5);
    assert.equal(p.dueReaction.voicePlaying, true);
    const voice = { live: () => true, cancel: () => m.stop() };
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    sys._bubbleLeft(p, 'rest', {}, voice);
    await sleep(20);   // the paused voice's end resolves; the superseded tracker leaves the flag alone
    assert.equal(p.dueReaction.voicePlaying, false, 'held and silent');
    p.dueReaction.settle('test');
    await tracking;
});

test('R3 n2: an expired reaction in the hold queue takes no slot in the held-bark cap', () => {
    const sys = barkSystem();
    window.MinigameFramework = { currentMinigame: { x: 1 }, holdsBarks: () => true };
    const expired = payload({ message: 'Old news.' });
    sys.showBark(expired);
    expired.dueReaction.settle('cap');
    for (let i = 0; i < 3; i++) sys.showBark(payload({ npcId: 'n' + i, message: 'Line ' + i }));
    assert.equal(sys.deferredBarkQueue.includes(expired), false, 'the expired payload left the queue');
    assert.equal(sys.deferredBarkQueue.length, 3);
    assert.equal(sys._reactionPayloads.has(expired), false);
});
