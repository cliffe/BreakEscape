// A phone text waits while a call rings, as it does during a call: the real NPCManager and ringer (the ring
// harness) with the real npc-barks.js. m07 sends HaX's "That was the Architect again." and the Architect's
// call off one global, so the text used to land over the ringing call. The text must go out once the call
// is over, declined or missed, and never be lost.
// Run with: node test/js/phone-text-ring-hold.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import { makeWorld, endCall, jsRoot } from './phone-ring-harness.mjs';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
globalThis.requestAnimationFrame = window.requestAnimationFrame = (f) => setTimeout(f, 0);
// npc-barks.js pulls in the music controller, which builds an audio context on import
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const { default: NPCBarkSystem } = await import(pathToFileURL(join(jsRoot, 'systems/npc-barks.js')).href);

const realNow = Date.now;
after(() => { Date.now = realNow; });

const CALLER = { id: 'caller', displayName: 'No caller ID' };
const HAX = { id: 'hax', displayName: 'Agent HaX' };
const GUARD = { id: 'guard', displayName: 'Guard', npcType: 'person' };

/** Run `fn` in a world with the bark system in place; restores the real timers after. */
async function withWorld(fn, scenario = {}) {
    const w = makeWorld({ npcs: [CALLER, HAX, { id: 'second', displayName: 'Second' }, GUARD] });
    try {
        Date.now = () => 1_000_000 + w.win.performance.now();
        w.win.gameScenario = scenario;
        w.win.npcWorldBubbles = null;
        w.fw.isOpen = (s) => w.fw.currentMinigame?._sceneType === s;
        w.fw.holdsBarks = () => !!w.fw.currentMinigame && w.fw.currentMinigame._sceneType !== 'phone-chat';
        const barks = new NPCBarkSystem(w.nm);
        barks.init();
        barks.playBarkSound = () => {};
        const toasts = [];
        barks._renderBark = async (p) => { toasts.push(p.message || p.text); return null; };
        w.nm.barkSystem = w.win.barkSystem = barks;
        w.nm.gameStartTime = Date.now();
        /** Seconds of play: the clock and ringer in 50 ms steps, the timed texts once a second. */
        const run = async (s) => { for (let i = 0; i < s; i++) { await w.advance(1000); w.nm._checkTimedMessages(); await w.advance(0); } };
        const rows = (id = 'hax') => w.nm.getConversationHistory(id).map((m) => m.text);
        const text = (message, delay = 0, extra = {}, id = 'hax') => w.nm._handleEventMapping(id, `t:${message}`,
            { handlerIndex: 0, sendTimedMessage: { message, delay: delay * 1000, ...extra } }, {});
        const ring = (id = 'caller', opts = {}) => w.nm._handleEventMapping(id, 'room_entered',
            { handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0, ...opts }, {});
        const bark = (message, extra = {}) => barks.showBark({ npcId: 'hax', npcName: 'Agent HaX', message, channel: 'phone', ...extra });
        await fn({ ...w, barks, toasts, run, rows, text, ring, bark });
    } finally { w.restore(); Date.now = realNow; }
}

const both = [['call first', (g) => { g.ring(); g.text('again'); }], ['text first', (g) => { g.text('again'); g.ring(); }]];

for (const [order, fire] of both) {
    test(`text and call at the same moment, ${order}: the call wins, and a declined call lets the text through`, () => withWorld(async (g) => {
        fire(g);
        await g.run(5);
        assert.equal(g.ringer.stateOf('caller'), 'ringing');
        assert.deepEqual([g.rows(), g.toasts], [[], []]);
        g.click('.incoming-call-decline');
        await g.run(3);
        assert.deepEqual([g.rows(), g.toasts], [['again'], ['again']]);
    }));

    test(`text and call at the same moment, ${order}: a call that rings out lets the text through`, () => withWorld(async (g) => {
        fire(g);
        await g.run(18);
        assert.deepEqual([g.rows(), g.toasts], [[], []]);
        await g.run(8);
        assert.equal(g.banner(), null);
        assert.deepEqual([g.rows(), g.toasts], [['again'], ['again']]);
    }));

    test(`text and call at the same moment, ${order}: an answered call keeps the text until it is over`, () => withWorld(async (g) => {
        fire(g);
        await g.run(2);
        g.click('.incoming-call-answer');
        await g.run(10);
        assert.equal(g.calls.started.length, 1);
        assert.deepEqual([g.rows(), g.toasts], [[], []]);
        endCall(g);
        await g.run(8);
        assert.deepEqual([g.rows(), g.toasts], [['again'], ['again']]);
    }));
}

