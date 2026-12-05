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
