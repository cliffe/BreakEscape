// A phone contact's `shownName`: every surface that draws the name shows it until the story global is
// true, then the real displayName. The real NPCManager and ringer (phone-ring-harness) and the real
// phone, bark, history and notification modules on jsdom.
// Run with: node test/js/phone-shown-name-surfaces.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { makeWorld, endCall, jsRoot } from './phone-ring-harness.mjs';

const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const imp = (rel) => import(pathToFileURL(join(jsRoot, rel)).href);

const REAL = 'Victor Hale';
const SHOWN = 'Unknown number';
const UNTIL = 'test_named';
const victor = (extra = {}) => ({ id: 'victor', displayName: REAL, avatar: 'victor.png', shownName: { name: SHOWN, until: UNTIL }, ...extra });
const cfg = (extra = {}) => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0, ...extra });

/** A world with the listener registered (the harness skips registerNPC) and toasts recorded. */
function world({ npc = victor(), named = false } = {}) {
    const w = makeWorld({ npcs: [npc] });
    w.win.gameState.globalVariables[UNTIL] = named;
    w.nm._watchShownName(w.nm.getNPC(npc.id));
    w.toasts = [];
    w.win.showNotification = (message, type, title, duration, opts) => w.toasts.push({ message, type, title, duration, opts });
    return w;
}
const reveal = (w) => {
    w.win.gameState.globalVariables[UNTIL] = true;
    w.dispatcher.emit(`global_variable_changed:${UNTIL}`, { value: true });
};
const ring = async (w, extra, id = 'victor') => { w.nm._handleEventMapping(id, 'room_entered', cfg(extra), {}); await w.advance(300); };
const text = (sel) => document.querySelector(sel)?.textContent;
const attr = (sel, name) => document.querySelector(sel)?.getAttribute(name);
const layerText = () => document.querySelector('#phone-ring-layer')?.textContent || '';
const openPanel = (w, type) => { w.fw.currentMinigame = { _sceneType: type, params: {}, _ending: false }; w.win.phoneRinger.onMinigameStarted?.(type, {}); };
const noRealName = (s, what) => assert.ok(!s.includes(REAL), `${what} shows the real name: ${s}`);

// ---- 1. the ringer -------------------------------------------------------------------------------------

test('ringing: the banner, its Answer label and its picture use the shown name', async () => {
    const w = world();
    try {
        await ring(w);
        assert.equal(text('.incoming-call-name'), SHOWN);
        assert.equal(attr('.incoming-call-answer', 'aria-label'), `Answer call from ${SHOWN}`);
        assert.equal(document.querySelector('.incoming-call-avatar img'), null, 'the face is hidden with the name');
        noRealName(document.querySelector('#phone-ring-layer').innerHTML, 'the ring layer');
    } finally { w.restore(); }
});

test('answered: the call opens under the shown name', async () => {
    const w = world();
    try {
        await ring(w);
        w.click('.incoming-call-answer');
        await w.advance(2000);
        assert.equal(w.calls.started.find((c) => c.type === 'phone-chat').params.title, SHOWN);
    } finally { w.restore(); }
});

test('a withheld ring still says "No caller ID" and its pill "Caller"', async () => {
    const w = world();
    try {
        await ring(w, { ring: { withheld: true } });
        assert.equal(text('.incoming-call-name'), 'No caller ID');
        assert.equal(attr('.incoming-call-answer', 'aria-label'), 'Answer call from No caller ID');
        noRealName(layerText(), 'the withheld banner');
        assert.ok(!layerText().includes(SHOWN));
    } finally { w.restore(); }
    const w2 = world();
    try {
        openPanel(w2, 'person-chat');
        await ring(w2, { ring: { withheld: true } });
        assert.equal(text('.incoming-call-waiting .incoming-call-status'), 'Caller · call waiting');
    } finally { w2.restore(); }
});

test('a call waiting while a panel is open: the pill uses the shown name, then the real one', async () => {
    const w = world();
    try {
        openPanel(w, 'person-chat');
        await ring(w);
        assert.equal(text('.incoming-call-waiting .incoming-call-status'), `${SHOWN} · call waiting`);
        noRealName(layerText(), 'the pill');
        reveal(w);
        await w.advance(100);
        assert.equal(text('.incoming-call-waiting .incoming-call-status'), `${REAL} · call waiting`);
    } finally { w.restore(); }
});

