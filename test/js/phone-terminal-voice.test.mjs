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
writeFileSync(join(dir, 'phone-call-voice.mjs'), readFileSync(join(chat, 'phone-call-voice.js'), 'utf8')
    .replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
const V = await import(pathToFileURL(join(dir, 'phone-call-voice.mjs')).href);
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
  skip() {} stop() {}
  async speak(speakerId, text, fx, opts = {}) { (globalThis.__spoken ||= []).push({ speakerId, text, fx }); opts.onStart?.(1000); }
}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const phoneCloseLocked = noop, phoneEscapeAction = noop, FORCED_CALL_END_CLOSE_MS = 0, TERMINAL_CALL_END_READ_MS = 0,
  attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}),
  classifyPhoneLine = (t, raw) => ({ type: 'npc', text: raw }),
  displayPhoneLine = (type, text) => ({ type, text }), phoneStepLines = (t) => String(t || '').split('|').filter(Boolean), choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = (p) => !!p && p.voiced === true,
  threadSpeaks = (...a) => globalThis.__threadSpeaks(...a),
  phoneLineVoice = (...a) => globalThis.__phoneLineVoice(...a), outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(),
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

// What openConversation does around the real ui.addMessages and the real _speakFirstOpenLine
async function openThread(history, contact = GHOST) {
    const c = clock();
    globalThis.__spoken = [];
    const { mg, ui } = mgRig({ theme: 'terminal' }, contact);
    mg.conversation = {}; mg._typeoutRun = 1;
    const conversation = mg.conversation;
    const unread = new Set(history.filter(m => m.type === 'npc' && !m.read));
    const speakLine = mg._terminalSpeaks() ? (m) => mg._speakFirstOpenLine(m, unread, conversation) : null;
    ui.addMessages(history, { typeTerminalOpening: true, speakLine });
    await c.advance(20000);
    c.restore();
    return { mg, ui, spoken: globalThis.__spoken };
}

test('first open: each spoken preloaded line is voiced in order with the contact fx, the > line is silent', async () => {
    const { ui, spoken } = await openThread(OPENING.map(m => ({ ...m })));
    assert.deepEqual(spoken.map(s => s.text), ['You found the channel.', 'Most people do not look.']);
    assert.ok(spoken.every(s => s.speakerId === 'ghost'));
    const typed = [...ui.elements.messagesContainer.querySelectorAll('.message-text')].map(n => n.textContent);
    assert.equal(typed.length, 3, 'all three lines still type out');
});

test('first open: the clip paces the typeout and the next line waits for it', async () => {
    const c = clock();
    globalThis.__spoken = [];
    const { mg, ui } = mgRig({ theme: 'terminal' }, GHOST);
    mg.conversation = {}; mg._typeoutRun = 1;
    const order = [];
    mg._speakCallLine = async (m) => { order.push('start:' + m.text); await new Promise(r => setImmediate(r)); order.push('end:' + m.text); };
    const history = OPENING.map(m => ({ ...m }));
    const unread = new Set(history);
    ui.addMessages(history, { typeTerminalOpening: true, speakLine: (m) => mg._speakFirstOpenLine(m, unread, mg.conversation) });
    await c.advance(20000);
    c.restore();
    assert.deepEqual(order, ['> DEVICE ACTIVE', 'You found the channel.', 'Most people do not look.']
        .flatMap(t => ['start:' + t, 'end:' + t]), 'one line at a time, in order');
});

test('reopen: rows already read are redrawn without a clip', async () => {
    const { spoken } = await openThread(OPENING.map(m => ({ ...m, read: true })));
    assert.deepEqual(spoken, []);
});

test('first open: only the lines new to the player speak (a mix of read and unread)', async () => {
    const h = OPENING.map(m => ({ ...m }));
    h[1].read = true;
    const { spoken } = await openThread(h);
    assert.deepEqual(spoken.map(s => s.text), ['Most people do not look.']);
});

test('first open: a contact with no voice, or a stale thread, stays silent', async () => {
    assert.deepEqual((await openThread(OPENING.map(m => ({ ...m })), { id: 'x' })).spoken, []);
    const { mg } = mgRig({ theme: 'terminal' }, GHOST);
    globalThis.__spoken = [];
    mg.conversation = {};
    const m = { type: 'npc', text: 'Hello.' };
    await mg._speakFirstOpenLine(m, new Set([m]), {});          // another conversation now
    mg.conversation = null;
    await mg._speakFirstOpenLine(m, new Set([m]), null);        // closed
    assert.deepEqual(globalThis.__spoken, []);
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
