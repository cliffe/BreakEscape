// CA shared engine pass S4 part E: the pretext finish card waits for the last spoken
// line. finish() used to draw the card at once, so it covered a clip that was still
// playing, and a repeat showConversationOverMessage plus the 2 s disableClose timer closed
// the chat under it. The card now waits on the chat's own voice (a person chat's
// `ttsManager`, a phone call's `_callVoice.tts`, the phone UI's `ui.ttsManager`), never
// `window.ttsManager`, bounded by a ceiling. Real attachPretext and the real
// PersonChatMinigame.showConversationOverMessage run against jsdom.
// Run with: node --test test/js/pretext-finish-waits-voice.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const realLog = console.log;
for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(),
    construct: () => anything()
});
const FakeAudioContext = function () { return anything(); };
globalThis.AudioContext = window.AudioContext = FakeAudioContext;
globalThis.Audio = window.Audio = FakeAudioContext;
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const judge = await imp('systems/pretext-judge.js');
const { installSocialInfluence } = await imp('systems/social-influence.js');
const P = await imp('minigames/person-chat/person-chat-pretext.js');
const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');
const { PhoneCallVoice } = await imp('minigames/phone-chat/phone-call-voice.js');
const { PhoneChatMinigame } = await imp('minigames/phone-chat/phone-chat-minigame.js');

const CALL = 'service_desk_call';
const CARD = { intern: { value: 'lord_full', label: 'Sofia Lord' }, team: { value: 'finance', label: 'Finance' } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 1500) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timed out'); await sleep(5); } };

function scenario() {
    const tell = (s) => ({ pass: `${s} ok`, fail: `${s} no`, failCategory: `${s} mismatch`, unknown: `${s} ?` });
    return {
        globalVariables: {
            dev_influence: -10, dev_latched: '', dev_wary: false, dev_refusing: false, dev_reported: false,
            dev_lockout_until: 0, dev_lockout_channel: '',
            pretext_service_desk_call_state: null, pretext_service_desk_call_outcome: '', pretext_service_desk_call_lowest: 0,
            pretext_call_done: false, pretext_call_reported: false
        },
        social: {
            characters: { dev: { displayName: 'Dev', channels: { phone: 'dev_service_desk' }, influence: { global: 'dev_influence', min: -100, max: 100, start: -10 }, syncedVars: ['dev_influence'], thresholds: [] } },
            pretextNpcs: [{
                character: 'dev', callId: CALL,
                susceptibility: {}, unverifiableCost: -10, tuning: { maxRefusals: 2, matchCreditCapPerLine: 10, tellDetail: 'full' },
                knows: { intern: { value: 'lord_full', accept: ['lord_full'], grade: 'identity' } },
                lines: {}, asks: {},
                outcomes: { got_it: {}, reported: { line: 'I will check with my manager.' }, walked_away: { line: 'Right, goodbye then.' } },
                tells: { intern: tell('Intern'), techniques: {}, repair: 'x', ask: { accepted: 'a', pending: 'p', refused: 'r' }, bands: { calm: 'c', wary: 'w', refusing: 'r' } },
                defenderNotes: {}
            }]
        }
    };
}

// One attached pretext chat. `shape` picks where the chat's voice lives.
async function chat({ shape = 'person', speakOutcomeLine = null } = {}) {
    const s = scenario();
    const dispatcher = { on() {}, off() {}, emit() {} };
    const clock = { elapsedMs: () => 1000 };
    window.gameScenario = s;
    window.gameState = { globalVariables: { ...s.globalVariables } };
    window.eventDispatcher = dispatcher;
    window.gameClock = clock;
    window.socialInfluence = installSocialInfluence({ scenario: s, dispatcher, hooks: { now: () => 1000 } });
    const voice = { playing: false, isPlaying() { return this.playing; } };
    document.body.innerHTML = '<div id="c"></div>';
    const rec = { completes: [], shown: [] };
    const engine = { story: { variablesState: { _defaultGlobalVariables: new Map(), $() {} }, BindExternalFunction() {}, bindExternalFunction() {} }, bindExternalFunction() {} };
    const mg = {
        params: { pretextCallId: CALL, blanks: { ...CARD }, disableClose: true },
        inkEngine: engine, npcId: 'dev_service_desk', container: document.getElementById('c'),
        gameResult: {}, gameState: { isActive: true },
        ui: { addMessage: (_w, t) => rec.shown.push(t), showDialogue: (t, k) => rec.shown.push(`${k}:${t}`) },
        complete(success) { rec.completes.push(success); },
        showConversationOverMessage: PersonChatMinigame.prototype.showConversationOverMessage,
        speakOutcomeLine
    };
    if (shape === 'person') mg.ttsManager = voice;
    if (shape === 'phone') mg._callVoice = { tts: voice };
    if (shape === 'phone-ui') mg.ui.ttsManager = voice;
    window.MinigameFramework = { currentMinigame: mg };
    const handle = await P.attachPretext(mg, { chat: shape === 'person' ? 'person' : 'phone', judge });
    assert.ok(handle, 'pretext attached');
    return { mg, handle, voice, rec };
}
const card = () => document.querySelector('.pretext-debrief-outcome');