test('a text that falls due mid-ring waits, whoever sends it, and arrives once', () => withWorld(async (g) => {
    g.text('from another', 4);
    g.text('from the caller', 4, {}, 'caller');
    g.ring();
    await g.run(10);
    assert.deepEqual([g.rows(), g.rows('caller').includes('from the caller')], [[], false]);
    g.click('.incoming-call-decline');
    await g.run(12);
    assert.equal(g.rows().filter((t) => t === 'from another').length, 1);
    assert.equal(g.rows('caller').filter((t) => t === 'from the caller').length, 1);
}));

test('a second call straight after the first keeps the text waiting, then lets it through', () => withWorld(async (g) => {
    g.ring();
    g.ring('second');
    g.text('again');
    await g.run(3);
    g.click('.incoming-call-decline');
    await g.run(5);
    assert.equal(g.ringer.stateOf('second'), 'ringing');
    assert.deepEqual(g.rows(), []);
    g.click('.incoming-call-decline');
    await g.run(3);
    assert.deepEqual(g.rows(), ['again']);
}));

test('a reload while it rings keeps the text: it is saved undelivered and goes out after the call', async () => {
    let saved;
    await withWorld(async (g) => {
        g.ring();
        g.text('again');
        await g.run(5);
        saved = JSON.parse(JSON.stringify(g.nm.exportTimedMessages()));
    });
    assert.match(JSON.stringify(saved), /again/);
    await withWorld(async (g) => {
        g.nm.restoreTimedMessages(saved);
        g.ring();
        await g.run(3);
        assert.deepEqual(g.rows(), []);
        g.click('.incoming-call-decline');
        await g.run(8);
        assert.deepEqual(g.rows(), ['again']);
    });
});

test('texts a ring was holding come back from a reload in the order they were due, not queued', async () => {
    let saved;
    await withWorld(async (g) => {
        g.ring();
        g.text('sent second', 3);
        g.text('sent first', 1);
        await g.run(5);
        assert.deepEqual(g.rows(), []);
        saved = JSON.parse(JSON.stringify(g.nm.exportTimedMessages()));
    });
    assert.deepEqual(saved.pending.map((p) => p.remainingMs), [0, 0]);
    await withWorld(async (g) => {
        g.nm.restoreTimedMessages(saved);
        await g.run(20);
        assert.deepEqual(g.rows(), ['sent first', 'sent second']);
    });
});

test('a call that rings until answered holds a text for 20 s at most', () => withWorld(async (g) => {
    g.ring('caller', { ring: { untilAnswered: true } });
    g.text('again');
    await g.run(15);
    assert.deepEqual(g.rows(), []);
    await g.run(10);
    assert.equal(g.ringer.stateOf('caller'), 'ringing');
    assert.deepEqual([g.rows(), g.toasts], [['again'], ['again']]);
}));

test('the ringer closing (the game ends) stops holding texts', () => withWorld(async (g) => {
    g.ring();
    g.text('again');
    await g.run(2);
    g.ringer.close();
    await g.run(3);
    assert.deepEqual(g.rows(), ['again']);
}));

test('a call waiting out a fight does not hold texts', () => withWorld(async (g) => {
    g.win.playerInCombat = () => true;
    g.ring();
    g.text('again');
    await g.run(3);
    assert.equal(g.ringer.stateOf('caller'), 'queued');
    assert.deepEqual(g.rows(), ['again']);
}));

test('an urgent text still shows while a call rings', () => withWorld(async (g) => {
    g.ring();
    g.text('urgent', 0, { deliverWhileTalking: true });
    await g.run(3);
    assert.deepEqual([g.rows(), g.toasts], [['urgent'], ['urgent']]);
}));

test('a scenario that opts out of held texts still keeps them off a ringing call', () => withWorld(async (g) => {
    g.ring();
    g.text('again');
    await g.run(3);
    assert.deepEqual(g.rows(), []);
    g.click('.incoming-call-decline');
    await g.run(3);
    assert.deepEqual(g.rows(), ['again']);
}, { holdTimedTexts: false }));

// Texts shown at once by an event (a bark), rather than on the timed list

for (const [how, leave] of [
    ['declined', async (g) => g.click('.incoming-call-decline')],
    ['rung out', async (g) => g.run(12)],
]) {
    test(`an event's text waits for the ring and shows once the call is ${how}, however long it rang`, () => withWorld(async (g) => {
        g.ring();
        g.bark('now');
        await g.run(12);   // over the 8 s age at which a held bark is dropped
        assert.deepEqual(g.toasts, []);
        await leave(g);
        await g.run(6);
        assert.deepEqual(g.toasts, ['now']);
    }));
}

test('an event text waits through an answered call and its drain', () => withWorld(async (g) => {
    g.ring();
    g.bark('now');
    await g.run(2);
    g.click('.incoming-call-answer');
    await g.run(3);
    assert.deepEqual(g.toasts, []);
    endCall(g);
    await g.run(6);
    assert.deepEqual(g.toasts, ['now']);
}));

