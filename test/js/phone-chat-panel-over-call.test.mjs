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
console.log = () => {};

function method(name) {
    const m = src.match(new RegExp(`\\n    ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    return new Function(`return function (${m[1]}) {\n${m[2]}\n};`)();
}
const openPanel = method('_openPanelOverCall');
const heldCasebook = method('_heldCasebook');

function phone(over = {}) {
    const p = {
        params: { ringerCall: { id: 'c1' }, npcId: 'desk', onComplete: () => {} },
        _sceneType: 'phone-chat', currentNPCId: 'desk', conversation: { id: 'conv' },
        _pendingNpcMessages: ['x'], saved: 0, released: [],
        saveStoryState() { this.saved++; },
        _heldCasebook: heldCasebook,
        _releaseAfterFormClose(c) { this.released.push(c); },
        ...over,
    };
    return p;
}
function world({ opens = true, items = [] } = {}) {
    const calls = {};
    const fw = { currentMinigame: null };
    globalThis.window = {
        MinigameFramework: fw, inventory: { items }, notepadStartIndex: () => 3,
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
    assert.deepEqual(p._pendingNpcMessages, []);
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

test('the call screen carries a Notepad button and a Casebook button (hidden until one is held)', () => {
    assert.match(uiSrc, /id="call-notes-button"/);
    assert.match(uiSrc, /id="call-casebook-button"[^>]*\bhidden\b/);
});
