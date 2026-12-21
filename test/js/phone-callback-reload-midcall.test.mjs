// MI2: a reload while a Call back is connected must not strand the story call. The ringer's side:
// the connected callback is saved as the callback it came from (with its own call id in attempts)
// until its story finishes. Run with plain node.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const src = readFileSync(join(chat, 'phone-ringer.js'), 'utf8');
const { createPhoneRinger } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

// Call ids are "call-<nonce>-<n>" (unique per page load, R2 m1): the tests compare the sequence part.
const seqIds = (cb) => cb && { ...cb, attempts: cb.attempts?.map(a => a.replace(/^call-[a-z0-9]{4}-/, 'call-')) };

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
        covers: () => false, names: { ceo: 'The CEO' }, ...over };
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
        ringConditionHolds: () => true,
        authoredCallCovers: (npcId, knot) => w.covers(npcId, knot),
    };
    const ringer = createPhoneRinger({ adapter, clock });
    const all = (n) => log.filter((e) => e[0] === n);
    const lastSlot = (id) => [...log].reverse().find((e) => e[0] === 'saveSlot' && e[1] === id)?.[2];
    return { ringer, clock, log, w, all, lastSlot };
}
const offer = (extra = {}) => ({ npcId: 'ceo', knot: 'ring_call', callLabel: 'Boss', ...extra });
const endCall = (s, info) => { const r = s.ringer.callEnded('ceo', { id: s.w.ringerCallId, ...info }); s.clock.flush(); s.w.callOpen = false; return r; };
const answered = (s, extra) => {
    s.ringer.offer(offer(extra));
    s.ringer.answer('ceo');
    s.clock.run(600);
    assert.equal(s.ringer.stateOf('ceo'), 'connected');
};
const hungUp = { endedByCall: true, hungUpEarly: true };
const emitted = (s, name) => s.all('emit').filter((e) => e[1] === name);
const toasts = (s) => s.all('toast').map((e) => e[1]);

const clone = (x) => JSON.parse(JSON.stringify(x));
/** answer, hang up early, Call back dial, connected */
function cutThenRedial(s) {
    answered(s);
    endCall(s, hungUp);
    assert.equal(s.ringer.dial('ceo', { knot: 'ring_call', callLabel: 'Boss' }, { callback: true }), 'dialling');
    const dialId = s.w.ringerCallId;
    s.ringer.outgoingConnected('ceo', dialId);
    return dialId;
}

test('R1: a connected Call back is saved as the callback, with its own id in attempts', () => {
    const s = setup();
    cutThenRedial(s);
    const slot = s.lastSlot('ceo');
    assert.notEqual(slot, null, 'the slot holds the in-flight callback');
    const rec = slot.live;
    assert.equal(rec.state, 'missed');
    assert.equal(rec.onMissed, 'callback');
    assert.equal(rec.knot, 'ring_call');
    assert.equal(rec.callLabel, 'Boss');
    assert.deepEqual(seqIds(rec).attempts, ['call-1', 'call-2']);
    assert.equal(s.ringer.callbackFor('ceo'), null, 'in memory it is spent until the end');
});

test('R2: a reload while connected brings back exactly one Call back, and the replay chains both attempts', () => {
    const s = setup();
    cutThenRedial(s);
    const live = s.lastSlot('ceo')?.live;
    assert.ok(live?.knot, 'there is a saved in-flight record to restore');
    const rec = clone(live);
    const b = setup();
    assert.equal(b.ringer.restoreCallback('ceo', clone(rec)), 'kept');
    assert.deepEqual(b.ringer.callbackFor('ceo').attempts, rec.attempts);
    assert.equal(b.all('toast').length, 0, 'quiet');
    assert.equal(b.ringer.dial('ceo', { knot: 'ring_call', callLabel: 'Boss' }, { callback: true }), 'dialling');
    const id2 = b.w.ringerCallId;
    b.ringer.outgoingConnected('ceo', id2);
    // the new dial is itself saved with the chained attempts (read from the slot, not openCall info)
    assert.deepEqual(b.lastSlot('ceo').live.attempts, [...rec.attempts, id2]);
    // hung up early again: the callback chains the pre-reload dial id and the new one
    endCall(b, hungUp);
    assert.deepEqual(b.ringer.callbackFor('ceo').attempts, [...rec.attempts, id2]);
    // a second sequence: finish it, nothing is left
    const c = setup();
    c.ringer.restoreCallback('ceo', clone(rec));
    c.ringer.dial('ceo', { knot: 'ring_call' }, { callback: true });
    c.ringer.outgoingConnected('ceo', c.w.ringerCallId);
    endCall(c, { endedByCall: true, callFinished: true });
    assert.equal(c.ringer.callbackFor('ceo'), null);
    assert.equal(c.lastSlot('ceo'), null);
});

test('R3 (guard): a reload while still connecting keeps the callback as it was', () => {
    const s = setup();
    answered(s);
    endCall(s, hungUp);
    s.ringer.dial('ceo', { knot: 'ring_call', callLabel: 'Boss' }, { callback: true });
    const saves = s.all('saveSlot').filter((e) => e[1] === 'ceo').map((e) => e[2]);
    assert.deepEqual(seqIds(saves.at(-1).live).attempts, ['call-1']);
    assert.equal(s.ringer.callbackFor('ceo').knot, 'ring_call');
});

