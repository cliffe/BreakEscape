// R3 m1: a contact's once callbacks are an ordered list: two missed once calls both stay reachable, dialling or
// clearing the head promotes the next, a save and a reload keep the list, an old single-callback save loads as before.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/phone-chat/phone-ringer.js'), 'utf8');
const { createPhoneRinger, RING_TIMEOUT_MS, CALLBACK_ONCE_MAX } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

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
        /** Step in 250 ms slices so advance() credits every one of them. */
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
        aside: null, ringHolds: true, names: { ceo: 'The CEO', other: 'Other' }, ...over };
    const adapter = {
        ringBlocked: () => w.ringBlocked,
        openBlocked: () => w.openBlocked,
        conversationOpen: () => false, minigameOpen: () => w.minigame, knockedOut: () => false,
        isPaused: () => false, lastHitAt: () => null, outgoingActive: () => false,
        callMinigameOpen: () => w.callOpen, openCallId: () => w.ringerCallId,
        openCall(offer, info) {
            log.push(['openCall', offer.npcId, offer.knot, info]);
            w.callOpen = true; w.ringerCallId = info.ringerCall.id;
            return true;
        },
        putAside(npcId) { log.push(['putAside', npcId]); return w.aside; },
        reopen(d) { log.push(['reopen', d]); },
        dropDisplaced(d) { log.push(['dropDisplaced', d]); },
        showBanner() {}, hideBanner() {}, showPill() {}, hidePill() {}, ringtone() {}, vibrate() {},
        toast(text) { log.push(['toast', text]); },
        displayName: (id) => w.names[id] || null,
        emit(name, data) { log.push(['emit', name, data]); }, setGlobal() {},
        savePendingCall(id, slot) { log.push(['saveSlot', id, slot ? JSON.parse(JSON.stringify(slot)) : null]); },
        onOutcome(kind, o, extra) { log.push(['outcome', kind, o.npcId, extra]); },
        voicemail(o, opts) { log.push(['voicemail', o.npcId, o.voicemailKnot, opts]); },
        callbackChanged(id) { log.push(['callbackChanged', id]); },
        ringConditionHolds: () => w.ringHolds,
    };
    const ringer = createPhoneRinger({ adapter, clock });
    const all = (n) => log.filter((e) => e[0] === n);
    const lastSlot = (id) => [...log].reverse().find((e) => e[0] === 'saveSlot' && e[1] === id)?.[2];
    return { ringer, clock, log, w, all, lastSlot, last: (n) => all(n).pop() };
}
const offer = (extra = {}) => ({ npcId: 'ceo', knot: 'ring_call', callLabel: 'Boss', ...extra });
const endCall = (s, info) => { const r = s.ringer.callEnded('ceo', { id: s.w.ringerCallId, ...info }); s.clock.flush(); s.w.callOpen = false; return r; };
const answered = (s, extra) => {
    s.ringer.offer(offer(extra));
    s.ringer.answer('ceo');
    s.clock.run(600);
    assert.equal(s.ringer.stateOf('ceo'), 'connected');
};


const miss = (s, knot, extra = {}) => { s.ringer.offer(offer({ knot, once: true, ...extra })); s.ringer.decline('ceo'); };
const reloadFrom = (s) => {
    const slot = s.lastSlot('ceo');
    const t = setup();
    const head = slot.callback || slot.live;
    t.ringer.restoreCallback('ceo', head);
    for (const e of slot.callbackMore || []) t.ringer.restoreCallback('ceo', { ...e, once: true });
    return t;
};

test('two missed once calls: both stay reachable, dialling the first makes the second the callback', () => {
    const s = setup();
    miss(s, 'a1');
    miss(s, 'b1');
    assert.equal(s.ringer.callbackFor('ceo').knot, 'a1', 'the earliest is the callback');
    s.ringer.dial('ceo', { knot: 'a1' }, { callback: true, dial: { when: null } });
    s.ringer.outgoingConnected('ceo', s.w.ringerCallId);
    assert.equal(s.ringer.callbackFor('ceo').knot, 'b1');
    assert.equal(s.ringer.callbackFor('ceo').once, true);
    assert.equal(s.lastSlot('ceo').live.knot, 'a1', 'the connected callback stays saved until it finishes');
    assert.deepEqual(s.lastSlot('ceo').callbackMore.map((m) => m.knot), ['b1'], 'the next one follows it');
});

