// MI2: a story call the player hangs up before its knot finishes leaves the existing "Call back".
// The ringer's side (finishCall with hungUpEarly, the same-knot yield, the onHangUp opt-out, the
// once-queue rules, a reload) and callUnfinished's truth table. The minigame's real closeConversation
// and the DOM adapter are phone-hangup-callback-dom.test.mjs. Run with plain node.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const chat = join(js, 'minigames/phone-chat');
const src = readFileSync(join(chat, 'phone-ringer.js'), 'utf8');
const { createPhoneRinger, RING_TIMEOUT_MS } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

// phone-call-voice.js has imports: copy it and its two dependencies to a temp dir (as finale-voiced-calls does)
const dir = mkdtempSync(join(tmpdir(), 'hangup-callback-test-'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(chat, 'phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'dialogue-pacing.mjs'), readFileSync(join(js, 'minigames/person-chat/dialogue-pacing.js'), 'utf8'));
writeFileSync(join(dir, 'tts-delivery.mjs'), readFileSync(join(js, 'systems/tts-delivery.js'), 'utf8'));
writeFileSync(join(dir, 'phone-call-voice.mjs'), readFileSync(join(chat, 'phone-call-voice.js'), 'utf8')
    .replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
    .replace("'../person-chat/dialogue-pacing.js'", "'./dialogue-pacing.mjs'")
    .replace("'../../systems/tts-delivery.js'", "'./tts-delivery.mjs'"));
const { callUnfinished } = await import(pathToFileURL(join(dir, 'phone-call-voice.mjs')).href);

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

test('1: hanging up an unfinished story call leaves a callback on its knot, one toast, an "ended" row and the hung-up event', () => {
    const s = setup();
    answered(s);
    endCall(s, hungUp);
    assert.deepEqual(seqIds(s.ringer.callbackFor('ceo')), { knot: 'ring_call', callLabel: 'Boss', attempts: ['call-1'] });
    assert.deepEqual(toasts(s), ['Call ended early. Call The CEO back from the phone.']);
    assert.equal(s.all('outcome').filter((e) => e[1] === 'ended').length, 1);
    assert.equal(s.all('outcome').filter((e) => e[1] === 'missed').length, 0, 'no missed row: the row stays "Incoming call"');
    assert.equal(emitted(s, 'phone_call_hung_up:ceo').length, 1);
    assert.equal(emitted(s, 'phone_call_missed:ceo').length, 0);
    assert.ok(s.all('callbackChanged').length >= 1, 'the open thread is told');
    assert.equal(s.lastSlot('ceo').live.state, 'missed', 'saved as a pending callback');
});

test('2 and 3: an ordinary end, or a call whose story finished, leaves nothing', () => {
    const a = setup();
    answered(a);
    endCall(a, { endedByCall: true });
    assert.equal(a.ringer.callbackFor('ceo'), null);
    assert.deepEqual(toasts(a), []);
    assert.equal(emitted(a, 'phone_call_hung_up:ceo').length, 0);
    const b = setup();
    answered(b);
    endCall(b, { callFinished: true });
    assert.equal(b.ringer.callbackFor('ceo'), null);
    const c = setup();
    answered(c);
    endCall(c, { callFinished: true, endedByCall: true });
    assert.equal(c.ringer.callbackFor('ceo'), null);
});

test('4: missed, declined and rung-off calls leave what they always did', () => {
    const a = setup();
    a.ringer.offer(offer());
    a.ringer.decline('ceo');
    assert.equal(a.ringer.callbackFor('ceo').knot, 'ring_call');
    assert.deepEqual(toasts(a), ['Missed call from The CEO.'], 'never "Call ended early"');
    const b = setup();
    b.ringer.offer(offer());
    b.clock.run(RING_TIMEOUT_MS + 500);
    assert.equal(b.ringer.callbackFor('ceo').knot, 'ring_call');
    assert.equal(emitted(b, 'phone_call_hung_up:ceo').length, 0);
});

test('5: an authored entry on the same knot yields (no engine callback); a different knot, or a false `when`, does not', () => {
    const same = setup({ covers: (npc, knot) => knot === 'ring_call' });
    answered(same);
    endCall(same, hungUp);
    assert.equal(same.ringer.callbackFor('ceo'), null, 'the entry\'s own "Call" is the way back');
    assert.deepEqual(toasts(same), []);

    // the adapter answers false when the entry's `when` fails: callback left
    const whenFalse = setup({ covers: () => false });
    answered(whenFalse);
    endCall(whenFalse, hungUp);
    assert.equal(whenFalse.ringer.callbackFor('ceo').knot, 'ring_call');

    // an entry on a different knot: asked about the hung-up knot, not its own
    const asked = [];
    const other = setup({ covers: (npc, knot) => { asked.push(knot); return knot === 'support_call'; } });
    answered(other);
    endCall(other, hungUp);
    assert.deepEqual(asked, ['ring_call']);
    assert.equal(other.ringer.callbackFor('ceo').knot, 'ring_call', 'left on the hung-up knot');
    assert.equal(toasts(other).length, 1);
});

test('6: a withheld call leaves nothing; a forced call is never hung up into a callback', () => {
    const a = setup();
    answered(a, { withheld: true });
    endCall(a, hungUp);
    assert.equal(a.ringer.callbackFor('ceo'), null);
    assert.deepEqual(toasts(a), [], 'no toast when nothing was left');
    const b = setup();
    answered(b, { disableClose: true });
    endCall(b, hungUp);
    assert.equal(b.ringer.callbackFor('ceo'), null);
    assert.equal(emitted(b, 'phone_call_hung_up:ceo').length, 0);
});

test('8: a saved hang-up callback comes back after a reload (dialling it is in the DOM file)', () => {
    const s = setup();
    answered(s);
    endCall(s, hungUp);
    const live = s.lastSlot('ceo').live;
    const fresh = setup();
    fresh.ringer.restoreCallback('ceo', live);
    assert.equal(fresh.ringer.callbackFor('ceo').knot, 'ring_call');
    assert.equal(fresh.lastSlot('ceo').live.state, 'missed');
});

test('9: a once offer hung up early, then a second once call missed: the first stays the head, the second queues behind it', () => {
    const s = setup();
    answered(s, { once: true });
    endCall(s, hungUp);
    assert.equal(s.ringer.callbackFor('ceo').knot, 'ring_call');
    s.ringer.offer(offer({ once: true, knot: 'ring_two' }));
    s.ringer.decline('ceo');
    assert.equal(s.ringer.callbackFor('ceo').knot, 'ring_call', 'queue order unchanged');
    s.ringer.dropCallback?.('ceo');
});

test('10: onHangUp "none" on the offer leaves nothing (the event still fires); it survives a save and restore', () => {
    const s = setup();
    answered(s, { onHangUp: 'none' });
    assert.equal(s.lastSlot('ceo').live.onHangUp, 'none', 'saved for a restored offer');
    endCall(s, hungUp);
    assert.equal(s.ringer.callbackFor('ceo'), null);
    assert.deepEqual(toasts(s), []);
    assert.equal(emitted(s, 'phone_call_hung_up:ceo').length, 1);
    // a default offer's save carries no onHangUp key
    const d = setup();
    d.ringer.offer(offer());
    assert.equal(d.lastSlot('ceo').live.onHangUp, undefined);
});

test('11: when setCallback refuses (once queue full), no toast', () => {
    const s = setup();
    // fill the once queue: head plus 7 queued, as callbacks left by missed once calls
    s.ringer.offer(offer({ once: true, knot: 'k0' }));
    s.ringer.decline('ceo');
    for (let n = 1; n < 8; n += 1) {
        s.ringer.offer(offer({ once: true, knot: `k${n}` }));
        s.ringer.decline('ceo');
    }
    s.log.length = 0;
    answered(s, { once: true, knot: 'k_new' });
    endCall(s, hungUp);
    assert.deepEqual(toasts(s), [], 'nothing was left, so nothing is announced');
    assert.equal(emitted(s, 'phone_call_hung_up:ceo').length, 1);
});

test('m3: hang up a once call, then miss a repeatable one from the same contact: the older callback is kept, the new miss is a missed row', () => {
    const s = setup();
    answered(s, { once: true });
    endCall(s, hungUp);
    assert.equal(s.ringer.callbackFor('ceo').knot, 'ring_call');
    s.ringer.offer(offer({ knot: 'repeat_call' }));
    s.clock.run(200);
    s.ringer.decline('ceo');
    assert.equal(s.ringer.callbackFor('ceo').knot, 'ring_call', 'the older once callback is kept');
    assert.equal(s.all('outcome').filter((e) => e[1] === 'declined').length, 1, 'the new one is recorded as a missed/declined row');
});

// ---- callUnfinished -----------------------------------------------------------

const story = (over = {}) => ({ canContinue: false, currentChoices: [], ...over });
const knots = new Set(['ring_call', 'after']);
const choice = (path) => ({ sourcePath: path });

test('callUnfinished truth table', () => {
    const base = { callKnots: knots, knot: null, flags: {} };
    // choices pending inside the call
    assert.equal(callUnfinished({ ...base, story: story({ currentChoices: [choice('ring_call.0.c-0')] }) }), true);
    // choices pending, all of them exits (m04 HaX): still unfinished
    assert.equal(callUnfinished({ ...base, story: story({ currentChoices: [choice('ring_call.0.c-0'), choice('ring_call.0.c-1')] }) }), true);
    // mid-monologue: can continue, knot from the output stream
    assert.equal(callUnfinished({ ...base, story: story({ canContinue: true }), knot: 'ring_call' }), true);
    // the story's end
    assert.equal(callUnfinished({ ...base, story: story() }), false);
    // choices on the home knot (reset already, or a diverted story)
    assert.equal(callUnfinished({ ...base, story: story({ currentChoices: [choice('start.0.c-0')] }) }), false);
    // the finished gap, the exit beat, a no-answer dial
    for (const flag of ['callFinished', 'callEndedPending', 'noAnswer']) {
        assert.equal(callUnfinished({ ...base, story: story({ currentChoices: [choice('ring_call.0.c-0')] }), flags: { [flag]: true } }), false, flag);
    }
    // no story, no knots
    assert.equal(callUnfinished({ ...base, story: null }), false);
    assert.equal(callUnfinished({ story: story({ canContinue: true }), knot: 'ring_call' }), false);
    assert.equal(callUnfinished({}), false);
});

// ---- MI2 fix round 1 (m1): the callback names the call that left it ------------------------------

test('m1: a hung-up call leaves a callback that names its call id; a missed ring names none', () => {
    const a = setup();
    answered(a);
    endCall(a, hungUp);
    assert.deepEqual(seqIds(a.ringer.callbackFor('ceo')).attempts, ['call-1']);
    const b = setup();
    b.ringer.offer(offer());
    b.ringer.decline('ceo');
    assert.equal(b.ringer.callbackFor('ceo').attempts, undefined, 'nothing was heard: nothing to replace');
});

test('m1: dialling the callback passes its attempts to the call, and a second hang-up adds the dial\'s own id', () => {
    const s = setup();
    answered(s);
    endCall(s, hungUp);
    const cb = s.ringer.callbackFor('ceo');
    assert.equal(s.ringer.dial('ceo', { knot: cb.knot, callLabel: cb.callLabel }, { callback: true }), 'dialling');
    s.ringer.outgoingConnected('ceo', s.w.ringerCallId);
    endCall(s, hungUp);
    assert.deepEqual(seqIds(s.ringer.callbackFor('ceo')).attempts, ['call-1', 'call-2']);
});

test('m1: a callback saved without attempts (an older save) restores and removes nothing', () => {
    const s = setup();
    assert.equal(s.ringer.restoreCallback('ceo', { knot: 'ring_call', callLabel: 'Boss' }), 'kept');
    assert.equal(s.ringer.callbackFor('ceo').attempts, undefined);
    assert.equal(JSON.stringify(s.lastSlot('ceo')).includes('attempts'), false, 'nothing to save');
});

test('A2: a hung-up call saves its attempts with the callback, and a reload restores them', () => {
    const a = setup();
    answered(a);
    endCall(a, hungUp);
    const saved = a.lastSlot('ceo');
    const rec = saved.live || saved.callback;
    assert.equal(rec.state, 'missed');
    assert.deepEqual(rec.attempts, a.ringer.callbackFor('ceo').attempts);
    assert.match(rec.attempts[0], /^call-[a-z0-9]{4}-1$/);
    // a new page load restores it from the saved record
    const b = setup();
    assert.equal(b.ringer.restoreCallback('ceo', JSON.parse(JSON.stringify(rec))), 'kept');
    assert.deepEqual(b.ringer.callbackFor('ceo').attempts, rec.attempts);
    // the dial of the restored callback hands the attempts to the call, and none of them is the new call's id
    assert.equal(b.ringer.dial('ceo', { knot: 'ring_call', callLabel: 'Boss' }, { callback: true }), 'dialling');
    const info = b.all('openCall')[0][2];
    assert.ok(!rec.attempts.includes(info.ringerCall.id));
});

test('A2: restored attempts are trusted no further than the server trusts them', () => {
    const restore = (attempts) => {
        const s = setup();
        s.ringer.restoreCallback('ceo', { knot: 'ring_call', attempts });
        return s.ringer.callbackFor('ceo').attempts;
    };
    assert.deepEqual(restore(['call-ab12-1', 'bad id', '<x>', 7, null, { a: 1 }, ['call-ab12-2'], 'a'.repeat(33)]), ['call-ab12-1']);
    assert.equal(restore('call-ab12-1'), undefined, 'not an array');
    assert.equal(restore({ 0: 'call-ab12-1' }), undefined, 'nested object');
    const many = Array.from({ length: 20 }, (_, i) => `call-ab12-${i}`);
    assert.deepEqual(restore(many), many.slice(-8), 'at most 8, the latest');
});

test('R2 m1: call ids are unique per ringer instance (a page load) and fit the server format', () => {
    const ids = [];
    for (let i = 0; i < 2; i++) {
        const s = setup();
        answered(s);
        endCall(s, hungUp);
        ids.push(s.ringer.callbackFor('ceo').attempts[0]);
    }
    assert.match(ids[0], /^[A-Za-z0-9_-]{1,32}$/);
    assert.match(ids[1], /^[A-Za-z0-9_-]{1,32}$/);
    assert.notEqual(ids[0], ids[1], 'two loads, both on their first call: different ids');
});

// ---- MS2 A: a cut call whose way back is the authored Call on its knot keeps its ids for that dial -----------

const seq = (ids) => ids && ids.map(a => a.replace(/^call-[a-z0-9]{4}-/, 'call-'));
const twin = () => setup({ covers: (npc, knot) => knot === 'ring_call' });
const dialAuthored = (s) => {
    assert.equal(s.ringer.dial('ceo', { knot: 'ring_call', callLabel: 'Boss' }), 'dialling');
    s.ringer.outgoingConnected('ceo', s.w.ringerCallId);
};
const endedRows = (s) => s.all('outcome').filter((e) => e[1] === 'ended').map((e) => e[3]);

test('MS2 A1: a covered hang-up keeps its id for the knot; the slot holds only that and no call', () => {
    const s = twin();
    answered(s);
    endCall(s, hungUp);
    assert.equal(s.ringer.callbackFor('ceo'), null, 'still no engine callback');
    assert.deepEqual(seq(s.ringer.cutAttemptsFor('ceo', 'ring_call')), ['call-1']);
    const slot = s.lastSlot('ceo');
    assert.deepEqual(slot.forced, []);
    assert.equal(slot.live, undefined, 'nothing a reload would miss');
    assert.equal(slot.callback, undefined);
    assert.deepEqual(slot.cutAttempts.map((c) => ({ knot: c.knot, attempts: seq(c.attempts) })), [{ knot: 'ring_call', attempts: ['call-1'] }]);
});

test('MS2 A2: the authored dial replays the cut call; hung up again it accumulates; heard to its end it folds and clears', () => {
    const s = twin();
    answered(s);
    endCall(s, hungUp);
    dialAuthored(s);
    assert.deepEqual(seq(s.ringer.current().attempts), ['call-1'], 'the dial carries the cut ids');
    assert.equal(s.ringer.current().cutReplay, true, 'marked a replay for the phone');
    endCall(s, hungUp);
    assert.deepEqual(seq(s.ringer.cutAttemptsFor('ceo', 'ring_call')), ['call-1', 'call-2']);
    assert.equal(s.ringer.callbackFor('ceo'), null, 'a plain dial leaves no callback');
    dialAuthored(s);
    endCall(s, { endedByCall: true });
    const last = endedRows(s).at(-1);
    assert.deepEqual(seq(last.fold), ['call-1', 'call-2'], 'the finished replay folds both cut rows');
    assert.equal(s.ringer.cutAttemptsFor('ceo', 'ring_call'), null, 'cleared');
    assert.equal(s.lastSlot('ceo'), null, 'nothing left to save');
    // a repeatable call heard to its end and dialled again is a new call: it removes nothing
    dialAuthored(s);
    assert.equal(s.ringer.current().attempts, undefined);
    assert.equal(s.ringer.current().cutReplay, undefined);
    endCall(s, { endedByCall: true });
    assert.equal(endedRows(s).at(-1).fold, undefined);
});

test('MS2 A3: a dial with no answer, or cut by something else, keeps (or adds to) the ids', () => {
    const s = twin();
    answered(s);
    endCall(s, hungUp);
    assert.equal(s.ringer.dial('ceo', { knot: 'ring_call' }), 'dialling');
    endCall(s, { endedByCall: true, noAnswer: true });
    assert.deepEqual(seq(s.ringer.cutAttemptsFor('ceo', 'ring_call')), ['call-1'], 'no answer: unchanged');
    dialAuthored(s);
    endCall(s, {});   // closed by something else, not own
    assert.deepEqual(seq(s.ringer.cutAttemptsFor('ceo', 'ring_call')), ['call-1', 'call-3']);
    assert.equal(endedRows(s).at(-1).fold, undefined, 'a cut replay folds nothing');
});

test('MS2 A4: an incoming call on the knot heard to its end clears the ids; one on another knot leaves them', () => {
    const s = twin();
    answered(s);
    endCall(s, hungUp);
    answered(s, { knot: 'other_call' });
    endCall(s, { endedByCall: true });
    assert.deepEqual(seq(s.ringer.cutAttemptsFor('ceo', 'ring_call')), ['call-1']);
    answered(s);
    endCall(s, { callFinished: true });
    assert.equal(s.ringer.cutAttemptsFor('ceo', 'ring_call'), null);
});

test('MS2 A5: caps: eight ids per knot, four knots per contact (the oldest knot goes)', () => {
    const s = twin();
    answered(s);
    endCall(s, hungUp);
    for (let i = 0; i < 10; i++) { dialAuthored(s); endCall(s, hungUp); }
    const ids = seq(s.ringer.cutAttemptsFor('ceo', 'ring_call'));
    assert.equal(ids.length, 8);
    assert.equal(ids.at(-1), 'call-11');
    const k = setup({ covers: () => true });
    for (const knot of ['k1', 'k2', 'k3', 'k4', 'k5']) { answered(k, { knot }); endCall(k, hungUp); }
    assert.equal(k.ringer.cutAttemptsFor('ceo', 'k1'), null);
    assert.deepEqual(k.lastSlot('ceo').cutAttempts.map((c) => c.knot), ['k2', 'k3', 'k4', 'k5']);
});

test('MS2 A6: onHangUp "none" still keeps the ids for the authored Call (no callback, no toast)', () => {
    const s = twin();
    answered(s, { onHangUp: 'none' });
    endCall(s, hungUp);
    assert.equal(s.ringer.callbackFor('ceo'), null);
    assert.deepEqual(toasts(s), []);
    assert.deepEqual(seq(s.ringer.cutAttemptsFor('ceo', 'ring_call')), ['call-1']);
});

test('MS2 A7: restoreCutAttempts trusts no more than the server; the dial after a reload carries them', () => {
    const s = twin();
    const n = s.ringer.restoreCutAttempts('ceo', [
        null, 7, 'x', { knot: 'ring_call', attempts: ['call-ab12-1', 'bad id', 7, '<x>'] },
        { knot: 'no_ids' }, { knot: '', attempts: ['call-ab12-2'] }, { knot: 'k2', attempts: 'call-ab12-3' },
    ]);
    assert.equal(n, 1);
    assert.deepEqual(s.ringer.cutAttemptsFor('ceo', 'ring_call'), ['call-ab12-1']);
    assert.equal(s.ringer.restoreCutAttempts('ceo', 'nope'), 0 + 0, 'not an array: nothing');
    dialAuthored(s);
    assert.deepEqual(s.ringer.current().attempts, ['call-ab12-1']);
    const many = Array.from({ length: 6 }, (_, i) => ({ knot: `k${i}`, attempts: [`call-ab12-${i}`] }));
    const t = setup();
    assert.equal(t.ringer.restoreCutAttempts('ceo', many), 4);
    assert.equal(t.ringer.cutAttemptsFor('ceo', 'k0'), null);
});

test('MS2 A8: a callback dial on the knot also carries the cut ids, merged without repeats', () => {
    const s = twin();
    answered(s);
    endCall(s, hungUp);
    s.ringer.restoreCallback('ceo', { knot: 'ring_call', attempts: ['call-ab12-7'] });
    assert.equal(s.ringer.dial('ceo', { knot: 'ring_call' }, { callback: true }), 'dialling');
    assert.deepEqual(seq(s.ringer.current().attempts), ['call-7', 'call-1']);
});

test('MS2 A9: a plain dial with no cut call before it is never noted: hung up at its choices, the next dial removes nothing', () => {
    // m04 Vance's support_call: a hub of one-time questions. The answers heard on the first dial must stay
    const s = setup({ covers: () => false });
    const dial = () => {
        assert.equal(s.ringer.dial('ceo', { knot: 'support_call' }), 'dialling');
        s.ringer.outgoingConnected('ceo', s.w.ringerCallId);
    };
    for (const how of [hungUp, {}]) {   // the player's own End, then something else closing the phone
        dial();
        endCall(s, how);
        assert.equal(s.ringer.cutAttemptsFor('ceo', 'support_call'), null);
        assert.equal(s.lastSlot('ceo') ?? null, null, 'nothing saved');
    }
    dial();
    assert.equal(s.ringer.current().cutReplay, undefined, 'not a replay');
    assert.equal(s.ringer.current().attempts, undefined);
    endCall(s, { endedByCall: true });
    assert.equal(endedRows(s).at(-1).fold, undefined, 'the earlier calls keep their rows');
});
