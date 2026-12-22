/**
 * companion/transport.js - the companion's requests (tmp/handover/companion/S1_CONTRACT.md):
 * feedback and status (slice 1), the owner's questions (say) and the guide's outbox poll
 * (slice 2b), plus the poller and a small per-tab store so a reload shows no line twice.
 *
 * Slice 4: control posts (sendControl), status?tab= and the holder and epoch outbox headers.
 *
 * URLs come from the script tag's data- attributes, never built here. Every POST carries the
 * page's CSRF token and a string body, so fetch sets Content-Length. A 404 means the
 * companion is off for this page (gate failed): callers stop, and hide the panel unless
 * it holds typed text. Any other failure leaves the panel as it is.
 */
import { fitContext } from './context.js';

export const BODY_MAX = 2 * 1024 * 1024;
export const CONTEXT_MAX = 64 * 1024;
export const TEXT_MAX = 2000;
/** Not application/json: Rails would parse that and write the whole body to the server log. */
export const BODY_TYPE = 'application/x-be-companion';
export const KINDS = ['bug', 'confusing', 'boring', 'looks_wrong', 'great', 'idea'];

function csrfToken(doc) {
    return doc?.querySelector?.('meta[name="csrf-token"]')?.getAttribute('content') || '';
}

function byteLength(s) {
    return new TextEncoder().encode(s).length;
}

/** Slice 4: an item saved while the guide plays says so, with the op it was on. */
function driving(body, driver, step) {
    if (driver === 'guide') {
        body.driver = 'guide';
        if (typeof step === 'string' && step) body.step = step;
    }
    return body;
}

/** The JSON body for one item, cut to the server's caps (context first, then the picture). */
export function feedbackBody({ kind = null, text = '', context = null, picture = null, driver = null, step = null }) {
    const body = driving({
        kind: KINDS.includes(kind) ? kind : null,
        text: String(text ?? '').trim().slice(0, TEXT_MAX),
        context: context ? fitContext(context, CONTEXT_MAX - 2048) : null
    }, driver, step);
    if (picture) {
        const withPic = JSON.stringify({ ...body, picture });
        if (byteLength(withPic) <= BODY_MAX - 1024) return withPic;
        body.picture_dropped = true;
    }
    return JSON.stringify(body);
}

/** The JSON body for one question to the guide: text and context, no picture. */
export function sayBody({ text = '', context = null, driver = null, step = null }) {
    return JSON.stringify(driving({
        text: String(text ?? '').trim().slice(0, TEXT_MAX),
        context: context ? fitContext(context, CONTEXT_MAX - 2048) : null
    }, driver, step));
}

/** The heartbeat age from a header value: seconds, or null for "none" or anything odd. */
export function parseGuideAge(value) {
    if (typeof value !== 'string' || !/^\d{1,9}$/.test(value)) return null;
    return Number(value);
}

/** The outbox's highest seq from a header value, or null for a missing or odd one. */
export function parseSeq(value) {
    if (typeof value !== 'string' || !/^(0|[1-9]\d{0,17})$/.test(value)) return null;
    return Number(value);
}

/** The holder from a header value, or null for a missing or odd one. */
export function parseHolder(value) {
    return value === 'owner' || value === 'guide' ? value : null;
}

export const POLL_TIMEOUT_MS = 10000;

/** The owner's choice for the guide's own questions (server PROACTIVE). */
export const PROACTIVE = ['on', 'quiet', 'off'];

/** A setting from the server, or 'on' for anything else (the server's default). */
export function proactiveOf(v) {
    return PROACTIVE.includes(v) ? v : 'on';
}