test('the list survives a reload in order, and the save rebuilds it (no growth across saves)', () => {
    const s = setup();
    miss(s, 'a1'); miss(s, 'b1'); miss(s, 'c1');
    const slot = s.lastSlot('ceo');
    assert.deepEqual(slot.callbackMore.map((m) => m.knot), ['b1', 'c1']);
    const t = reloadFrom(s);
    assert.equal(t.ringer.callbackFor('ceo').knot, 'a1');
    t.ringer.refreshSave('ceo'); t.ringer.refreshSave('ceo');
    assert.deepEqual(t.lastSlot('ceo').callbackMore.map((m) => m.knot), ['b1', 'c1']);
    assert.equal(JSON.stringify(t.lastSlot('ceo')), JSON.stringify(slot));
    t.ringer.dial('ceo', { knot: 'a1' }, { callback: true });
    t.ringer.outgoingConnected('ceo', t.w.ringerCallId);
    assert.equal(t.ringer.callbackFor('ceo').knot, 'b1');
    assert.deepEqual(t.lastSlot('ceo').callbackMore.map((m) => m.knot), ['b1', 'c1'], 'the connected a1 is still the saved head');
});

test('an old save with a single callback loads unchanged', () => {
    const s = setup();
    assert.equal(s.ringer.restoreCallback('ceo', { knot: 'a1', state: 'missed', once: true, callLabel: 'Boss' }), 'kept');
    assert.deepEqual(s.ringer.callbackFor('ceo'), { knot: 'a1', callLabel: 'Boss', once: true });
    assert.equal(s.lastSlot('ceo').callbackMore, undefined);
});

test('same-knot ring clears just that entry; a later entry is promoted when the head goes', () => {
    const s = setup();
    miss(s, 'a1'); miss(s, 'b1'); miss(s, 'c1');
    s.ringer.offer(offer({ knot: 'b1', once: true }));      // b1 rings again: its entry goes, the head stays
    assert.equal(s.ringer.callbackFor('ceo').knot, 'a1');
    s.ringer.decline('ceo');                                  // declined again: b1 comes back last
    assert.deepEqual(s.lastSlot('ceo').callbackMore.map((m) => m.knot), ['c1', 'b1']);
    s.ringer.offer(offer({ knot: 'a1', once: true }));      // the head's own knot rings: next is promoted
    assert.equal(s.ringer.callbackFor('ceo').knot, 'c1');
});

test('clearStaleCallback (callbackWhen false) promotes the next once callback', () => {
    const s = setup();
    miss(s, 'a1', { callbackWhen: 'gone' }); miss(s, 'b1');
    assert.equal(s.ringer.clearStaleCallback('ceo'), true);
    assert.equal(s.ringer.callbackFor('ceo').knot, 'b1');
});

test('a call on a later entry\'s knot connecting (another route) drops that entry; the head stays', () => {
    const s = setup();
    miss(s, 'a1'); miss(s, 'b1');
    s.ringer.dial('ceo', { knot: 'b1' }, { callback: false });
    s.ringer.outgoingConnected('ceo', s.w.ringerCallId);
    assert.equal(s.ringer.callbackFor('ceo').knot, 'a1');
    assert.equal(s.lastSlot('ceo').callbackMore, undefined);
});

test('the list is capped and deduped by knot', () => {
    const s = setup();
    for (let i = 0; i < CALLBACK_ONCE_MAX + 3; i++) miss(s, `k${i}`);
    miss(s, 'k2');
    assert.equal(s.lastSlot('ceo').callbackMore.length, CALLBACK_ONCE_MAX - 1);
    assert.equal(new Set(s.lastSlot('ceo').callbackMore.map((m) => m.knot)).size, CALLBACK_ONCE_MAX - 1);
    assert.equal(s.ringer.callbackFor('ceo').knot, 'k0');
});

test('a repeatable missed call never displaces a once callback, nor joins the list', () => {
    const s = setup();
    miss(s, 'a1'); miss(s, 'b1');
    s.ringer.offer(offer({ knot: 'rep' })); s.ringer.decline('ceo');
    assert.equal(s.ringer.callbackFor('ceo').knot, 'a1');
    assert.deepEqual(s.lastSlot('ceo').callbackMore.map((m) => m.knot), ['b1']);
});
