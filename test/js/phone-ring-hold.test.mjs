// A2c: hold, popups, damage and the ending, against the live adapter (plan 2.3 rows 11 to 16, 18,
// 22, 26, 28; 2.4 pill and status line). The pure rows are in phone-ringer.test.mjs against fakes;
// these run the same rows through phone-ringer-dom.js, the real NPCManager and a jsdom window.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { jsRoot } from './phone-ring-harness.mjs';
import assert from 'node:assert/strict';
import { makeWorld, endCall } from './phone-ring-harness.mjs';

const npc = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const ringConfig = (extra = {}) => ({
    handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0, ...extra,
});
const emitted = (w, name) => w.dispatcher.emitted.filter(([n]) => n === name).length;
const pill = (w) => w.win.document.querySelector('#phone-ring-layer .incoming-call-hold');

async function ringOverKeypad(extra = {}, world = {}) {
    const w = makeWorld({ npcs: [npc], ...world });
    w.fw.startMinigame('keypad', null, {});
    w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig(extra), {});
    await w.advance(300);
    return w;
}

test('row 12: a call rings over a keypad with the "put them on hold" status; Answer shows the hold pill with Hang up, opens nothing and keeps the keypad', async () => {
    const w = await ringOverKeypad();
    try {
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        assert.match(w.banner().textContent, /Incoming call · Answer puts them on hold until you close this/);
        const keypad = w.fw.currentMinigame;
        w.click('.incoming-call-answer');
        await w.advance(100);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        const p = pill(w);
        assert.ok(p, 'pill shows');
        assert.match(p.textContent, /Caller One · on hold · close this to talk/);
        assert.ok(!p.classList.contains('incoming-call-waiting'), 'the on-hold pill keeps the small look');
        assert.ok(p.querySelector('.incoming-call-decline'), 'Hang up on a non-forced call');
        assert.equal(w.calls.started.length, 1, 'only the keypad');
        assert.equal(w.fw.currentMinigame, keypad, 'the keypad is untouched');
        assert.equal(emitted(w, 'phone_call_answered:caller'), 0, 'answered is emitted when the call opens');
    } finally { w.restore(); }
});

test('row 12: a forced call has no Hang up on the pill and no Decline on the banner', async () => {
    const w = await ringOverKeypad({ disableClose: true });
    try {
        assert.ok(w.banner().querySelector('.incoming-call-decline') === null);
        w.click('.incoming-call-answer');
        await w.advance(100);
        assert.ok(pill(w));
        assert.ok(pill(w).querySelector('button') === null, 'no Hang up');
    } finally { w.restore(); }
});

test('row 17: Hang up on the pill is Decline (phone_call_declined) and clears the pill', async () => {
    const w = await ringOverKeypad();
    try {
        w.click('.incoming-call-answer');
        await w.advance(100);
        w.click('#phone-ring-layer .incoming-call-decline');
        assert.equal(emitted(w, 'phone_call_declined:caller'), 1);
        assert.equal(w.ringer.stateOf('caller'), null);
        assert.ok(w.win.document.querySelector('#phone-ring-layer .incoming-call') === null);
    } finally { w.restore(); }
});

test('row 13: closing the keypad opens the held call after the 500 ms wait, once', async () => {
    const w = await ringOverKeypad();
    try {
        w.click('.incoming-call-answer');
        await w.advance(100);
        w.fw.endMinigame(false);
        await w.advance(300);
        assert.equal(w.calls.started.length, 1, 'not yet: the 500 ms wait');
        await w.advance(400);
        assert.equal(w.calls.started.length, 2);
        assert.equal(w.calls.started[1].type, 'phone-chat');
        assert.equal(w.calls.started[1].params.ringerCall.direction, 'incoming');
        assert.equal(emitted(w, 'phone_call_answered:caller'), 1);
        assert.equal(pill(w), null);
        assert.equal(w.ringer.callActive(), true);
    } finally { w.restore(); }
});

