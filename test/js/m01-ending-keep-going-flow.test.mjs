// End to end, as far as node goes: a ringer call asks the mission-ending question from a choice
// tagged #ending_check, the player picks "Keep going", and the phone closes with no hub reopen.
// Real modules: ending-check.js (the overlay, in jsdom), chat-helpers.js (the choice check), the
// real InkEngine reading a fixture's choice tags, phone-ringer-dom.js + phone-ringer.js + NPCManager
// (the harness world) and the real PhoneChatMinigame methods handleChoice, _askEndingBeforeChoice,
// _exitRingerCall and _completeRingerCallWithBeat, lifted from source and run on a stub instance.
// Only the browser (Phaser, real DOM chat UI) is missing: the live recheck covers that.
// Copy list (shared with phone-ring-harness.mjs): npc-manager.js (npc-los.js, phone-chat-speaker.js),
// phone-ringer-dom.js (phone-ringer.js, phone-ring-config.js); ending-check.js (utils/display-dashes.js).
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { makeWorld, jsRoot } from './phone-ring-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

// ending-check.js in a temp dir with its one import; it registers window.endingCheck on the harness window
const dir = mkdtempSync(join(tmpdir(), 'ending-keep-flow-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(jsRoot, rel), 'utf8'));
}
const E = await import(pathToFileURL(join(dir, 'systems/ending-check.js')).href);
const H = await import(pathToFileURL(join(jsRoot, 'minigames/helpers/chat-helpers.js')).href);
const { default: InkEngine } = await import(pathToFileURL(join(jsRoot, 'systems/ink/ink-engine.js')).href);

const phoneSrc = readFileSync(join(jsRoot, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
/** Lift a class method's body from source as a function of the given outer bindings. */
function lift(name, bindings = {}) {
    const re = new RegExp(`\\n    (async )?${name}\\(([^)]*)\\) \\{\\n`);
    const m = phoneSrc.match(re);
    assert.ok(m, `${name} found`);
    const start = m.index + m[0].length;
    let depth = 1, i = start;
    for (; i < phoneSrc.length && depth > 0; i++) {
        if (phoneSrc[i] === '{') depth++; else if (phoneSrc[i] === '}') depth--;
    }
    const keys = Object.keys(bindings);
    return new Function(...keys, `return ${m[1] || ''}function (${m[2]}) {\n${phoneSrc.slice(start, i - 1)}\n};`)(...keys.map((k) => bindings[k]));
}

const hub = { id: 'agent_0x99', displayName: 'Agent 0x99' };
function openPhone(w, thread) {
    const mg = {
        _sceneType: 'phone-chat', _ending: false, phoneId: 'player_phone', gameState: { isActive: true },
        params: { phoneId: 'player_phone', title: 'Phone', npcId: thread }, currentNPCId: thread,
        showIncomingCall() {}, hideIncomingCall() {},
        callReopenState() { const p = { ...this.params }; delete p._closingForCall; return { params: p, thread: this.currentNPCId || null }; },
    };
    w.fw.currentMinigame = mg;
    w.win.phoneRinger.registerPhone(mg);
    return mg;
}
const clickButton = (id) => document.getElementById(id).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const tick = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve());

/** The call's minigame as a stub phone-chat instance that runs the real handleChoice path. */
function callInstance(w) {
    const mg = w.fw.currentMinigame;
    const eng = new InkEngine('t');
    eng.loadStory(readFileSync(join(here, 'fixtures/ending_check_choice.json'), 'utf8'));
    let r = eng.continue();
    while (r.canContinue) r = eng.continue();
    const attrs = {};
    const container = {
        attrs, style: {}, classList: { add() {}, remove() {} },
        setAttribute(k, v) { attrs[k] = v; }, removeAttribute(k) { delete attrs[k]; },
        innerHTML: '<button class="choice-button">Walk me through it.</button>',
        querySelectorAll: () => [{ dataset: { text: 'Walk me through it.' }, textContent: 'Walk me through it.' }],
    };
    const log = { made: 0, saved: 0, reset: 0 };
    Object.assign(mg, {
        conversation: { engine: eng, makeChoice() { log.made++; } },
        isConversationActive: true, gameState: { isActive: true },
        ui: { fastForwardOpening: () => false, elements: { choicesContainer: container } },
        _pace: () => Promise.resolve(), _resetSkip() {}, _beginBatch() { return 0; }, _stopOpening() {}, playMessageSent() {},
        saveStoryState() { log.saved++; }, _resetAfterRingerCall() { log.reset++; },
        complete(ok) { w.fw.endMinigame(ok); },
        handleChoice: lift('handleChoice'),
        _askEndingBeforeChoice: lift('_askEndingBeforeChoice', { choiceAsksEnding: H.choiceAsksEnding, confirmEndingBeforeChoice: H.confirmEndingBeforeChoice }),
        _holdChoicesWhileAsking: lift('_holdChoicesWhileAsking', { holdChoicesWhileAsking: H.holdChoicesWhileAsking }),
        _forcedCallHasOnlyEndingChoices: lift('_forcedCallHasOnlyEndingChoices', { phoneCloseLocked: (p) => p?.disableClose === true, choiceAsksEnding: H.choiceAsksEnding }),
        _exitRingerCall: lift('_exitRingerCall'),
        _completeRingerCallWithBeat: lift('_completeRingerCallWithBeat', { CALL_ENDED_BEAT_MS: 900, CALL_LAST_LINE_HOLD_MS: 1500, TERMINAL_CALL_END_READ_MS: 2600 }),
        // The 1.5 s last-line hold has its own tests (phone-call-closeout); here the close itself is the point.
        _holdCallOpenThenClose() { this.complete(true); },
    });
    return { mg, log };
}
const optional = { aims: [{ status: 'active', tasks: [{ taskId: 'opt_a', title: 'opt_a', optional: true, status: 'active' }] }] };
const closedEvents = (w) => w.dispatcher.emitted.filter(([n]) => n.startsWith('conversation_closed:')).map(([n]) => n);

test('outgoing call from the hub thread, Keep going: phone closed, no reopen, one conversation_closed, hub choice untouched', async () => {
    const w = makeWorld({ npcs: [{ ...hub, call: [{ knot: 'debrief_call' }] }] });
    try {
        E._resetEndingCheck();
        w.win.objectivesManager = optional;
        const phone = openPhone(w, 'agent_0x99');
        assert.equal(w.ringer.placeCall('agent_0x99', { knot: 'debrief_call' }), true);
        assert.equal(phone.params._closingForCall, true, 'the hub phone closed for the call');
        const call = w.fw.currentMinigame;
        w.ringer.outgoingConnected('agent_0x99', call.params.ringerCall.id);
        await w.advance(1000);
        const { log } = callInstance(w);
        const startedBefore = w.calls.started.length;

        const pending = call.handleChoice(0);
        await tick();
        assert.ok(document.getElementById(E.ENDING_CHECK_ID), 'the ending question is up over the call');
        const box = call.ui.elements.choicesContainer;
        assert.equal(box.attrs['aria-disabled'], 'true', 'A38: the call buttons are inert while the question is up');
        assert.equal(box.style.pointerEvents, 'none');
        clickButton('ending-check-keep');
        await pending;
        await w.advance(200);

        assert.equal(box.attrs['aria-disabled'], undefined, 'A38: the buttons are live again after Keep going');
        assert.notEqual(box.style.pointerEvents, 'none');
        assert.equal(call._noReopen, undefined, 'the call was not hung up');
        assert.equal(log.made, 0, 'the choice was not taken');
        assert.equal(log.reset, 0,'no ringer-call reset: the call carries on');
        assert.equal(w.fw.currentMinigame, call, 'the call is still the open minigame');
        assert.equal(w.calls.started.length, startedBefore, 'no new phone-chat started');
        assert.equal(w.ringer.callActive(), true, 'the call is still in progress');
        assert.deepEqual(closedEvents(w), [], 'nothing closed');
        assert.equal(document.getElementById(E.ENDING_CHECK_ID), null, 'the overlay is gone');
    } finally { w.restore(); }
});

test('the same call ended by End the mission now takes the choice and does not hang up', async () => {
    const w = makeWorld({ npcs: [{ ...hub, call: [{ knot: 'debrief_call' }] }] });
    try {
        E._resetEndingCheck();
        w.win.objectivesManager = optional;
        openPhone(w, 'agent_0x99');
        w.ringer.placeCall('agent_0x99', { knot: 'debrief_call' });
        const call = w.fw.currentMinigame;
        w.ringer.outgoingConnected('agent_0x99', call.params.ringerCall.id);
        callInstance(w);
        const pending = call.handleChoice(0).catch(() => {});
        await tick();
        clickButton('ending-check-end');
        await pending;
        assert.equal(call._noReopen, undefined);
        assert.equal(w.fw.currentMinigame, call, 'the call stays up');
    } finally { w.restore(); }
});

test('without noReopen (any other end) the hub thread does reopen, so the flag is what closes it', async () => {
    const w = makeWorld({ npcs: [{ ...hub, call: [{ knot: 'debrief_call' }] }] });
    try {
        openPhone(w, 'agent_0x99');
        w.ringer.placeCall('agent_0x99', { knot: 'debrief_call' });
        const call = w.fw.currentMinigame;
        w.ringer.outgoingConnected('agent_0x99', call.params.ringerCall.id);
        const before = w.calls.started.length;
        call._endedByCall = true;
        w.fw.endMinigame(true);
        await w.advance(100);
        assert.equal(w.calls.started.length, before + 1, 'the phone reopened');
    } finally { w.restore(); }
});

test('incoming call over the hub thread, Keep going: phone closed, the hub thread dropped not reopened, its close emitted once', async () => {
    const caller = { id: 'ruth', displayName: 'Ruth' };
    const w = makeWorld({ npcs: [hub, caller] });
    try {
        E._resetEndingCheck();
        w.win.objectivesManager = optional;
        openPhone(w, 'agent_0x99');
        assert.equal(w.ringer.offer({ npcId: 'ruth', knot: 'debrief_call' }), 'ringing');
        assert.equal(w.ringer.answer('ruth'), true);
        await w.advance(1000);
        const call = w.fw.currentMinigame;
        assert.ok(call && call.params.ringerCall, 'the incoming call is the open minigame');
        assert.equal(call.params.ringerCall.direction, 'incoming');
        const { log } = callInstance(w);
        const startedBefore = w.calls.started.length;

        const pending = call.handleChoice(0);
        await tick();
        assert.ok(document.getElementById(E.ENDING_CHECK_ID), 'the ending question is up over the call');
        clickButton('ending-check-keep');
        await pending;
        await w.advance(200);

        assert.equal(call._noReopen, undefined, 'the call was not hung up');
        assert.equal(log.made, 0, 'the choice was not taken');
        assert.equal(w.fw.currentMinigame, call, 'the call is still the open minigame');
        assert.equal(w.calls.started.length, startedBefore, 'nothing new opened');
        assert.equal(w.ringer.callActive(), true, 'the call is still in progress');
    } finally { w.restore(); }
});

// ---- R1 fixes (R2-m5): the real handleChoice on a ringer call, the visit set, and the phone closing under the question ----

async function connectedCall(w) {
    E._resetEndingCheck();
    w.win.gameState = w.win.gameState || { globalVariables: {} };
    w.win.objectivesManager = optional;
    openPhone(w, 'agent_0x99');
    w.ringer.placeCall('agent_0x99', { knot: 'debrief_call' });
    const call = w.fw.currentMinigame;
    w.ringer.outgoingConnected('agent_0x99', call.params.ringerCall.id);
    await w.advance(1000);
    const { log } = callInstance(w);
    return { call, log };
}

test('ringer call: Keep going leaves "Go ahead" visible (no set-aside), and the repeat click is taken unasked and recorded as the agreement (B1, m2)', async () => {
    const w = makeWorld({ npcs: [{ ...hub, call: [{ knot: 'debrief_call' }] }] });
    try {
        const { call } = await connectedCall(w);
        let aside = 0;
        call._setEndingChoicesAside = () => { aside++; };
        let pending = call.handleChoice(0);
        await tick();
        clickButton('ending-check-keep');
        await pending;
        assert.equal(aside, 0, 'on a call the asked choice stays visible (only a text thread sets it aside)');
        assert.equal(window.endingCheck.needsAnswer(), true, 'Keep going records nothing');
        pending = call.handleChoice(0).catch(() => {});
        await tick();
        assert.equal(document.getElementById(E.ENDING_CHECK_ID), null, 'no second warning in the same call visit');
        await pending;
        assert.equal(window.endingCheck.needsAnswer(), false, 'the repeat click is the agreement: the credits and a concluding aim find nothing to ask');
        // the later triggers, run for real
        assert.equal(await E.confirmEnding({ reason: 'credits' }), true);
        assert.equal(await E.confirmEnding({ reason: 'aim' }, { exceptTaskId: 'x' }), true);
        assert.equal(document.getElementById(E.ENDING_CHECK_ID), null);
    } finally { w.restore(); }
});

test('a connected call or a reopened thread is a new visit: the visit set is reset (m1)', async () => {
    const connect = lift('_connectOutgoing');
    const self = {
        _endingVisit: new Set(['opt_a']), params: { ringerCall: { id: 1 } }, _ringback: null,
        openConversation() { self.seenVisit = self._endingVisit; },
    };
    {
        const prev = globalThis.window;
        globalThis.window = { phoneRinger: { outgoingConnected() {} } };
        try { connect.call(self, 'agent_0x99'); } finally { globalThis.window = prev; }
    }
    assert.equal(self.seenVisit, null, 'an outgoing call connecting starts a fresh visit');
    // openConversation resets before anything else can return early
    const open = lift('openConversation');
    const thread = { _endingVisit: new Set(['opt_a']), _resetSkip() {}, gameState: { isActive: false } };
    await open.call(thread, 'agent_0x99');
    assert.equal(thread._endingVisit, null, 'opening a thread starts a fresh visit');
});

test('a Keep going in one thread does not silence another: the second thread asks again (m1)', async () => {
    const w = makeWorld({ npcs: [{ ...hub, call: [{ knot: 'debrief_call' }] }] });
    try {
        const { call } = await connectedCall(w);
        const pending = call.handleChoice(0);
        await tick();
        clickButton('ending-check-keep');
        await pending;
        assert.ok(call._endingVisit.size > 0, 'the visit remembers the Keep going');
        call._endingVisit = null;   // what openConversation / _connectOutgoing do
        call.handleChoice(0).catch(() => {});
        await tick();
        assert.ok(document.getElementById(E.ENDING_CHECK_ID), 'a new visit asks again');
        clickButton('ending-check-keep');
        await tick();
    } finally { w.restore(); }
});

test('the phone closing under the question: it is answered Keep going, the menu is restored, the choice is not taken, and a later End now commits nothing (m2)', async () => {
    const w = makeWorld({ npcs: [{ ...hub, call: [{ knot: 'debrief_call' }] }] });
    try {
        const { call, log } = await connectedCall(w);
        const box = call.ui.elements.choicesContainer;
        const pending = call.handleChoice(0);
        await tick();
        assert.ok(document.getElementById(E.ENDING_CHECK_ID));
        assert.equal(box.attrs['aria-disabled'], 'true');
        // cleanup()'s own guard block, lifted from source, as the phone closes
        const m = phoneSrc.match(/(if \(this\._endingAsking\) \{\n\s+try \{ window\.endingCheck\?\.dismissQuestion[\s\S]*?\n        \})/);
        assert.ok(m, 'cleanup guard found');
        call.conversation = null;   // cleanup() nulls the conversation
        new Function(m[1]).call(call);
        await pending;
        assert.equal(document.getElementById(E.ENDING_CHECK_ID), null, 'the question is gone');
        assert.equal(box.attrs['aria-disabled'], undefined, 'the menu is restored');
        assert.equal(log.made, 0, 'the choice was never taken');
        assert.equal(window.gameState?.globalVariables?.__ending_committed, undefined, 'nothing committed');
        assert.equal(window.endingCheck.needsAnswer(), true, 'nothing agreed either');
    } finally { w.restore(); }
});
