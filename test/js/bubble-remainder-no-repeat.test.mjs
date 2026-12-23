// E1 (m01 R3 review): a world speech bubble cut short must not show a line the player has
// already had a fair chance to read, or heard in full, as a toast as well. A line cut off before
// that still reaches the player once.
//  - pageWasRead / NpcWorldBubbles._leave: the page on screen is dropped from the remainder once
//    it has been drawn for its reading time (300 ms a word); later pages and a follow-up still go;
//    a bubble that never got a place hands the whole line on.
//  - NPCBarkSystem._bubbleLeft: a line whose voice played to its end is not toasted again, but
//    an unvoiced follow-up (a gate's hint) still is.
// Run with: bin/test-js test/js/bubble-remainder-no-repeat.test.mjs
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
const { NpcWorldBubbles, pageWasRead, PAGE_READ_MS_PER_WORD } = await imp('systems/npc-world-bubbles.js');

const EIGHT = 'Derek is sending us home. The auditors want the floor.';   // 10 words: 3 s to read

function state(over = {}) {
    return { npcId: 'fatima', pages: [EIGHT], linePages: 1, page: 0, pageStarted: 0, times: [5000],
        shownPage: 0, shownAt: 0, ...over };
}

test('pageWasRead: true once the drawn page has had its reading time', () => {
    const st = state();
    assert.equal(pageWasRead(st, 2900), false, 'just short of the 3 s a ten-word page needs');
    assert.equal(pageWasRead(st, 3000), true);
    assert.equal(PAGE_READ_MS_PER_WORD, 300);
});

test('pageWasRead: a page never drawn, or a follow-up page, never counts as read', () => {
    assert.equal(pageWasRead(state({ shownPage: undefined, shownAt: undefined }), 60000), false, 'no place was found for it');
    assert.equal(pageWasRead(state({ shownPage: -1 }), 60000), false, 'the drawn page is an earlier one');
    assert.equal(pageWasRead(state({ pages: [EIGHT, 'Hint words here.'], page: 1, shownPage: 1 }), 60000), false, 'follow-up pages are always handed on');
    assert.equal(pageWasRead(null, 1), false);
});

function leave(st, now) {
    const b = new NpcWorldBubbles({ now: () => now });
    b.says.set('fatima', st);
    const got = [];
    st.onRemainder = (rest, info) => got.push({ rest, why: info.why, info });
    b._leave('fatima', 'left-view');
    return got;
}
// What a toast would be asked to show: calls with something in them (R1 M1: onRemainder is always
// called now, with an empty rest when the page was read)
const handedOn = (st, now) => leave(st, now).filter(g => g.rest).map(({ rest, why }) => ({ rest, why }));

test('_leave: a line read for its reading time is not handed on as a toast', () => {
    assert.deepEqual(handedOn(state(), 3100), []);
    // ...but the bark system is still told, with read: true and nothing left (R1 M1)
    const all = leave(state(), 3100);
    assert.equal(all.length, 1);
    assert.equal(all[0].rest, '');
    assert.equal(all[0].info.read, true);
    assert.equal(all[0].info.lineRest, '');
    assert.equal(all[0].info.followRest, '');
});

test('_leave: a line cut off early still reaches the toast, whole', () => {
    assert.deepEqual(handedOn(state(), 1000), [{ rest: EIGHT, why: 'left-view' }]);
    assert.equal(leave(state(), 1000)[0].info.read, false);
});

test('_leave: a bubble that never got a place hands the whole line on (the no-room case)', () => {
    assert.deepEqual(handedOn(state({ shownPage: undefined, shownAt: undefined }), 60000), [{ rest: EIGHT, why: 'left-view' }]);
});

test('pageWasRead: never under PAGE_MIN_MS, however short the page (R1 m2)', () => {
    const st = state({ pages: ['Ask at reception.'] });
    assert.equal(pageWasRead(st, 1100), false, 'three words are 0.9 s of reading but need the 1.2 s floor');
    assert.equal(pageWasRead(st, 1200), true);
    assert.equal(pageWasRead(state({ pages: ['Go.'] }), 400), false);
});

