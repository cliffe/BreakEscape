// A call still owed is easy to find: ring-out and decline show the same "Missed call" toast with Call back
// (left out while the caller's phone already shows it), owesCallBack answers for the contact list's mark,
// and an open list is redrawn when a callback comes or goes. The real npc-manager and phone-ringer-dom.
// Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, endCall } from './phone-ring-harness.mjs';

const CEO = { id: 'ceo', displayName: 'The CEO' };
const RING_OUT_MS = 40000;   // longer than the ringing takes

async function world(t, npcs = [CEO]) {
    const w = makeWorld({ npcs });
    t.after(w.restore);
    w.toasts = [];
    w.win.showNotification = (text, type, title, ms, opts) => w.toasts.push({ text, type, title, opts });
    w.offer = (extra = {}) => w.win.phoneRinger.offer({ npcId: 'ceo', knot: 'ring_call', ring: true, ...extra });
    w.openPhone = (thread, view) => {
        const ui = { currentView: view, refreshes: 0, refreshContactList() { this.refreshes++; w.owedAtRefresh = w.win.phoneRinger.owesCallBack('ceo'); } };
        const m = { _sceneType: 'phone-chat', params: {}, phoneId: 'player_phone', currentNPCId: thread, gameState: { isActive: true }, ui };
        w.fw.currentMinigame = m;
        w.win.phoneRinger.registerPhone(m);
        return m;
    };
    return w;
}

test('ring-out and decline show the same toast, with a Call back that goes stale with the callback', async (t) => {
    const a = await world(t);
    a.offer();
    a.win.phoneRinger.decline('ceo');
    assert.equal(a.toasts.length, 1);
    assert.equal(a.toasts[0].text, 'Missed call from The CEO.');
    assert.equal(a.toasts[0].opts.action.label, 'Call back');
    assert.equal(a.toasts[0].opts.staleIf(), false);
    assert.equal(a.win.phoneRinger.owesCallBack('ceo'), true);
    a.win.phoneRinger.clearStaleCallback('ceo');
    assert.equal(a.toasts[0].opts.staleIf(), true);
    assert.equal(a.win.phoneRinger.owesCallBack('ceo'), false);

    a.offer();
    await a.advance(RING_OUT_MS);
    assert.equal(a.toasts.length, 2);
    assert.equal(a.toasts[1].text, a.toasts[0].text);
    assert.equal(a.toasts[1].opts.action.label, 'Call back');
    // The button dials the owed call: the closed phone opens on the caller's thread
    a.toasts[1].opts.action.onPress();
    assert.equal(a.calls.started.at(-1).params.npcId, 'ceo');
});

test('a withheld caller cannot be rung back: no toast, nothing owed', async (t) => {
    const w = await world(t);
    w.offer({ ring: { withheld: true } });
    w.win.phoneRinger.decline('ceo');
    assert.equal(w.toasts.length, 0);
    assert.equal(w.win.phoneRinger.owesCallBack('ceo'), false);
});

test("no toast while the caller's phone shows its list or the caller's thread; another thread still gets it", async (t) => {
    for (const [thread, view, want] of [[null, 'contact-list', 0], ['ceo', 'conversation', 0], ['bob', 'conversation', 1]]) {
        const w = await world(t, [CEO, { id: 'bob', displayName: 'Bob' }]);
        w.openPhone(thread, view);
        w.offer();
        assert.equal(w.win.phoneRinger.decline('ceo'), true);
        assert.equal(w.toasts.length, want, `${thread} ${view}`);
        assert.equal(w.win.phoneRinger.owesCallBack('ceo'), true);
        w.restore();
    }
});

test('an open contact list is redrawn when the callback comes and when it goes', async (t) => {
    const w = await world(t);
    const m = w.openPhone(null, 'contact-list');
    w.offer();
    w.win.phoneRinger.decline('ceo');
    await w.advance(50);
    assert.ok(m.ui.refreshes >= 1);
    assert.equal(w.owedAtRefresh, true);
    w.win.phoneRinger.clearStaleCallback('ceo');
    await w.advance(50);
    assert.equal(w.owedAtRefresh, false);
});

test('a callback whose callbackWhen no longer holds is not owed, and asking from a redraw does not loop', async (t) => {
    const w = await world(t);
    w.win.gameState.globalVariables.door_shut = true;
    const m = w.openPhone(null, 'contact-list');
    w.offer({ ring: { callbackWhen: 'globalVars.door_shut === true' } });
    w.win.phoneRinger.decline('ceo');
    await w.advance(50);
    assert.equal(w.owedAtRefresh, true);
    w.win.gameState.globalVariables.door_shut = false;
    m.ui.refreshes = 0;
    m.ui.refreshContactList();
    await w.advance(200);
    assert.equal(w.owedAtRefresh, false);
    assert.equal(m.ui.refreshes, 2, 'the redraw that found it, and the one its clearing asked for');
});