test.beforeEach(() => { P.PRETEXT_VOICE_WAIT.pollMs = 10; P.PRETEXT_VOICE_WAIT.ceilingMs = 400; });

for (const shape of ['person', 'phone', 'phone-ui']) {
    test(`${shape}: no card while the voice plays, card once it ends (main: card at once)`, async () => {
        const { mg, handle, voice } = await chat({ shape });
        voice.playing = true;
        mg.showConversationOverMessage('(Conversation ended - press Space or ESC to close)');
        assert.equal(handle.finished, true);
        assert.equal(mg.gameResult.outcome, 'walked_away', 'gameResult is final at once');
        await sleep(100);
        assert.equal(card(), null, 'card must not cover the clip');
        voice.playing = false;
        await waitFor(() => card());
        assert.ok(card());
    });
}

test('ceiling: a clip that never ends still gets the card', async () => {
    const { mg, voice } = await chat();
    voice.playing = true;
    mg.showConversationOverMessage('x');
    await sleep(200);
    assert.equal(card(), null);
    await waitFor(() => card());
    assert.ok(card());
});

test('phone: waits for the outcome line promise first, then for the voice', async () => {
    let resolve;
    const { mg, voice } = await chat({ shape: 'phone', speakOutcomeLine: () => new Promise((r) => { resolve = r; }) });
    // walked_away has an authored line, so speakOutcomeLine runs
    voice.playing = false;
    mg.showConversationOverMessage('x');
    await sleep(100);
    assert.equal(card(), null, 'still speaking the outcome line, though the player reports idle');
    resolve();
    await waitFor(() => card());
});

test('a stub on window.ttsManager only does not delay the card', async () => {
    const { mg } = await chat({ shape: 'none' });
    window.ttsManager = { isPlaying: () => true };
    try {
        mg.showConversationOverMessage('x');
        await waitFor(() => card(), 150);
        assert.ok(card());
    } finally { delete window.ttsManager; }
});

test('a repeat showConversationOverMessage and the 2 s disableClose close leave the chat open', async () => {
    P.PRETEXT_VOICE_WAIT.ceilingMs = 6000;
    const { mg, voice, rec } = await chat();
    voice.playing = true;
    mg.showConversationOverMessage('first');
    mg.showConversationOverMessage('(Conversation ended - press Space or ESC to close)');
    assert.ok(!rec.shown.some((t) => /press Space or ESC/.test(t)), 'no ESC line on a pretext');
    await sleep(2300);
    assert.deepEqual(rec.completes, [], 'the 2 s auto-close did not run');
    assert.equal(card(), null, 'still waiting');
    voice.playing = false;
    await waitFor(() => card());
    assert.deepEqual(rec.completes, [], 'card up, chat still open');
});

test('complete(true) during the wait does nothing; the card still draws afterwards', async () => {
    const { mg, voice, rec } = await chat();
    voice.playing = true;
    mg.showConversationOverMessage('x');
    mg.complete(true);
    mg.complete(true);
    assert.deepEqual(rec.completes, []);
    voice.playing = false;
    await waitFor(() => card());
    assert.deepEqual(rec.completes, []);
    mg.complete(true);
    assert.deepEqual(rec.completes, [true], 'on the card, a close dismisses it as before');
});

test('the finish guard: a second finish() during the wait does not run originalComplete', async () => {
    const { mg, handle, voice, rec } = await chat();
    voice.playing = true;
    mg.showConversationOverMessage('x');
    handle.finish();
    handle.finish();
    assert.deepEqual(rec.completes, []);
    voice.playing = false;
    await waitFor(() => card());
});

test('Esc or the X (complete(false)) during the wait closes, draws nothing, keeps gameResult', async () => {
    const { mg, voice, rec } = await chat();
    voice.playing = true;
    mg.showConversationOverMessage('x');
    mg.complete(false);
    assert.deepEqual(rec.completes, [true], 'a finished call closes as a normal end, not minigame_failed');
    voice.playing = false;
    await sleep(150);
    assert.equal(card(), null, 'cancelled wait draws nothing');
    assert.equal(mg.gameResult.outcome, 'walked_away');
});