test('_leave: the read page is dropped but the pages after it and the follow-up go', () => {
    const st = state({ pages: ['First page of the line.', 'Second page of it.', 'A follow-up hint.'], linePages: 2,
        times: [3000, 3000, 3000], shownPage: 0, shownAt: 0 });
    // the 4-word first page has had 1.2 s; at 1.5 s it counts as read
    assert.deepEqual(handedOn(st, 1500), [{ rest: 'Second page of it. A follow-up hint.', why: 'left-view' }]);
    const info = leave(st, 1500)[0].info;
    assert.equal(info.lineRest, 'Second page of it.');
    assert.equal(info.followRest, 'A follow-up hint.');
});

test('_leave: a read last line page still hands on the follow-up, whole', () => {
    const st = state({ pages: [EIGHT, 'Ask the guard again later.'], linePages: 1, times: [3000, 3000] });
    assert.deepEqual(handedOn(st, 4000), [{ rest: 'Ask the guard again later.', why: 'left-view' }]);
    const info = leave(st, 4000)[0].info;
    assert.equal(info.lineRest, '');
    assert.equal(info.followRest, 'Ask the guard again later.');
});

// ---- the bark system's side: a voice that played to its end ----
function barkSys() {
    const sys = new NPCBarkSystem(null);
    const toasts = [];
    sys._toastRemainder = (payload, rest) => toasts.push(rest);
    sys._shouldDefer = sys._panelDefer = () => false;
    return { sys, toasts };
}
const voiceOf = (finished) => ({ live: () => false, finished: () => finished, cancel() {} });

test('_bubbleLeft: a line whose audio finished is not toasted again', () => {
    const { sys, toasts } = barkSys();
    sys._bubbleLeft({ message: EIGHT }, EIGHT, { why: 'left-view', page: 0 }, voiceOf(true));
    assert.deepEqual(toasts, []);
});

test('_bubbleLeft: a line whose audio did not finish is toasted, as before', () => {
    const { sys, toasts } = barkSys();
    sys._bubbleLeft({ message: EIGHT }, EIGHT, { why: 'left-view', page: 0 }, voiceOf(false));
    assert.deepEqual(toasts, [EIGHT]);
});

test('_bubbleLeft: finished audio still lets the unvoiced follow-up through, alone', () => {
    const { sys, toasts } = barkSys();
    const hint = 'Ask the guard again later.';
    sys._bubbleLeft({ message: EIGHT, followUp: hint }, `${EIGHT} ${hint}`,
        { why: 'left-view', page: 0, read: false, lineRest: EIGHT, followRest: hint }, voiceOf(true));
    assert.deepEqual(toasts, [hint]);
});

test('_bubbleLeft: finished audio hands on every carried hint whole, even one with a line break (R1 m1)', () => {
    const { sys, toasts } = barkSys();
    const hints = 'Use the side door.\n  Then  the stairs.';
    // an older unread hint carried by the bubble, and the new line has no follow-up of its own
    sys._bubbleLeft({ message: EIGHT }, `${EIGHT} ${hints}`,
        { why: 'left-view', page: 0, read: false, lineRest: EIGHT, followRest: hints }, voiceOf(true));
    assert.deepEqual(toasts, [hints]);
});

test('_bubbleLeft: a panel open and the voice finished: the whole rest is held for after it, as before', () => {
    const { sys, toasts } = barkSys();
    sys._shouldDefer = sys._panelDefer = () => true;   // a panel is open
    sys._bubbleLeft({ message: EIGHT }, EIGHT, { why: 'left-view', page: 0, read: false, lineRest: EIGHT, followRest: '' }, voiceOf(true));
    assert.deepEqual(toasts, [EIGHT]);
});

test('_bubbleLeft: nothing left (read, no hint) toasts nothing', () => {
    const { sys, toasts } = barkSys();
    sys._bubbleLeft({ message: EIGHT }, '', { why: 'left-view', page: 0, read: true, lineRest: '', followRest: '' }, voiceOf(false));
    assert.deepEqual(toasts, []);
});