test('row 14: another non-conversation minigame open when the first closes (S12 parent) keeps the call held; the pill stays', async () => {
    const w = await ringOverKeypad();
    try {
        w.click('.incoming-call-answer');
        await w.advance(100);
        w.fw.endMinigame(false);
        w.fw.startMinigame('container', null, {});   // the parent comes back in the same swap
        await w.advance(1500);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.ok(pill(w), 'pill stays');
        assert.equal(w.calls.started.length, 2, 'keypad and container only');
        w.fw.endMinigame(false);
        await w.advance(900);
        assert.equal(w.calls.started.length, 3);
        assert.equal(w.calls.started[2].type, 'phone-chat');
    } finally { w.restore(); }
});

test('row 15: a conversation opening while held hides the pill and pauses the hold; the call opens when it is over; it never rings again', async () => {
    const w = await ringOverKeypad();
    try {
        w.click('.incoming-call-answer');
        await w.advance(100);
        w.fw.startMinigame('person-chat', null, { npcId: 'x' });   // replaces the keypad
        await w.advance(2000);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(pill(w), null, 'pill hidden under a conversation');
        assert.equal(w.banner(), null, 'and no banner: it never rings again');
        w.fw.endMinigame(true);
        await w.advance(900);
        assert.equal(w.calls.started.at(-1).type, 'phone-chat');
        assert.equal(emitted(w, 'phone_call_answered:caller'), 1);
    } finally { w.restore(); }
});

test('row 15: a legacy scripted scene turning true while held keeps the call held', async () => {
    const w = await ringOverKeypad();
    try {
        w.click('.incoming-call-answer');
        await w.advance(100);
        w.fw.endMinigame(false);
        w.nm._scriptedCall = { npcId: 'x', minigame: null };   // inside the start delay of a scripted call
        await w.advance(900);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(w.calls.started.length, 1);
        w.nm._scriptedCall = null;
        w.ringer.onMinigameEnded({});
        await w.advance(900);
        assert.equal(w.calls.started.length, 2);
    } finally { w.restore(); }
});

test('row 16: a hit closes the keypad; the held call opens only after HIT_QUIET_MS (4 s) with no hit', async () => {
    const w = await ringOverKeypad();
    try {
        let hitAt = null;
        w.win.lastPlayerHitAt = () => hitAt;
        w.click('.incoming-call-answer');
        await w.advance(100);
        hitAt = w.win.performance.now();       // the hit
        w.fw.endMinigame(false);               // closeMinigameOnDamage's complete(false)
        await w.advance(3000);
        assert.equal(w.calls.started.length, 1, 'no call in the middle of a fight');
        hitAt = w.win.performance.now();       // hit again: the quiet time restarts
        await w.advance(3000);
        assert.equal(w.calls.started.length, 1);
        await w.advance(1800);
        assert.equal(w.calls.started.length, 2, 'opens once 4 s have passed with no hit');
    } finally { w.restore(); }
});

test('row 18: left on hold for 90 s (pill showing) the call rings off with the toast and phone_call_missed', async () => {
    const w = await ringOverKeypad();
    try {
        const toasts = [];
        w.win.showNotification = (t) => toasts.push(t);
        w.click('.incoming-call-answer');
        await w.advance(89000);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        await w.advance(2000);
        assert.equal(w.ringer.stateOf('caller'), null);
        assert.equal(emitted(w, 'phone_call_missed:caller'), 1);
        assert.deepEqual(toasts, ['Caller One rang off. Call back from the thread.']);
        assert.equal(pill(w), null);
    } finally { w.restore(); }
});

test('row 18: a forced call has no hold limit', async () => {
    const w = await ringOverKeypad({ disableClose: true });
    try {
        w.click('.incoming-call-answer');
        await w.advance(120000);
        assert.equal(w.ringer.stateOf('caller'), 'held');
    } finally { w.restore(); }
});

// ---- row 11: workstation popups -------------------------------------------------------------