test('ceiling fires before the outcome line resolves: the card is drawn once', async () => {
    P.PRETEXT_VOICE_WAIT.ceilingMs = 100;
    let resolve;
    const { mg } = await chat({ shape: 'phone', speakOutcomeLine: () => new Promise((r) => { resolve = r; }) });
    mg.showConversationOverMessage('x');
    await waitFor(() => card(), 600);
    resolve();
    await sleep(300);
    assert.equal(document.querySelectorAll('.pretext-debrief').length, 1, 'one backdrop, not two');
});

test('superseded during the wait cancels it: no card from the old chat', async () => {
    const { mg, voice } = await chat();
    voice.playing = true;
    mg.showConversationOverMessage('x');
    window.MinigameFramework.currentMinigame = {};
    voice.playing = false;
    await sleep(150);
    assert.equal(card(), null);
});

test('teardown during the wait cancels it', async () => {
    const { mg, handle, voice } = await chat();
    voice.playing = true;
    mg.showConversationOverMessage('x');
    handle.teardown();
    voice.playing = false;
    await sleep(150);
    assert.equal(card(), null);
});

// Plan v5 item E: the phone back button during the last line. A real PhoneCallVoice over a
// fake tts, the real speakOutcomeLine and the real _leavePretextCall.
function fakeTts() {
    const t = { playing: false, stops: 0, ended: null, errored: null };
    t.play = async () => { t.playing = true; return 60000; };
    t.stop = () => { t.stops++; t.playing = false; };
    t.isPlaying = () => t.playing;
    t.onEnded = (cb) => { t.ended = cb; };
    t.onError = (cb) => { t.errored = cb; };
    t.setVoiceFX = () => {};
    return t;
}

test('phone back button during the outcome line: voice stopped, card drawn within one poll, chat open', async () => {
    P.PRETEXT_VOICE_WAIT.ceilingMs = 6000;
    const tts = fakeTts();
    const contact = { id: 'dev_service_desk', voice: { name: 'x' } };
    const mg = {
        params: { voiced: true },
        npcManager: { getNPC: () => contact, npcs: new Map([[contact.id, contact]]) },
        currentNPCId: contact.id,
        ui: { setCallSpeaking() {}, elements: {} },
        _callVoice: new PhoneCallVoice(tts),
        _flushPendingMessages() {}
    };
    mg.speakOutcomeLine = PhoneChatMinigame.prototype.speakOutcomeLine;
    const real = await chat({ shape: 'none', speakOutcomeLine: (txt) => mg.speakOutcomeLine(txt) });
    mg.complete = real.mg.complete; // the wrapped complete
    Object.defineProperty(mg, '_pretext', { get: () => real.handle });
    mg.showConversationOverMessage = real.mg.showConversationOverMessage;
    mg.showConversationOverMessage('x');
    // the real voice is now playing the outcome line
    await waitFor(() => tts.playing);
    await sleep(60);
    assert.equal(card(), null, 'card waits behind the playing line');
    const stopsBefore = tts.stops;
    PhoneChatMinigame.prototype._leavePretextCall.call(mg);
    assert.ok(tts.stops > stopsBefore, 'tts.stop was called');
    await waitFor(() => card(), P.PRETEXT_VOICE_WAIT.pollMs * 3 + 100);
    assert.ok(card(), 'card drawn');
    assert.deepEqual(real.rec.completes, [], 'complete was not called: the chat stays open');
});

test('showConversationOverMessage on a finished pretext never shows the ESC line', () => {
    const shown = [];
    const stub = { _pretext: { finished: true, finish() { throw new Error('no second finish'); } }, ui: { showDialogue: (t) => shown.push(t) }, params: { disableClose: true }, gameState: { isActive: true }, complete() { shown.push('complete'); } };
    PersonChatMinigame.prototype.showConversationOverMessage.call(stub, '(Conversation ended - press Space or ESC to close)');
    assert.deepEqual(shown, []);
});

test('non-pretext chats (m01-m10) still show the ESC line and auto-close with disableClose', async () => {
    const shown = [];
    const stub = { ui: { showDialogue: (t, k) => shown.push(`${k}:${t}`) }, params: { disableClose: false }, gameState: { isActive: true }, complete(v) { shown.push(`complete:${v}`); } };
    PersonChatMinigame.prototype.showConversationOverMessage.call(stub, 'over');
    assert.deepEqual(shown, ['system:over'], 'no auto-close without disableClose');
    const trapped = { ...stub, params: { disableClose: true } };
    shown.length = 0;
    PersonChatMinigame.prototype.showConversationOverMessage.call(trapped, 'over');
    assert.deepEqual(shown, ['system:over']);
    await sleep(2300);
    assert.deepEqual(shown, ['system:over', 'complete:true'], 'the 2 s close still runs for ordinary chats');
});

// A regression that loops the wait forever must fail the file, not hang the runner
setTimeout(() => { realLog('pretext-finish-waits-voice: hung'); process.exit(1); }, 90000).unref();
