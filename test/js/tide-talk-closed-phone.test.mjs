// Tide events: a text thread refused while a scene closes talk (scenario `talkClosed`, phoneMembers).
// The real PhoneChatMinigame.openConversation and the real PhoneChatUI (render, showNotification,
// showContactList) in jsdom: the refusal shows the scenario's line on the phone screen, and the thread opens
// once untilGlobal is set, also when the scenario and globals are loaded fresh, as after a reload.
// jsdom has no layout or CSS, so this shows the words are on screen in the DOM, not how they look.
// Run with: node test/js/tide-talk-closed-phone.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
globalThis.Audio = window.Audio = function Audio() { return inert(); };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
await imp('systems/talk-closed.js');   // registers window.talkClosed
const PhoneChatUI = (await imp('minigames/phone-chat/phone-chat-ui.js')).default;
const { PhoneChatMinigame } = await imp('minigames/phone-chat/phone-chat-minigame.js');

const LINE = 'No answer. Nobody is looking at their phone.';
const SCENARIO = { talkClosed: { whenGlobal: 'deep_in', untilGlobal: 'deep_clear', line: LINE, phoneMembers: ['ann_phone'] } };
const NPCS = {
    ann_phone: { id: 'ann_phone', displayName: 'Ann', npcType: 'phone' },
    handler: { id: 'handler', displayName: 'Handler', npcType: 'phone' },
};

// A fresh page: new scenario and globals objects (a copy of the saved values) and a new phone
function load(saved) {
    window.gameScenario = JSON.parse(JSON.stringify(SCENARIO));
    window.gameState = { globalVariables: JSON.parse(JSON.stringify(saved)) };
    window.currentConversationNPCId = null;
    window.currentConversationMinigameType = null;
    document.body.innerHTML = '<div id="phone"></div>';
    const npcManager = {
        getNPC: (id) => NPCS[id],
        getNPCsByPhone: () => Object.values(NPCS),
        getConversationHistory: () => [],
    };
    const ui = new PhoneChatUI(document.getElementById('phone'), {}, npcManager);
    ui.render();
    const phone = { params: {}, gameState: { isActive: true }, npcManager, ui, phoneId: 'player_phone', inkEngine: {}, _resetSkip() {} };
    const opened = [];
    const show = ui.showConversation.bind(ui);
    // The thread view is real; dropping this.conversation then ends the open as stale, before the ink story loads
    ui.showConversation = (id) => { opened.push(id); show(id); phone.conversation = null; };
    const open = (id) => PhoneChatMinigame.prototype.openConversation.call(phone, id);
    return { ui, phone, opened, open };
}

// The toast's text, only if nothing from it up to the page is hidden
function visibleToasts() {
    return [...document.querySelectorAll('.phone-notification')].filter((el) => {
        for (let n = el; n; n = n.parentElement) if (n.hidden || n.style.display === 'none') return false;
        return true;
    }).map((el) => el.textContent);
}

async function assertRefused(t) {
    await t.open('ann_phone');
    assert.deepEqual(t.opened, [], 'the thread does not open');
    assert.equal(t.ui.getCurrentView(), 'contact-list');
    assert.equal(window.currentConversationNPCId, null);
    assert.deepEqual(visibleToasts(), [LINE]);
    assert.ok(document.querySelector('.phone-screen > .phone-notification'), 'on the phone screen, outside the two views');
}

async function assertOpens(t, id = 'ann_phone') {
    await t.open(id);
    assert.deepEqual(t.opened, [id]);
    assert.equal(t.ui.getCurrentView(), 'conversation');
    assert.deepEqual(visibleToasts(), []);
}

test('closed: the listed thread is refused and the player sees the scenario line', async () => {
    await assertRefused(load({ deep_in: true, deep_clear: false }));
});

test('closed: a contact not listed still opens', async () => {
    await assertOpens(load({ deep_in: true, deep_clear: false }), 'handler');
});

test('untilGlobal set in the same session: the thread opens again', async () => {
    const t = load({ deep_in: true, deep_clear: false });
    await assertRefused(t);
    window.gameState.globalVariables.deep_clear = true;
    document.querySelector('.phone-notification').remove();   // the toast's own two seconds are up
    await assertOpens(t);
});

test('after a reload: still refused while closed, open once the saved globals say clear', async () => {
    await assertRefused(load({ deep_in: true, deep_clear: false }));
    await assertOpens(load({ deep_in: true, deep_clear: true }));
});