function addPopups(w) {
    const doc = w.win.document;
    const mk = (id) => { const e = doc.createElement('div'); e.id = id; e.style.display = 'none'; doc.body.appendChild(e); return e; };
    const laptop = mk('laptop-popup');
    const lab = mk('lab-popup');
    const frame = doc.createElement('iframe');
    frame.id = 'lab-frame';
    lab.appendChild(frame);
    const log = [];
    w.win.closeLaptop = () => { laptop.style.display = 'none'; log.push('closeLaptop'); w.win.phoneRinger?.onPopupClosed?.(); };
    w.win.closeLabWorkstation = () => { lab.style.display = 'none'; log.push('closeLab'); w.win.phoneRinger?.onPopupClosed?.(); };
    w.win.openCryptoWorkstation = () => { laptop.style.display = 'block'; log.push('openCrypto'); };
    w.win.openLabWorkstation = (src) => { lab.style.display = 'block'; log.push(`openLab:${src}`); };
    return { laptop, lab, frame, log };
}

test('row 11: Answer over the CyberChef popup hides it, opens the call, and the popup comes back after the call', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const p = addPopups(w);
        p.laptop.style.display = 'block';
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'rings over the popup');
        assert.match(w.banner().textContent, /Incoming call(?! ·)/);
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.deepEqual(p.log, ['closeLaptop']);
        assert.equal(p.laptop.style.display, 'none');
        assert.equal(w.calls.started.length, 1);
        assert.equal(w.calls.started[0].type, 'phone-chat');
        assert.equal(w.ringer.stateOf('caller'), 'connected', 'connected: the call opened');
        endCall(w);
        await w.advance(100);
        assert.deepEqual(p.log, ['closeLaptop', 'openCrypto']);
        assert.equal(p.laptop.style.display, 'block');
    } finally { w.restore(); }
});

test('row 11: the lab sheet comes back on the frame\'s src property, not the attribute', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const p = addPopups(w);
        Object.defineProperty(p.frame, 'src', { value: 'http://localhost/break_escape/lab/sheet.html', configurable: true });
        p.frame.setAttribute('src', '/break_escape/lab/sheet.html');
        p.lab.style.display = 'block';
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.deepEqual(p.log, ['closeLab']);
        endCall(w);
        await w.advance(100);
        assert.deepEqual(p.log, ['closeLab', 'openLab:http://localhost/break_escape/lab/sheet.html']);
    } finally { w.restore(); }
});

test('row 11: the popup is not reopened when something else is open by the time the call ends', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const p = addPopups(w);
        p.laptop.style.display = 'block';
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        endCall(w);
        w.fw.currentMinigame = { _sceneType: 'keypad', params: {}, _ending: false };
        await w.advance(200);
        assert.deepEqual(p.log, ['closeLaptop']);
    } finally { w.restore(); }
});

test('row 11: a declined or rung-off call over a popup leaves the popup alone', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const p = addPopups(w);
        p.laptop.style.display = 'block';
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-decline');
        assert.deepEqual(p.log, []);
        assert.equal(p.laptop.style.display, 'block');
    } finally { w.restore(); }
});

// ---- rows 22 and 26: forced calls and damage ------------------------------------------------

test('row 22: a forced call auto-answers after 6 s; while hits keep coming it waits', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        let hitAt = null;
        w.win.lastPlayerHitAt = () => hitAt;
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig({ disableClose: true }), {});
        await w.advance(300);
        assert.ok(w.banner().querySelector('.incoming-call-decline') === null);
        await w.advance(4000);
        hitAt = w.win.performance.now();
        await w.advance(3500);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'a hit in the last 4 s: no auto-answer');
        await w.advance(1500);
        assert.equal(w.ringer.stateOf('caller'), 'connected');
        assert.equal(w.calls.started.length, 1);
        assert.equal(w.calls.started[0].params.disableClose, true);
    } finally { w.restore(); }
});

test('row 22: a forced call rings over a lockpick and auto-answers into a hold', async () => {
    const w = await ringOverKeypad({ disableClose: true });
    try {
        await w.advance(6500);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.ok(pill(w));
        w.fw.endMinigame(false);
        await w.advance(900);
        assert.equal(w.calls.started.at(-1).type, 'phone-chat');
    } finally { w.restore(); }
});