test('_voiceTracker.finished: a muted voice or master bus is not heard (R1 m3), a pending clip is not finished', async () => {
    const sys = new NPCBarkSystem(null);
    const audio = { paused: true, ended: true };
    const m = { playSeq: 1, currentText: 'line', playing: false, audio, stop() {} };
    sys.ttsManagers.set('fatima', m);
    const pend = sys._voiceTracker('fatima', new Promise(() => {}), 'line');
    assert.equal(pend.finished(), false, 'still pending');
    const v = sys._voiceTracker('fatima', Promise.resolve(3000), 'line');
    await Promise.resolve(); await Promise.resolve();
    try {
        window.MusicController = { getState: () => ({ voiceVolume: 0, masterVolume: 1 }) };
        assert.equal(v.finished(), false, 'voice slider at 0');
        window.MusicController = { getState: () => ({ voiceVolume: 1, masterVolume: 0 }) };
        assert.equal(v.finished(), false, 'master at 0');
        window.MusicController = { getState: () => ({ voiceVolume: 0.7, masterVolume: 0.5 }) };
        assert.equal(v.finished(), true, 'audible');
    } finally { delete window.MusicController; }
});

test('_voiceTracker.finished: true only for our own clip that played to its end', async () => {
    const sys = new NPCBarkSystem(null);
    const audio = { paused: false, ended: false };
    const m = { playSeq: 1, currentText: 'line', playing: true, audio, stop() {} };
    sys.ttsManagers.set('fatima', m);
    const v = sys._voiceTracker('fatima', Promise.resolve(3000), 'line');
    await Promise.resolve(); await Promise.resolve();
    assert.equal(v.finished(), false, 'still playing');
    audio.ended = true; audio.paused = true; m.playing = false;
    assert.equal(v.finished(), true, 'played to its end');
    m.currentText = 'another line';
    assert.equal(v.finished(), false, 'another line replaced it: not ours');
    m.currentText = 'line'; v.cancel();
    assert.equal(v.finished(), false, 'a cancelled voice never counts as heard');
});

// ---- the real frame path: update() stamps what was drawn, and a panel over a read bubble ----
function mk(scene, kind) {
    const o = { kind, x: 0, y: 0, visible: true, data: {}, scene, text: '',
        get width() { return o.kind === 'text' ? Math.max(...String(o.text).split('\n').map(l => l.length), 0) * 7 : 16; },
        get height() { return o.kind === 'text' ? String(o.text).split('\n').length * 16 : 16; },
        setOrigin() { return o; }, setVisible(v) { o.visible = v; return o; }, setAlpha(a) { o.alpha = a; return o; }, setPosition(x, y) { o.x = x; o.y = y; return o; },
        setTexture() { return o; }, setText(t) { o.text = t; return o; }, setDepth() { return o; }, setTint() { return o; },
        setFontSize() { return o; }, destroy() { o.destroyed = true; }, setData(k, v) { o.data[k] = v; return o; },
        getData(k) { return o.data[k]; }, setScale() { return o; } };
    for (const m of ['clear', 'fillStyle', 'lineStyle', 'fillRect', 'strokeRect', 'fillTriangle', 'lineBetween']) o[m] = () => o;
    return o;
}

function rig() {
    const scene = { add: {}, textures: { exists: () => true }, load: { image() {}, once() {}, isLoading: () => true, start() {} },
        tweens: { add: () => ({ stop() {} }) } };
    scene.add.text = () => mk(scene, 'text');
    scene.add.image = () => mk(scene, 'image');
    scene.add.graphics = () => mk(scene, 'graphics');
    scene.add.container = () => mk(scene, 'container');
    const s = { npcId: 'ravi', x: 100, y: 100, active: true, visible: true, destroyed: false, scene, texture: { key: 'none' }, frame: null,
        getTopCenter() { return { x: this.x, y: this.y - 40 }; } };
    window.rooms = { office: { npcSprites: [s] } };
    window.currentPlayerRoom = 'office';
    window.player = { x: 100, y: 140 };
    window.MinigameFramework = { currentMinigame: null };
    window.currentConversationMinigameType = null;
    window.lightingSystem = null;
    window.npcNeedsSystem = null;
    window.npcBehaviorManager = null;
    let t = 0;
    const clock = { now: () => t, advance: (ms) => { t += ms; } };
    const bubbles = new NpcWorldBubbles({ now: clock.now, fontsReady: true });
    window.npcWorldBubbles = bubbles;
    return { bubbles, clock };
}

