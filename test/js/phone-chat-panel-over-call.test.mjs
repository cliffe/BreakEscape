// The phone's _openPanelOverCall: the call is held (suspended, story saved on its choices) and the
// Notepad or Casebook opens with a returnTo that reopens the same call on the player's own close;
// a failed open leaves the call as it was; a forced close of the panel releases the call once.
// Methods are lifted out of the source and run on stubs (as phone-chat-minigame-resume does).
// Run with: node test/js/phone-chat-panel-over-call.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const uiSrc = readFileSync(join(js, 'minigames/phone-chat/phone-call-ui.js'), 'utf8');
const chatUiSrc = readFileSync(join(js, 'minigames/phone-chat/phone-chat-ui.js'), 'utf8');
const notesSrc = readFileSync(join(js, 'minigames/notes/notes-minigame.js'), 'utf8');
console.log = () => {};

function lift(source, name) {
    const m = source.match(new RegExp(`\\n    ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    return new Function(`return function (${m[1]}) {\n${m[2]}\n};`)();
}
const method = (name) => lift(src, name);
const openPanel = method('_openPanelOverCall');
const suspendForPanel = method('_suspendForPanel');
const heldCasebook = method('_heldCasebook');
const panelState = method('_panelState');
const replayLine = method('_replayLastLineAfterPanel');
const syncButtons = lift(chatUiSrc, 'syncPanelButtons');
const startTimer = lift(chatUiSrc, 'startCallTimer');
globalThis.formatCallDuration = (await import(join(js, 'minigames/phone-chat/phone-call-ui.js'))).formatCallDuration;

function phone(over = {}) {
    const p = {
        params: { ringerCall: { id: 'c1' }, npcId: 'desk', onComplete: () => {} },
        _sceneType: 'phone-chat', currentNPCId: 'desk', conversation: { id: 'conv' },
        _pendingNpcMessages: [], saved: 0, released: [],
        saveStoryState() { this.saved++; },
        _heldCasebook: heldCasebook,
        _panelState: panelState,
        _suspendForPanel: suspendForPanel,
        _releaseAfterFormClose(c) { this.released.push(c); },
        ...over,
    };
    return p;
}
function world({ opens = true, items = [], runtime = true } = {}) {
    const calls = {};
    const fw = { currentMinigame: null };
    globalThis.window = {
        MinigameFramework: fw, inventory: { items }, notepadStartIndex: () => 3,
        ...(runtime ? { deductionRuntime: {} } : {}),
        startNotesMinigame: (...a) => { calls.notes = a; if (opens) fw.currentMinigame = { other: true }; },
        startIntelBoardMinigame: (...a) => { calls.board = a; if (opens) fw.currentMinigame = { other: true }; },
    };
    return { fw, calls };
}

test('Notepad: the call is held, its story saved, and the panel starts with an own-close returnTo', () => {
    const w = world();
    const p = phone(); w.fw.currentMinigame = p;
    assert.equal(openPanel.call(p, 'notes'), true);
    assert.equal(p.saved, 1, 'story saved on the pending choices');
    assert.equal(p.params.suspended, true);
    const [item, , , index, , , options] = w.calls.notes;
    assert.equal(item.scenarioData.type, 'notepad');
    assert.equal(index, 3);
    assert.equal(options.returnTo.sceneType, 'phone-chat');
    assert.equal(options.returnTo.onOwnClose, true);
    assert.equal(options.returnTo.params.fromTag, true);
    assert.equal(options.returnTo.params.npcId, 'desk');
    assert.equal(options.returnTo.params.startKnot, undefined);
    assert.ok('startKnot' in options.returnTo.params, 'startKnot is set to undefined, not left out');
    assert.ok('resume' in options.returnTo.params);
    assert.equal(options.returnTo.params.panelReturn, true);
    assert.ok('dial' in options.returnTo.params && options.returnTo.params.dial === undefined, 'an outgoing call does not dial again on return');
});

test('B2: an outgoing call that has connected opens the panel, and its return carries no dial and no knot jump', () => {
    const w = world();
    const p = phone(); p.params.ringerCall = { id: 'c1', direction: 'outgoing' }; p.params.dial = { when: null }; p.params.startKnot = 'call_knot';
    w.fw.currentMinigame = p;
    assert.equal(openPanel.call(p, 'notes'), true);
    const rp = w.calls.notes[6].returnTo.params;
    assert.equal(rp.dial, undefined);
    assert.equal(rp.startKnot, undefined, 'the saved story, not the entry knot, is where it reopens');
    const merged = { ...p.params, ...rp };
    assert.equal(merged.dial, undefined);
    assert.equal(merged.startKnot, undefined);
});

// B1: the call must rest on its choices; the panel never drops unshown lines
test('B1: unshown NPC lines, a pick in progress or the ending question refuse the panel and keep the queue', () => {
    for (const [k, v] of [['_pendingNpcMessages', ['line 2', 'line 3']], ['_handlingChoice', true], ['_endingAsking', true]]) {
        const w = world();
        const p = phone({ [k]: v }); w.fw.currentMinigame = p;
        assert.equal(openPanel.call(p, 'notes'), false, k);
        assert.equal(w.calls.notes, undefined, `${k}: nothing opened`);
        assert.equal(p.saved, 0, `${k}: nothing saved`);
        assert.notEqual(p.params.suspended, true, `${k}: not held`);
        if (k === '_pendingNpcMessages') assert.deepEqual(p._pendingNpcMessages, ['line 2', 'line 3'], 'lines kept');
    }
});

test('B1: without the choices on screen (ui._choicesUp, the buttons\' own test) the panel is refused; with them it opens', () => {
    const w = world();
    let up = false;
    const p = phone({ ui: { _choicesUp: () => up } });
    w.fw.currentMinigame = p;
    assert.equal(openPanel.call(p, 'notes'), false);
    up = true;
    assert.equal(openPanel.call(p, 'notes'), true);
});

// B2: dialling, ringing out, the post-story window and the "Call ended" beat
test('B2: each of dialling, ringing out, no answer, the post-story window and the ended beat refuses and reads "off"', () => {
    for (const k of ['_dialTimer', '_ringback', '_callEndedPending', '_callFinished', '_endedByCall', '_noAnswer', '_ending']) {
        const w = world();
        const p = phone({ [k]: k === '_dialTimer' ? 7 : (k === '_ringback' ? {} : true) });
        w.fw.currentMinigame = p;
        // The story-end gap (_callFinished alone) keeps the buttons visible but disabled: 'busy', not 'off'
        assert.equal(panelState.call(p), k === '_callFinished' ? 'busy' : 'off', k);
        assert.equal(openPanel.call(p, 'notes'), false, k);
        assert.equal(w.calls.notes, undefined, k);
    }
    assert.equal(panelState.call(phone({ conversation: null })), 'off', 'no conversation yet');
    assert.equal(panelState.call(phone()), 'ready');
    assert.equal(panelState.call(phone({ _handlingChoice: true })), 'busy');
});

// m1: the line replay is for a panel return on the call screen only
test('m1: a panel return on the call screen shows the last NPC line once; the flag is spent', () => {
    const added = [];
    const p = { params: { ringerCall: {}, panelReturn: true }, ui: { isCallMode: true, addMessage: (...a) => added.push(a) } };
    const hist = [{ type: 'player', text: 'hi' }, { type: 'npc', text: 'Wait there.' }];
    assert.equal(replayLine.call(p, hist, {}), true);
    assert.equal(added.length, 1);
    assert.equal(added[0][1], 'Wait there.');
    assert.equal(replayLine.call(p, hist, {}), false, 'spent: a later form return does not repeat it');
    assert.equal(added.length, 1);
});

test('R2 m3: a panel return that finds no saved story spends the flag in the fresh-start branch too', () => {
    const open = src.slice(src.indexOf('\n    async openConversation('), src.indexOf('\n    _showRestoredThread('));
    const restoredAt = open.indexOf('        if (restored) {');
    const elseAt = open.indexOf('\n        } else {', restoredAt);
    assert.ok(restoredAt > 0 && elseAt > restoredAt, 'restored / fresh-start branches found');
    assert.match(open.slice(restoredAt, elseAt), /this\._replayLastLineAfterPanel\(/);
    assert.match(open.slice(elseAt, elseAt + 400), /this\.params\.panelReturn = false/);
});

test('m1: a form return (no panelReturn) and a terminal-look call replay nothing', () => {
    const added = [];
    const ui = { isCallMode: true, addMessage: (...a) => added.push(a) };
    const hist = [{ type: 'npc', text: 'Line' }];
    assert.equal(replayLine.call({ params: { ringerCall: {}, fromTag: true }, ui }, hist, {}), false);
    assert.equal(replayLine.call({ params: { ringerCall: {}, panelReturn: true }, ui: { ...ui, isCallMode: false } }, hist, {}), false);
    assert.equal(replayLine.call({ params: { ringerCall: {}, panelReturn: true }, ui }, hist, { renavigated: true }), false);
    assert.equal(added.length, 0);
});

// B1/B2/m4: the buttons follow the call's state
function fakeEl() {
    const cls = new Set();
    return { hidden: false, disabled: false, classList: { contains: c => cls.has(c), add: c => cls.add(c), remove: c => cls.delete(c), toggle(c, on) { on ? cls.add(c) : cls.delete(c); } } };
}
function uiWorld({ state = 'ready', held = false, barClasses = [] } = {}) {
    const notes = fakeEl(), book = fakeEl(), view = fakeEl(), bar = fakeEl();
    barClasses.forEach(c => bar.classList.add(c));
    globalThis.document = { getElementById: (id) => (id === 'call-status-bar' ? bar : null) };
    const ui = { elements: { callNotesButton: notes, callCasebookButton: book, conversationView: view }, panelState: () => state, casebookHeld: () => held, syncPanelButtons: syncButtons, choices: false, _choicesUp() { return this.choices; } };
    return { ui, notes, book, view, bar };
}

test('buttons: disabled while lines are in flight, live once the choices rest, hidden while dialling or ended', () => {
    let w = uiWorld({ state: 'ready' });
    w.ui.syncPanelButtons();
    assert.equal(w.notes.disabled, true, 'no choices showing yet: disabled');
    w.ui.choices = true;
    w.ui.syncPanelButtons();
    assert.equal(w.notes.disabled, false);
    assert.equal(w.notes.hidden, false);
    w.ui.panelState = () => 'busy'; w.ui.syncPanelButtons();
    assert.equal(w.notes.disabled, true);
    assert.equal(w.notes.hidden, false);
    w.ui.panelState = () => 'off'; w.ui.syncPanelButtons();
    assert.equal(w.notes.hidden, true);
    w = uiWorld({ state: 'ready', barClasses: ['call-dialling'] }); w.ui.choices = true;
    w.ui.syncPanelButtons();
    assert.equal(w.notes.hidden, true, 'dialling');
    w = uiWorld({ state: 'ready', barClasses: ['call-ended'] }); w.ui.choices = true;
    w.ui.syncPanelButtons();
    assert.equal(w.notes.hidden, true, 'no answer / call ended');
});

test('m4: a casebook received mid-call shows its button at the next sync', () => {
    const w = uiWorld({ state: 'ready', held: false }); w.ui.choices = true;
    w.ui.syncPanelButtons();
    assert.equal(w.book.hidden, true);
    assert.equal(w.view.classList.contains('call-panel-casebook'), false);
    w.ui.casebookHeld = () => true;
    w.ui.syncPanelButtons();
    assert.equal(w.book.hidden, false);
    assert.equal(w.book.disabled, false);
    assert.equal(w.view.classList.contains('call-panel-casebook'), true);
});

// EH1 minor 1 and 2
test('EH1: icon buttons are labelled Notepad and Casebook; End call is the last button in the row', () => {
    assert.match(uiSrc, /id="call-notes-button" aria-label="Notepad" title="Notepad"/);
    assert.match(uiSrc, /id="call-casebook-button" aria-label="Casebook" title="Casebook"/);
    const order = [...uiSrc.matchAll(/id="(call-casebook-button|call-notes-button|call-end-button)"/g)].map(m => m[1]);
    assert.deepEqual(order, ['call-casebook-button', 'call-notes-button', 'call-end-button']);
});

test('EH1: the Casebook button appearing never moves End call (End is in flow; the panel buttons are out of the row)', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/phone-chat-minigame.css'), 'utf8');
    assert.match(css, /\.phone-call-mode \.call-controls \{ justify-content: flex-end; padding-right: calc\(50% - 30px\); \}/, 'tall: right-anchored row ending under the centre');
    assert.doesNotMatch(css, /:has\(\.call-panel-button\)/, 'no :has needed for the status bar room');
    assert.match(css, /#conversation-view\.call-panel-buttons \{ --call-bar-room: 96px; \}/);
    assert.match(css, /#conversation-view\.call-panel-casebook \{ --call-bar-room: 140px; \}/);
});

// m6: the running time carries on through a reopen
test('m6: a reopened call carries its running time on from when it connected', () => {
    const realNow = Date.now, realSet = globalThis.setInterval;
    let ticks = [];
    globalThis.setInterval = (fn) => { ticks.push(fn); return 1; };
    try {
        const rc = { uiStartedAt: 1_000_000 - 65_000 };
        Date.now = () => 1_000_000;
        const el = { textContent: '' };
        const ui = { elements: { callTimer: el }, params: { ringerCall: rc }, stopCallTimer() {} };
        startTimer.call(ui);
        assert.equal(el.textContent, '1:05', 'not from zero');
        // a first-time call stamps the start
        const rc2 = {}; const el2 = { textContent: '' };
        startTimer.call({ elements: { callTimer: el2 }, params: { ringerCall: rc2 }, stopCallTimer() {} });
        assert.equal(rc2.uiStartedAt, 1_000_000);
        assert.equal(el2.textContent, '0:00');
    } finally { Date.now = realNow; globalThis.setInterval = realSet; }
});

// m3: a call that opened the panel owns the return
test('m3: the notes close returns nothing through the older container/phone/text-file paths when a returnTo is set', () => {
    const guard = notesSrc.indexOf('if (params.returnTo) return;');
    assert.ok(guard > 0, 'guard present');
    for (const legacy of ['window.returnToContainerAfterNotes({', 'window.returnToPhoneAfterNotes();', 'window.returnToTextFileAfterNotes();']) {
        assert.ok(notesSrc.indexOf(legacy) > guard, `${legacy} comes after the guard`);
    }
});

test('a panel forced shut: the manager hands the phone a viaChild onComplete and the call is released once', () => {
    const w = world();
    let base = 0;
    const p = phone(); p.params.onComplete = () => { base++; }; w.fw.currentMinigame = p;
    openPanel.call(p, 'notes');
    p.params.onComplete(false, { aborted: true, viaChild: true });
    assert.equal(p.released.length, 1);
    assert.equal(p.released[0].id, 'conv');
    assert.equal(base, 1, 'the call\'s own onComplete still runs');
    // a normal completion through the wrapper (no viaChild) does not release
    p.params.onComplete(true, {});
    assert.equal(p.released.length, 1);
});

test('the wrapper is not stacked by a second look', () => {
    const w = world();
    let base = 0;
    const p = phone(); p.params.onComplete = () => { base++; }; w.fw.currentMinigame = p;
    openPanel.call(p, 'notes');
    p.params.suspended = false; w.fw.currentMinigame = p;
    openPanel.call(p, 'notes');
    p.params.onComplete(false, { viaChild: true });
    assert.equal(base, 1);
    assert.equal(p.released.length, 1);
});

test('a panel that does not open leaves the call as it was', () => {
    const w = world({ opens: false });
    const p = phone(); w.fw.currentMinigame = p;
    assert.equal(openPanel.call(p, 'notes'), false);
    assert.equal(p.params.suspended, false);
});

test('not on a call, already held, or not the open minigame: nothing happens', () => {
    const w = world();
    const plain = phone({ params: { npcId: 'desk' } }); w.fw.currentMinigame = plain;
    assert.equal(openPanel.call(plain, 'notes'), false);
    const held = phone(); held.params.suspended = true; w.fw.currentMinigame = held;
    assert.equal(openPanel.call(held, 'notes'), false);
    const stale = phone(); w.fw.currentMinigame = { other: true };
    assert.equal(openPanel.call(stale, 'notes'), false);
    assert.equal(w.calls.notes, undefined);
});

test('Casebook: opens the held case file with the same returnTo; with none held it does nothing', () => {
    const book = { scenarioData: { type: 'case-file', minigameData: { mode: 'deduction' } } };
    let w = world({ items: [book] });
    let p = phone(); w.fw.currentMinigame = p;
    assert.equal(openPanel.call(p, 'casebook'), true);
    const [item, options] = w.calls.board;
    assert.equal(item, book);
    assert.equal(options.returnTo.onOwnClose, true);
    assert.equal(options.returnTo.sceneType, 'phone-chat');
    assert.equal(p.params.suspended, true);

    w = world({ items: [{ scenarioData: { type: 'key' } }] });
    p = phone(); w.fw.currentMinigame = p;
    assert.equal(openPanel.call(p, 'casebook'), false);
    assert.equal(p.params.suspended, undefined);
    assert.equal(w.calls.board, undefined);
});

test('Casebook: held but no deduction runtime opens nothing (as the HUD button)', () => {
    const book = { scenarioData: { type: 'case-file', minigameData: { mode: 'deduction' } } };
    const w = world({ items: [book], runtime: false });
    const p = phone(); w.fw.currentMinigame = p;
    assert.equal(heldCasebook.call(p), null);
    assert.equal(openPanel.call(p, 'casebook'), false);
    assert.equal(p.params.suspended, undefined);
    assert.equal(w.calls.board, undefined);
});

test('the call screen carries a Notepad button and a Casebook button (hidden until one is held)', () => {
    assert.match(uiSrc, /id="call-notes-button"/);
    assert.match(uiSrc, /id="call-casebook-button"[^>]*\bhidden\b/);
});