test('R4 (guard): finishing the replay spends the callback for good', () => {
    const s = setup();
    cutThenRedial(s);
    const toastsBefore = toasts(s).length;
    endCall(s, { endedByCall: true, callFinished: true });
    assert.equal(s.lastSlot('ceo'), null);
    assert.equal(s.ringer.callbackFor('ceo'), null);
    assert.equal(toasts(s).length, toastsBefore, 'no further toast');
});

test('R5: story done before the close: callStoryDone clears the saved slot; a stale id or a plain dial does nothing', () => {
    const s = setup();
    const id = cutThenRedial(s);
    assert.equal(typeof s.ringer.callStoryDone, 'function');
    assert.notEqual(s.lastSlot('ceo'), null, 'the in-flight record is in the slot first');
    assert.equal(s.ringer.callStoryDone('call-zzzz-9'), false, 'a stale id is ignored');
    assert.notEqual(s.lastSlot('ceo'), null);
    assert.equal(s.ringer.callStoryDone(id), true);
    assert.equal(s.lastSlot('ceo'), null);
    // R2 m1: only a CONNECTED callback dial counts
    const p = setup();
    p.ringer.dial('ceo', { knot: 'desk_call' }, { callback: false });
    p.ringer.outgoingConnected('ceo', p.w.ringerCallId);
    assert.equal(p.ringer.callStoryDone(p.w.ringerCallId), false);
    const d = setup();
    answered(d); endCall(d, hungUp);
    d.ringer.dial('ceo', { knot: 'ring_call' }, { callback: true });   // still dialling
    assert.equal(d.ringer.callStoryDone(d.w.ringerCallId), false);
    assert.equal(d.ringer.callbackFor('ceo').knot, 'ring_call', 'the callback is untouched');
});

test('R6 (guard): hung up early again leaves the chained callback once, one toast per hang-up', () => {
    const s = setup();
    cutThenRedial(s);
    endCall(s, hungUp);
    assert.deepEqual(seqIds(s.ringer.callbackFor('ceo')).attempts, ['call-1', 'call-2']);
    assert.deepEqual(seqIds(s.lastSlot('ceo').live).attempts, ['call-1', 'call-2']);
    assert.equal(toasts(s).length, 2);
});

test('R7 (A5 guard): a plain outgoing call saves nothing while connected', () => {
    const s = setup();
    s.ringer.dial('ceo', { knot: 'desk_call' }, { callback: false });
    s.ringer.outgoingConnected('ceo', s.w.ringerCallId);
    for (const e of s.all('saveSlot').filter((x) => x[1] === 'ceo')) assert.equal(e[2], null);
    assert.equal(s.ringer.callbackFor('ceo'), null);
});

test('R8: once callbacks: the in-flight one stays the head, the queued one follows, and the order survives a reload', () => {
    const s = setup();
    s.ringer.offer(offer({ knot: 'a1', once: true })); s.ringer.answer('ceo'); s.clock.run(600);
    endCall(s, hungUp);
    s.ringer.offer(offer({ knot: 'b1', once: true })); s.ringer.decline('ceo');
    s.ringer.dial('ceo', { knot: 'a1' }, { callback: true });
    const id = s.w.ringerCallId;
    s.ringer.outgoingConnected('ceo', id);
    const slot = s.lastSlot('ceo');
    assert.equal(slot.live.knot, 'a1');
    assert.deepEqual(seqIds(slot.live).attempts, ['call-1', 'call-2']);
    assert.deepEqual(slot.callbackMore.map((k) => k.knot), ['b1']);
    const t = setup();
    t.ringer.restoreCallback('ceo', clone(slot.live));
    for (const e of slot.callbackMore) t.ringer.restoreCallback('ceo', { ...clone(e), once: true });
    assert.equal(t.ringer.callbackFor('ceo').knot, 'a1');
    t.ringer.dial('ceo', { knot: 'a1' }, { callback: true });
    t.ringer.outgoingConnected('ceo', t.w.ringerCallId);
    endCall(t, { endedByCall: true, callFinished: true });
    assert.equal(t.ringer.callbackFor('ceo').knot, 'b1');
});

test('R9: one record per knot in the saved slot', () => {
    const s = setup();
    cutThenRedial(s);
    const slot = s.lastSlot('ceo');
    assert.ok(slot, 'a slot exists');
    assert.equal(JSON.stringify(slot).match(/"knot":"ring_call"/g)?.length, 1);
});

test('R10: story done, then the call is closed by something else: no callback comes back', () => {
    const s = setup();
    const id = cutThenRedial(s);
    assert.equal(s.ringer.callStoryDone(id), true);
    const toastsBefore = toasts(s).length;
    // not the player's own end, and not hung up early: the backstop route (phone-ringer.js `!o.storyDone` guard)
    endCall(s, { endedByCall: false, callFinished: false });
    assert.equal(s.ringer.callbackFor('ceo'), null, 'the call was heard to the end');
    assert.equal(s.lastSlot('ceo'), null);
    assert.equal(toasts(s).length, toastsBefore, 'no new toast');
});