export function createTransport({ feedbackUrl, statusUrl, sayUrl = null, outboxUrl = null, beatUrl = null, settingUrl = null, controlUrl = null, fetchImpl, doc } = {}) {
    const doFetch = fetchImpl || ((...a) => globalThis.fetch(...a));
    const d = doc || globalThis.document;
    let off = false;
    // Saves in flight: the poller waits while any is, so a poll never competes with a save
    let posting = 0;
    // The last status read was refused because the session folder was (a corrupt control.json)
    let statusRefused = false;

    async function readJson(res) {
        try { return await res.json(); } catch (e) { return null; }
    }

    async function post(url, body) {
        if (off) return { ok: false, status: 404, error: 'off' };
        if (!url) return { ok: false, status: 0, error: 'no_route' };
        posting++;
        let res;
        try {
            res = await doFetch(url, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': BODY_TYPE,
                    Accept: 'application/json',
                    'X-CSRF-Token': csrfToken(d)
                },
                body
            });
        } catch (e) {
            return { ok: false, status: 0, error: 'network' };
        } finally {
            posting--;
        }
        if (res.status === 404) { off = true; return { ok: false, status: 404, error: 'off' }; }
        const json = await readJson(res);
        if (res.status === 201 && json?.ok) {
            const reply = { ok: true, n: json.n, seq: json.seq, listening: json.listening };
            // say only: the question as the server saved it, secrets masked
            if (typeof json.text === 'string') reply.text = json.text;
            // setting only: the value the server kept
            if (typeof json.proactive === 'string') reply.proactive = json.proactive;
            return reply;
        }
        return { ok: false, status: res.status, error: (json && typeof json.error === 'string') ? json.error : 'http_' + res.status };
    }

    return {
        get off() { return off; },
        get posting() { return posting > 0; },
        get statusRefused() { return statusRefused; },

        /**
         * One control post: { ok:true, status:200, holder, epoch, handover } or
         * { ok:false, status, error, epoch? }; status 0 means no reply. No retry here (driver.js).
         */
        async sendControl(action, body = {}) {
            if (off) return { ok: false, status: 404, error: 'off' };
            if (!controlUrl) return { ok: false, status: 0, error: 'no_route' };
            const Ctl = globalThis.AbortController;
            const ctl = Ctl ? new Ctl() : null;
            const timer = ctl ? setTimeout(() => ctl.abort(), POLL_TIMEOUT_MS) : null;
            try {
                const res = await doFetch(controlUrl, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'Content-Type': BODY_TYPE, Accept: 'application/json', 'X-CSRF-Token': csrfToken(d) },
                    body: JSON.stringify({ ...body, action }),
                    // A take_back sent as the tab closes must outlive the page
                    keepalive: action === 'take_back',
                    signal: ctl?.signal
                });
                if (res.status === 404) { off = true; return { ok: false, status: 404, error: 'off' }; }
                const json = await readJson(res);
                if (res.status === 200 && json?.ok) {
                    return { ok: true, status: 200, holder: json.holder, epoch: json.epoch, handover: json.handover ?? null };
                }
                const reply = { ok: false, status: res.status, error: typeof json?.error === 'string' ? json.error : 'http_' + res.status };
                if (Number.isInteger(json?.epoch)) reply.epoch = json.epoch;
                return reply;
            } catch (e) {
                return { ok: false, status: 0, error: 'network' };
            } finally {
                if (timer) clearTimeout(timer);
            }
        },

        /** { ok:true, n, seq } on 201; { ok:false, status, error } otherwise; status 404 sets off. */
        async sendFeedback(item) {
            const r = await post(feedbackUrl, feedbackBody(item));
            if (r.ok) delete r.listening;
            return r;
        },

        /** A question for the guide: { ok:true, n, seq, listening, text } or { ok:false, status, error }. */
        async sendSay(item) {
            return post(sayUrl, sayBody(item));
        },

        /** One story beat (ids only). 201 { ok:true, seq }; 204 (setting off) comes back ok:false, status 204. */
        async sendBeat(beat) {
            if (!beatUrl) return { ok: false, status: 0, error: 'no_route' };
            return post(beatUrl, JSON.stringify(beat));
        },

        /** The owner's setting for guide questions: { ok:true, proactive } or { ok:false, status, error }. */
        async sendSetting(value) {
            if (!settingUrl) return { ok: false, status: 0, error: 'no_route' };
            if (!PROACTIVE.includes(value)) return { ok: false, status: 0, error: 'bad_setting' };
            return post(settingUrl, JSON.stringify({ proactive: value }));
        },

        /**
         * One outbox read. { status:200, lines, lastSeq, guideAge, top } with lines sorted by seq;
         * { status:204, lines:[], guideAge, top }; { status:404 } (sets off); { status:0|other, error }.
         * top is the outbox's highest seq, or null when the header is missing or odd.
         */
        async fetchOutbox(after) {
            if (off) return { status: 404, lines: [] };
            if (!outboxUrl) return { status: 0, lines: [], error: 'no_route' };
            const url = outboxUrl + '?after=' + encodeURIComponent(String(Math.max(0, Math.floor(Number(after) || 0))));
            const Ctl = globalThis.AbortController;
            const ctl = Ctl ? new Ctl() : null;
            const timer = ctl ? setTimeout(() => ctl.abort(), POLL_TIMEOUT_MS) : null;
            let res;
            try {
                res = await doFetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' }, cache: 'no-store', signal: ctl?.signal });
            } catch (e) {
                return { status: 0, lines: [], error: 'network' };
            } finally {
                if (timer) clearTimeout(timer);
            }
            if (res.status === 404) { off = true; return { status: 404, lines: [] }; }
            const guideAge = parseGuideAge(res.headers?.get?.('X-Be-Guide-Age') ?? null);
            const top = parseSeq(res.headers?.get?.('X-Be-Outbox-Seq') ?? null);
            const holder = parseHolder(res.headers?.get?.('X-Be-Holder') ?? null);
            const epoch = parseSeq(res.headers?.get?.('X-Be-Epoch') ?? null);
            if (res.status === 204) return { status: 204, lines: [], guideAge, top, holder, epoch };
            if (res.status === 409 && (await readJson(res))?.error === 'folder_refused') return { status: 409, lines: [], error: 'folder_refused' };
            if (res.status !== 200) return { status: res.status, lines: [], error: 'http_' + res.status };
            const json = await readJson(res);
            if (!json || !Array.isArray(json.lines)) return { status: 0, lines: [], error: 'bad_reply' };
            const lines = json.lines
                .filter(l => l && typeof l === 'object' && Number.isInteger(l.seq) && l.seq > 0 && typeof l.kind === 'string')
                .sort((a, b) => a.seq - b.seq);
            return { status: 200, lines, lastSeq: Number.isInteger(json.last_seq) ? json.last_seq : 0, guideAge, top, holder, epoch };
        },

        /** The status reply, or null (404 sets off). `tab`: the driving tab's heartbeat. */
        async status(tab) {
            if (off) return null;
            const url = tab ? statusUrl + '?tab=' + encodeURIComponent(tab) : statusUrl;
            try {
                const res = await doFetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
                if (res.status === 404) { off = true; return null; }
                statusRefused = res.status === 409 && (await readJson(res))?.error === 'folder_refused';
                return res.ok ? await readJson(res) : null;
            } catch (e) {
                return null;
            }
        }
    };
}