test('row 26: a hit closes a connected forced call; it rings again after 4 s with no hit and opens with resume', async () => {
    const w = makeWorld({ npcs: [{ ...npc, storyState: '{"saved":1}' }] });
    try {
        let hitAt = null;
        w.win.lastPlayerHitAt = () => hitAt;
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig({ disableClose: true }), {});
        await w.advance(6600);
        assert.equal(w.ringer.stateOf('caller'), 'connected');
        assert.equal(w.calls.started.length, 1);
        hitAt = w.win.performance.now();
        endCall(w, {});                       // the damage close: no own-path flag
        await w.advance(200);
        assert.equal(w.ringer.callActive(), false);
        assert.equal(emitted(w, 'phone_call_missed:caller'), 0, 'a forced call is not missed');
        await w.advance(3000);
        assert.equal(w.calls.started.length, 1, 'quiet time not over');
        await w.advance(1500);
        assert.equal(w.ringer.stateOf('caller') === 'ringing' || w.ringer.stateOf('caller') === 'connected', true);
        await w.advance(7000);
        assert.equal(w.calls.started.length, 2);
        assert.equal(w.calls.started[1].params.startKnot, null, 'resume: the saved story, not the start knot');
        assert.equal(emitted(w, 'phone_call_answered:caller'), 1, 'answered once');
    } finally { w.restore(); }
});

// ---- row 28: the ending ---------------------------------------------------------------------

test('row 28: close() removes queued, ringing and held offers with no events; a connected call finishes; new offers are refused', async () => {
    const w = await ringOverKeypad();
    try {
        w.click('.incoming-call-answer');
        await w.advance(100);
        const before = w.dispatcher.emitted.length;
        w.win.phoneRinger.close();
        assert.equal(w.ringer.stateOf('caller'), null);
        assert.equal(pill(w), null);
        assert.equal(w.dispatcher.emitted.length, before, 'no events');
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig({ handlerIndex: 3, once: false }), {});
        await w.advance(500);
        assert.equal(w.banner(), null, 'refused');
    } finally { w.restore(); }
});

test('row 28: a call connected when the ending starts finishes normally', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(700);
        w.win.phoneRinger.close();
        assert.equal(w.ringer.callActive(), true);
        assert.equal(w.calls.ended.length, 0);
        endCall(w);
        await w.advance(100);
        assert.equal(w.ringer.callActive(), false);
    } finally { w.restore(); }
});

// ---- R1 M2: the adapter's own wiring, each removable only with a failing test ----------------

async function ringOver(type, params) {
    const w = makeWorld({ npcs: [npc] });
    w.fw.startMinigame(type, null, params);
    w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
    await w.advance(300);
    return w;
}

test('R1 M2: what blocks ringing. Voiced, forced and video calls (and a person-chat) queue the call; a text thread or notes let it ring and hold', async () => {
    const blocking = [
        ['a voiced phone-chat call', 'phone-chat', { voiced: true }],
        ['a forced phone-chat', 'phone-chat', { disableClose: true }],
        ['a person-chat', 'person-chat', { npcId: 'x' }],
        ['a video call (a person-chat in video-call mode)', 'person-chat', { npcId: 'x', conversationMode: 'video-call' }],
    ];
    for (const [label, type, params] of blocking) {
        const w = await ringOver(type, params);
        try {
            assert.equal(w.ringer.stateOf('caller'), 'queued', `${label} blocks the ring`);
            assert.equal(w.win.document.querySelector('#phone-ring-layer .incoming-call-answer'), null, `${label}: no banner (only the waiting pill)`);
        } finally { w.restore(); }
    }
    const rings = [
        ['a text thread (a plain phone-chat)', 'phone-chat', {}],
        ['notes', 'notes', {}],
    ];
    for (const [label, type, params] of rings) {
        const w = await ringOver(type, params);
        try {
            assert.equal(w.ringer.stateOf('caller'), 'ringing', `${label} does not block the ring`);
            assert.match(w.banner().textContent, /Answer puts them on hold/);
            w.click('.incoming-call-answer');
            await w.advance(100);
            assert.equal(w.ringer.stateOf('caller'), 'held', `${label}: Answer holds`);
            assert.ok(pill(w), `${label}: pill`);
        } finally { w.restore(); }
    }
});

