// A call the player answers over another contact's reply menu opens at once, and the thread comes back with
// that menu and nothing said twice. The real phone-chat-minigame.js, its UI and ink, on the ringer harness;
// only the call's own screen is the harness stub. Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { makeWorld, endCall, jsRoot } from './phone-ring-harness.mjs';

const inkDir = join(jsRoot, '../../../scenarios/test_call_after_end/ink');
const story = (name) => JSON.parse(readFileSync(join(inkDir, `${name}.json`), 'utf8').replace(/^\uFEFF/, ''));

// What the phone modules expect of a page at import time
makeWorld().restore();
const silent = () => new Proxy(function () {}, {
    get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : silent()),
    apply: () => silent(), construct: () => silent(),
});
for (const k of ['HTMLElement', 'Node', 'Event', 'KeyboardEvent', 'MouseEvent']) globalThis[k] = window[k];
globalThis.AudioContext = window.AudioContext = silent();
globalThis.Audio = window.Audio = silent();
window.Element.prototype.scrollIntoView = () => {};
globalThis.inkjs = window.inkjs = createRequire(import.meta.url)(join(jsRoot, '../assets/vendor/ink.js'));
const quiet = console.error;
console.error = () => {};   // the imports complain about the missing game id and CSRF token
const { PhoneChatMinigame } = await import('../../public/break_escape/js/minigames/phone-chat/phone-chat-minigame.js');
console.error = quiet;

let w;
afterEach(() => w?.restore());

/** The player's phone open on Vector's thread, after one exchange, so the conversation is under way. */
async function phoneOnVector() {
    w = makeWorld({ npcs: [
        { id: 'agent_vector', displayName: 'Agent Vector', currentKnot: 'hub', storyJSON: story('vector_line') },
        { id: 'test_desk', displayName: 'Test Desk', currentKnot: 'hub', storyJSON: story('desk_call') },
    ] });
    w.win.inkjs = globalThis.inkjs;
    w.win.playerInCombat = () => false;
    w.win.showNotification = () => {};
    const stubStart = w.fw.startMinigame.bind(w.fw);
    const stubEnd = w.fw.endMinigame.bind(w.fw);
    w.phones = [];
    w.fw.startMinigame = function (type, container, params) {
        if (type !== 'phone-chat' || params.ringerCall) return stubStart(type, container, params);
        if (this.currentMinigame) this.endMinigame(false, null);
        const host = document.createElement('div');
        document.body.appendChild(host);
        const mg = new PhoneChatMinigame(host, params);
        mg._sceneType = type;
        this.currentMinigame = mg;
        w.phones.push(mg);
        mg.init();
        mg.start();
        return mg;
    };
    w.fw.endMinigame = function (success) {
        const m = this.currentMinigame;
        if (m instanceof PhoneChatMinigame && !m._ending) { m.cleanup(); m.container.remove(); }
        stubEnd(success);
    };
    w.fw.startMinigame('phone-chat', null, { phoneId: 'player_phone', npcId: 'agent_vector' });
    await w.advance(4000);
    assert.deepEqual(replies(), ['Anything new?']);
    return w.fw.currentMinigame;
}

const el = (sel) => w.fw.currentMinigame?.container?.querySelector(sel);
const all = (sel) => [...(w.fw.currentMinigame?.container?.querySelectorAll(sel) || [])];
const replies = () => all('.choice-button').map((b) => b.textContent.trim().replace(/^\d+\.\s*/, ''));
const bubbles = () => all('.message-bubble').map((b) => b.textContent.replace(/\s+/g, ' ').trim());
const lines = () => w.nm.getConversationHistory('agent_vector').map((m) => `${m.type}: ${m.text}`);
const ringDesk = () => w.win.phoneRinger.offer({ npcId: 'test_desk', knot: 'desk_ring', ring: true });
const calls = () => w.calls.started.filter((s) => s.params?.ringerCall);
async function takeReply() {
    el('.choice-button').click();
}

test('Answer over a reply menu connects at once, and the menu is back after the call', async () => {
    const phone = await phoneOnVector();
    await takeReply();
    await w.advance(6000);
    const before = { lines: lines(), bubbles: bubbles(), replies: replies() };
    assert.deepEqual(before.replies, ['Anything new?'], 'the menu is up');
    assert.equal(before.lines.filter((l) => /Nothing from here/.test(l)).length, 1);

    ringDesk();
    await w.advance(500);
    el('.phone-incoming-call-answer').click();
    await w.advance(1000);
    assert.equal(calls().length, 1, 'the call is open within a second of Answer');
    assert.equal(w.fw.currentMinigame.params.npcId, 'test_desk');
    assert.equal(phone.params._closingForCall, true);

    endCall(w);
    await w.advance(4000);
    const back = w.fw.currentMinigame;
    assert.ok(back instanceof PhoneChatMinigame && back !== phone, 'the phone came back');
    assert.equal(back.currentNPCId, 'agent_vector');
    assert.deepEqual(replies(), before.replies, 'the reply menu is there');
    assert.deepEqual(lines(), before.lines, 'nothing said twice in the thread');
    assert.deepEqual(bubbles(), before.bubbles, 'nothing said twice on screen');

    // and the conversation goes on from there
    await takeReply();
    await w.advance(6000);
    assert.equal(lines().filter((l) => /Nothing from here/.test(l)).length, 2);
    assert.deepEqual(replies(), ['Anything new?']);
});

test('Answer while a reply is still coming waits for it, says so, then connects', async () => {
    const phone = await phoneOnVector();
    await takeReply();
    await w.advance(50);
    assert.equal(phone.incomingCallReplyBusy(), true, 'the reply is still on its way');
    ringDesk();
    await w.advance(50);
    el('.phone-incoming-call-answer').click();
    await w.advance(50);
    assert.equal(calls().length, 0, 'held for the message');
    const strip = el('.phone-incoming-call-held');
    assert.equal(strip.querySelector('.phone-incoming-call-held-text').textContent,
        'Test Desk is on the line. The call opens when this message ends.');
    assert.equal(strip.getAttribute('aria-label'), 'Test Desk is on the line');
    await w.advance(6000);
    assert.equal(calls().length, 1, 'open once the message ended, not after 20 s');

    endCall(w);
    await w.advance(4000);
    assert.deepEqual(replies(), ['Anything new?']);
    assert.equal(lines().filter((l) => /Nothing from here/.test(l)).length, 1);
    assert.equal(bubbles().filter((l) => /Nothing from here/.test(l)).length, 1);
});
