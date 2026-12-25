// After a keyboard pick the next reply group has focus; Tab from it reaches reply 1, not the panel's
// first control ("End call" in a call: Enter there hung up, live 844x390). Real manager, real phone UI method.
// Run with: node --max-old-space-size=2048 test/js/phone-reply-group-tab.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { MinigameScene } = await imp('minigames/framework/base-minigame.js');
const { MinigameFramework: MF } = await imp('minigames/framework/minigame-manager.js');

const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-ui.js'), 'utf8');
const method = src.match(/^    _watchReplyGroupTab\(box\) \{[\s\S]*?^    \}$/m)[0];
const watch = new Function(`return ({ ${method} })._watchReplyGroupTab;`)();

class Call extends MinigameScene {
    init() {
        super.init();
        this.gameContainer.innerHTML = '<button id="end">End call</button>'
            + '<div id="box" role="group" tabindex="-1"><button class="choice-button" id="r1">1</button>'
            + '<button class="choice-button" id="r2">2</button></div><button id="after">After</button>';
        watch(document.getElementById('box'));
    }
}
MF.registerScene('call', Call);
const el = (id) => document.getElementById(id);
function press(key, opts = {}) {
    const ev = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts });
    (document.activeElement || document.body).dispatchEvent(ev);
    return ev;
}
const open = () => { MF.startMinigame('call', null, {}); el('box').focus(); assert.equal(document.activeElement?.id, 'box'); };
const close = () => { MF.forceCloseMinigame(); MF.currentMinigame = null; };

test('Tab from the group reaches reply 1, then reply 2, then the trap carries on', () => {
    open();
    const seen = [];
    for (let i = 0; i < 3; i++) { assert.equal(press('Tab').defaultPrevented, true); seen.push(document.activeElement.id); }
    assert.deepEqual(seen, ['r1', 'r2', 'after']);
    close();
});

test('Shift+Tab and every other key are left alone', () => {
    open();
    for (const key of ['Enter', ' ', '1', 'ArrowDown']) assert.equal(press(key).defaultPrevented, false, key);
    assert.equal(document.activeElement.id, 'box');
    press('Tab', { shiftKey: true });
    assert.notEqual(document.activeElement.id, 'r1');
    assert.ok(MF.currentMinigame.container.contains(document.activeElement));
    close();
});

test('it works again when the group gets focus a second time, and lets go when the group is removed', () => {
    open();
    press('Tab');
    el('box').focus();
    press('Tab');
    assert.equal(document.activeElement.id, 'r1');
    el('box').focus();
    close();
    const ev = press('Tab');
    assert.equal(ev.defaultPrevented, false);
});

test('an empty group leaves Tab to the trap', () => {
    open();
    el('box').innerHTML = '';
    press('Tab');
    assert.ok(MF.currentMinigame.container.contains(document.activeElement));
    assert.notEqual(document.activeElement.id, 'box');
    close();
});
