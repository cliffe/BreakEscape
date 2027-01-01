// The quest hand-over popup (roleSets.rules.questConfirm): the prompt text, and the real gameConfirm's `dismissable`
// option against jsdom. X, the backdrop and Esc mean "keep"; a confirm without the option is unchanged.
// Run with: bin/test-js test/js/quest-confirm-popup.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };

const { gameConfirm } = await import(pathToFileURL(join(js, 'systems/notifications.js')).href);
const { openModalCount } = await import(pathToFileURL(join(js, 'ui/modal-stack.js')).href);
const { questConfirmPrompt, heldItemName, QUEST_CONFIRM_VOUCH } = await import(pathToFileURL(join(js, 'systems/deduction-strings.js')).href);

const q = (sel) => document.querySelector(sel);
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const escape = () => document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
const ask = (options = { safeFirst: true, dismissable: true }) => gameConfirm('Heading\n\nBody', 'Hand it over', 'Keep it for now', options);
const closed = () => { assert.equal(q('.game-confirm-overlay'), null); assert.equal(openModalCount(), 0); };

test('prompt: the owner-approved text for "vouch", with the item and name filled in; off or malformed is null', () => {
    const p = questConfirmPrompt('vouch', { item: 'the locket', name: 'Ada' });
    assert.equal(p.message, `Give the locket to Ada?\n\n${QUEST_CONFIRM_VOUCH.body}`);
    assert.deepEqual([p.confirm, p.cancel], ['Hand it over', 'Keep it for now']);
    for (const bad of [undefined, null, false, true, 'yes', [], {}, { body: 'b', confirm: 'c' }, { body: ' ', confirm: 'c', cancel: 'n' }]) {
        assert.equal(questConfirmPrompt(bad, { item: 'i', name: 'n' }), null, JSON.stringify(bad));
    }
    const custom = questConfirmPrompt({ body: '<name> and <item>', confirm: 'Y', cancel: 'N' }, { item: 'i', name: 'Bo' });
    assert.equal(custom.message, 'Give i to Bo?\n\nBo and i');
});

test('prompt: <give> is the quest\'s own handOver question, else "Give <item> to <name>?"', () => {
    const lodge = { heading: '', body: "<give> You can't take it back.", confirm: 'Hand it over', cancel: 'Keep it' };
    assert.equal(questConfirmPrompt(lodge, { item: "Hargreaves's phone", name: 'Mei Lin Hargreaves', give: 'Give Mei Lin her phone back?' }).message,
        "Give Mei Lin her phone back? You can't take it back.");
    assert.equal(questConfirmPrompt(lodge, { item: 'Tide table', name: 'Tomasz Wrona' }).message, "Give Tide table to Tomasz Wrona? You can't take it back.");
    for (const give of ['', '   ', undefined, null, 7]) {
        assert.equal(questConfirmPrompt('vouch', { item: 'the locket', name: 'Ada', give }).message, `Give the locket to Ada?\n\n${QUEST_CONFIRM_VOUCH.body}`, String(give));
    }
    assert.equal(questConfirmPrompt('vouch', { item: 'x', name: 'Ravi Menon', give: ' Give Ravi his memory stick back? ' }).message.split('\n')[0], 'Give Ravi his memory stick back?');
    // the handOver text is put in as it is, never read again for <...>
    assert.equal(questConfirmPrompt(lodge, { item: 'i', name: 'n', give: 'Give <name> it?' }).message, "Give <name> it? You can't take it back.");
});

test('heldItemName: the held item\'s name by id, else the id', () => {
    const items = [{ scenarioData: { id: 'a', name: 'Brass key' } }, { id: 'b', name: 'Ledger' }];
    assert.equal(heldItemName(items, 'a'), 'Brass key');
    assert.equal(heldItemName(items, 'b'), 'Ledger');
    assert.equal(heldItemName(items, 'zz'), 'zz');
    assert.equal(heldItemName(undefined, 'zz'), 'zz');
});

test('dismissable: keep is first and focused; keep, X, the backdrop and Escape resolve false', async () => {
    const ways = {
        keep: () => click(q('.game-confirm-cancel')),
        x: () => click(q('.game-confirm-overlay .game-modal-close')),
        backdrop: () => click(q('.game-confirm-overlay')),
        escape
    };
    for (const [name, way] of Object.entries(ways)) {
        const p = ask();
        const buttons = [...document.querySelectorAll('.game-confirm-buttons button')];
        assert.equal(buttons[0].textContent, 'Keep it for now', name);
        assert.equal(document.activeElement, buttons[0], name);
        way();
        assert.equal(await p, false, name);
        closed();
    }
});