function barkSystem() {
    document.body.innerHTML = '';
    const sys = new NPCBarkSystem({
        getNPC: (id) => ({ id, displayName: id[0].toUpperCase() + id.slice(1), npcType: 'person' }),
        getConversationHistory: () => []
    });
    sys.init();
    sys.playBarkSound = () => {};
    return sys;
}

function fakeVoice(sys, npcId, { duration = 8000 } = {}) {
    const audio = new EventTarget();
    audio.paused = true; audio.ended = false;
    const m = {
        audio, playing: false, currentText: null, plays: [], stops: 0,
        async play(id, text) { m.plays.push(text); m.currentText = text; m.playing = true; audio.paused = false; audio.ended = false; return duration; },
        stop() { m.stops++; m.currentText = null; if (m.playing) { m.playing = false; audio.paused = true; audio.dispatchEvent(new Event('pause')); } }
    };
    sys.ttsManagers.set(npcId, m);
    return m;
}
const toastTexts = () => [...document.querySelectorAll('.npc-bark .npc-bark-text')].map(e => e.textContent);
const tick = () => new Promise((r) => setTimeout(r, 0));
const SHORT = 'The network has gone down.';   // 5 words: 1.5 s to read

test('update() stamps the page when it is first drawn, and again on the next page', () => {
    const r = rig();
    const LINE = 'Badges on at all times past this point please. If yours has stopped working, reception can print a new one. And do not wedge the fire door open again today.';
    const h = r.bubbles.say('ravi', LINE, { audioMs: null });
    assert.ok(h, 'the bubble was made');
    assert.equal(h.state.shownAt, undefined, 'nothing drawn yet');
    r.clock.advance(100);
    r.bubbles.update();
    assert.equal(h.state.shownPage, 0);
    assert.equal(h.state.shownAt, 100, 'stamped on the first drawn frame');
    r.clock.advance(500);
    r.bubbles.update();
    assert.equal(h.state.shownAt, 100, 'not re-stamped while the same page stays up');
    assert.ok(h.state.pages.length > 1, 'the line wraps to several pages');
    r.clock.advance(h.state.times[0] + 100);
    r.bubbles.update();
    assert.equal(h.state.page, 1, 'advanced to page 2');
    assert.equal(h.state.shownPage, 1);
    assert.equal(h.state.shownAt, r.clock.now(), 're-stamped on the new page');
});

test('M1: a panel opens after the read time, before the voice ends: the voice stops, nothing is queued or toasted', async () => {
    const r = rig();
    const sys = barkSystem();
    const ravi = fakeVoice(sys, 'ravi', { duration: 8000 });
    await sys._renderBark({ npcId: 'ravi', npcName: 'Ravi', message: SHORT, useTTS: true });
    await tick();
    r.bubbles.update();                                   // drawn: the read clock starts
    assert.equal(r.bubbles.hasLine('ravi'), true);
    r.clock.advance(2000);                                // past 1.5 s, the voice (8 s) runs on
    r.bubbles.update();
    assert.equal(r.bubbles.hasLine('ravi'), true, 'still up: its voice holds it');
    assert.equal(ravi.playing, true);
    window.MinigameFramework.currentMinigame = { _sceneType: 'network-segmentation-map' };
    window.MinigameFramework.holdsBarks = () => true;
    r.bubbles.update();
    await tick();
    assert.equal(r.bubbles.hasLine('ravi'), false);
    assert.equal(ravi.stops, 1, 'the voice does not play on under the panel');
    assert.deepEqual(sys.deferredBarkQueue, [], 'nothing held for replay: it was read');
    assert.deepEqual(toastTexts(), [], 'nothing toasted');
    delete window.MinigameFramework.holdsBarks;
});

