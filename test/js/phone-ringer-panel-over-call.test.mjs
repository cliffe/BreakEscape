// A call held under a Notepad or Casebook panel (the phone suspended, the panel carrying
// returnTo._parentParams) is still the same call: the call-gone backstop leaves it alone, a second
// ring is held and not shown over the panel, the call's running state survives the panel's close,
// and a panel forced shut releases the call. Real phone-ringer-dom.js and phone-ringer.js.
// Run with: node test/js/phone-ringer-panel-over-call.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const desk = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const other = { id: 'other', displayName: 'Caller Two', avatar: 'assets/y.png' };
const ringConfig = { handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 };

async function connectedCall() {
    const w = makeWorld({ npcs: [desk, other] });
    w.nm._handleEventMapping('caller', 'door_unlock_attempt', ringConfig, {});
    await w.advance(300);
    w.click('.incoming-call-answer');
    await w.advance(1500);
    assert.equal(w.ringer.stateOf('caller'), 'connected');
    const phone = w.fw.currentMinigame;
    assert.equal(phone._sceneType, 'phone-chat');
    return { w, phone };
}

/** The phone hands over to a panel, as minigame-manager does for a suspended parent. */
function suspendUnderPanel(w, phone, sceneType = 'notes') {
    phone.params.suspended = true;
    phone._suspendedForChild = true;
    phone._ending = true;
    const panel = { _sceneType: sceneType, _ending: false, params: { returnTo: { sceneType: 'phone-chat', onOwnClose: true, _parentParams: phone.params } } };
    w.fw.currentMinigame = panel;
    return panel;
}

test('a call held under the Notepad survives the call-gone backstop wait', async () => {
    const { w, phone } = await connectedCall();
    try {
        suspendUnderPanel(w, phone);
        await w.advance(4000);
        assert.equal(w.ringer.stateOf('caller'), 'connected');
        assert.equal(w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed:caller').length, 0);
    } finally { w.restore(); }
});

test('the same for the Casebook panel', async () => {
    const { w, phone } = await connectedCall();
    try {
        suspendUnderPanel(w, phone, 'intel-board');
        await w.advance(4000);
        assert.equal(w.ringer.stateOf('caller'), 'connected');
    } finally { w.restore(); }
});

test('(a) a second ring arriving while the panel is open is held under it, not shown over it', async () => {
    const { w, phone } = await connectedCall();
    try {
        suspendUnderPanel(w, phone);
        w.nm._handleEventMapping('other', 'door_unlock_attempt', { ...ringConfig }, {});
        await w.advance(1500);
        assert.equal(w.banner(), null, 'no ring banner over the panel');
        assert.notEqual(w.ringer.stateOf('other'), 'ringing', 'the second call is not ringing yet');
        assert.equal(w.ringer.stateOf('caller'), 'connected', 'the first call is undisturbed');
    } finally { w.restore(); }
});

test('the panel closes, the call returns: the ringer still holds that call and the second ring stays held', async () => {
    const { w, phone } = await connectedCall();
    try {
        const panel = suspendUnderPanel(w, phone);
        w.nm._handleEventMapping('other', 'door_unlock_attempt', { ...ringConfig }, {});
        await w.advance(500);
        // the panel's own close: the manager reopens the same call (a new phone instance, same ringerCall)
        phone.params.suspended = false;
        phone._suspendedForChild = false;
        phone._ending = false;
        w.fw.currentMinigame = phone;
        await w.advance(1500);
        assert.equal(w.ringer.stateOf('caller'), 'connected');
        assert.equal(w.banner(), null, 'still no second banner mid-call');
        assert.ok(panel);
    } finally { w.restore(); }
});

test('a panel forced shut: the phone\'s release report ends the call as an abnormal close', async () => {
    const { w, phone } = await connectedCall();
    try {
        suspendUnderPanel(w, phone);
        await w.advance(500);
        w.fw.currentMinigame = null;
        phone.params.suspended = false;
        phone._suspendedForChild = false;
        w.win.phoneRinger.onMinigameEnded(phone);
        await w.advance(200);
        assert.equal(w.ringer.stateOf('caller'), null);
        assert.equal(w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed:caller').length, 1);
    } finally { w.restore(); }
});

test('the held second ring shows once the call is over', async () => {
    const { w, phone } = await connectedCall();
    try {
        suspendUnderPanel(w, phone);
        w.nm._handleEventMapping('other', 'door_unlock_attempt', { ...ringConfig }, {});
        await w.advance(1000);
        assert.equal(w.banner(), null);
        w.fw.currentMinigame = null;
        phone.params.suspended = false;
        phone._suspendedForChild = false;
        w.win.phoneRinger.onMinigameEnded(phone);
        await w.advance(2500);
        assert.equal(w.ringer.stateOf('caller'), null);
        assert.equal(w.ringer.stateOf('other'), 'ringing', 'the held ring comes through after the call');
    } finally { w.restore(); }
});
