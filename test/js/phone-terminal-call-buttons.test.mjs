// BL1: a ringer call in the terminal look gets the call screen's Notepad and Casebook buttons, at the
// right end of its header (no End call). Real PhoneChatUI and the real phone-call-ui markup on JSDOM;
// the minigame's _panelState, _openPanelOverCall, _replayLastLineAfterPanel and the opening of
// openConversation are lifted from the source and run against that UI.
// Run with: node test/js/phone-terminal-call-buttons.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

console.log = () => {};
console.warn = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;

// The real call markup and isPhoneCallMode (phone-call-ui.js has no imports), inlined un-exported
const callUiSrc = readFileSync(join(chat, 'phone-call-ui.js'), 'utf8').replace(/^export /gm, '');
const uiStubs = `
const displayPhoneLine = (type, text) => ({ type, text }), otherSpeaker = () => null,
  displayDashes = (s) => s, messageClockText = () => '9:41', ASSETS_PATH = '';
const noop = () => {};
const portraitFor = (n) => n || {}, npcDmFields = () => ({}), onAccentColour = noop, headshotCandidates = () => [];
class TTSManager {} class MusicController {} class ChatInfluence {} class PhoneChatConversation {} class InkEngine {}
const menuHasKinds = () => false, fillKindButton = () => {};
const choicesNeedGate = () => false, gateContextFor = () => null, gateOf = () => null, applyGate = () => {}, showNudge = () => {}, regate = () => null, labelFor = () => '', applyCost = () => {}, syncInfluenceLabel = () => {};
const hasHiddenChoicesBelow = () => false, numberedChoiceText = (t, i) => (i + 1) + '. ' + t,
  createBottomPin = () => ({ destroy: noop, pin: noop }), escHtml = (s) => s;
`;
const uiSrc = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const uiMod = await import(dataUrl(uiStubs + callUiSrc + uiSrc));
const UI = uiMod.PhoneChatUI || uiMod.default;