test('M1: the same panel before the read time still holds the whole line, voiced (item 2 unchanged)', async () => {
    const r = rig();
    const sys = barkSystem();
    const ravi = fakeVoice(sys, 'ravi', { duration: 8000 });
    const payload = { npcId: 'ravi', npcName: 'Ravi', message: SHORT, useTTS: true };
    await sys._renderBark(payload);
    await tick();
    r.bubbles.update();
    r.clock.advance(500);
    window.MinigameFramework.currentMinigame = { _sceneType: 'network-segmentation-map' };
    window.MinigameFramework.holdsBarks = () => true;
    r.bubbles.update();
    await tick();
    assert.equal(ravi.stops, 1);
    assert.equal(sys.deferredBarkQueue[0], payload, 'held whole, first in line');
    delete window.MinigameFramework.holdsBarks;
});

test('M1: a read bubble with an unread hint over a panel: voice stops, only the hint is toasted', async () => {
    const r = rig();
    const sys = barkSystem();
    const ravi = fakeVoice(sys, 'ravi', { duration: 8000 });
    const HINT = 'Try the side door.';
    await sys._renderBark({ npcId: 'ravi', npcName: 'Ravi', message: SHORT, followUp: HINT, useTTS: true });
    await tick();
    r.bubbles.update();
    r.clock.advance(2000);
    r.bubbles.update();
    window.MinigameFramework.currentMinigame = { _sceneType: 'network-segmentation-map' };
    window.MinigameFramework.holdsBarks = () => true;
    r.bubbles.update();
    await tick();
    assert.equal(ravi.stops, 1, 'voice stopped');
    assert.deepEqual(sys.deferredBarkQueue.map(p => p.message), [HINT], 'the hint, and not the line, is held for after the panel');
    delete window.MinigameFramework.holdsBarks;
});

// R2 M1: a read bubble dropped under a panel must settle its B1 reaction token, or the end question
// waits out its cap for a line that was already read.
test('R2 M1: a panel over a read bubble with live voice settles the reaction token as heard', () => {
    const sys = new NPCBarkSystem(null);
    sys._toastRemainder = () => {};
    sys._shouldDefer = sys._panelDefer = () => true;   // a panel is open
    const reasons = [];
    const token = { settled: false, voicePlaying: true, settle(r) { this.settled = true; reasons.push(r); } };
    const payload = { message: EIGHT, dueReaction: token };
    let cancelled = 0;
    const voice = { live: () => true, finished: () => false, cancel() { cancelled++; } };
    sys._bubbleLeft(payload, '', { why: 'panel', read: true, lineRest: '', followRest: '' }, voice);
    assert.equal(cancelled, 1, 'the voice stops');
    assert.equal(token.settled, true, 'the token is settled');
    assert.deepEqual(reasons, ['heard']);
    assert.equal(sys.deferredBarkQueue.length, 0, 'nothing is held');
});

// ---- EH1 scene cards: held or departing cards take no room; a bark keeps its bubble in a quiet moment ----
const { hudElementSpent, keepPlace, quietLeftMs, placeBubble } = await imp('systems/npc-world-bubbles.js');

test('EH1 hudElementSpent: cards on their way out or held back take no room; shown ones do', () => {
    const el = (cls = [], extra = {}) => { const d = document.createElement('div'); d.className = ['npc-bark', ...cls].join(' '); return Object.assign(d, extra); };
    assert.equal(hudElementSpent(el()), false, 'a card on screen');
    assert.equal(hudElementSpent(el([], { _removing: true })), true, 'fading out');
    assert.equal(hudElementSpent(el([], { _laneYielded: true })), true);
    assert.equal(hudElementSpent(el(['hud-lane-yield'])), true);
    assert.equal(hudElementSpent(el(['toast-pending'])), true);
    assert.equal(hudElementSpent(el(['toast-short-held'])), true);
    assert.equal(hudElementSpent(el([], { _toast: { pulled: true } })), true);
    assert.equal(hudElementSpent(el([], { _toast: { closing: true } })), true);
    assert.equal(hudElementSpent(el([], { _toast: { pending: true } })), true);
    assert.equal(hudElementSpent(el([], { _toast: { type: 'info' } })), false, 'a toast on screen');
});