/** A guide counts as listening while its heartbeat is at most this many seconds old (server rule). */
export const LISTEN_MAX_AGE = 35;

/** Whether a heartbeat age means a guide is listening. */
export function isListening(age) {
    return Number.isFinite(age) && age <= LISTEN_MAX_AGE;
}

/** The status line for a heartbeat age in seconds (null: no heartbeat file at all). */
export function guideStatusText(age) {
    if (!Number.isFinite(age)) return 'No guide listening. Questions save as feedback.';
    if (age <= 15) return 'Guide listening.';
    if (age <= LISTEN_MAX_AGE) return 'Guide listening (last seen ' + Math.round(age) + 's ago).';
    if (age < 60) return 'Guide stopped ' + Math.round(age) + 's ago. Questions save as feedback.';
    if (age < 3600) return 'Guide stopped ' + Math.round(age / 60) + ' min ago. Questions save as feedback.';
    return 'No guide listening. Questions save as feedback.';
}

// Poll gaps: a guide listening and the tab in view, no guide, a hidden tab, a save in flight
export const POLL_FAST_MS = 1000;
export const POLL_IDLE_MS = 5000;
export const POLL_HIDDEN_MS = 15000;
export const POLL_BUSY_MS = 1000;
export const POLL_ERROR_MAX_MS = 30000;
/** Failed polls in a row before the panel says the server is not reachable. */
export const UNREACHABLE_AFTER = 2;
export const UNREACHABLE_TEXT = 'Server not reachable.';

/** The gap after this many failures in a row: 2 s doubling to 30 s. */
export function backoffMs(errors) {
    return Math.min(POLL_ERROR_MAX_MS, 2000 * 2 ** (errors - 1));
}
/** On a first load (nothing stored for this tab), lines this recent are shown again. */
export const REPLAY_LINES = 5;
export const REPLAY_MAX_AGE_MS = 10 * 60 * 1000;