test('R1 M2: the real player-damage-interrupt publishes window.lastPlayerHitAt; a hit through it holds the call for HIT_QUIET_MS', async () => {
    const w = await ringOverKeypad();
    try {
        const src = readFileSync(join(jsRoot, 'systems/player-damage-interrupt.js'), 'utf8');
        const dir = mkdtempSync(join(tmpdir(), 'pdi-wiring-'));
        writeFileSync(join(dir, 'pdi.mjs'), src);
        const mod = await import(pathToFileURL(join(dir, 'pdi.mjs')).href);   // evaluating it sets the window globals
        assert.equal(typeof w.win.lastPlayerHitAt, 'function', 'the module publishes window.lastPlayerHitAt');
        // The adapter also asks window.playerInCombat whether the fight is over. The module reads the real
        // performance clock; in the game that is the ringer's clock, here the ringer runs on the fake one.
        assert.equal(typeof w.win.playerInCombat, 'function', 'the module publishes window.playerInCombat');
        w.win.playerInCombat = () => mod.playerInCombat({ now: w.win.performance.now() });
        w.click('.incoming-call-answer');
        await w.advance(100);
        w.fw.currentMinigame.complete = (ok) => w.fw.endMinigame(ok);
        const hitAt = w.win.performance.now();
        assert.equal(mod.closeMinigameOnDamage(3, { framework: w.fw, notify: () => {}, perfNow: hitAt }), true);
        assert.equal(w.win.lastPlayerHitAt(), hitAt, 'the adapter reads the stamp through the window');
        await w.advance(3000);
        assert.equal(w.calls.started.length, 1, 'no call within HIT_QUIET_MS of the hit');
        await w.advance(1800);
        assert.equal(w.calls.started.length, 2, 'then it opens');
    } finally { w.restore(); }
});

// ---- the waiting pill: a ring sent back behind a conversation (rows 23, 24) ----------------

const waitingPill = (w) => pill(w);

async function ringThenConversation(extra = { untilAnswered: true }) {
    const w = makeWorld({ npcs: [npc] });
    w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig(extra), {});
    await w.advance(300);
    return w;
}

test('waiting pill: a ring requeued behind a conversation shows "call waiting", keeps ringMs and rings again after', async () => {
    const w = await ringThenConversation();
    try {
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        await w.advance(3000);
        w.fw.startMinigame('person-chat', null, { npcId: 'x' });
        await w.advance(300);
        assert.equal(w.ringer.stateOf('caller'), 'queued');
        const p = waitingPill(w);
        assert.ok(p, 'the waiting pill shows');
        assert.match(p.textContent, /Caller One · call waiting/);
        assert.ok(p.classList.contains('incoming-call-waiting'), 'the waiting pill carries its own class (24px look)');
        assert.ok(p.querySelector('button') === null, 'no buttons on the waiting pill');
        assert.equal(w.win.document.querySelector('#phone-ring-layer .incoming-call-answer'), null, 'no Answer while blocked');
        await w.advance(5000);
        assert.ok(waitingPill(w), 'the pill stays for the whole conversation');
        w.fw.endMinigame(true);
        await w.advance(900);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        assert.equal(waitingPill(w), null, 'the pill is gone once it rings');
        assert.ok(w.banner()?.querySelector('.incoming-call-answer'), 'the banner is back with Answer');
    } finally { w.restore(); }
});

test('waiting pill: a ring that was never requeued shows no waiting pill', async () => {
    const w = await ringThenConversation();
    try {
        assert.equal(waitingPill(w), null);
        await w.advance(3000);
        assert.equal(waitingPill(w), null);
        assert.ok(w.banner()?.querySelector('.incoming-call-answer'));
    } finally { w.restore(); }
});

