// A pending "Call back" survives what a player can do between missing a call and ringing back: decline,
// ring out, hang up early (twice running), another contact ringing, being answered or missed in between,
// and a reload in each state. Then the ways it does go, pinned so a change to them is noticed.
// Same ringer harness as phone-hangup-callback.test.mjs. Run with plain node.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/phone-chat/phone-ringer.js'), 'utf8');
const { createPhoneRinger, RING_TIMEOUT_MS } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

function setup(over = {}) {
    let t = 1000;
    let seq = 0;
    let timers = [];
    let deferred = [];
    const clock = {
        now: () => t,
        setTimeout(fn, ms) { const id = ++seq; timers.push({ id, at: t + ms, fn }); return id; },
        clearTimeout(id) { timers = timers.filter((x) => x.id !== id); },
        defer: (f) => deferred.push(f),
        flush() { const d = deferred; deferred = []; d.forEach((f) => f()); },
        run(ms) {
            let left = ms;
            while (left > 0) {
                const step = Math.min(250, left);
                t += step; left -= step;
                for (;;) {
                    const due = timers.filter((x) => x.at <= t).sort((a, b) => a.at - b.at)[0];
                    if (!due) break;
                    timers = timers.filter((x) => x !== due);
                    due.fn();
                }
                clock.flush();
            }
        },
    };
    const log = [];
    const w = { openBlocked: false, ringBlocked: false, minigame: false, callOpen: false, ringerCallId: null,
        covers: () => false, names: { ceo: 'The CEO', other: 'Other' }, ...over };
    const adapter = {
        ringBlocked: () => w.ringBlocked, openBlocked: () => w.openBlocked,
        conversationOpen: () => false, minigameOpen: () => w.minigame, knockedOut: () => false,
        isPaused: () => false, lastHitAt: () => null, outgoingActive: () => false,
        callMinigameOpen: () => w.callOpen, openCallId: () => w.ringerCallId,
        openCall(offer, info) { w.callOpen = true; w.ringerCallId = info.ringerCall.id; log.push(['openCall', offer.knot, info]); return true; },
        putAside: () => null, reopen() {}, dropDisplaced() {},
        showBanner() {}, hideBanner() {}, showPill() {}, hidePill() {}, ringtone() {}, vibrate() {},
        toast(text) { log.push(['toast', text]); },
        displayName: (id) => w.names[id] || null,
        emit(name, data) { log.push(['emit', name, data]); }, setGlobal() {},
        savePendingCall(id, slot) { log.push(['saveSlot', id, slot ? JSON.parse(JSON.stringify(slot)) : null]); },
        onOutcome(kind, o, extra) { log.push(['outcome', kind, o.npcId, extra]); },
        voicemail() {}, callbackChanged(id) { log.push(['callbackChanged', id]); },
        ringConditionHolds: () => (w.ringHolds ? w.ringHolds() : true),
        authoredCallCovers: (npcId, knot) => w.covers(npcId, knot),
    };
    const ringer = createPhoneRinger({ adapter, clock });
    const all = (n) => log.filter((e) => e[0] === n);
    const lastSlot = (id) => [...log].reverse().find((e) => e[0] === 'saveSlot' && e[1] === id)?.[2];
    return { ringer, clock, log, w, all, lastSlot };
}
const offer = (extra = {}) => ({ npcId: 'ceo', knot: 'ring_call', callLabel: 'Boss', ...extra });
const endCall = (s, info, who = 'ceo') => { const r = s.ringer.callEnded(who, { id: s.w.ringerCallId, ...info }); s.clock.flush(); s.w.callOpen = false; return r; };
const answered = (s, extra) => {
    s.ringer.offer(offer(extra));
    s.ringer.answer('ceo');
    s.clock.run(600);
    assert.equal(s.ringer.stateOf('ceo'), 'connected');
};
const hungUp = { endedByCall: true, hungUpEarly: true };
const clone = (x) => JSON.parse(JSON.stringify(x));

