// Takeover clock model (ca08 "The first hour"): the pure rules of the hour and of the replay.
// No DOM, no randomness, no wording: the scene (takeover-clock-minigame.js) draws it and the
// scenario's play.params supplies every word. Times are minutes since midnight.
//
// THE HOUR (plan section 4). The stranger takes one action at a time, each at once. Hana is in a
// meeting until 15:20 and sees nothing until then. Each unhidden email sign she sees fills a pip, a
// colleague who comes over fills both, and the second pip makes her ring the service desk the same
// minute. Sign-out is five minutes later. A mailbox rule that finished before an email sign lands
// hides it. Actions end on five-minute marks from 14:52, so nothing ever lands at 15:20.
//
// THE REPLAY (plan 5a). From the minute Hana first noticed (the anchor) the kept run is played
// forward three ways: Tell IT now, Password only, Let it go. replay() works out each one and its
// tally from the kept run alone.
//
//   createHour() -> state            offered(state) -> [id]
//   pick(state, id) -> state         summarise(state) -> the end-screen count
//   replay(state, 'tell'|'password'|'let') -> { entries, events, tally }
//   enumerate() -> every full run, for the tests

export const START = 14 * 60 + 52;
export const END = 15 * 60 + 52;
export const BACK = 15 * 60 + 20;
export const DESK_DELAY = 5;
export const COME_BACK_DELAY = 10;
export const MODES = Object.freeze(['tell', 'password', 'let']);

/** The seven actions. Ids are fixed by the model; the scenario gives each its words. */
export const ACTIONS = Object.freeze([
    { id: 'read', minutes: 5, sign: null, unlock: null },
    { id: 'rule', minutes: 5, sign: null, unlock: null },
    { id: 'reply', minutes: 10, sign: 'email', unlock: 'read' },
    { id: 'reset', minutes: 10, sign: 'email', unlock: null },
    { id: 'phone', minutes: 10, sign: 'email', unlock: null },
    { id: 'copy', minutes: 20, sign: null, unlock: 'read' },
    { id: 'send', minutes: 10, sign: 'person', unlock: null }
]);
const BY_ID = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));
export const actionOf = (id) => BY_ID[id] || null;

/** The six things a stranger can leave behind, each owned by one action. */
export const LEFT_BEHIND = Object.freeze([
    { id: 'rule', action: 'rule' },
    { id: 'phone', action: 'phone' },
    { id: 'payment', action: 'reply' },
    { id: 'system', action: 'reset' },
    { id: 'contacts', action: 'send' },
    { id: 'clients', action: 'copy' }
]);