test('a countdown text over a minigame, and speech in the building, show while a call rings', () => withWorld(async (g) => {
    g.ring();
    g.bark('waits');
    g.bark('countdown', { overMinigame: true });
    g.bark('Oi!', { npcId: 'guard', npcName: 'Guard', channel: 'speech' });
    await g.run(2);
    assert.deepEqual([...g.toasts].sort(), ['Oi!', 'countdown']);
    g.click('.incoming-call-decline');
    await g.run(8);
    assert.deepEqual([...g.toasts].sort(), ['Oi!', 'countdown', 'waits']);
}));

// A ringing call must never keep back people in the room, whatever texts wait for it (review R1)

const guardSays = (g, message, extra = {}) => g.bark(message, { npcId: 'guard', npcName: 'Guard', channel: 'speech', ...extra });

test("speech a dialog held is said when the dialog closes, though a call rings and a text waits", () => withWorld(async (g) => {
    const d = g.win.document.createElement('div');
    d.className = 'tutorial-prompt-overlay';
    g.win.document.body.appendChild(d);
    guardSays(g, 'Oi!');
    g.ring();
    g.bark('waits');
    await g.run(2);
    assert.deepEqual(g.toasts, []);
    d.remove();
    await g.run(3);
    assert.equal(g.ringer.stateOf('caller'), 'ringing');
    assert.deepEqual(g.toasts, ['Oi!']);
    g.click('.incoming-call-decline');
    await g.run(6);
    assert.deepEqual(g.toasts, ['Oi!', 'waits']);
}));

test('speech a minigame held is said when it closes mid-ring, and texts from before and during the ring keep their order', () => withWorld(async (g) => {
    g.fw.currentMinigame = { _sceneType: 'lockpicking' };
    g.bark('first');
    guardSays(g, 'Oi!');
    g.ring();
    await g.run(1);
    g.bark('second', { npcId: 'second', npcName: 'Second' });
    await g.run(1);
    g.fw.currentMinigame = null;
    g.barks.drainDeferredBarks();
    await g.run(3);
    assert.deepEqual(g.toasts, ['Oi!']);
    g.click('.incoming-call-decline');
    await g.run(10);
    assert.deepEqual(g.toasts, ['Oi!', 'first', 'second']);
}));

test('a delayed line handed over at a minigame close is said while a call rings and a text waits', () => withWorld(async (g) => {
    g.ring();
    g.bark('waits', { afterMinigame: true });
    guardSays(g, 'After', { afterMinigame: true });
    await g.run(3);
    assert.deepEqual(g.toasts, ['After']);
    g.click('.incoming-call-decline');
    await g.run(10);
    assert.deepEqual(g.toasts, ['After', 'waits']);
}));

test('a call that starts while held texts are being shown stops the rest, not the speech', () => withWorld(async (g) => {
    g.fw.currentMinigame = { _sceneType: 'lockpicking' };
    g.bark('one');
    g.bark('two', { npcId: 'second', npcName: 'Second' });
    guardSays(g, 'Oi!');
    g.fw.currentMinigame = null;
    g.barks.drainDeferredBarks();
    await g.run(1);
    assert.deepEqual(g.toasts, ['one']);
    g.ring();
    await g.run(8);
    assert.deepEqual(g.toasts, ['one', 'Oi!']);
    g.click('.incoming-call-decline');
    await g.run(8);
    assert.deepEqual(g.toasts, ['one', 'Oi!', 'two']);
}));

test('a text held by a second call, declined, still shows after a first call that was answered', () => withWorld(async (g) => {
    g.ring();
    g.ring('second');
    await g.run(2);
    g.click('.incoming-call-answer');
    await g.run(3);
    endCall(g);
    await g.run(5);
    assert.equal(g.ringer.stateOf('second'), 'ringing');
    g.bark('during B');
    await g.run(10);
    assert.deepEqual(g.toasts, []);
    g.click('.incoming-call-decline');
    await g.run(6);
    assert.deepEqual(g.toasts, ['during B']);
}));

test('a timed countdown text shown over minigames is not held by a ringing call', () => withWorld(async (g) => {
    g.ring();
    g.text('countdown', 0, { overMinigame: true });
    await g.run(3);
    assert.equal(g.ringer.stateOf('caller'), 'ringing');
    assert.deepEqual(g.rows(), ['countdown']);
}));

test('dismissing a contact, and the end of the mission, reach the texts waiting for a call', () => withWorld(async (g) => {
    g.ring();
    g.bark('from hax');
    g.bark('from second', { npcId: 'second', npcName: 'Second' });
    assert.equal(g.barks.dismissBarksFrom('hax'), 1);
    assert.deepEqual(g.barks._ringLine.map((p) => p.message), ['from second']);
    g.barks.silence();
    assert.equal(g.barks._ringLine.length, 0);
    g.click('.incoming-call-decline');
    await g.run(6);
    assert.deepEqual(g.toasts, []);
}));