test('a ring whose callbackWhen already fails when it is declined or rings out shows no toast', async (t) => {
    for (const how of ['decline', 'ring out']) {
        const w = await world(t);
        w.win.gameState.globalVariables.door_shut = false;
        w.offer({ ring: { callbackWhen: 'globalVars.door_shut === true' } });
        if (how === 'decline') w.win.phoneRinger.decline('ceo');
        await w.advance(RING_OUT_MS);
        assert.equal(w.win.phoneRinger.stateOf('ceo') || 'none', 'none', how);
        assert.deepEqual(w.toasts.map(x => x.text), [], how);
        w.restore();
    }
});

test('a held toast goes stale, and an open list loses its mark, when callbackWhen stops holding', async (t) => {
    const w = await world(t);
    w.win.gameState.globalVariables.door_shut = true;
    w.offer({ ring: { callbackWhen: 'globalVars.door_shut === true' } });
    w.win.phoneRinger.decline('ceo');
    await w.advance(50);
    assert.equal(w.toasts.length, 1);
    assert.equal(w.toasts[0].opts.staleIf(), false);
    const m = w.openPhone(null, 'contact-list');
    w.win.gameState.globalVariables.door_shut = false;
    w.win.eventDispatcher.emit('global_variable_changed:door_shut', { name: 'door_shut', value: false });
    await w.advance(50);
    assert.equal(m.ui.refreshes, 1);
    assert.equal(w.owedAtRefresh, false);
    assert.equal(w.toasts[0].opts.staleIf(), true);
});

test('a call hung up before its story finished is owed; a finished one is not', async (t) => {
    for (const early of [true, false]) {
        const w = await world(t);
        w.offer();
        w.win.phoneRinger.answer('ceo');
        await w.advance(1500);
        assert.equal(w.win.phoneRinger.stateOf('ceo'), 'connected');
        endCall(w, early ? { _endedByCall: true, _hungUpEarly: true } : { _callFinished: true });
        await w.advance(50);
        assert.equal(w.win.phoneRinger.owesCallBack('ceo'), early);
        w.restore();
    }
});

test('the toast goes, shown or held, once the phone shows its list or that contact', async (t) => {
    const cases = [
        [{ phoneId: 'player_phone' }, true], [{ phoneId: null }, true], [{ npcId: 'ceo' }, true],
        [{ phoneId: 'desk_phone' }, false], [{ npcId: 'someone_else' }, false]
    ];
    for (const [what, gone] of cases) {
        const w = await world(t);
        const removed = [];
        const handle = { toast: 1 };
        const push = w.win.showNotification;
        w.win.showNotification = (...a) => { push(...a); return handle; };
        w.win.removeNotification = (h) => removed.push(h);
        w.offer();
        w.win.phoneRinger.decline('ceo');
        await w.advance(50);
        assert.equal(w.toasts.length, 1);
        w.win.phoneRinger.seenOnPhone(what);
        assert.deepEqual(removed, gone ? [handle] : [], JSON.stringify(what));
        assert.equal(w.toasts[0].opts.staleIf(), gone, JSON.stringify(what));
        assert.equal(w.win.phoneRinger.owesCallBack('ceo'), true, 'the call is still owed');
        w.win.phoneRinger.seenOnPhone(what);
        assert.equal(removed.length, gone ? 1 : 0, 'closed once');
        w.restore();
    }
});

test('a "Call ended early" toast that was held behind the call (no handle) goes too, and only that one', async (t) => {
    const w = await world(t);
    const removed = [];
    w.win.removeNotification = (el) => removed.push(el);
    const raise = w.win.showNotification;
    w.win.showNotification = (...x) => { raise(...x); return null; };   // held: no handle
    w.offer();
    w.win.phoneRinger.answer('ceo');
    await w.advance(1500);
    endCall(w, { _endedByCall: true, _hungUpEarly: true });
    await w.advance(50);
    assert.equal(w.toasts.length, 1);
    assert.match(w.toasts[0].text, /^Call ended early/);
    // Released from the hold: painted as new elements that keep the options' staleIf
    const own = { _toast: { staleIf: w.toasts[0].opts.staleIf } };
    const others = [{ _toast: { staleIf: () => false } }, { _toast: { staleIf: null } }, {}];
    const real = w.win.document.querySelectorAll;
    w.win.document.querySelectorAll = (sel) => (/notification/.test(sel) ? [others[0], own, others[1], others[2]] : real?.call(w.win.document, sel) || []);
    w.win.phoneRinger.seenOnPhone({ phoneId: 'player_phone' });
    assert.equal(removed.length, 1);
    assert.equal(removed[0], own);
    w.win.document.querySelectorAll = real;
});