test('waiting pill: a call that falls due behind an open conversation shows the pill at once, with no banner', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.fw.startMinigame('person-chat', null, { npcId: 'x' });
        w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig({ untilAnswered: true }), {});
        await w.advance(1000);
        const p = waitingPill(w);
        assert.ok(p, 'the waiting pill shows although the call never rang');
        assert.match(p.textContent, /Caller One · call waiting/);
        assert.equal(w.win.document.querySelector('#phone-ring-layer .incoming-call-answer'), null, 'no Answer while blocked');
        w.fw.endMinigame(true);
        await w.advance(900);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        assert.equal(waitingPill(w), null, 'the pill is gone once it rings');
    } finally { w.restore(); }
});

test('waiting pill: clears on answer, decline and miss once the ring comes back', async () => {
    for (const how of ['answer', 'decline', 'miss']) {
        const w = await ringThenConversation(how === 'miss' ? {} : { untilAnswered: true });
        try {
            w.fw.startMinigame('person-chat', null, { npcId: 'x' });
            await w.advance(300);
            assert.ok(waitingPill(w), `${how}: pill while blocked`);
            w.fw.endMinigame(true);
            await w.advance(900);
            assert.equal(waitingPill(w), null, `${how}: pill gone when ringing`);
            if (how === 'answer') w.click('.incoming-call-answer');
            else if (how === 'decline') w.click('.incoming-call-decline');
            else await w.advance(25000);
            await w.advance(300);
            const left = waitingPill(w);
            // an answer with nothing open starts the call; none of these leaves a waiting pill
            assert.ok(!left || !/call waiting/.test(left.textContent), `${how}: no waiting pill after`);
            assert.notEqual(w.ringer.stateOf('caller'), 'ringing', `${how}: the ring is over`);
        } finally { w.restore(); }
    }
});

test('waiting pill: clears when ringWhile turns false during the block', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.win.gameState.globalVariables.pending = true;
        w.nm._handleEventMapping('caller', 'door_unlock_attempt',
            ringConfig({ ring: { untilAnswered: true, ringWhile: 'globalVars.pending === true' } }), {});
        await w.advance(300);
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        w.fw.startMinigame('person-chat', null, { npcId: 'x' });
        await w.advance(300);
        assert.ok(waitingPill(w), 'pill while blocked');
        w.win.gameState.globalVariables.pending = false;
        await w.advance(1500);
        assert.equal(waitingPill(w), null, 'pill gone when the ring ends');
        assert.equal(w.ringer.stateOf('caller'), null);
        assert.equal(w.banner(), null);
    } finally { w.restore(); }
});

// CA20 R1 m1/m2: the pill promises a call only while the call can still ring.
test('waiting pill: a forced recheckOnStart call behind a chat loses its pill when its condition goes false, and never rings', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.win.gameState.globalVariables.pending = true;
        w.fw.startMinigame('person-chat', null, { npcId: 'x' });
        w.ringer.offer({ npcId: 'caller', knot: 'ring_call', ring: { ringWhile: 'globalVars.pending === true' },
            disableClose: true, recheckOnStart: true, conversationMode: 'phone-chat' });
        await w.advance(1000);
        assert.ok(waitingPill(w), 'pill while the condition holds');
        w.win.gameState.globalVariables.pending = false;
        await w.advance(1500);
        assert.equal(waitingPill(w), null, 'pill gone as soon as the condition fails, still inside the chat');
        w.fw.endMinigame(true);
        await w.advance(1500);
        assert.equal(w.banner(), null, 'it never rings');
        assert.equal(w.ringer.stateOf('caller'), null);
    } finally { w.restore(); }
});

test('waiting pill: a restored call shows its call-waiting pill at once, inside the post-load delay and after it', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.fw.startMinigame('person-chat', null, { npcId: 'x' });
        w.ringer.restore('caller', { forced: [{ knot: 'ring_call', state: 'queued' }] });
        await w.advance(1000);
        // Held-ring indicator: a call that came back from a reload is owed, so the player is told at once
        // (it used to wait for notBefore). It still cannot ring while the chat blocks.
        assert.ok(waitingPill(w), 'pill inside notBefore');
        assert.equal(w.ringer.stateOf('caller'), 'queued');
        await w.advance(3000);
        assert.ok(waitingPill(w), 'pill once the delay has passed and the chat still blocks');
    } finally { w.restore(); }
});