// ---- 1b. the ringer's toasts ------------------------------------------------------------------------------

/** The toast names the shown name now, and its refresh names the real one after the reveal. */
function namedToast(w, t, build) {
    assert.ok(t, `no toast; got ${JSON.stringify(w.toasts.map((x) => x.message))}`);
    assert.equal(t.message, build(SHOWN));
    assert.equal(t.opts.refresh().message, build(SHOWN), 'refresh before the reveal');
    reveal(w);
    assert.equal(t.opts.refresh().message, build(REAL), 'refresh after the reveal');
}

test('the fight toast: shown name, refresh, and staleIf matched on the shown name', async () => {
    const w = world();
    try {
        w.win.playerInCombat = () => true;
        await ring(w);
        const t = w.toasts.find((x) => /is calling/.test(x.message));
        assert.equal(t?.opts.staleIf(), false, 'still queued');
        namedToast(w, t, (n) => `${n} is calling. It rings when the fight is over.`);
    } finally { w.restore(); }
});

test('the rang-off toast and the missed row: shown name in the toast, no name in the row', async () => {
    const w = world();
    try {
        openPanel(w, 'lockpick');
        await ring(w);
        w.click('.incoming-call-answer');
        await w.advance(1000);
        assert.equal(text('.incoming-call-hold .incoming-call-status'), `${SHOWN} · on hold · close this to talk`);
        await w.advance(100000);
        const t = w.toasts.find((x) => /rang off/.test(x.message));
        noRealName(JSON.stringify(w.nm.conversationHistory.get('victor') || []), 'the thread rows');
        namedToast(w, t, (n) => `${n} rang off. Call back from the thread.`);
    } finally { w.restore(); }
});

test('the call-ended-early toast: shown name and refresh', async () => {
    const w = world();
    try {
        await ring(w);
        w.click('.incoming-call-answer');
        await w.advance(2000);
        endCall(w, { _endedByCall: true, _hungUpEarly: true });
        await w.advance(500);
        const t = w.toasts.find((x) => /Call ended early/.test(x.message));
        namedToast(w, t, (n) => `Call ended early. Call ${n} back from the phone.`);
    } finally { w.restore(); }
});

test('the missed-call toast after a reload: shown name and refresh; the callback button label too', async () => {
    const first = world();
    let saved;
    try {
        await ring(first);
        saved = JSON.parse(JSON.stringify(first.nm.exportPhoneState()));
    } finally { first.restore(); }
    const w = world();
    try {
        w.nm.restorePhoneState(saved);
        w.dispatcher.emit('game_loaded', {});
        await w.advance(500);
        const t = w.toasts.find((x) => /Missed call from/.test(x.message));
        const phone = { _sceneType: 'phone-chat', _ending: false, phoneId: 'player_phone', gameState: { isActive: true },
            params: { phoneId: 'player_phone' }, currentNPCId: 'victor', showIncomingCall() {}, hideIncomingCall() {}, _refreshCallButton() {} };
        w.fw.currentMinigame = phone;
        w.win.phoneRinger.registerPhone(phone);
        const button = () => w.ringer.callButtonFor('victor', phone);
        assert.equal(button()?.ariaLabel, `Call ${SHOWN} back`);
        namedToast(w, t, (n) => `Missed call from ${n}.`);
        assert.equal(button().ariaLabel, `Call ${REAL} back`);
    } finally { w.restore(); }
});

test('the voicemail toast: shown name and refresh; withheld names nobody', async () => {
    const w = world();
    try {
        w.nm._voicemailDeps = async () => ({ Conversation: { runVoicemail: async () => ({ ran: true }) }, InkEngine: class {}, processGameActionTags() {} });
        await w.nm.runVoicemail('victor', 'ring_vm', { withheld: true });
        assert.equal(w.toasts.at(-1).message, 'New voicemail');
        assert.equal(w.toasts.at(-1).opts?.refresh?.().message ?? 'New voicemail', 'New voicemail');
        await w.nm.runVoicemail('victor', 'ring_vm');
        namedToast(w, w.toasts.at(-1), (n) => `New voicemail from ${n}`);
    } finally { w.restore(); }
});