/**
 * Polls the outbox, one request at a time, from `after`. Lines with a seq at or below the
 * highest seen are never passed on twice. Stops for good on a 404 (companion off).
 * `onLines(lines)` gets new lines in seq order; `onAge(age)` the heartbeat age;
 * `onAfter(seq)` the new highest seq, for the store; `onUnreachable()` after failures in a row;
 * `onControl({ holder, epoch })` who has the game, before the lines; `onRefused()` a 409
 * folder_refused, which backs off like any failure.
 * An outbox whose top seq is below the highest seen has started again: read it from 0, leaving
 * out lines older than the replay window.
 */
export function createPoller({ transport, win = globalThis.window, doc = globalThis.document, after = 0, minTime = 0, onLines = () => {}, onAge = () => {}, onAfter = () => {}, onOff = () => {}, onUnreachable = () => {}, onControl = () => {}, onRefused = () => {} } = {}) {
    let last = Math.max(0, Math.floor(Number(after) || 0));
    let age = null;
    let errors = 0;
    let timer = null;
    let inFlight = false;
    let stopped = false;
    let soon = false;
    // Lines written before this time are never shown: history from before a first load's, or a
    // restarted outbox's, replay window. It stays set, as later batches can hold such lines too.
    let replayCutoff = minTime;

    const hidden = () => doc?.visibilityState === 'hidden';

    function gap() {
        if (errors > 0) return backoffMs(errors);
        if (hidden()) return POLL_HIDDEN_MS;
        return isListening(age) ? POLL_FAST_MS : POLL_IDLE_MS;
    }

    function schedule(ms) {
        if (stopped) return;
        if (timer !== null) win.clearTimeout(timer);
        timer = win.setTimeout(tick, ms);
    }

    async function tick() {
        timer = null;
        if (stopped) return;
        if (inFlight) { soon = true; return; }
        if (transport.off) { stop(); onOff(); return; }
        if (transport.posting) { schedule(POLL_BUSY_MS); return; }
        inFlight = true;
        let r;
        try { r = await transport.fetchOutbox(last); } catch (e) { r = { status: 0, lines: [], error: 'network' }; }
        inFlight = false;
        if (stopped) return;
        if (r.status === 404) { stop(); onOff(); return; }
        if (r.status === 200 || r.status === 204) {
            errors = 0;
            if ('guideAge' in r) { age = r.guideAge; try { onAge(age); } catch (e) { /* panel gone */ } }
            if (r.holder && Number.isInteger(r.epoch)) { try { onControl({ holder: r.holder, epoch: r.epoch }); } catch (e) { /* driver gone */ } }
            // A top of 0 is also a file that could not be read for a moment, so it says nothing
            const restarted = Number.isInteger(r.top) && r.top > 0 && r.top < last;
            if (restarted) {
                last = 0;
                replayCutoff = Date.now() - REPLAY_MAX_AGE_MS;
                soon = true;
                try { onAfter(last); } catch (e) { /* storage full */ }
            }
            const fresh = [];
            for (const line of restarted ? [] : r.lines) {
                if (line.seq <= last) continue;
                last = line.seq;
                if (replayCutoff && Date.parse(line.t || '') < replayCutoff) continue;
                fresh.push(line);
            }
            if (!restarted && r.lines.length) { try { onAfter(last); } catch (e) { /* storage full */ } }
            if (fresh.length) { try { onLines(fresh); } catch (e) { /* panel gone */ } }
        } else {
            errors++;
            if (r.error === 'folder_refused') { try { onRefused(); } catch (e) { /* panel gone */ } }
            else if (errors >= UNREACHABLE_AFTER) { try { onUnreachable(); } catch (e) { /* panel gone */ } }
        }
        const now = soon;
        soon = false;
        schedule(now ? 0 : gap());
    }

    function onVisibility() { if (!hidden()) poke(); }
    doc?.addEventListener?.('visibilitychange', onVisibility);

    /** Polls as soon as the current request (if any) ends: after a question, or the tab comes back. */
    function poke() {
        if (stopped) return;
        if (inFlight) { soon = true; return; }
        schedule(0);
    }

    function stop() {
        stopped = true;
        if (timer !== null) win.clearTimeout(timer);
        timer = null;
        doc?.removeEventListener?.('visibilitychange', onVisibility);
    }

    return {
        start() { if (!stopped) schedule(0); },
        poke,
        stop,
        get after() { return last; },
        get age() { return age; },
        get running() { return !stopped; }
    };
}

