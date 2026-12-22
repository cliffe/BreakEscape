// Play companion: the owner's drawer and button over the canvas are not blocking UI for the bridge,
// so the guide's next step runs with a phone drawer open. A real dialog underneath still blocks.
// Run with: node test/js/test-bridge-companion-blocking.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const bridge = (f) => readFileSync(new URL('../../public/break_escape/js/systems/test-bridge/' + f, import.meta.url), 'utf8');
// One function out of a module that imports the engine
function cut(src, head) {
    const body = src.slice(src.indexOf(head));
    assert.ok(body.startsWith(head), head);
    return body.slice(0, body.indexOf('\n}\n') + 3).replace(/^export /, '');
}
const stateJs = bridge('state.js');

const { window } = new JSDOM('<!doctype html><body><canvas></canvas>' +
    '<aside id="be-companion-panel"><div class="be-companion-chat">hi</div></aside><button id="be-companion-button">Guide</button>' +
    '<div class="game-confirm-overlay"><button>OK</button></div>' +
    '<div id="be-interaction-menu-overlay"></div></body>');
const { document } = window;
const q = (s) => document.querySelector(s);
const canvas = q('canvas');
const drawer = q('.be-companion-chat');
const button = q('#be-companion-button');
const dialog = q('.game-confirm-overlay');
const menu = q('#be-interaction-menu-overlay');

let stack = [];
document.elementsFromPoint = () => stack;

const detect = new Function('document', 'canvasEl',
    'const sessionOverlayUi = () => null, endingCheckOverlayUi = () => null, missionEndState = () => null, getCanvas = () => canvasEl;\n' +
    cut(stateJs, 'function isBarkToastEl') + cut(stateJs, 'export function detectBlockingUi') + 'return detectBlockingUi;')(document, canvas);

const menuIsBlocker = new Function('document', 'window',
    'const interactionMenuState = () => ({ items: [] }), activeMinigameSummary = () => null, sessionOverlayShowing = () => false;\n' +
    cut(bridge('index.js'), 'function overlapMenuIsTheBlocker') + 'return overlapMenuIsTheBlocker;')(document, window);

test('the drawer or its button over the canvas centre is not blocking', () => {
    for (const el of [drawer, button]) {
        stack = [el, canvas];
        assert.equal(detect(), null);
    }
});

test('a real dialog under the drawer still blocks', () => {
    stack = [drawer, dialog, canvas];
    assert.equal(detect()?.blocking, true);
    assert.match(detect().classes, /game-confirm-overlay/);
});

test('the overlap menu under the drawer still takes keys; a dialog there still refuses', () => {
    stack = [drawer, menu, canvas];
    assert.equal(menuIsBlocker(), true);
    stack = [drawer, menu, dialog, canvas];
    assert.equal(menuIsBlocker(), false);
});
