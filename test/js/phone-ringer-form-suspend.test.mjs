// A ringer call whose phone is suspended under a form it opened (#helpdesk_request,
// #trigger_minigame) is still the same call: the form is the open minigame and the phone waits in
// its returnTo._parentParams. The M2 backstop (checkCallGone) must not read that as a lost call
// and finish it; a form forced shut releases the call through the phone's end report instead.
// Real phone-ringer-dom.js and phone-ringer.js on the shared jsdom harness (phone-ring-harness.mjs).
// Run with: node --test test/js/phone-ringer-form-suspend.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const npc = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const ringConfig = { handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 };

/** A call that rang, was answered and is open as a phone-chat. */
async function connectedCall() {
    const w = makeWorld({ npcs: [npc] });
    w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig, {});
    await w.advance(300);
    w.click('.incoming-call-answer');
    await w.advance(1500);
    assert.equal(w.ringer.stateOf('caller'), 'connected');
    const phone = w.fw.currentMinigame;
    assert.equal(phone._sceneType, 'phone-chat');
    assert.ok(phone.params.ringerCall.id);
    return { w, phone };
}

/** The phone hands over to a form, as minigame-manager does for a suspended parent: no end hook. */
function suspendUnderForm(w, phone, { linked = true } = {}) {
    phone.params.suspended = true;
    phone._suspendedForChild = true;
    phone._ending = true;
    const form = { _sceneType: 'helpdesk-form', _ending: false, params: { returnTo: linked ? { sceneType: 'phone-chat', _parentParams: phone.params } : { sceneType: 'phone-chat' } } };
    w.fw.currentMinigame = form;
    return form;
}

test('a call suspended under its own form is not finished by the call-gone backstop', async () => {
    const { w, phone } = await connectedCall();
    try {
        suspendUnderForm(w, phone);
        await w.advance(4000);   // well past CALL_GONE_AFTER_MS (6 ticks)
        assert.equal(w.ringer.stateOf('caller'), 'connected', 'the call is still on while the form is open');
        assert.equal(w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed:caller').length, 0);
    } finally { w.restore(); }
});

test('control: an unrelated minigame over the call still ends it after the backstop wait', async () => {
    const { w, phone } = await connectedCall();
    try {
        suspendUnderForm(w, phone, { linked: false });
        await w.advance(4000);
        assert.equal(w.ringer.stateOf('caller'), null, 'no link to this call: gone');
    } finally { w.restore(); }
});

test('a form forced shut: the phone\'s release report ends the call as an abnormal close (missed)', async () => {
    const { w, phone } = await connectedCall();
    try {
        suspendUnderForm(w, phone);
        await w.advance(500);
        assert.equal(w.ringer.stateOf('caller'), 'connected');
        // the form is forced shut and the phone is released (phone-chat _releaseAfterFormClose)
        w.fw.currentMinigame = null;
        phone.params.suspended = false;
        phone._suspendedForChild = false;
        w.win.phoneRinger.onMinigameEnded(phone);
        await w.advance(200);
        assert.equal(w.ringer.stateOf('caller'), null, 'the call is over, not left mid-knot');
        assert.equal(w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed:caller').length, 1);
    } finally { w.restore(); }
});