export function clockText(minute) {
    const h = Math.floor(minute / 60);
    const m = minute % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// ── the hour ─────────────────────────────────────────────────────────────────────────────────

export function createHour() {
    return {
        t: START, taken: [], signs: [], pips: 0, anchor: null, ring: null, signOut: null,
        backDone: false, ended: false
    };
}

const doneIds = (s) => new Set(s.taken.filter((e) => e.status === 'done').map((e) => e.id));

function limitOf(s) {
    return s.ring !== null ? Math.min(END, s.signOut) : END;
}

export function offered(s) {
    if (s.ended) return [];
    const done = doneIds(s);
    const limit = limitOf(s);
    return ACTIONS.filter((a) => !s.taken.some((e) => e.id === a.id)
        && (!a.unlock || done.has(a.unlock)) && s.t + a.minutes <= limit).map((a) => a.id);
}

function ruleHides(takenDone, landed) {
    const rule = takenDone.find((e) => e.id === 'rule');
    return !!rule && rule.end < landed;
}

/** Take one action. Returns a new state; an id that is not offered returns the state unchanged. */
export function pick(state, id) {
    if (!offered(state).includes(id)) return state;
    const a = BY_ID[id];
    const s = {
        ...state, taken: state.taken.map((e) => ({ ...e })), signs: state.signs.map((x) => ({ ...x }))
    };
    const start = s.t;
    const end = start + a.minutes;
    const entry = { id, start, end, status: 'done' };

    // 15:20: she is back and sees everything unhidden that has landed.
    if (!s.backDone && start < BACK && BACK <= end) {
        s.backDone = true;
        const seen = s.signs.filter((x) => !x.hidden);
        const pips = seen.some((x) => x.kind === 'person') ? 2 : Math.min(2, seen.length);
        s.pips = pips;
        if (pips > 0) {
            s.anchor = BACK;
            for (const x of seen) x.seenAt = BACK;
        }
        if (pips >= 2) { s.ring = BACK; s.signOut = BACK + DESK_DELAY; }
    } else if (!s.backDone && start >= BACK) {
        s.backDone = true;
    }

    if (s.ring !== null && end > s.signOut) {
        entry.status = 'cutoff';
        entry.cutAt = s.signOut;
        s.taken.push(entry);
        s.t = s.signOut;
        s.ended = true;
        return s;
    }

    s.taken.push(entry);
    s.t = end;
    if (s.ring === null && a.sign) {
        const hidden = a.sign === 'email' && ruleHides(s.taken.filter((e) => e.status === 'done' && e.id !== id), end);
        const sign = { id, kind: a.sign, landed: end, hidden, seenAt: null };
        s.signs.push(sign);
        if (!hidden && end > BACK) {
            sign.seenAt = end;
            s.pips = a.sign === 'person' ? 2 : Math.min(2, s.pips + 1);
            if (s.anchor === null) s.anchor = end;
            if (s.pips >= 2) { s.ring = end; s.signOut = end + DESK_DELAY; }
        }
    }
    if (offered(s).length === 0) s.ended = true;
    return s;
}

/** Both pips filled and she rang the desk (any minute). */
export const rang = (s) => s.ring !== null;
export const anchorOf = (s) => (s.anchor === null ? BACK : s.anchor);
/** The hour "ran its length": no sign-out before 15:52 (rule 7). */
export const ranLength = (s) => s.signOut === null || s.signOut >= END;

/** The end-screen count of the kept run. */
export function summarise(s) {
    const done = doneIds(s);
    const out = s.signOut === null ? END : Math.min(s.signOut, END);
    return {
        minutes: out - START,
        messages: (done.has('reply') ? 1 : 0) + (done.has('send') ? 1 : 0),
        systems: done.has('reset') ? 1 : 0,
        records: done.has('copy') ? 1 : 0,
        waysBack: done.has('phone') ? 1 : 0,
        rangAt: s.ring,
        ranLength: ranLength(s)
    };
}

// ── the replay ───────────────────────────────────────────────────────────────────────────────

function planned(s) {
    return s.taken.map((e) => ({ id: e.id, start: e.start, end: e.start + BY_ID[e.id].minutes }));
}

/** Stamp each pick done / cutoff / struck against a sign-out minute (null: nothing stops it). */
function limited(picks, out) {
    let stopped = false;
    return picks.map((p) => {
        if (out === null) return { ...p, status: 'done' };
        if (stopped || p.start >= out) { stopped = true; return { ...p, status: 'struck' }; }
        if (p.end > out) { stopped = true; return { ...p, status: 'cutoff', cutAt: out }; }
        return { ...p, status: 'done' };
    });
}

/** The first unhidden sign landing in (after, upTo] among picks that stand, or null. */
function firstSignAfter(entries, after, upTo) {
    const done = entries.filter((e) => e.status === 'done');
    let best = null;
    for (const e of done) {
        const a = BY_ID[e.id];
        if (!a.sign || e.end <= after || e.end > upTo) continue;
        const hidden = a.sign === 'email' && ruleHides(done.filter((d) => d.id !== e.id), e.end);
        if (hidden) continue;
        if (best === null || e.end < best) best = e.end;
    }
    return best;
}

function tallyOf({ entries, intervals, desk, ringAt, firstOut }) {
    const done = new Set(entries.filter((e) => e.status === 'done').map((e) => e.id));
    const minutes = intervals.reduce((n, [a, b]) => n + Math.max(0, Math.min(b, END) - a), 0);
    const left = LEFT_BEHIND.filter((l) => done.has(l.action) && !desk).map((l) => l.id);
    return {
        minutes,
        actions: ACTIONS.filter((a) => done.has(a.id)).map((a) => a.id),
        left,
        searching: !!desk,
        firstOut,
        deskKnew: ringAt
    };
}

/** One replay of a kept run: { entries, events, tally, anchor, desk }. */
export function replay(state, mode) {
    const anchor = anchorOf(state);
    const picks = planned(state);
    const events = [];
    const keptRangAtAnchor = state.ring !== null && state.ring === anchor;

    if (mode === 'tell') {
        const out = anchor + DESK_DELAY;
        const entries = limited(picks, out);
        events.push({ type: 'ring', at: anchor }, { type: 'signout', at: out, by: 'desk' });
        return finish(entries, events, [[START, out]], true, anchor, out, anchor);
    }

    if (mode === 'let') {
        let ringAt;
        if (!keptRangAtAnchor) ringAt = state.ring;
        else ringAt = firstSignAfter(limited(picks, null), anchor, Infinity);
        const out = ringAt === null ? null : ringAt + DESK_DELAY;
        const entries = limited(picks, out);
        if (ringAt !== null) events.push({ type: 'ring', at: ringAt }, { type: 'signout', at: out, by: 'desk' });
        else events.push({ type: 'still', at: END });
        return finish(entries, events, [[START, out === null ? END : out]], ringAt !== null, ringAt, out, anchor);
    }

    // password: her five minutes on the real site, then the session drops
    const drop = anchor + DESK_DELAY;
    const first = limited(picks, drop);
    const intervals = [[START, drop]];
    events.push({ type: 'drop', at: drop });
    let entries = first.slice();
    let ringAt = firstSignAfter(first, anchor, drop);
    let desk = ringAt !== null;
    let firstOut = drop;
    const phoneDone = first.some((e) => e.id === 'phone' && e.status === 'done');
    if (ringAt === null && phoneDone) {
        const back = drop + COME_BACK_DELAY;
        events.push({ type: 'back', at: back });
        if (back <= END) {
            const rest = first.filter((e) => e.status !== 'done');
            const rerun = [];
            let t = back;
            for (const p of rest) {
                const m = BY_ID[p.id].minutes;
                if (t + m > END) break;
                rerun.push({ id: p.id, start: t, end: t + m, again: true });
                t += m;
            }
            const r = firstSignAfter(rerun.map((e) => ({ ...e, status: 'done' })).concat(first.filter((e) => e.status === 'done')), back - 1, Infinity);
            let out = null;
            if (r !== null) { ringAt = r; desk = true; out = r + DESK_DELAY; events.push({ type: 'ring', at: r }, { type: 'signout', at: out, by: 'desk' }); }
            const stamped = limited(rerun, out);
            entries = [...first.filter((e) => e.status === 'done'), ...first.filter((e) => e.status !== 'done').map((e) => ({ ...e, status: 'struck' })), ...stamped];
            // the first-pass pending picks are replaced by their re-runs
            entries = entries.filter((e) => !(e.status === 'struck' && !e.again && stamped.some((x) => x.id === e.id)));
            intervals.push([back, out === null ? END : out]);
        }
    } else if (ringAt !== null) {
        events.push({ type: 'ring', at: ringAt });
    }
    return finish(entries, events, intervals, desk, ringAt, firstOut, anchor);
}

function finish(entries, events, intervals, desk, ringAt, firstOut, anchor) {
    const standing = entries.filter((e) => e.status === 'done');
    return {
        anchor, entries, events, desk,
        tally: tallyOf({ entries: standing, intervals, desk, ringAt, firstOut })
    };
}

/** Compare two tallies item by item; true when `a` is no worse than `b` on every item. */
export function noWorse(a, b) {
    const later = (x, y) => (x === null ? (y === null ? 0 : 1) : (y === null ? -1 : x - y));
    return a.minutes <= b.minutes
        && a.actions.length <= b.actions.length
        && a.left.length <= b.left.length
        && (a.searching || !b.searching)
        && later(a.firstOut, b.firstOut) <= 0
        && (b.deskKnew === null ? true : (a.deskKnew !== null && a.deskKnew <= b.deskKnew));
}

export function sameTally(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

// ── enumeration (tests) ──────────────────────────────────────────────────────────────────────

/** Every finished run: each pick sequence the rules allow, to its end. */
export function enumerate() {
    const out = [];
    const walk = (s) => {
        const next = offered(s);
        if (s.ended || next.length === 0) { out.push(s); return; }
        for (const id of next) walk(pick(s, id));
    };
    walk(createHour());
    return out;
}