// One contact's texts always read in the order they were sent, however each was sent
const mapBark = (g, message, extra = {}, id = 'hax') => g.nm._handleEventMapping(id, `b:${message}`, { handlerIndex: 0, bark: message, ...extra }, {});

test('an event text sent mid-ring goes in after the timed text the ring was holding', () => withWorld(async (g) => {
    g.ring();
    g.text('first', 2);
    g.text('other contact', 2, {}, 'second');
    await g.run(4);
    assert.deepEqual(g.rows(), []);
    mapBark(g, 'reply');
    await g.run(1);
    assert.deepEqual([g.rows(), g.rows('second'), g.toasts], [['first', 'reply'], [], []]);
    g.click('.incoming-call-decline');
    await g.run(20);
    assert.deepEqual(g.rows(), ['first', 'reply']);
    assert.deepEqual(g.toasts.filter((t) => t !== 'other contact'), ['reply']);   // newest per contact, as for any held toasts
    assert.deepEqual(g.toasts.filter((t) => t === 'other contact').length, 1);
}));

test('an event text sent as the call is declined still goes in after the one that was held', () => withWorld(async (g) => {
    g.ring();
    g.text('first');
    g.text('second one', 1);
    await g.run(3);
    g.click('.incoming-call-decline');
    mapBark(g, 'reply');          // before the next one-second tick
    assert.deepEqual(g.rows(), ['first', 'second one', 'reply']);
    await g.run(20);
    assert.deepEqual([g.rows(), g.toasts], [['first', 'second one', 'reply'], ['first', 'second one', 'reply']]);
}));

test('a text due between two ticks of the ring is not passed either', () => withWorld(async (g) => {
    g.ring();
    await g.run(2);
    g.text('first', 0.2);
    await g.advance(400);
    mapBark(g, 'reply');
    assert.deepEqual(g.rows(), ['first', 'reply']);
}));

test('a countdown text let through a ring goes in after the same contact\'s held text', () => withWorld(async (g) => {
    g.ring();
    g.text('first', 1);
    g.text('countdown', 3, { overMinigame: true });
    await g.run(2);
    assert.deepEqual(g.rows(), []);
    await g.run(3);
    assert.deepEqual(g.rows(), ['first', 'countdown']);
}));

test('a held text whose moment has passed is not brought back by a newer one, and one held by a global stays held', () => withWorld(async (g) => {
    const on = { jam: true };
    g.win.gameState = Object.assign(g.win.gameState || {}, { globalVariables: Object.assign(g.win.gameState?.globalVariables || {}, on) });
    g.ring();
    g.text('stale', 0, { skipIfGlobal: 'done' });
    g.nm.scheduleTimedMessage({ npcId: 'hax', text: 'jammed', triggerTime: 0, holdWhileGlobal: 'jam' });
    await g.run(2);
    g.win.gameState.globalVariables.done = true;
    mapBark(g, 'reply');
    assert.deepEqual(g.rows(), ['reply']);
    g.click('.incoming-call-decline');
    await g.run(5);
    assert.deepEqual(g.rows(), ['reply']);
}));

test('held texts due at the same moment go in as they were queued', () => withWorld(async (g) => {
    g.ring();
    for (const t of ['a', 'b', 'c']) g.nm.scheduleTimedMessage({ npcId: 'hax', text: t, triggerTime: 0 });
    await g.run(2);
    assert.deepEqual(g.rows(), []);
    g.click('.incoming-call-decline');
    await g.run(20);
    assert.deepEqual(g.rows(), ['a', 'b', 'c']);
}));

test('held texts due at the same moment keep their order ahead of an event text sent mid-ring', () => withWorld(async (g) => {
    g.ring();
    for (const t of ['d', 'e']) g.nm.scheduleTimedMessage({ npcId: 'hax', text: t, triggerTime: 0 });
    await g.run(2);
    mapBark(g, 'reply');
    assert.deepEqual(g.rows(), ['d', 'e', 'reply']);
}));

test('a voicemail from a contact goes in after their text that a ring was holding', () => withWorld(async (g) => {
    g.ring();
    g.text('first');
    await g.run(2);
    g.click('.incoming-call-decline');
    let seen = null;
    g.nm._voicemailDeps = async () => ({ InkEngine: class {}, processGameActionTags() {},
        Conversation: { runVoicemail: async () => { seen = g.rows(); return { ran: false }; } } });
    await g.nm.runVoicemail('hax', 'vm');
    assert.deepEqual(seen, ['first']);
}));
