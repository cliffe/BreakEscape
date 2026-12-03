// Blind check 4 F1: a gameConfirm drawn over an open minigame (SC6's "Send the review to HR?" over the
// review form) is reported in getState().blockingUi, not only after the form is closed.
// Run with: bin/test-js test/js/test-bridge-confirm-over-minigame.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/systems/test-bridge/state.js'), 'utf8');

test('state.js exports gameConfirmOverlayUi and getState uses it while a minigame is open', () => {
    assert.match(src, /export function gameConfirmOverlayUi\(\)/);
    assert.match(src, /\(mg && !sessionOverlayShowing\(\)\) \? \(endingCheckOverlayUi\(\) \|\| gameConfirmOverlayUi\(\)\) : detectBlockingUi\(\)/);
});

test('gameConfirmOverlayUi reads the open confirm and its buttons', async () => {
    const { JSDOM } = await import('jsdom');
    const dom = new JSDOM('<!doctype html><body><div class="game-confirm-overlay"><div class="game-confirm-dialog">' +
        '<div class="game-confirm-message">Send the review to HR?</div><button class="game-confirm-ok">Send it</button>' +
        '<button class="game-confirm-cancel">Not yet</button></div></div></body>');
    // Run the one function in isolation: it reads only document.
    const body = src.slice(src.indexOf('export function gameConfirmOverlayUi()'));
    const fnSrc = body.slice(0, body.indexOf('\n}\n') + 3).replace('export function', 'function');
    const fn = new Function('document', `${fnSrc}; return gameConfirmOverlayUi();`);
    const ui = fn(dom.window.document);
    assert.equal(ui.kind, 'game-confirm');
    assert.deepEqual(ui.buttons.map((b) => b.label), ['Send it', 'Not yet']);
    const none = new Function('document', `${fnSrc}; return gameConfirmOverlayUi();`)(new JSDOM('<body></body>').window.document);
    assert.equal(none, null);
});
