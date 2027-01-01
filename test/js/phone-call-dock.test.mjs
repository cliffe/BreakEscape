// The call view: on a connected call to someone in the building the phone sits at one side and
// the room shows. The real phone-chat-minigame.js (imports stubbed) and phone-ring-view.js, with
// window.phoneCallCamera faked. Run with: node test/js/phone-call-dock.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();

console.log = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const chat = join(root, 'js/minigames/phone-chat');

globalThis.window = {};
globalThis.document = { createElement: el, addEventListener() {}, removeEventListener() {}, getElementById: () => null };

const ringView = await import('../../public/break_escape/js/minigames/phone-chat/phone-ring-view.js');
globalThis.__stubs = { ringView };
const header = `
const S = globalThis.__stubs;
const { ANSWER_BEAT_MS, BUSY_RING_MS, SEEN_BEAT_MS, bannerEdge, screenFractionOf, openRingView, seenText, READ_VIEW_MS, messageSeenText, noAnswerText, isOnScreen } = S.ringView;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } start() {} cleanup() {} }
class InkEngine {}
const phoneCloseLocked = () => false;
const NO_ANSWER_BEAT_MS = 10, FLASH_MS = 10;
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import('data:text/javascript;base64,' + Buffer.from(header + src).toString('base64'));

function el() {
    const o = {
        children: [], classes: new Set(), parent: null, textContent: '', className: '',
        setAttribute() {},
        appendChild(c) { c.parent = o; o.children.push(c); },
        remove() { if (o.parent) o.parent.children = o.parent.children.filter((c) => c !== o); },
        addEventListener() {}, removeEventListener() {},
        querySelector: () => null,
    };
    o.classList = { add: (...c) => c.forEach((x) => o.classes.add(x)), remove: (...c) => c.forEach((x) => o.classes.delete(x)) };
    return o;
}

/** A phone on a call, with the camera's calls written down. */
function phone({ x = 0.3, wide = true, direction = 'outgoing', inRoom = 'nadia', callView, callMode = true, terminal = false, camera = true, ringerCall } = {}) {
    const log = [];
    const listeners = new Set();
    const query = { matches: wide, addEventListener: (n, f) => listeners.add(f), removeEventListener: (n, f) => listeners.delete(f) };
    globalThis.window = {
        matchMedia: (q) => { assert.equal(q, '(min-width: 778px)'); return query; },
        npcManager: { getNPC: (id) => (id === 'nadia_phone' ? { id, inRoom, callView, displayName: 'Nadia' } : null) },
        phoneCallCamera: camera ? {
            start: (id, o) => log.push(`start ${id} ${o.side}`),
            stop: () => log.push('stop'),
            personScreenX: () => { log.push('x'); return x; },
        } : undefined,
    };
    const call = ringerCall || { id: 'c1', direction };
    const mg = new PhoneChatMinigame(el(), { npcId: 'nadia_phone', ringerCall: call });
    mg.currentNPCId = 'nadia_phone';
    mg.gameState = { isActive: true };
    mg.ui = {
        isCallMode: callMode, isTerminalTheme: terminal, elements: {},
        setCallStatus() {}, showContactList() { log.push('list'); }, showNotification() {}, cleanup() {},
    };
    mg.openConversation = () => log.push('open');
    const turn = (matches) => { query.matches = matches; listeners.forEach((f) => f()); };
    const docked = () => [...mg.container.classes].filter((c) => c.startsWith('phone-call-docked'));
    return { mg, call, log, turn, docked, listeners };
}

const RIGHT = ['phone-call-docked', 'phone-call-docked-right'];
const LEFT = ['phone-call-docked', 'phone-call-docked-left'];

test('ringing opens the banner and the camera; the pick-up docks the phone, then the story opens', () => {
    const p = phone();
    p.mg._openRingView('nadia_phone');
    assert.equal(p.mg.roomVisible, true);
    assert.deepEqual(p.docked(), []);
    p.mg._endRingView();
    assert.equal(p.mg.roomVisible, false);
    p.mg._connectOutgoing('nadia_phone');
    assert.deepEqual(p.docked(), RIGHT);
    assert.equal(p.mg.roomVisible, true);
    assert.deepEqual(p.log, ['start nadia top', 'x', 'start nadia right', 'open']);
    p.mg._endRingView();   // every choice calls it
    assert.equal(p.mg.roomVisible, true);
});

test('side: away from them; the middle, off screen or unknown is right', () => {
    for (const [x, want] of [[0.61, LEFT], [1, LEFT], [0.6, RIGHT], [0.1, RIGHT], [1.2, RIGHT], [-0.2, RIGHT], [null, RIGHT]]) {
        const p = phone({ x });
        p.mg._dock();
        assert.deepEqual(p.docked(), want, `x ${x}`);
    }
});

test('the side is kept for the call, also when the Notepad closes and the phone comes back', () => {
    const first = phone({ x: 0.9 });
    first.mg._dock();
    first.mg.cleanup();
    const again = phone({ x: 0.1, ringerCall: first.call });
    again.mg._dock();
    assert.deepEqual(again.docked(), LEFT);
    assert.deepEqual(again.log, ['start nadia left']);
});

test('a phone reopened on a connected call docks before the thread opens; a contact-list fallback undocks', async () => {
    const p = phone();
    p.mg.endLostCall = () => {};
    await p.mg.start();
    assert.deepEqual(p.log, ['x', 'start nadia right', 'open']);
    assert.deepEqual(p.docked(), RIGHT);

    const q = phone();
    q.mg._dock();
    delete q.mg.openConversation;
    q.mg.npcManager = { getNPC: () => null };
    q.mg._resetSkip = () => {};
    await q.mg.openConversation('gone');
    assert.deepEqual(q.docked(), []);
    assert.equal(q.mg.roomVisible, false);
    assert.deepEqual(q.log.slice(-2), ['stop', 'list']);
});

test('hang up, lost call and story end stay docked through the ended beat; cleanup puts everything back', () => {
    const ends = {
        'hang up, X or Esc': (mg) => mg.closeConversation(),
        'lost call': (mg) => { window.suspectCalls = { takeLost: () => true }; mg.endLostCall(); },
        'story end': (mg) => mg._exitRingerCall(),
    };
    for (const [name, end] of Object.entries(ends)) {
        const p = phone();
        p.mg._dock();
        for (const stub of ['_resetSkip', '_flushPendingMessages', '_endSocialRun', '_emitConversationClosed',
            '_resetAfterRingerCall', '_tellRingerStoryDone', '_completeRingerCallWithBeat', 'saveStoryState']) p.mg[stub] = () => {};
        p.mg._callUnfinishedNow = () => false;
        end(p.mg);
        assert.deepEqual(p.docked(), RIGHT, name);
        assert.equal(p.mg.roomVisible, true, name);
        assert.ok(!p.log.includes('stop'), name);
        p.mg._resetRingerCallOnTeardown = () => {};
        p.mg.cleanup();
        assert.deepEqual(p.docked(), [], name);
        assert.equal(p.mg.roomVisible, false, name);
        assert.equal(p.log.at(-1), 'stop', name);
        assert.equal(p.listeners.size, 0, name);
        p.mg._undock();   // twice is fine
    }
});

test('turning the window: roomVisible and the camera follow the width', () => {
    const p = phone({ wide: false });
    p.mg._dock();
    assert.equal(p.mg.roomVisible, false);
    p.turn(true);
    assert.equal(p.mg.roomVisible, true);
    p.turn(false);
    assert.equal(p.mg.roomVisible, false);
    assert.deepEqual(p.log, ['x', 'stop', 'start nadia right', 'stop']);
});

test('incoming calls, contacts without inRoom, threads and the terminal are left alone', () => {
    for (const opts of [{ direction: 'incoming' }, { inRoom: null }, { callMode: false }, { terminal: true }]) {
        const p = phone(opts);
        p.mg._dock();
        assert.deepEqual(p.docked(), [], JSON.stringify(opts));
        assert.ok(!p.mg.roomVisible);
        assert.deepEqual(p.log, []);
    }
});

test('no camera module: the phone still docks, on the right', () => {
    const p = phone({ camera: false });
    p.mg._openRingView('nadia_phone');
    p.mg._endRingView();
    p.mg._dock();
    assert.deepEqual(p.docked(), RIGHT);
    p.mg.cleanup();
    assert.deepEqual(p.docked(), []);
});

test('CSS: docking only on a wide window, and the X moves with the phone', () => {
    const css = readFileSync(join(root, 'css/phone-chat-minigame.css'), 'utf8');
    const block = css.slice(css.indexOf('@media (min-width: 778px) {\n    .minigame-container.phone-call-docked'));
    assert.match(block, /phone-call-docked\.phone-call-docked \{ background: transparent; padding: 0 8px; \}/);
    assert.match(block, /docked-left\.phone-call-docked > \.minigame-close-button \{ left: 420px/);
    assert.match(block, /docked-right\.phone-call-docked > \.minigame-close-button \{ right: 420px/);
});

test('the docking width is one number in the CSS and the JS, and leaves 320px clear', () => {
    const css = readFileSync(join(root, 'css/phone-chat-minigame.css'), 'utf8');
    const inCss = css.match(/@media \(min-width: (\d+)px\) \{\s*\.minigame-container\.phone-call-docked/)[1];
    const inJs = src.match(/matchMedia\?\.\('\(min-width: (\d+)px\)'\)/)[1];
    assert.equal(inCss, inJs);
    assert.ok(Number(inCss) >= 458 + 320);   // phone and X, then the room
});

test('CSS: on a docked call the ring card sits in the clear side; a held pill is left alone', () => {
    const css = readFileSync(join(root, 'css/phone-ring.css'), 'utf8');
    const block = css.slice(css.indexOf('@media (min-width: 778px)'));
    for (const [side, sign] of [['left', '\\+'], ['right', '-']]) {
        assert.match(block, new RegExp(`body:has\\(\\.minigame-container\\.phone-call-docked-${side}\\) #phone-ring-layer:not\\(\\.ring-held\\)[^{]*\\{\\s*left: calc\\(50% ${sign} 229px\\);[^}]*width: min\\(360px, calc\\(100vw - 458px - 24px\\)\\);`));
    }
});

test('a busy refusal marks the call for its "Busy" row; "seen" does not', () => {
    for (const [result, want] of [['busy', true], ['seen', false]]) {
        const p = phone();
        p.mg.showSeenNotice = () => {};
        p.mg.complete = () => {};
        p.mg._suspectNoCall('nadia_phone', result);
        assert.equal(p.mg._busy === true, want, result);
        p.mg._callCloseNow();   // clears the beat's timer
    }
});

test('callView: false on the contact: the banner still rings, the camera never moves and the phone stays in the middle', () => {
    const p = phone({ callView: false });
    p.mg._openRingView('nadia_phone');
    assert.ok(p.mg._ringView, 'the banner shows');
    assert.equal(p.mg.roomVisible, true);
    p.mg._endRingView();
    p.mg._connectOutgoing('nadia_phone');
    assert.deepEqual(p.docked(), []);
    assert.equal(p.mg.roomVisible, false);
    assert.ok(!p.log.some((l) => l.startsWith('start')), p.log.join());
});