test('EH1 _hudRects: a fading card is left out, a card on screen is kept', () => {
    document.body.innerHTML = '<div id="npc-bark-container"><div class="npc-bark" id="a"></div><div class="npc-bark" id="b"></div></div>';
    const box = { left: 10, top: 10, width: 100, height: 40, right: 110, bottom: 50 };
    for (const id of ['a', 'b']) document.getElementById(id).getBoundingClientRect = () => box;
    document.getElementById('b')._removing = true;
    const saved = window.game;
    window.game = { canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 }) } };
    try {
        const b = new NpcWorldBubbles({ now: () => 0 });
        assert.equal(b._hudRects({ x: 0, y: 0, width: 800, height: 400 }).length, 1);
        document.getElementById('b')._removing = false;
        b.clearHudCache();
        assert.equal(b._hudRects({ x: 0, y: 0, width: 800, height: 400 }).length, 2, 'without the flag both count, as before');
    } finally { window.game = saved; document.body.innerHTML = ''; }
});

test('EH1 quietLeftMs: reads scenarioQuietLeftMs, 0 without one', () => {
    delete window.scenarioQuietLeftMs;
    assert.equal(quietLeftMs(), 0);
    window.scenarioQuietLeftMs = () => 2500;
    assert.equal(quietLeftMs(), 2500);
    window.scenarioQuietLeftMs = () => { throw new Error('x'); };
    assert.equal(quietLeftMs(), 0);
    delete window.scenarioQuietLeftMs;
});

test('EH1 keepPlace: a kept place moves with its speaker', () => {
    const p = { dx: 0, lift: 0, rect: { x: 10, y: 20, w: 50, h: 30 } };
    assert.deepEqual(keepPlace(p, { x: 100, y: 100 }, { x: 105, y: 98 }).rect, { x: 15, y: 18, w: 50, h: 30 });
    assert.equal(keepPlace(null, null, { x: 0, y: 0 }), null);
});

function quietBubble() {
    const b = new NpcWorldBubbles({ now: () => 0 });
    const st = { npcId: 'eddie' };
    b.says.set('eddie', st);
    const view = { x: 0, y: 0, width: 400, height: 300 };
    const pos = { x: 200, y: 150 };
    const first = placeBubble(pos, 80, 24, [], { view });
    const bb = { w: 80, h: 24, layout: null, sayState: st, rect: first.rect, lastPlace: first, lastPos: { ...pos } };
    return { b, st, bb, view, pos, first };
}

test('EH1 _keepQuietBark: a bark on screen is placed again over a HUD card, not handed to a card', () => {
    const { b, bb, view, pos } = quietBubble();
    const hud = { x: 0, y: 0, w: 400, h: 300, hud: true };   // a card over the whole view: no place without it
    assert.equal(placeBubble(pos, 80, 24, [hud], { view }), null);
    const kept = b._keepQuietBark('eddie', bb, pos, [hud], [], view);
    assert.ok(kept && kept.rect, 'placed again, ignoring the HUD');
});

test('EH1 _keepQuietBark: with no place at all it stays where it was', () => {
    const { b, bb, view, pos, first } = quietBubble();
    const head = { x: 0, y: 0, w: 400, h: 300 };   // another speaker's head everywhere (hard, not HUD)
    const kept = b._keepQuietBark('eddie', bb, { x: pos.x + 4, y: pos.y }, [], [head], view);
    assert.deepEqual(kept.rect, { ...first.rect, x: first.rect.x + 4 });
});

test('EH1 _keepQuietBark: a bark not yet drawn (or a different line) gets nothing kept', () => {
    const { b, bb, view, pos } = quietBubble();
    const hud = { x: 0, y: 0, w: 400, h: 300, hud: true };
    assert.equal(b._keepQuietBark('eddie', { ...bb, rect: null }, pos, [hud], [], view), null);
    assert.equal(b._keepQuietBark('eddie', { ...bb, sayState: { other: 1 } }, pos, [hud], [], view), null);
});