const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8');
function lift(name, { isAsync = false } = {}) {
    const m = src.match(new RegExp(`\\n    ${isAsync ? 'async ' : ''}${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    return new Function(`return ${isAsync ? 'async ' : ''}function (${m[1]}) {\n${m[2]}\n};`)();
}
const panelState = lift('_panelState');
const openPanel = lift('_openPanelOverCall');
const suspendForPanel = lift('_suspendForPanel');
const heldCasebook = lift('_heldCasebook');
const replayLine = lift('_replayLastLineAfterPanel');
const openConversation = lift('openConversation', { isAsync: true });

const CASEBOOK = { scenarioData: { type: 'case-file', minigameData: { mode: 'deduction' } } };

/** A rendered phone. `terminal` picks the look; `ringer` makes it a ringer call. */
function renderUI({ terminal = true, ringer = true } = {}) {
    document.body.innerHTML = '<div id="c"></div>';
    const params = { npcId: 'desk', theme: terminal ? 'terminal' : 'default' };
    if (ringer) params.ringerCall = { id: 'c1' };
    if (!terminal) params.voiced = true;   // the call screen
    const ui = new UI(document.getElementById('c'), params, { getNPC: () => null });
    ui.render();
    return ui;
}

/**
 * The minigame half, wired as setupEventListeners wires it for a ringer call: the UI asks the phone for
 * its panel state and whether a casebook is held.
 */
function minigameFor(ui, over = {}) {
    const fw = { currentMinigame: null };
    const calls = {};
    globalThis.window.MinigameFramework = fw;
    globalThis.window.inventory = { items: [] };
    globalThis.window.deductionRuntime = {};
    globalThis.window.notepadStartIndex = () => 0;
    globalThis.window.startNotesMinigame = (...a) => { calls.notes = a; fw.currentMinigame = { other: true }; };
    globalThis.window.startIntelBoardMinigame = (...a) => { calls.board = a; fw.currentMinigame = { other: true }; };
    const p = {
        ui, params: ui.params, _sceneType: 'phone-chat', currentNPCId: 'desk', conversation: { id: 'conv' },
        _pendingNpcMessages: [], saved: 0, released: [],
        saveStoryState() { this.saved++; },
        _heldCasebook: heldCasebook, _panelState: panelState, _openPanelOverCall: openPanel,
        _suspendForPanel: suspendForPanel,
        _replayLastLineAfterPanel: replayLine,
        _releaseAfterFormClose(c) { this.released.push(c); },
        ...over,
    };
    p.params.onComplete = p.params.onComplete || (() => {});
    fw.currentMinigame = p;
    ui.panelState = () => p._panelState();
    ui.casebookHeld = () => !!p._heldCasebook();
    ui.syncPanelButtons();
    return { p, fw, calls };
}

const notesBtn = () => document.getElementById('call-notes-button');
const bookBtn = () => document.getElementById('call-casebook-button');

test('terminal ringer call: Notepad and Casebook at the right end of the header, no End call', () => {
    renderUI();
    const header = document.getElementById('conversation-header');
    const panel = header.querySelector('#terminal-call-panel');
    assert.ok(panel, 'the button group is in the header');
    assert.equal(panel.nextElementSibling?.id, 'phone-skip-slot', 'at the right end, only the Skip slot after it');
    assert.equal(header.lastElementChild.id, 'phone-skip-slot', 'the slot is last, so the buttons never move it');
    assert.ok(header.classList.contains('terminal-call-header'));
    assert.deepEqual([...panel.querySelectorAll('button')].map(b => b.id), ['call-casebook-button', 'call-notes-button']);
    assert.equal(notesBtn().getAttribute('aria-label'), 'Notepad');
    assert.equal(notesBtn().title, 'Notepad');
    assert.equal(bookBtn().getAttribute('aria-label'), 'Casebook');
    assert.match(notesBtn().querySelector('img').getAttribute('src'), /icons\/notes\.png$/);
    assert.match(bookBtn().querySelector('img').getAttribute('src'), /objects\/casebook\.png$/);
    assert.equal(document.getElementById('call-end-button'), null, 'no End call in the terminal look');
    assert.equal(document.getElementById('call-controls'), null);
    assert.ok(document.getElementById('back-button'), 'the back arrow stays');
    assert.equal(document.querySelectorAll('#call-notes-button').length, 1, 'ids are unique');
});

test('terminal thread that is not a ringer call: neither button', () => {
    const ui = renderUI({ ringer: false });
    assert.equal(notesBtn(), null);
    assert.equal(bookBtn(), null);
    assert.equal(document.getElementById('terminal-call-panel'), null);
    assert.equal(ui.elements.callNotesButton, null);
    // and the syncs from addChoices/clearChoices do nothing on a page without them
    ui.addChoices([{ text: 'Hello' }]);
    ui.clearChoices();
});

test('both looks share one markup for the two buttons', () => {
    const callUi = readFileSync(join(chat, 'phone-call-ui.js'), 'utf8');
    assert.equal((callUi.match(/id="call-notes-button"/g) || []).length, 1, 'the Notepad button is written once');
    assert.equal((callUi.match(/id="call-casebook-button"/g) || []).length, 1, 'the Casebook button is written once');
    assert.match(callUi, /CALL_CONTROLS_HTML = `[^`]*\$\{CALL_PANEL_BUTTONS_HTML\}/);
    assert.match(callUi, /TERMINAL_CALL_BUTTONS_HTML = `[^`]*\$\{CALL_PANEL_BUTTONS_HTML\}/);
});

for (const terminal of [true, false]) {
    const look = terminal ? 'terminal look' : 'phone look';

    test(`${look}: Casebook hidden when none is held, shown when one is`, () => {
        const ui = renderUI({ terminal });
        minigameFor(ui);
        ui.addChoices([{ text: 'Yes' }, { text: 'No' }]);
        assert.equal(bookBtn().hidden, true, 'no casebook held: hidden');
        assert.equal(notesBtn().hidden, false);
        window.inventory.items = [CASEBOOK];
        ui.syncPanelButtons();
        assert.equal(bookBtn().hidden, false, 'held: shown');
        assert.equal(bookBtn().disabled, false);
        window.inventory.items = [];
        ui.syncPanelButtons();
        assert.equal(bookBtn().hidden, true, 'gone again when no longer held');
    });

    test(`${look}: a casebook held but no deduction runtime shows no button and opens nothing`, () => {
        const ui = renderUI({ terminal });
        const { p, calls } = minigameFor(ui);
        window.inventory.items = [CASEBOOK];
        delete window.deductionRuntime;
        ui.addChoices([{ text: 'Yes' }]);
        assert.equal(bookBtn().hidden, true, 'no runtime: hidden');
        assert.equal(p._openPanelOverCall('casebook'), false);
        assert.equal(calls.board, undefined);
        window.deductionRuntime = {};
        ui.syncPanelButtons();
        assert.equal(bookBtn().hidden, false, 'with the runtime: shown');
        assert.equal(p._openPanelOverCall('casebook'), true);
        assert.ok(calls.board, 'the Casebook opened');
    });

    test(`${look}: a game with no casebook at all never shows the button`, () => {
        const ui = renderUI({ terminal });
        minigameFor(ui);
        delete window.inventory;
        ui.addChoices([{ text: 'Yes' }]);
        assert.equal(bookBtn().hidden, true);
        ui.clearChoices();
        assert.equal(bookBtn().hidden, true);
    });

    test(`${look}: disabled while lines show, live once the choices are up, disabled after a pick`, () => {
        const ui = renderUI({ terminal });
        const { p } = minigameFor(ui);
        assert.equal(notesBtn().disabled, true, 'nothing on screen yet');
        p._pendingNpcMessages = ['line 2'];
        ui.syncPanelButtons();
        assert.equal(notesBtn().disabled, true, 'lines still to show: busy');
        p._pendingNpcMessages = [];
        ui.syncPanelButtons();
        assert.equal(notesBtn().disabled, true, "'ready' but no choices on screen: still disabled");
        ui.addChoices([{ text: 'Yes' }, { text: 'No' }]);
        assert.equal(notesBtn().disabled, false, 'the choices are up: live (synced after they are in the DOM)');
        assert.equal(notesBtn().hidden, false);
        // a pick: the minigame sets _handlingChoice, then the UI clears the choices
        p._handlingChoice = true;
        ui.clearChoices();
        assert.equal(notesBtn().disabled, true, 'pick in flight');
        p._handlingChoice = false;
        ui.syncPanelButtons();
        assert.equal(notesBtn().disabled, true, 'pick done, no new choices yet');
        ui.addChoices([{ text: 'Next' }]);
        assert.equal(notesBtn().disabled, false);
        p._handlingChoice = true;
        ui.syncPanelButtons();
        assert.equal(notesBtn().disabled, true, 'busy wins even with choices on screen');
    });

    test(`${look}: the panel opens only with the choices up; open and return carry the same call`, () => {
        const ui = renderUI({ terminal });
        const { p, calls } = minigameFor(ui);
        assert.equal(p._openPanelOverCall('notes'), false, 'no choices yet: refused');
        assert.equal(calls.notes, undefined);
        ui.addChoices([{ text: 'Yes' }]);
        notesBtn().addEventListener('click', () => p._openPanelOverCall('notes'));
        notesBtn().click();
        assert.ok(calls.notes, 'the Notepad opened');
        assert.equal(p.saved, 1, 'story saved on the choice the player was on');
        assert.equal(p.params.suspended, true, 'the call is held');
        const rp = calls.notes[6].returnTo.params;
        assert.equal(calls.notes[6].returnTo.onOwnClose, true, "the panel's own close comes back");
        assert.equal(rp.panelReturn, true);
        assert.equal(rp.startKnot, undefined, 'no knot jump: the saved choice, not the greeting');
        assert.ok('dial' in rp && rp.dial === undefined, 'no re-dial');
        assert.ok('resume' in rp && rp.resume === undefined);
        assert.equal(rp.npcId, 'desk');
    });
}

test('terminal look: a panel return adds no line (the thread is drawn from history) and spends the flag', () => {
    const ui = renderUI({ terminal: true });
    const added = [];
    ui.addMessage = (...a) => added.push(a);
    const p = { params: { ringerCall: { id: 'c1' }, panelReturn: true }, ui, _replayLastLineAfterPanel: replayLine };
    const hist = [{ type: 'npc', text: 'Are you still there?' }];
    assert.equal(p._replayLastLineAfterPanel(hist, {}), false);
    assert.equal(added.length, 0, 'no line repeated');
    assert.equal(p.params.panelReturn, false, 'spent');
});

test('panelReturn is spent on every path, even when openConversation stops at once', async () => {
    for (const ending of ['phone closed', 'no contact']) {
        const notices = [];
        const p = {
            params: { ringerCall: { id: 'c1' }, panelReturn: true },
            _resetSkip() {},
            gameState: { isActive: ending !== 'phone closed' },
            npcManager: { getNPC: () => null },
            ui: { showNotification: (m) => notices.push(m), showContactList() {} },
        };
        await openConversation.call(p, 'desk');
        assert.equal(p.params.panelReturn, false, `${ending}: spent`);
        // a later form return merges its params over these: nothing left to act on
        const later = { ...p.params, fromTag: true };
        assert.notEqual(later.panelReturn, true, `${ending}: a later form return does not see it`);
    }
});

test('the call screen still replays the line once after a panel return read at the top of openConversation', () => {
    const added = [];
    const p = { params: { ringerCall: {}, panelReturn: false }, _panelReturn: true, ui: { isCallMode: true, elements: {}, addMessage: (...a) => added.push(a) } };
    const hist = [{ type: 'npc', text: 'Wait there.' }];
    assert.equal(replayLine.call(p, hist, {}), true);
    assert.equal(added.length, 1);
    assert.equal(replayLine.call(p, hist, {}), false, 'once');
});

test('terminal look: a forced close of the panel releases the call once', () => {
    const ui = renderUI({ terminal: true });
    let base = 0;
    const { p } = minigameFor(ui);
    p.params.onComplete = () => { base++; };
    ui.addChoices([{ text: 'Yes' }]);
    assert.equal(p._openPanelOverCall('notes'), true);
    p.params.onComplete(false, { aborted: true, viaChild: true });
    assert.equal(p.released.length, 1);
    assert.equal(p.released[0].id, 'conv');
    assert.equal(base, 1);
    p.params.onComplete(true, {});
    assert.equal(p.released.length, 1, 'a normal completion does not release again');
});

test('terminal look: no live buttons once the call has ended (no read hold here)', () => {
    const ui = renderUI({ terminal: true });
    const { p } = minigameFor(ui);
    ui.addChoices([{ text: 'Bye' }]);
    assert.equal(notesBtn().disabled, false);
    for (const [k, v] of [['_callFinished', true], ['_callEndedPending', true], ['_endedByCall', true]]) {
        p._callFinished = p._callEndedPending = p._endedByCall = false;
        p[k] = v;
        ui.syncPanelButtons();
        assert.equal(notesBtn().disabled, true, k);
        assert.equal(p._openPanelOverCall('notes'), false, `${k}: refused`);
    }
    assert.equal(p._exitHold, undefined, 'the terminal look never arms the call screen\'s hold');
});

test('phone look: the buttons sit in the call controls with End call still last', () => {
    renderUI({ terminal: false });
    const row = document.getElementById('call-controls');
    assert.ok(row);
    assert.deepEqual([...row.querySelectorAll('button')].map(b => b.id), ['call-casebook-button', 'call-notes-button', 'call-end-button']);
    assert.equal(row.lastElementChild.id, 'call-end-button');
    assert.equal(document.getElementById('terminal-call-panel'), null);
    assert.equal(document.getElementById('conversation-header').classList.contains('terminal-call-header'), false);
});

test('phone look: call-has-choices still follows the choices (CSS reads it)', () => {
    const ui = renderUI({ terminal: false });
    minigameFor(ui);
    const view = document.getElementById('conversation-view');
    ui.addChoices([{ text: 'Yes' }]);
    assert.equal(view.classList.contains('call-has-choices'), true);
    ui.clearChoices();
    assert.equal(view.classList.contains('call-has-choices'), false);
});

test('CSS: terminal buttons are pixel-art, 44px to the touch, with focus and disabled states', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/phone-chat-minigame.css'), 'utf8');
    const block = css.slice(css.indexOf('.phone-terminal-theme .terminal-call-panel {'));
    assert.ok(block.length > 0);
    const btn = block.match(/\.phone-terminal-theme \.terminal-call-panel \.call-panel-button \{([^}]*)\}/)[1];
    assert.match(btn, /border: 2px solid/);
    assert.match(btn, /border-radius: 0/);
    assert.match(btn, /width: 36px;[\s\S]*height: 36px/);
    assert.match(block, /\.call-panel-button::after \{ content: ''; position: absolute; inset: -6px; \}/, '36 + 2 * (6 - 2px border) = 44');
    assert.match(block, /width: 32px; height: 32px;[\s\S]*inset: -8px/, '32 + 2 * (8 - 2px border) = 44 on the shorter header');
    assert.match(block, /\.call-panel-button:focus-visible \{ outline: 2px solid #00ff41/);
    assert.match(block, /\.call-panel-button:disabled \{/);
    assert.match(block, /\.call-panel-button\[hidden\] \{ display: none; \}/);
    assert.doesNotMatch(block, /gradient|border-radius: [1-9]/);
    assert.match(css, /\.phone-terminal-theme \.terminal-call-header \.conversation-info \{ min-width: 0; \}/, 'the name keeps its room');
});