const redial = (s) => {
    assert.equal(s.ringer.dial('ceo', { knot: 'ring_call', callLabel: 'Boss' }, { callback: true }), 'dialling');
    s.ringer.outgoingConnected('ceo', s.w.ringerCallId);
    assert.equal(s.ringer.callbackFor('ceo'), null, 'spent while connected');
};
/** Every way the call can be left unheard. */
const LEAVE = {
    declined: (s, x) => { s.ringer.offer(offer(x)); s.ringer.decline('ceo'); },
    'rung out': (s, x) => { s.ringer.offer(offer(x)); s.clock.run(RING_TIMEOUT_MS + 500); },
    'hung up early': (s, x) => { answered(s, x); endCall(s, hungUp); },
    'hung up early twice': (s, x) => { answered(s, x); endCall(s, hungUp); redial(s); endCall(s, hungUp); },
    'closed by something else': (s, x) => { answered(s, x); endCall(s, {}); },
};
/** Another contact's call, however it goes. */
const OTHER = {
    'other declined': (s) => { s.ringer.offer(offer({ npcId: 'other', knot: 'o' })); s.ringer.decline('other'); },
    'other rings out': (s) => { s.ringer.offer(offer({ npcId: 'other', knot: 'o' })); s.clock.run(RING_TIMEOUT_MS + 500); },
    'other answered and finished': (s) => {
        s.ringer.offer(offer({ npcId: 'other', knot: 'o' })); s.ringer.answer('other'); s.clock.run(600);
        assert.equal(s.ringer.stateOf('other'), 'connected');
        endCall(s, { endedByCall: true, callFinished: true }, 'other');
    },
};
const stays = (s, why) => assert.equal(s.ringer.callbackFor('ceo')?.knot, 'ring_call', why);
/** A reload: a new ringer, given what was last saved, as npc-manager does for a callback. */
const reload = (s) => {
    const live = s.lastSlot('ceo')?.live;
    assert.equal(live?.state, 'missed', 'the callback is in the saved slot');
    const fresh = setup();
    assert.equal(fresh.ringer.restoreCallback('ceo', clone(live)), 'kept');
    return fresh;
};

for (const once of [false, true]) {
    for (const [how, leave] of Object.entries(LEAVE)) {
        test(`${once ? 'once' : 'repeatable'} call ${how}: Call back stays through other calls and reloads, and dials`, () => {
            let s = setup();
            leave(s, { once });
            stays(s, 'left');
            s = reload(s);
            stays(s, 'after a reload');
            for (const [name, other] of Object.entries(OTHER)) {
                other(s);
                stays(s, name);
                s = reload(s);
                stays(s, `${name}, then a reload`);
            }
            redial(s);
            endCall(s, hungUp);
            stays(s, 'dialled and hung up early again');
            redial(s);
            endCall(s, { endedByCall: true, callFinished: true });
            assert.equal(s.ringer.callbackFor('ceo'), null, 'heard to its end: spent');
            assert.equal(s.lastSlot('ceo'), null);
        });
    }
}

test('a reload with the call ringing or on the line leaves the callback', () => {
    for (const state of ['ringing', 'connected']) {
        const s = setup();
        if (state === 'connected') answered(s); else s.ringer.offer(offer());
        const live = s.lastSlot('ceo').live;
        assert.equal(live.state, state);
        const fresh = setup();
        fresh.ringer.missedOffline('ceo', clone(live));
        stays(fresh, state);
        stays(reload(fresh), `${state}, then a second reload`);
    }
});

test('another contact ringing while the callback is dialled: the dial goes through and the ring waits', () => {
    const s = setup();
    LEAVE.declined(s);
    s.ringer.offer(offer({ npcId: 'other', knot: 'o' }));
    redial(s);
    endCall(s, hungUp);
    stays(s, 'hung up early');
});

// ---- the ways it goes --------------------------------------------------------

test('goes: the same contact ringing on another knot takes a repeatable callback, never a once one', () => {
    for (const once of [false, true]) {
        const s = setup();
        LEAVE.declined(s, { once });
        s.ringer.offer(offer({ knot: 'later_call' }));
        s.clock.run(200);
        assert.equal(s.ringer.stateOf('ceo'), 'ringing');
        assert.equal(s.ringer.callbackFor('ceo')?.knot, once ? 'ring_call' : undefined);
        s.ringer.decline('ceo');
        assert.equal(s.ringer.callbackFor('ceo').knot, once ? 'ring_call' : 'later_call');
    }
});

test('goes: a later missed call that leaves a voicemail takes a repeatable callback, never a once one', () => {
    for (const once of [false, true]) {
        const s = setup();
        LEAVE.declined(s, { once });
        s.ringer.offer(offer({ knot: 'later_call', onMissed: 'voicemail', voicemailKnot: 'vm' }));
        s.ringer.decline('ceo');
        assert.equal(s.ringer.callbackFor('ceo')?.knot, once ? 'ring_call' : undefined);
    }
});

test('goes: ringWhile turning false while it rings leaves no callback', () => {
    let holds = true;
    const s = setup({ ringHolds: () => holds });
    s.ringer.offer(offer({ ringCondition: 'x' }));
    holds = false;
    s.clock.run(1000);
    assert.equal(s.ringer.stateOf('ceo'), null);
    assert.equal(s.ringer.callbackFor('ceo'), null);
});