test('dismissable: a tap inside the dialog keeps it open; confirm resolves true once, a second tap does nothing', async () => {
    let resolved = 0;
    const p = ask().then((v) => { resolved += 1; return v; });
    click(q('.game-confirm-message'));
    click(q('.game-confirm-dialog'));
    assert.ok(q('.game-confirm-overlay'));
    const ok = q('.game-confirm-ok');
    click(ok);
    click(ok);
    assert.equal(await p, true);
    assert.equal(resolved, 1);
    closed();
});

test('without dismissable: no X and a backdrop tap does nothing; Escape still cancels', async () => {
    for (const options of [{}, { safeFirst: true }]) {
        const p = ask(options);
        assert.equal(q('.game-confirm-overlay .game-modal-close'), null);
        click(q('.game-confirm-overlay'));
        assert.ok(q('.game-confirm-overlay'), 'still open');
        escape();
        assert.equal(await p, false);
        closed();
    }
});

test('armMs: early confirm, keep, X and backdrop do nothing; later ones work', async (t) => {
    t.mock.timers.enable({ apis: ['Date'] });
    const arm = { safeFirst: true, dismissable: true, armMs: 500 };
    const ways = [['.game-confirm-ok', true], ['.game-confirm-cancel', false], ['.game-confirm-overlay .game-modal-close', false], ['.game-confirm-overlay', false]];
    for (const [sel, answer] of ways) {
        const p = ask(arm);
        t.mock.timers.tick(499);
        click(q(sel));
        for (const key of ['Enter', ' ']) q('.game-confirm-ok').dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        assert.ok(q('.game-confirm-overlay'), `${sel} ignored`);
        t.mock.timers.tick(1);
        click(q(sel));
        assert.equal(await p, answer, sel);
        closed();
    }
});

test('armMs: Escape cancels at once; without armMs the first click counts', async (t) => {
    t.mock.timers.enable({ apis: ['Date'] });
    const early = ask({ dismissable: true, armMs: 500 });
    escape();
    assert.equal(await early, false);
    closed();
    const plain = ask();
    click(q('.game-confirm-ok'));
    assert.equal(await plain, true);
    closed();
});

// A long body on a phone in landscape (844x390): jsdom lays nothing out, so this holds the classes and the rules
test('a long confirm scrolls its message; the buttons and the X stay outside the scrolling part', async () => {
    const p = gameConfirm('Heading\n\n' + 'A long line of body text. '.repeat(80), 'Hand it over', 'Keep it for now', { dismissable: true });
    const dlg = q('.game-confirm-overlay > .game-confirm-dialog');
    assert.ok(dlg.classList.contains('game-confirm-scroll'));
    for (const sel of ['.game-modal-close', '.game-confirm-buttons']) assert.equal(dlg.querySelector(sel).parentElement, dlg, sel);
    click(q('.game-confirm-cancel'));
    await p;
    const css = readFileSync(join(js, '../css/notifications.css'), 'utf8');
    const rule = (sel) => css.match(new RegExp(`(?:^|\\n)${sel.replace(/\./g, '\\.')} \\{([^}]*)\\}`))?.[1] || '';
    assert.match(rule('.game-confirm-dialog.game-confirm-scroll'), /flex-direction: column;[\s\S]*max-height: calc\(100dvh/);
    assert.match(rule('.game-confirm-scroll > .game-confirm-message'), /min-height: 0;[\s\S]*overflow-y: auto;/);
    assert.match(rule('.game-confirm-scroll > .game-confirm-buttons'), /flex-shrink: 0;/);
});

test('signal: an abort closes the popup with no answer (null); already aborted never opens; a later abort does nothing', async () => {
    const c = new AbortController();
    const p = ask({ safeFirst: true, dismissable: true, signal: c.signal });
    assert.ok(q('.game-confirm-overlay'), 'open');
    c.abort();
    assert.equal(await p, null, 'neither yes nor no');
    closed();
    const gone = new AbortController();
    gone.abort();
    assert.equal(await ask({ safeFirst: true, dismissable: true, signal: gone.signal }), null);
    assert.equal(q('.game-confirm-overlay'), null, 'never opened');
    const later = new AbortController();
    const answered = ask({ safeFirst: true, dismissable: true, signal: later.signal });
    click(q('.game-confirm-overlay').querySelectorAll('button')[1] || q('.game-confirm-overlay button'));
    const v = await answered;
    assert.equal(typeof v, 'boolean', 'a real answer stands');
    later.abort();
    closed();
});
