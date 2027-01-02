// Texting someone in the building, and the sight flash on a first refusal: the real
// phone-chat-minigame.js (imports stubbed), suspect-calls.js, callee-sight-flash.js and
// phone-ring-view.js. Run with: node test/js/phone-suspect-message.test.mjs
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
const js = join(here, '../../public/break_escape/js');
const chat = join(js, 'minigames/phone-chat');

globalThis.Phaser = {
    Math: {
        Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) },
        Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) },
        RadToDeg: (r) => r * 180 / Math.PI, DegToRad: (d) => d * Math.PI / 180,
    },
    Geom: { Point: class { constructor(x, y) { this.x = x; this.y = y; } } },
};
globalThis.window = {};
globalThis.document = { createElement: el, addEventListener() {}, removeEventListener() {} };

const calls = await import('../../public/break_escape/js/systems/suspect-calls.js');
const flashMod = await import('../../public/break_escape/js/systems/callee-sight-flash.js');
const ringView = await import('../../public/break_escape/js/minigames/phone-chat/phone-ring-view.js');

const noop = () => {};
globalThis.__stubs = { ringView, flashMod };
const header = `
const S = globalThis.__stubs;
const { ANSWER_BEAT_MS, BUSY_RING_MS, SEEN_BEAT_MS, bannerEdge, screenFractionOf, openRingView, seenText, READ_VIEW_MS, messageSeenText, noAnswerText, fightingText, angryText, angryForGoodText, isOnScreen } = S.ringView;
const { startSightFlash, FLASH_MS } = S.flashMod;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } }
class InkEngine {}
const phoneStepLines = (t) => (t && t.trim() ? [t.trim()] : []), stepDeliveries = (n) => Array(n).fill(null),
  deliveryFromTags = () => null, isVoicedCall = () => false, phoneCloseLocked = () => false,
  choiceAsksEnding = () => false, isHomeStubMenu = () => false, callHomeKnot = () => 'home';
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import('data:text/javascript;base64,' + Buffer.from(header + src).toString('base64'));

function el() {
    const o = {
        children: [], listeners: {}, classes: new Set(), parent: null, textContent: '', className: '',
        setAttribute() {},
        appendChild(c) { c.parent = o; o.children.push(c); },
        remove() { if (o.parent) o.parent.children = o.parent.children.filter((c) => c !== o); },
        addEventListener(n, f) { o.listeners[n] = f; },
        removeEventListener(n) { delete o.listeners[n]; },
        querySelector(sel) { return o.children.find((c) => `.${c.className}` === sel) || null; },
        scrollIntoView() {},
    };
    o.classList = { add: (c) => o.classes.add(c), remove: (c) => o.classes.delete(c) };
    return o;
}

const BEHIND = { x: 20, y: 100 };
const AHEAD = { x: 200, y: 100 };
const tick = () => new Promise((r) => setImmediate(r));

/** A fake clock for one test. */
function clock(t) {
    let now = 0, list = [];
    const real = { set: globalThis.setTimeout, clear: globalThis.clearTimeout };
    globalThis.setTimeout = (fn, ms = 0) => { const h = { fn, at: now + ms }; list.push(h); return h; };
    globalThis.clearTimeout = (h) => { list = list.filter((x) => x !== h); };
    t.after(() => { globalThis.setTimeout = real.set; globalThis.clearTimeout = real.clear; });
    return async (ms) => {
        const end = now + ms;
        for (;;) {
            await tick();
            const due = list.filter((h) => h.at <= end).sort((a, b) => a.at - b.at)[0];
            if (!due) break;
            now = due.at;
            list = list.filter((h) => h !== due);
            due.fn();
        }
        now = end;
        await tick();
    };
}

function world({ state = 'free', why = null, inRoom = true, leaves = false, onScreen = true, drawable = true } = {}) {
    flashMod.resetSightFlash();
    const log = { moment: [], shown: [], cones: [], history: [], chosen: [], sent: 0, cleared: 0 };
    const sceneEvents = {};
    const scene = {
        cameras: { main: { worldView: { x: 0, y: 0, width: onScreen ? 400 : 10, height: 300 } } },
        events: { once: (n, f) => { sceneEvents[n] = f; }, off: (n) => { delete sceneEvents[n]; } },
        add: drawable ? { graphics: () => {
            const g = new Proxy({ visible: [], destroyed: false }, { get: (o, k) => (k in o ? o[k]
                : k === 'setVisible' ? (v) => o.visible.push(v)
                : k === 'destroy' ? () => { o.destroyed = true; } : () => {}) });
            log.cones.push(g);
            return g;
        } } : null,
    };
    const nadia = { id: 'nadia', npcType: 'person', facingDirection: 0, _sprite: { x: 100, y: 100, visible: true, scene, getCenter: () => ({ x: 100, y: 100 }) } };
    const contact = { id: 'nadia_phone', npcType: 'phone', displayName: 'Nadia', ...(inRoom ? { inRoom: 'nadia' } : {}) };
    const listeners = {};
    const w = { state, why };
    globalThis.window = {
        npcManager: { getNPC: (id) => ({ nadia, nadia_phone: contact })[id] || null },
        player: { ...BEHIND },
        eventDispatcher: { on: (n, f) => { listeners[n] = f; }, off: (n) => { delete listeners[n]; }, emit: noop },
        npcPhoneMoment: {
            stateOf: () => ({ state: w.state, why: w.why }),
            start: (id, o) => { log.moment.push(['start', id, o.kind, o.ms, o.sound, o.owner]); return { owner: o.owner }; },
            buzz: (id, o) => log.moment.push(['buzz', id, o.sound]),
            end: (h, reason) => log.moment.push(['end', h.owner, reason]),
        },
    };
    calls.installSuspectCalls();

    const inst = new PhoneChatMinigame(el(), { npcId: 'nadia_phone' });
    const messages = el();
    const button = { dataset: { text: 'Are you in?' }, hidden: false, textContent: '' };
    const conversation = {
        choiceOnlyLeaves: () => leaves,
        makeChoice(i) { log.chosen.push(i); return { text: 'Yes.', tags: [], choices: [{ text: 'again' }], canContinue: false }; },
    };
    Object.assign(inst, {
        currentNPCId: 'nadia_phone', npcManager: window.npcManager, conversation, isConversationActive: true,
        gameState: { isActive: true },
        history: { addMessage: (type, text) => log.history.push([type, text]) },
        ui: {
            isCallMode: false,
            elements: { messagesContainer: messages, choicesContainer: { querySelectorAll: () => [button] } },
            addMessage: (type, text) => log.shown.push([type, text]),
            addChoices: noop, clearChoices: () => { log.cleared++; },
        },
    });
    Object.assign(inst, {
        _shownName: () => 'Nadia', _pace: () => Promise.resolve(), _beginBatch: noop, _stopOpening: noop,
        playMessageSent: () => { log.sent++; }, _supersedeForReplay: noop, _callRowTags: () => ({}),
        _saveStoryStateFor: noop, saveStoryState: noop, _fileLineTags: () => [], _runLineTags: noop,
        _returnLaunchWaiting: () => false, _endingKeptGoing: async () => false, _writeAhead: () => null,
        _setBatchBudget: noop, _setRepliesCue: noop, _scaledPause: () => 0, _resetSkip: noop,
        _exitHoldsAfter: () => false, _endWriteAhead: noop, _placeCallFromTags: () => false,
        _startLookup: () => false, _openReturnLaunch: () => false, _callRestsOnHome: () => false,
        _syncHomeStubHint: noop,
        _showStoryLine: async (m) => { if (!inst.isConversationActive) return false; log.shown.push(['npc', m]); return true; },
    });
    const banner = () => inst.container.children.find((c) => c.className.startsWith('phone-ring-banner'));
    return {
        inst, log, w, contact, listeners, sceneEvents, button,
        banner, line: () => banner()?.children[0].textContent,
        notice: () => messages.children.map((c) => c.textContent),
        shrunk: () => inst.container.classes.has(ringView.RING_VIEW_CLASS),
        replies: () => log.shown.filter(([t]) => t === 'npc').length,
        tap: () => inst._chooseOnce(0),
    };
}

test('seen: nothing is sent, the choice stays, one line and no history', async (t) => {
    const run = clock(t);
    const a = world();
    window.player = { ...AHEAD };
    await a.tap();
    await run(2000);
    await a.tap();
    assert.deepEqual(a.log.chosen, []);
    assert.deepEqual(a.log.shown, []);
    assert.deepEqual(a.log.history, []);
    assert.equal(a.log.sent + a.log.cleared + a.log.moment.length, 0);
    assert.deepEqual(a.notice(), ['Nadia can see you from here. Move out of sight, then message.']);
});

test('no answer: knocked out or gone, nothing is sent', async () => {
    for (const state of ['ko', 'gone']) {
        const a = world({ state, why: state });
        await a.tap();
        assert.deepEqual(a.log.chosen, [], state);
        assert.deepEqual(a.notice(), ["Nadia isn't answering."], state);
        assert.equal(a.shrunk(), false);
    }
});

test('busy: it sends with a buzz, no hold and no shrink', async () => {
    const a = world({ state: 'busy', why: 'chat' });
    await a.tap();
    assert.deepEqual(a.log.chosen, [0]);
    assert.deepEqual(a.log.moment, [['buzz', 'nadia', 'muffled_buzz']]);
    assert.equal(a.replies(), 1);
    assert.equal(a.banner(), undefined);
});

test('ok: a read moment, the phone shrinks for 2500 ms, then the reply; the second message does not shrink', async (t) => {
    const run = clock(t);
    const a = world();
    const sending = a.tap();
    a.tap();   // a second quick tap
    await run(0);
    assert.deepEqual(a.log.moment, [['start', 'nadia', 'read', 3000, 'muffled_buzz', 'message:nadia_phone']]);
    assert.deepEqual(a.log.chosen, [0], 'sent once');
    assert.equal(a.line(), 'Messaging Nadia...');
    assert.equal(a.banner().children[1].textContent, 'Back');
    assert.equal(a.inst.roomVisible, true);
    await run(2499);
    assert.equal(a.replies(), 0);
    await run(1);
    await sending;
    assert.equal(a.replies(), 1);
    assert.equal(a.shrunk(), false);
    assert.equal(a.inst.roomVisible, false);
    await a.tap();
    assert.equal(a.replies(), 2);
    assert.equal(a.banner(), undefined);
});

test('Back, and the end of the read, bring the phone back at once', async (t) => {
    clock(t);
    for (const finish of [
        (a) => a.banner().children[1].listeners.click({ preventDefault() {}, stopPropagation() {} }),
        (a) => a.listeners['npc_phone_moment_ended:nadia']({ owner: 'message:nadia_phone' }),
    ]) {
        const a = world();
        const sending = a.tap();
        await tick();
        finish(a);
        await sending;
        assert.equal(a.replies(), 1);
        assert.equal(a.banner(), undefined);
    }
});

test('off screen, or a refused start: sent with no shrink', async () => {
    const off = world({ onScreen: false });
    await off.tap();
    const refused = world();
    window.npcPhoneMoment.start = () => ({ refused: 'busy' });
    await refused.tap();
    for (const a of [off, refused]) {
        assert.equal(a.replies(), 1);
        assert.equal(a.banner(), undefined);
    }
});

test('a message with nobody in view does not use up the read view', async (t) => {
    clock(t);
    const a = world({ onScreen: false });
    await a.tap();
    assert.ok(!a.inst._messageSent);
    const b = world();
    const sending = b.tap();
    await tick();
    assert.equal(b.inst._messageSent, true);
    b.listeners['npc_phone_moment_ended:nadia']({ owner: 'message:nadia_phone' });
    await sending;
});

test('closed part way: sent once, nothing typed into the closed thread, the view goes', async (t) => {
    clock(t);
    const a = world();
    const sending = a.tap();
    await tick();
    a.inst.isConversationActive = false;
    a.inst._stopDial();   // what closeConversation and cleanup call
    await sending;
    assert.deepEqual(a.log.chosen, [0]);
    assert.deepEqual(a.log.history, [['player', 'Are you in?']]);
    assert.equal(a.replies(), 0);
    assert.equal(a.banner(), undefined);
});

test('a leaving choice, a silent stub, a call and a contact without inRoom are not judged', async () => {
    for (const [i, opts] of [[0, { leaves: true }], [1, {}], [2, { inRoom: false }], [3, {}], [4, {}]]) {
        const a = world(opts);
        if (i === 1) a.button.dataset.text = '(Close.)';
        if (i === 3) a.inst.ui.isCallMode = true;
        if (i === 4) a.inst.params.ringerCall = { id: 'c1' };
        window.player = { ...AHEAD };
        await a.tap();
        assert.deepEqual(a.log.chosen, [0], `case ${i}`);
        assert.deepEqual(a.log.moment, [], `case ${i}`);
        assert.deepEqual(a.notice(), [], `case ${i}`);
    }
});

test('a call cuts our read short', () => {
    const a = world();
    window.suspectCalls.onMessage('nadia_phone');
    window.suspectCalls.check('nadia_phone');
    assert.deepEqual(a.log.moment.at(-1), ['end', 'message:nadia_phone', 'newCall']);
});

test('the first seen refusal flashes the cone once: 1800 ms, two blinks, no button, then cleared', async (t) => {
    const run = clock(t);
    const a = world();
    window.player = { ...AHEAD };
    await a.tap();
    assert.equal(a.line(), 'Nadia can see you from here.');
    assert.equal(a.banner().children.length, 1);
    assert.equal(a.log.cones.length, 2, 'drawn twice to read on light floors');
    await run(1800);
    assert.deepEqual(a.log.cones[0].visible, [false, true, false, true]);
    assert.ok(a.log.cones.every((c) => c.destroyed));
    assert.equal(a.shrunk(), false);
    assert.equal(a.inst.container.listeners.pointerdown, undefined);
    assert.equal(a.sceneEvents.shutdown, undefined);
    a.inst.showSeenNotice('nadia_phone');   // a refused call later in the session
    assert.equal(a.banner(), undefined);
    assert.deepEqual(a.notice(), ['Nadia can see you from here. Move out of sight, then call.']);
});

test('the flash ends early on a tap, on the phone closing and on scene shutdown', (t) => {
    clock(t);
    for (const finish of [
        (a) => a.inst.container.listeners.pointerdown(),
        (a) => a.inst._stopDial(),
        (a) => a.sceneEvents.shutdown(),
    ]) {
        const a = world();
        a.inst.showSeenNotice('nadia_phone');
        assert.equal(a.shrunk(), true);
        finish(a);
        assert.equal(a.shrunk(), false);
        assert.equal(a.banner(), undefined);
        assert.ok(a.log.cones.every((c) => c.destroyed));
        assert.equal(a.inst.roomVisible, false);
    }
});

test('no cone, no flash: the line is shown and the flash is kept for later', () => {
    const a = world({ drawable: false });
    a.inst.showSeenNotice('nadia_phone');
    assert.equal(a.shrunk(), false);
    assert.equal(a.notice().length, 1);
});
