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
