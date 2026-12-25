// m10 release play: the briefing's toast covered the "quick tutorial?" prompt, and a trophy toast
// covered CyberChef. Info and success toasts wait for the prompt's answer, from the moment the last
// opening screen closes; and opening CyberChef or a lab sheet pulls back or clears a toast already up.
// Drives the real notifications.js, tutorial-manager.js and workstation openers in jsdom.
// Run with: node test/js/toast-tutorial-prompt-workstation.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

const dom = new JSDOM(`<body><div id="notification-container"></div>
<div id="laptop-popup" style="display:none"><iframe id="cyberchef-frame"></iframe></div>
<div id="lab-popup" style="display:none"><iframe id="lab-frame"></iframe></div></body>`, { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true, writable: true });
globalThis.localStorage = dom.window.localStorage;
window.gameState = { globalVariables: {} };

const stub = (src, map) => Object.entries(map).reduce((s, [k, v]) => s.split(`'${k}'`).join(`'${dataUrl(v)}'`), src);
const T = await import(dataUrl(stub(read('systems/notifications.js'), {
    '../utils/display-dashes.js': 'export const displayDashes = (s) => s;',
    '../ui/modal-stack.js': 'export const registerModal = () => () => {};',
    '../utils/overlay-open.js': read('utils/overlay-open.js')
})));
const { TutorialManager, openingScreenUp } = await import(dataUrl(stub(read('systems/tutorial-manager.js'), { '../ui/hud-lanes.js': read('ui/hud-lanes.js') })));
const writer = read('systems/global-writer.js');
const { openCryptoWorkstation } = await import(dataUrl(stub(read('utils/crypto-workstation.js'), { '../systems/global-writer.js': writer })));
const { openLabWorkstation } = await import(dataUrl(stub(read('utils/lab-workstation.js'), { '../systems/global-writer.js': writer })));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shown = (msg) => [...document.querySelectorAll('.notification')].filter((n) => n._toast?.message === msg && !n._toast.closing);
const prompt = () => document.querySelector('.tutorial-prompt-overlay');
const RAISED = T.RECENT_TOAST_MS + 100;   // past the first-paint delay
let tm;

function reset() {
    T.clearWaitingToasts();
    T.clearExpectedPanel();
    document.getElementById('notification-container').innerHTML = '';
    prompt()?.remove();
    for (const id of ['laptop-popup', 'lab-popup']) document.getElementById(id).style.display = 'none';
    window.MinigameFramework = { currentMinigame: null };
    window.missionBriefPending = false;
    window.npcManager = null;
    tm = new TutorialManager();
    window.getTutorialManager = () => tm;
}
const ask = (delayMs) => tm.showTutorialPrompt({ delayMs, isBlocked: (capped) => openingScreenUp(window, { ignoreFlags: capped }), pollMs: 50, clearPolls: 2 });

test('a toast raised before or with the prompt waits for the answer, then shows', async () => {
    for (const button of ['tutorial-yes', 'tutorial-no']) {
        reset();
        ask(500);
        T.showNotification('New objective', 'info', 'Briefing', 5000);
        await wait(RAISED);
        assert.equal(shown('New objective').length, 0, 'held through the settle delay');
        await wait(200);
        assert.ok(prompt(), 'the prompt is up');
        T.showNotification('Second', 'success', 'Done', 5000);
        await wait(RAISED);
        assert.equal(shown('New objective').length + shown('Second').length, 0, 'nothing over the prompt');
        document.getElementById(button).click();
        await wait(900);
        assert.equal(shown('New objective').length, 1, `shown after ${button}`);
        assert.equal(shown('Second').length, 1);
    }
});

test('a toast held by the briefing does not slip out between its close and the prompt', async () => {
    reset();
    window.MinigameFramework.currentMinigame = { _sceneType: 'person-chat' };
    ask(20);
    T.showNotification('From the briefing', 'info', '', 5000);
    await wait(400);
    assert.equal(tm.isPromptAboutToShow(), false, 'the briefing itself holds the toast');
    window.MinigameFramework.currentMinigame = null;
    assert.equal(tm.isPromptAboutToShow(), true, 'at once, before the next poll');
    for (let i = 0; i < 10; i++) { await wait(60); assert.equal(shown('From the briefing').length, 0); }
    assert.ok(prompt());
    document.getElementById('tutorial-no').click();
    await wait(900);
    assert.equal(shown('From the briefing').length, 1);
});

test('a toast already up is taken off as the prompt opens and shows again once', async () => {
    reset();
    T.showNotification('Up already', 'info', '', 5000);
    await wait(RAISED);
    assert.equal(shown('Up already').length, 1);
    ask(900);
    await wait(1000);
    assert.ok(prompt());
    assert.equal(shown('Up already').length, 0);
    document.getElementById('tutorial-no').click();
    await wait(900);
    assert.equal(shown('Up already').length, 1);
});

test('warnings and errors still show at once, and a prompt removed another way holds nothing', async () => {
    reset();
    ask(0);
    await wait(30);
    assert.ok(prompt());
    T.showNotification('Alarm', 'error', '', 5000);
    T.showNotification('Careful', 'warning', '', 5000);
    assert.equal(shown('Alarm').length, 1);
    assert.equal(shown('Careful').length, 1);
    prompt().remove();
    document.getElementById('notification-container').innerHTML = '';   // room in the two-toast line
    T.showNotification('After', 'info', '', 5000);
    await wait(RAISED + 400);
    assert.equal(shown('After').length, 1);
});

for (const [name, id, open] of [
    ['CyberChef', 'laptop-popup', () => openCryptoWorkstation()],
    ['a lab sheet', 'lab-popup', () => openLabWorkstation('http://localhost/lab')]
]) {
    test(`opening ${name} pulls back a toast just shown and clears one already read`, async () => {
        reset();
        T.showNotification('Old news', 'info', '', 9000);
        await wait(RAISED + T.TOAST_MIN_READ_MS);
        T.showNotification('Trophy', 'success', 'Objective Complete!', 5000);   // still waiting to paint
        open();
        assert.equal(document.getElementById(id).style.display, 'block');
        await wait(700);
        assert.equal(shown('Old news').length + shown('Trophy').length, 0, 'nothing over it');
        document.getElementById(id).style.display = 'none';
        await wait(900);
        assert.equal(shown('Trophy').length, 1, 'shown after it closes');
        assert.equal(shown('Old news').length, 0, 'read already');
    });
}
