// Terminal phone theme speaks its NPC's lines (voice + fx) beside the typeout: gating, the onStart
// hook, typeout pacing bounds, skip/close stopping audio, and the widescreen width class.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

console.log = () => {};
console.warn = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const chat = join(js, 'minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const realSetTimeout = globalThis.setTimeout, realClearTimeout = globalThis.clearTimeout;

// ---- phone-call-voice.js, real, from a temp copy (it imports phone-chat-speaker.js)
const dir = mkdtempSync(join(tmpdir(), 'phone-terminal-voice-test-'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(chat, 'phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'dialogue-pacing.mjs'), readFileSync(join(js, 'minigames/person-chat/dialogue-pacing.js'), 'utf8'));
writeFileSync(join(dir, 'tts-delivery.mjs'), readFileSync(join(js, 'systems/tts-delivery.js'), 'utf8'));
writeFileSync(join(dir, 'phone-call-voice.mjs'), readFileSync(join(chat, 'phone-call-voice.js'), 'utf8')
    .replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
    .replace("'../person-chat/dialogue-pacing.js'", "'./dialogue-pacing.mjs'")
    .replace("'../../systems/tts-delivery.js'", "'./tts-delivery.mjs'"));
const V = await import(pathToFileURL(join(dir, 'phone-call-voice.mjs')).href);
writeFileSync(join(dir, 'phone-chat-history.mjs'), readFileSync(join(chat, 'phone-chat-history.js'), 'utf8')
    .replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
const PhoneChatHistory = (await import(pathToFileURL(join(dir, 'phone-chat-history.mjs')).href)).default;
globalThis.__threadSpeaks = V.threadSpeaks;
globalThis.__phoneLineVoice = V.phoneLineVoice;

// ---- UI (typewriter) and minigame, stubbed imports as phone-terminal-skip.test.mjs
const uiStubs = `
const displayPhoneLine = (type, text) => ({ type, text }), otherSpeaker = () => null,
  displayDashes = (s) => s, messageClockText = () => '9:41', ASSETS_PATH = '';
const noop = () => {};
const portraitFor = () => ({}), npcDmFields = () => ({}), onAccentColour = noop;
class TTSManager {} class MusicController {} class ChatInfluence {} class PhoneChatConversation {} class InkEngine {}
const hasHiddenChoicesBelow = noop, numberedChoiceText = noop, createBottomPin = () => ({}),
  isPhoneCallMode = () => false, callLabelFor = noop, formatCallDuration = noop, callSubtitle = noop,
  CALL_STATUS_HTML = '', CALL_SPEAKING_HTML = '', CALL_CONTROLS_HTML = '';
`;
const uiSrc = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const UI = (await import(dataUrl(uiStubs + uiSrc))).default;

const mgHeader = `
const noop = () => {};
class MinigameScene {
  constructor(c, p) { this.container = c; this.params = p; this._eventListeners = []; }
  addEventListener() {}
}
const openModalCount = () => 0;
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class TTSManager {}
class PhoneCallVoice {
  skip() { globalThis.__release?.(); } stop() { this.skip(); }
  async speak(speakerId, text, fx, opts = {}) {
    (globalThis.__spoken ||= []).push({ speakerId, text, fx }); opts.onStart?.(1000);
    // __hold: the clip plays until skipped (a choice made mid-opening, a close)
    if (globalThis.__hold) await new Promise((r) => { globalThis.__release = r; });
  }
}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const phoneCloseLocked = noop, phoneEscapeAction = noop, FORCED_CALL_END_CLOSE_MS = 0, TERMINAL_CALL_END_READ_MS = 0,
  attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}),
  classifyPhoneLine = (t, raw) => ({ type: 'npc', text: raw }),
  displayPhoneLine = (type, text) => ({ type, text }), phoneStepLines = (t) => String(t || '').split('|').filter(Boolean), choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = (p) => !!p && p.voiced === true,
  threadSpeaks = (...a) => globalThis.__threadSpeaks(...a),
  phoneLineVoice = (...a) => globalThis.__phoneLineVoice(...a), outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), callHomeKnot = () => 'start', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({});
`;
const mgSrc = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import(dataUrl(mgHeader + mgSrc));

function clock() {
    let now = 0, seq = 0, timers = [];
    globalThis.setTimeout = (fn, ms) => { const id = ++seq; timers.push({ id, at: now + (ms || 0), fn }); return id; };
    globalThis.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
    globalThis.Date.now = () => now;
    const realNow = Date.now;
    const settle = () => new Promise((r) => setImmediate(r));
    return {
        async advance(ms) {
            const end = now + ms;
            await settle();
            for (;;) {
                const due = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
                if (!due) break;
                now = due.at; timers = timers.filter((t) => t !== due); due.fn();
                await settle();
            }
            now = end;
            await settle();
        },
        restore() { globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout; globalThis.Date.now = RealDateNow; },
    };
}
const RealDateNow = Date.now;

function uiRig() {
    document.body.innerHTML = '<div id="messages-container"></div>';
    const ui = Object.create(UI.prototype);
    ui.isTerminalTheme = true;
    ui.elements = { messagesContainer: document.getElementById('messages-container') };
    ui.scrollToBottom = () => {};
    return ui;
}

// ---- gating
test('isTerminalThread: only the terminal theme', () => {
    assert.equal(V.isTerminalThread({ theme: 'terminal' }), true);
    assert.equal(V.isTerminalThread({ theme: 'classic' }), false);
    assert.equal(V.isTerminalThread({}), false);
    assert.equal(V.isTerminalThread(null), false);
});

test('threadSpeaks: voiced call, or terminal + voice config (reduced motion still speaks)', () => {
    const voice = { id: 'ghost', voice: { name: 'Iapetus', fx: 'voice-distortion' } };
    assert.equal(V.threadSpeaks({ voiced: true }, null), true);
    assert.equal(V.threadSpeaks({ theme: 'terminal' }, voice), true);
    assert.equal(V.threadSpeaks({ theme: 'terminal' }, voice, true), true, 'reduced motion only changes the typeout, not the voice');
    assert.equal(V.threadSpeaks({ theme: 'terminal' }, { id: 'x' }), false, 'no voice config');
    assert.equal(V.threadSpeaks({ theme: 'terminal' }, null), false);
    assert.equal(V.threadSpeaks({ theme: 'terminal' }, { voice: 'Iapetus' }), false, 'voice must be a config object');
    assert.equal(V.threadSpeaks({ theme: 'classic' }, voice), false, 'other themes keep texts silent');
    assert.equal(V.threadSpeaks({}, voice), false);
});

test('isTerminalSystemLine: a leading > prompt only', () => {
    assert.equal(V.isTerminalSystemLine('> DEVICE ACTIVE'), true);
    assert.equal(V.isTerminalSystemLine('   >handshake'), true);
    assert.equal(V.isTerminalSystemLine('Hello > there'), false);
    assert.equal(V.isTerminalSystemLine(''), false);
    assert.equal(V.isTerminalSystemLine(null), false);
});

test('phoneLineVoice with {terminal}: speaks its lines, skips > lines; the default speaks both', () => {
    const contact = { id: 'ghost', displayName: 'Ghost', voice: { name: 'Iapetus' } };
    const npcs = new Map([['ghost', contact]]);
    const say = { type: 'npc', text: 'You came back.' };
    const sys = { type: 'npc', text: '> DEVICE ACTIVE' };
    assert.deepEqual(V.phoneLineVoice(say, contact, npcs, { terminal: true }), { speakerId: 'ghost', text: 'You came back.' });
    assert.equal(V.phoneLineVoice(sys, contact, npcs, { terminal: true }), null);
    assert.ok(V.phoneLineVoice(sys, contact, npcs), 'a non-terminal thread does not apply the rule');
    assert.equal(V.phoneLineVoice({ type: 'player', text: 'Hi' }, contact, npcs, { terminal: true }), null);
    assert.equal(V.phoneLineVoice(say, { id: 'ghost', displayName: 'Ghost' }, npcs, { terminal: true }), null, 'no voice: silent');
});

// ---- onStart
class FakeTTS {
    constructor(duration = 1500, playing = true) { this.duration = duration; this.playing = playing; this.fx = []; this.played = []; this.stopped = 0; }
    setVoiceFX(id, fx) { this.fx.push([id, fx]); }
    onEnded() {}
    async play(id, text) { this.played.push([id, text]); return this.duration; }
    isPlaying() { return this.playing; }
    stop() { this.stopped++; }
}

test('speak: onStart gets the clip duration once it is audible, after the fx is set', async () => {
    const c = clock();
    try {
        const tts = new FakeTTS(1500);
        const v = new V.PhoneCallVoice(tts, { graceMs: 0 });
        const starts = [];
        const p = v.speak('ghost', 'Hello.', 'voice-distortion', { onStart: (ms) => starts.push(ms) });
        await c.advance(0);
        assert.deepEqual(starts, [1500]);
        assert.deepEqual(tts.fx, [['ghost', 'voice-distortion']]);
        assert.deepEqual(tts.played, [['ghost', 'Hello.']]);
        await c.advance(1600);
        assert.equal(await p, 'played');
    } finally { c.restore(); }
});

test('speak: no onStart when silent or skipped; a throwing hook never breaks the clip', async () => {
    const c = clock();
    try {
        let hits = 0;
        const silent = new V.PhoneCallVoice(new FakeTTS(0), { graceMs: 0 });
        assert.equal(await silent.speak('g', 'x', null, { onStart: () => hits++ }), 'silent');
        const notPlaying = new V.PhoneCallVoice(new FakeTTS(900, false), { graceMs: 0 });
        assert.equal(await notPlaying.speak('g', 'x', null, { onStart: () => hits++ }), 'played');
        assert.equal(hits, 0);
        const v = new V.PhoneCallVoice(new FakeTTS(500), { graceMs: 0 });
        const p = v.speak('g', 'x', null, { onStart: () => { throw new Error('boom'); } });
        await c.advance(600);
        assert.equal(await p, 'played');
    } finally { c.restore(); }
});

// ---- paceTypeout
test('paceTypeout: a clip longer than the line is capped at 120 ms/char, a short one floors at 10', async () => {
    for (const [clipMs, perChar] of [[60000, 120], [10, 10], [1000, Math.floor(1000 * 0.92 / 20)]]) {
        const c = clock(); const ui = uiRig();
        try {
            const text = 'x'.repeat(20);
            const done = ui._typewriterMessage(text, false);
            await c.advance(0);
            ui.paceTypeout(clipMs);
            const el = () => document.querySelector('.message-text').textContent.length;
            const before = el();
            await c.advance(perChar * 10);
            assert.ok(el() - before >= 8 && el() - before <= 12, `clip ${clipMs}: ${el() - before} chars in 10 ticks (per char ${perChar})`);
            await c.advance(perChar * 40);
            assert.equal(el(), 20);
            await c.advance(2000);
            await done;
        } finally { c.restore(); }
    }
});

test('paceTypeout: types the line to end near the clip, and ignores a bad value or no line', async () => {
    const c = clock(); const ui = uiRig();
    try {
        ui.paceTypeout(1000);   // nothing typing: nothing happens
        ui.paceTypeout(NaN);
        const text = 'y'.repeat(50);
        const done = ui._typewriterMessage(text, false);
        await c.advance(0);
        ui.paceTypeout(1000);
        const el = () => document.querySelector('.message-text').textContent.length;
        await c.advance(500);
        assert.ok(el() > 15 && el() < 40, `half way: ${el()}`);
        await c.advance(560);
        assert.equal(el(), 50);
        await c.advance(2000);
        await done;
        ui.paceTypeout(1000);   // finished: no error
    } finally { c.restore(); }
});

// ---- minigame wiring
function mgRig(params, contact) {
    const ui = uiRig();
    ui.isCallMode = false;
    const mg = Object.create(PhoneChatMinigame.prototype);
    mg.ui = ui; mg.params = params;
    mg.npcManager = { getNPC: () => contact, npcs: new Map() };
    mg.currentNPCId = contact?.id;
    return { mg, ui };
}
const GHOST = { id: 'ghost', voice: { name: 'Iapetus', fx: 'voice-distortion' } };

test('_terminalSpeaks: terminal + voice config; on under reduced motion; off for other themes and no voice', () => {
    assert.equal(mgRig({ theme: 'terminal' }, GHOST).mg._terminalSpeaks(), true);
    assert.equal(mgRig({ theme: 'terminal' }, { id: 'x' }).mg._terminalSpeaks(), false);
    const r = mgRig({ theme: 'terminal' }, GHOST);
    r.ui.isTerminalTheme = false;
    assert.equal(r.mg._terminalSpeaks(), false);
    const reduced = mgRig({ theme: 'terminal' }, GHOST);
    window.matchMedia = () => ({ matches: true });
    globalThis.window = window;
    try { assert.equal(reduced.mg._terminalSpeaks(), true, 'reduced motion still speaks'); } finally { delete window.matchMedia; }
});

test('_showStoryLine: a spoken terminal line starts its clip with the typeout and paces it; a plain terminal does not', async () => {
    for (const [contact, expectSpeak] of [[GHOST, true], [{ id: 'x' }, false]]) {
        const c = clock();
        try {
            const { mg, ui } = mgRig({ theme: 'terminal' }, contact);
            mg.isConversationActive = true; mg._typeoutRun = 1;
            mg.history = { addMessage() {} };
            mg._pace = async () => {};
            ui.showTypingIndicator = () => {}; ui.hideTypingIndicator = () => {};
            const events = [];
            let release;
            mg._speakCallLine = async (line, raw, opts) => {
                events.push(['speak', opts.together, document.querySelector('.message-text')?.textContent.length || 0]);
                await new Promise((r) => { release = r; });
                events.push(['clipEnd']);
            };
            const p = mg._showStoryLine('Hello there friend', 0);
            await c.advance(5);
            assert.equal(events.length, expectSpeak ? 1 : 0);
            if (expectSpeak) {
                assert.deepEqual(events[0].slice(0, 2), ['speak', true]);
                assert.ok(events[0][2] < 18, 'the clip started while the line was still typing');
                await c.advance(3000);          // typeout done, clip still playing: the line waits
                let settled = false; p.then(() => { settled = true; });
                await c.advance(0);
                assert.equal(settled, false);
                release();
                await c.advance(0);
                assert.equal(await p, true);
            } else {
                await c.advance(3000);
                assert.equal(await p, true);
            }
        } finally { c.restore(); }
    }
});

test('_showStoryLine: a close once the line is all on screen leaves its flushed row read; a close mid-typeout leaves it unread', async () => {
    for (const [wait, expectRead] of [[800, true], [100, false]]) {
        const c = clock();
        try {
            const { mg, ui } = mgRig({ theme: 'terminal' }, GHOST);
            const store = [{ type: 'npc', text: 'Hello there friend', read: false }];   // what the close's flush stored
            mg.npcManager = { getConversationHistory: () => store };
            mg.currentNPCId = 'ghost';
            mg.isConversationActive = true; mg._typeoutRun = 1;
            mg.history = { addMessage() {} };
            mg._pace = async () => {};
            ui.showTypingIndicator = () => {}; ui.hideTypingIndicator = () => {};
            mg._speakCallLine = async () => { await new Promise(() => {}); };
            const p = mg._showStoryLine('Hello there friend', 0);
            await c.advance(wait);
            mg.isConversationActive = false; ui._typewriterCancel();       // the close
            assert.equal(await p, false);
            assert.equal(store[0].read, expectRead);
        } finally { c.restore(); }
    }
});

test('_showStoryLine: a voiced call in the terminal look keeps its clip after the typeout, not beside it', async () => {
    const c = clock();
    try {
        const { mg, ui } = mgRig({ theme: 'terminal', voiced: true }, GHOST);
        mg.isConversationActive = true; mg._typeoutRun = 1;
        mg.history = { addMessage() {} };
        mg._pace = async () => {};
        ui.showTypingIndicator = () => {}; ui.hideTypingIndicator = () => {};
        const events = [];
        mg._speakCallLine = async (line, raw, opts) => {
            events.push([!!opts.together, document.querySelector('.message-text')?.textContent.length || 0]);
        };
        const p = mg._showStoryLine('Hello there friend', 0);
        await c.advance(3000);
        assert.equal(await p, true);
        assert.equal(events.length, 1);
        assert.equal(events[0][0], false, 'not the together path');
        assert.equal(events[0][1], 18, 'the clip started only once the whole line had typed');
    } finally { c.restore(); }
});

test('skip (Space) stops a playing terminal clip; closing the thread stops it too', () => {
    const { mg } = mgRig({ theme: 'terminal' }, GHOST);
    let skips = 0, stops = 0;
    mg._callVoice = { active: true, skip() { skips++; }, stop() { stops++; } };
    mg._threadIsTop = () => true;
    mg._onSkipPress = () => false;
    const e = { defaultPrevented: false, repeat: false, key: ' ', target: document.body, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
    mg._onSkipKey(e);
    assert.equal(skips, 1);
    assert.equal(e.defaultPrevented, true);
    mg._resetSkip = () => {}; mg._flushPendingMessages = () => {};
    try { mg.closeConversation(); } catch (_) { /* bare rig */ }
    assert.equal(stops, 1);
});

// ---- first open: the preloaded opening lines
const OPENING = [
    { type: 'npc', text: '> DEVICE ACTIVE', preloaded: true, read: false },
    { type: 'npc', text: 'You found the channel.', preloaded: true, read: false },
    { type: 'npc', text: 'Most people do not look.', preloaded: true, read: false },
];

// The real _drawOpenedHistory (what openConversation runs after loading the history) with the real
// ui.addMessages and the real PhoneChatHistory.markAllRead; only the surrounding story load is absent.
function openRig(store, { contact = GHOST, params = { theme: 'terminal' }, explicitStartKnot = null, wasPreloadedFirstOpen = false } = {}) {
    globalThis.__spoken = [];
    globalThis.__hold = false; globalThis.__release = null;
    const { mg, ui } = mgRig(params, contact);
    const npcManager = { getConversationHistory: () => store, getNPC: () => contact, npcs: new Map(), addMessage: (id, m) => { store.push(m); return m; } };
    mg.npcManager = npcManager;
    mg.history = new PhoneChatHistory(contact.id, npcManager);
    mg.conversation = {}; mg._typeoutRun = 1; mg.isConversationActive = true;
    const open = () => {
        const conversation = mg.conversation = {};
        const history = mg.history.loadHistory();
        const conversationHistory = history.filter(m => !m.isBark && !m.timed && m.type !== 'call');
        mg._drawOpenedHistory(history, { conversationHistory, wasPreloadedFirstOpen, explicitStartKnot, callScreenOnly: false, conversation });
    };
    const rows = () => [...ui.elements.messagesContainer.querySelectorAll('.message-text')].map(n => n.textContent);
    return { mg, ui, open, rows, store, spoken: () => globalThis.__spoken.map(s => s.text) };
}
const fresh = () => OPENING.map(m => ({ ...m }));

test('first open: each unread preloaded line is voiced in order with the contact fx, the > line is silent', async () => {
    const c = clock();
    const r = openRig(fresh());
    r.open();                                  // the snapshot is taken before markAllRead runs inside it
    await c.advance(20000);
    c.restore();
    assert.deepEqual(r.spoken(), ['You found the channel.', 'Most people do not look.']);
    assert.ok(globalThis.__spoken.every(s => s.speakerId === 'ghost' && s.fx === 'voice-distortion'));
    assert.equal(r.rows().length, 3, 'all three lines still type out');
    assert.ok(r.store.every(m => m.read), 'every row is read once it has typed');
});

test('first open: the clip paces the typeout and the next line waits for it', async () => {
    const c = clock();
    const r = openRig(fresh());
    const order = [];
    r.mg._speakCallLine = async (m) => { order.push('start:' + m.text); await new Promise(x => setImmediate(x)); order.push('end:' + m.text); };
    r.open();
    await c.advance(20000);
    c.restore();
    assert.deepEqual(order, ['> DEVICE ACTIVE', 'You found the channel.', 'Most people do not look.']
        .flatMap(t => ['start:' + t, 'end:' + t]), 'one line at a time, in order');
});

test('reopen: the same thread opened again is redrawn whole and silent', async () => {
    const c = clock();
    const r = openRig(fresh());
    r.open();
    await c.advance(20000);
    const spokenFirst = r.spoken().length;
    document.body.innerHTML = '<div id="messages-container"></div>';
    r.ui.elements.messagesContainer = document.getElementById('messages-container');
    r.open();
    await c.advance(20000);
    c.restore();
    assert.equal(spokenFirst, 2);
    assert.equal(r.spoken().length, 2, 'no new clip on the reopen');
    assert.equal(r.rows().length, 3, 'rows drawn');
});

test('first open: only the lines new to the player speak (a mix of read and unread)', async () => {
    const c = clock();
    const h = fresh(); h[1].read = true;
    const r = openRig(h);
    r.open();
    await c.advance(20000);
    c.restore();
    assert.deepEqual(r.spoken(), ['Most people do not look.']);
});

test('first open: a contact with no voice stays silent', async () => {
    const c = clock();
    const r = openRig(fresh(), { contact: { id: 'x' } });
    r.open();
    await c.advance(20000);
    c.restore();
    assert.deepEqual(r.spoken(), []);
});

test('first open: a stale thread stays silent', async () => {
    const { mg } = mgRig({ theme: 'terminal' }, GHOST);
    globalThis.__spoken = [];
    mg.conversation = {};
    const m = { type: 'npc', text: 'Hello.' };
    await mg._speakFirstOpenLine(m, new Set([m]), {});          // another conversation now
    mg.conversation = null;
    await mg._speakFirstOpenLine(m, new Set([m]), null);        // closed
    assert.deepEqual(globalThis.__spoken, []);
});

test('first open: an explicit start knot that is not the preloaded opening does not also type the opening', async () => {
    const c = clock();
    const r = openRig(fresh(), { explicitStartKnot: 'other_knot' });
    r.open();
    assert.equal(r.rows().length, 3, 'drawn at once, not typed');
    await c.advance(20000);
    c.restore();
    assert.deepEqual(r.spoken(), [], 'no opening voiced beside the knot the story will play');
    assert.ok(r.store.every(m => m.read));
});

test('first open: the wider rule needs the preloaded rows to be unread and all preloaded', async () => {
    const c = clock();
    const h = fresh(); h.push({ type: 'player', text: 'Who is this?', read: true });   // the player has answered
    const r = openRig(h);
    r.open();
    await c.advance(20000);
    c.restore();
    assert.deepEqual(r.spoken(), []);
});

test('close mid-opening: the untyped rows stay unread and speak the next time', async () => {
    const c = clock();
    const r = openRig(fresh());
    globalThis.__hold = true;                  // the first clip keeps playing
    r.open();
    await c.advance(10);
    assert.equal(r.store[0].read, false, 'the > line is still typing');
    await c.advance(3000);                     // the silent > line and line 2 typed; line 2's clip holds the opening
    assert.equal(r.store[0].read, true);
    assert.equal(r.store[1].read, true);
    assert.equal(r.store[2].read, false);
    r.mg.conversation = null; r.mg.history = null;      // closeConversation
    globalThis.__release();
    await c.advance(20000);
    assert.equal(r.store[2].read, false, 'the untyped line stays unread');
    assert.equal(r.rows().length, 2, 'nothing more typed into the closed thread');
    // reopened: the unread lines are typed and voiced
    globalThis.__hold = false; globalThis.__spoken = [];
    r.mg.history = new PhoneChatHistory('ghost', r.mg.npcManager);
    document.body.innerHTML = '<div id="messages-container"></div>';
    r.ui.elements.messagesContainer = document.getElementById('messages-container');
    r.open();
    await c.advance(20000);
    c.restore();
    assert.deepEqual(r.spoken(), ['Most people do not look.']);
});

test('close after a line has typed but while its clip plays (cursor blink): the row is read and does not speak again', async () => {
    const c = clock();
    const r = openRig(fresh());
    globalThis.__hold = true;                  // the clip keeps playing past the typeout
    r.open();
    await c.advance(10);
    await c.advance(3000);                     // line 2 typed: its clip holds the opening
    assert.equal(r.store[1].read, true);
    assert.ok(r.spoken().includes('You found the channel.'));
    // close lands while line 3 is typing and the whole text is on screen (blink phase), as the live close does
    for (let t = 0; t < 40 && !r.ui._typewriterCancel; t++) await c.advance(100);
    globalThis.__release();                    // line 2's clip ends; line 3 starts typing
    for (let t = 0; t < 400; t++) {
        await c.advance(20);
        const last = r.ui.elements.messagesContainer.querySelectorAll('.message-text');
        if (last.length === 3 && last[2].textContent === OPENING[2].text) break;
    }
    assert.equal(r.rows()[2], OPENING[2].text, 'line 3 is fully on screen');
    assert.equal(r.store[2].read, false, 'still in its blink, not marked yet');
    r.mg.conversation = null; r.mg.history = null; r.ui._typewriterCancel();       // closeConversation + ui.cleanup
    globalThis.__release?.();
    await c.advance(20000);
    assert.equal(r.store[2].read, true, 'typed out in full, so heard: read');
    globalThis.__hold = false; globalThis.__spoken = [];
    r.mg.history = new PhoneChatHistory('ghost', r.mg.npcManager);
    document.body.innerHTML = '<div id="messages-container"></div>';
    r.ui.elements.messagesContainer = document.getElementById('messages-container');
    r.open();
    await c.advance(20000);
    c.restore();
    assert.deepEqual(r.spoken(), [], 'a reopen speaks nothing it already typed');
});

test('choice mid-opening: the opening finishes at once, its clip stops, then the choice is taken (no line lost)', async () => {
    const c = clock();
    const r = openRig(fresh());
    globalThis.__hold = true;
    r.open();
    await c.advance(3000);                      // line 1 typed and its clip playing
    r.ui.elements.choicesContainer = document.createElement('div');
    r.ui.elements.choicesContainer.innerHTML = '<button class="choice-button" data-text="Who is this?">1. Who is this?</button>';
    document.body.appendChild(r.ui.elements.choicesContainer);
    r.ui.clearChoices = () => {};
    r.mg.playMessageSent = () => {}; r.mg._resetSkip = () => {}; r.mg._pace = async () => {};
    r.mg._saveStoryStateFor = () => {};
    let atChoice = null;
    r.mg.conversation.makeChoice = () => { atChoice = { rows: r.rows(), unread: r.store.filter(m => m.type === 'npc' && !m.read).length }; throw new Error('stop here'); };
    const taken = r.mg.handleChoice(0).catch(e => e.message);
    await c.advance(20);
    assert.equal(await taken, 'stop here');
    c.restore();
    assert.deepEqual(atChoice.rows.slice(0, 3), ['> DEVICE ACTIVE', 'You found the channel.', 'Most people do not look.'],
        'all three opening lines were on screen before the choice was taken, none lost');
    assert.equal(atChoice.unread, 0);
    assert.deepEqual(r.spoken(), ['You found the channel.'], 'the second line was not voiced over the choice');
    assert.equal(r.rows().at(-1), 'Who is this?', 'the player line follows the opening');
});

test('reply line waits for a running opening: one typewriter at a time, nothing interleaved', async () => {
    const c = clock();
    const r = openRig(fresh());
    r.mg.history = Object.assign(r.mg.history, { addMessage() {} });
    r.mg._pace = async () => {};
    r.ui.showTypingIndicator = () => {}; r.ui.hideTypingIndicator = () => {};
    r.open();
    await c.advance(10);
    const reply = r.mg._showStoryLine('Someone who reached a conclusion.', 0);
    const seen = [];
    const poll = () => { const t = r.rows(); seen.push(t.length); };
    for (let i = 0; i < 40; i++) { await c.advance(250); poll(); }
    assert.equal(await reply, true);
    c.restore();
    const rows = r.rows();
    assert.deepEqual(rows, ['> DEVICE ACTIVE', 'You found the channel.', 'Most people do not look.', 'Someone who reached a conclusion.']);
    // the reply row appeared only after the third opening row was complete
    assert.ok(seen.indexOf(4) > seen.indexOf(3));
});

// ---- a held /tts fetch (review R2 major 1) and Back mid-opening (R2 minor 2)
// A fake TTSManager whose play() waits on a promise the test resolves later: the request in flight.
function heldTts() {
    const t = { playing: false, stops: 0, plays: 0, started: 0, onStarts: [], release: null };
    const gate = new Promise(r => { t.release = r; });
    t.setVoiceFX = () => {}; t.onEnded = () => {}; t.destroy = () => {};
    t.isPlaying = () => t.playing;
    t.stop = () => { t.stops++; t.playing = false; };
    t.play = async () => { t.plays++; const d = await gate; t.playing = true; t.started++; return d; };
    return t;
}

test('PhoneCallVoice: a skip ends speak() while the clip is still being fetched, and the late clip is stopped', async () => {
    const tts = heldTts();
    const v = new V.PhoneCallVoice(tts);
    let onStart = 0;
    const p = v.speak('ghost', 'Hello.', null, { onStart: () => onStart++ });
    await new Promise(r => setImmediate(r));
    assert.equal(tts.plays, 1, 'the fetch is in flight');
    v.skip();
    assert.equal(await Promise.race([p, new Promise(r => setImmediate(() => r('still waiting')))]), 'skipped', 'speak() ended at once');
    tts.release(1000);                          // the held response arrives afterwards
    await new Promise(r => setImmediate(r));
    assert.equal(onStart, 0, 'the typeout was never paced to the late clip');
    assert.equal(tts.playing, false, 'the late clip is not left playing');
});

test('PhoneCallVoice: stop() also ends a speak() whose fetch is held', async () => {
    const tts = heldTts();
    const v = new V.PhoneCallVoice(tts);
    const p = v.speak('ghost', 'Hello.');
    await new Promise(r => setImmediate(r));
    v.stop();
    assert.equal(await Promise.race([p, new Promise(r => setImmediate(() => r('still waiting')))]), 'skipped');
    tts.release(500);
});

test('PhoneCallVoice: speak passes a cancelled() check that a skip flips, so a late clip is never audible (R3 minor)', async () => {
    let release, opts = null;
    const gate = new Promise(r => { release = r; });
    const tts = {
        playing: false, started: 0, stops: 0,
        setVoiceFX() {}, onEnded() {}, destroy() {}, isPlaying() { return this.playing; },
        stop() { this.stops++; this.playing = false; },
        // as TTSManager.play: once the clip has loaded, ask cancelled() before it can sound
        async play(id, text, o) { opts = o; const d = await gate; if (o?.cancelled?.()) { this.stop(); return null; } this.playing = true; this.started++; return d; },
    };
    const v = new V.PhoneCallVoice(tts);
    const p = v.speak('ghost', 'Hello.');
    await new Promise(r => setImmediate(r));
    assert.equal(typeof opts?.cancelled, 'function', 'the option is passed');
    assert.equal(opts.cancelled(), false, 'not cancelled while the call line is current');
    v.skip();
    assert.equal(opts.cancelled(), true, 'skip flips it');
    assert.equal(await p, 'skipped');
    release(500);
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));
    assert.equal(tts.started, 0, 'the late clip never started');
    assert.equal(tts.playing, false);
    // a delivery note rides along with it
    const v2 = new V.PhoneCallVoice({ ...tts, play: async (i, t, o) => { opts = o; return null; }, setVoiceFX() {}, onEnded() {}, isPlaying: () => false, stop() {} });
    await v2.speak('ghost', 'Hi.', null, { delivery: 'low' });
    assert.equal(opts.delivery, 'low');
    assert.equal(typeof opts.cancelled, 'function');
});

function choiceRig(r) {
    r.ui.elements.choicesContainer = document.createElement('div');
    r.ui.elements.choicesContainer.innerHTML = '<button class="choice-button" data-text="Who is this?">1. Who is this?</button><button class="choice-button" data-text="Go away.">2. Go away.</button>';
    document.body.appendChild(r.ui.elements.choicesContainer);
    r.ui.clearChoices = () => {};
    r.mg.playMessageSent = () => {}; r.mg._resetSkip = () => {}; r.mg._pace = async () => {};
    r.mg._saveStoryStateFor = () => {};
    const taken = [];
    r.mg.conversation.makeChoice = (i) => { taken.push(i); throw new Error('stop here'); };
    return taken;
}

test('choice while an opening clip is still being fetched: taken at once; two rapid clicks take one; the late clip plays nothing', async () => {
    const c = clock();
    const r = openRig(fresh());
    const tts = heldTts();
    r.mg._callVoice = new V.PhoneCallVoice(tts);   // the real voice over a fetch that never answers
    r.open();
    await c.advance(3000);                         // the > line typed; line 2 is typing and its clip is being fetched
    assert.equal(tts.plays, 1, 'line 2 clip requested, not yet answered');
    const taken = choiceRig(r);
    const first = r.mg._chooseOnce(0).catch(e => e.message);
    const second = r.mg._chooseOnce(1).catch(e => e.message);   // a second click straight after
    await c.advance(20);                           // far less than the 25 s fetch timeout
    assert.equal(await first, 'stop here', 'the choice proceeded without the fetch');
    assert.equal(await second, undefined, 'the second click was ignored');
    assert.deepEqual(taken, [0], 'exactly one choice taken');
    assert.deepEqual(r.rows().slice(0, 3), ['> DEVICE ACTIVE', 'You found the channel.', 'Most people do not look.'], 'the opening finished on screen');
    tts.release(1000);                             // the held response arrives afterwards
    await c.advance(20);
    c.restore();
    assert.equal(tts.playing, false, 'the late clip is not audible');
    assert.equal(tts.plays, 1, 'no later line was requested either');
});

test('second click while the ending question is up nudges it once; without a question it is still dropped (R3 minor)', async () => {
    const r = openRig(fresh());
    let nudges = 0, asking = false, handled = 0, release;
    window.endingCheck = { isAsking: () => asking, nudge: () => { nudges++; } };
    r.mg.handleChoice = async () => { handled++; r.mg._endingAsking = asking; await new Promise((res) => { release = res; }); };
    // no ending check: the second click is silently dropped, one choice
    const a = r.mg._chooseOnce(0);
    await r.mg._chooseOnce(1);
    assert.equal(handled, 1);
    assert.equal(nudges, 0, 'no question up: no nudge');
    release(); await a;
    // an ending question up: the second click nudges it
    asking = true;
    const b = r.mg._chooseOnce(0);
    await r.mg._chooseOnce(1);
    assert.equal(handled, 2, 'still one choice taken');
    assert.equal(nudges, 1, 'nudged once');
    release(); await b;
    asking = false; r.mg._endingAsking = false;
    delete window.endingCheck;
});

test('a choice after the first has been handled is taken again (the re-entry guard releases)', async () => {
    const c = clock();
    const r = openRig(fresh());
    r.open();
    const taken = choiceRig(r);
    await c.advance(20000);
    await r.mg._chooseOnce(0).catch(() => {});
    await r.mg._chooseOnce(1).catch(() => {});
    c.restore();
    assert.deepEqual(taken, [0, 1]);
});

test('Back mid-opening: the typewriter and the wait end, the cut-off line is not marked heard, the next contact does not wait', async () => {
    const c = clock();
    const r = openRig(fresh());
    r.mg._callVoice = new V.PhoneCallVoice(heldTts());
    r.open();
    await c.advance(10);                           // > DEVICE ACTIVE is mid-typeout
    assert.equal(r.store[0].read, false);
    let done = false;
    r.ui.openingDone().then(() => { done = true; });
    assert.equal(done, false, 'the opening is running');
    r.mg._flushPendingMessages = () => {};
    r.mg._emitConversationClosed = () => {}; r.mg._endSocialRun = () => {};
    try { r.mg.closeConversation(); } catch (_) { /* bare rig past the cleanup */ }
    const waited = r.ui.openingDone();             // the next contact's wait
    assert.equal(await Promise.race([waited.then(() => 'free'), new Promise(x => setImmediate(() => x('blocked')))]), 'free', 'not scoped to the old thread');
    await c.advance(20000);
    c.restore();
    assert.equal(done, true);
    assert.equal(r.store.filter(m => m.read).length, 0, 'a line cut off by Back is not marked heard');
    assert.equal(r.rows().length, 1, 'nothing more typed after Back');
});

// ---- widescreen
test('width: only the terminal theme gets the widescreen shell', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/phone-chat-minigame.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const m = css.match(/([^{}]*\.phone-messages-container\.phone-terminal-theme)\s*\{([^}]*)\}/);
    assert.ok(m, 'a rule for the terminal theme container');
    assert.match(m[2], /max-width:\s*min\(880px,\s*100%\)/);
    assert.match(m[2], /max-height:\s*550px/);
    // the base handset rule is untouched by the wide numbers
    const base = css.match(/(?:^|\})\s*\.phone-messages-container\s*\{([^}]*)\}/);
    assert.ok(base && !/880px/.test(base[1]));
    assert.equal((css.match(/880px/g) || []).length, 1, 'no other selector widens');
    // JS applies the class only for the terminal theme
    const ui = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8');
    assert.match(ui, /phone-terminal-theme/);
    assert.match(ui, /isTerminalTheme\s*=\s*.*terminal/);
});