/**
 * Per-tab memory (sessionStorage) of the chat and the last outbox seq shown, so a reload
 * shows the same chat and polls on from where it was: no line lost, none shown twice. Guide
 * lines still waiting to show (a voice playing, a minigame open, or held under Quiet) are kept too.
 * Nothing unmasked goes in: the owner's lines are the server's masked copy, and there is no
 * draft.
 */
export const CHAT_KEEP = 40;
/** Guide lines kept per list while they wait to show (queue.js caps them lower). */
export const WAITING_KEEP = 20;

export function createChatStore(win, key) {
    const k = 'be-companion:' + String(key || '');
    const storage = (() => { try { return win?.sessionStorage || null; } catch (e) { return null; } })();
    function read() {
        try {
            const v = JSON.parse(storage?.getItem(k) || 'null');
            if (!v || typeof v !== 'object') return null;
            const log = Array.isArray(v.log) ? v.log.filter(e => e && typeof e.text === 'string' && (e.who === 'guide' || e.who === 'you')).slice(-CHAT_KEEP) : [];
            const lines = (a, kinds) => Array.isArray(a) ? a.filter(e => e && typeof e.text === 'string' && e.text && kinds.includes(e.kind)).map(e => ({ kind: e.kind, text: e.text })).slice(-WAITING_KEEP) : [];
            const w = v.waiting && typeof v.waiting === 'object' ? v.waiting : {};
            return { after: Number.isInteger(v.after) && v.after >= 0 ? v.after : null, log, waiting: { pending: lines(w.pending, ['ask', 'say']), held: lines(w.held, ['ask']) } };
        } catch (e) { return null; }
    }
    const found = read();
    const had = found !== null;
    let state = found || { after: null, log: [], waiting: { pending: [], held: [] } };
    function write() {
        try { storage?.setItem(k, JSON.stringify(state)); } catch (e) { /* full or blocked: memory only */ }
    }
    // An older page kept the unsent draft and the owner's lines here, unmasked: drop both
    try {
        if (storage?.getItem(k)?.includes('"draft":')) {
            state.log = state.log.filter(e => e.who !== 'you');
            write();
        }
    } catch (e) { /* blocked */ }
    return {
        had,
        get after() { return state.after; },
        get log() { return state.log.slice(); },
        setAfter(seq) { state.after = seq; write(); },
        /** Guide lines received but not shown yet (queue.js), so a reload loses none. */
        get waiting() { return { pending: state.waiting.pending.slice(), held: state.waiting.held.slice() }; },
        setWaiting(w) {
            state.waiting = { pending: (w?.pending || []).slice(-WAITING_KEEP), held: (w?.held || []).slice(-WAITING_KEEP) };
            write();
        },
        add(entry) { state.log.push({ who: entry.who, text: String(entry.text) }); state.log = state.log.slice(-CHAT_KEEP); write(); }
    };
}

/**
 * Where a page load starts reading the outbox. With this tab's own memory, from there (lines
 * sent during the reload still arrive), unless the outbox has moved on by more than a batch.
 * On a first load, or when the outbox has gone back (a new one), the last few lines, if recent.
 * A top of 0 says nothing about what was stored: keep it.
 */
export function startPoint(stored, outboxSeq, now = Date.now()) {
    const top = Number.isInteger(outboxSeq) && outboxSeq >= 0 ? outboxSeq : 0;
    if (Number.isInteger(stored) && top === 0) return { after: stored, minTime: 0 };
    if (Number.isInteger(stored) && stored <= top && top - stored <= 50) return { after: stored, minTime: 0 };
    if (Number.isInteger(stored) && stored < top) return { after: top, minTime: 0 };
    return { after: Math.max(0, top - REPLAY_LINES), minTime: now - REPLAY_MAX_AGE_MS };
}

/** Plain words for a failed save, shown in the panel. */
export function errorMessage(r) {
    switch (r?.error) {
        case 'rate': return 'Too many items this minute. Try again shortly.';
        case 'folder_full': return 'Feedback folder is full. Not saved.';
        case 'text_too_long': return 'Too long: 2,000 characters at most.';
        case 'empty': return 'Type something or pick a chip.';
        case 'network': return 'Server not reachable. Not saved.';
        case 'bad_text': return 'Type something first.';
        case 'off': return 'Companion is off for this game.';
        case 'folder_refused': return 'Feedback folder was refused. Not saved.';
        default: return 'Not saved (' + String(r?.error || r?.status || 'error').slice(0, 40) + ').';
    }
}
