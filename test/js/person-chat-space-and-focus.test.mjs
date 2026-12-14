// PQ S8 U2: Space with choices visible never continues (but still stops the voice line), and a mouse click inside the
// chat leaves no chat button focused, so a later Space cannot re-press the X or a choice.
// The methods under test are lifted out of the source and run against a jsdom page.
// Run with: node test/js/person-chat-space-and-focus.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

console.log = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/person-chat/person-chat-minigame.js'), 'utf8');
function method(name, params) {
    const m = src.match(new RegExp(`\\n    ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    return new Function(...Object.keys(params), `return function (${m[1]}) {\n${m[2]}\n};`)(...Object.values(params));
}

function page(withChoices) {
    const dom = new JSDOM('<div id="chat"><button id="x">X</button><div id="choices"></div></div><button id="outside">o</button>');
    const { document } = dom.window;
    if (withChoices) document.getElementById('choices').innerHTML = '<button class="person-chat-choice-button" data-index="0">1. Yes</button>';
    return { dom, document, chat: document.getElementById('chat') };
}
function fake(document, chat, calls) {
    return {
        container: chat, gameState: { isActive: true },
        ttsManager: { stop() { calls.push('tts.stop'); } },
        ui: { getChoiceButtons: () => Array.from(chat.querySelectorAll('.person-chat-choice-button')) },
        handleContinueButtonClick() { calls.push('continue'); },
        handleChoice(i) { calls.push('choice' + i); }
    };
}
const space = () => ({ key: ' ', code: 'Space', target: { tagName: 'DIV' }, preventDefault() {}, stopPropagation() {} });

test('Space with choices visible does not continue, and stops the voice', () => {
    const { document, chat } = page(true); const calls = [];
    const self = fake(document, chat, calls);
    method('onChatKeydown', {}).call(self, space());
    assert.deepEqual(calls, ['tts.stop']);
});

test('Space with no choices continues; a number key picks a visible choice', () => {
    const a = page(false); const calls = [];
    method('onChatKeydown', {}).call(fake(a.document, a.chat, calls), space());
    assert.deepEqual(calls, ['continue']);
    const b = page(true); const calls2 = [];
    method('onChatKeydown', {}).call(fake(b.document, b.chat, calls2), { key: '1', code: 'Digit1', target: { tagName: 'DIV' }, preventDefault() {}, stopPropagation() {} });
    assert.deepEqual(calls2, ['choice0']);
});

test('a mouse click inside the chat leaves no chat button focused; a keyboard click keeps focus', () => {
    const { dom, document, chat } = page(true);
    const blur = method('blurChatButtonAfterPointer', { document });
    const self = fake(document, chat, []);
    const choice = chat.querySelector('.person-chat-choice-button');
    choice.focus();
    assert.equal(document.activeElement, choice);
    blur.call(self, { detail: 1 });
    assert.notEqual(document.activeElement, choice, 'mouse click: blurred');
    document.getElementById('x').focus();
    blur.call(self, { detail: 0 });
    assert.equal(document.activeElement, document.getElementById('x'), 'keyboard-triggered click: focus kept');
    document.getElementById('outside').focus();
    blur.call(self, { detail: 1 });
    assert.equal(document.activeElement, document.getElementById('outside'), 'a button outside the chat is left alone');
    dom.window.close();
});

test('the listeners are wired: keydown goes to onChatKeydown, chat clicks to the blur', () => {
    const body = src.slice(src.indexOf('    setupEventListeners() {'));
    assert.match(body, /addEventListener\(window, 'keydown', \(e\) => this\.onChatKeydown\(e\)\)/);
    assert.match(body, /addEventListener\(this\.container, 'click', \(e\) => this\.blurChatButtonAfterPointer\(e\), \{ capture: true \}\)/);
});
