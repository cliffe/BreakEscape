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
    st.onRemainder = (rest, info) => got.push({ rest, why: info.why });
    b._leave('fatima', 'left-view');
    return got;
}

test('_leave: a line read for its reading time is not handed on as a toast', () => {
    assert.deepEqual(leave(state(), 3100), []);
});

test('_leave: a line cut off early still reaches the toast, whole', () => {
    assert.deepEqual(leave(state(), 1000), [{ rest: EIGHT, why: 'left-view' }]);
});

test('_leave: a bubble that never got a place hands the whole line on (the no-room case)', () => {
    assert.deepEqual(leave(state({ shownPage: undefined, shownAt: undefined }), 60000), [{ rest: EIGHT, why: 'left-view' }]);
});

test('_leave: the read page is dropped but the pages after it and the follow-up go', () => {
    const st = state({ pages: ['First page of the line.', 'Second page of it.', 'A follow-up hint.'], linePages: 2,
        times: [3000, 3000, 3000], shownPage: 0, shownAt: 0 });
    // the 4-word first page has had 1.2 s; at 1.5 s it counts as read
    assert.deepEqual(leave(st, 1500), [{ rest: 'Second page of it. A follow-up hint.', why: 'left-view' }]);
});

test('_leave: a read last line page still hands on the follow-up, whole', () => {
    const st = state({ pages: [EIGHT, 'Ask the guard again later.'], linePages: 1, times: [3000, 3000] });
    assert.deepEqual(leave(st, 4000), [{ rest: 'Ask the guard again later.', why: 'left-view' }]);
});

// ---- the bark system's side: a voice that played to its end ----
function barkSys() {
    const sys = new NPCBarkSystem(null);
    const toasts = [];
    sys._toastRemainder = (payload, rest) => toasts.push(rest);
    sys._shouldDefer = () => false;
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
    sys._bubbleLeft({ message: EIGHT, followUp: hint }, `${EIGHT} ${hint}`, { why: 'left-view', page: 0 }, voiceOf(true));
    assert.deepEqual(toasts, [hint]);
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
