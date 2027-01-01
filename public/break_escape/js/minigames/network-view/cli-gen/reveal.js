/**
 * SCAN PACE (H5)
 * ==============
 * A scanner answer is in the log at once, in order; the Terminal draws it line by line. This module marks the
 * lines to pace and holds how far the screen has got. Nothing here sends anything.
 */

/**
 * Design values for the eye to judge: the longest a reveal takes, and the longest gap between two lines. After
 * `fullScans` paced answers in a game, or for a target scanned before, a reveal takes `repeatMs` at most.
 */
export const PACE = Object.freeze({ sweepMs: 1500, hostMs: 900, lineMs: 150, fullScans: 3, repeatMs: 300 });

const SCAN_TYPES = Object.freeze({ sweep: 'Ping Scan', scan: 'Service Scan', check: 'Script Scan' });
const PENDING = new WeakMap();

const keyOf = (offer) => `${offer?.action ?? ''}\u0000${offer?.target ?? ''}`;
const isScan = (offer) => Object.prototype.hasOwnProperty.call(SCAN_TYPES, offer?.action ?? '');

// Per game, in memory (a reload starts again): the answers paced in full, and the targets scanned
const GAMES = new Map();
// Per log: the requests sent and not yet written into it
const ASKED = new WeakMap();
// Per log: the requests Ctrl+C stopped before their answer
const STOPPED = new WeakMap();

const gameId = () => String(globalThis.window?.breakEscapeConfig?.gameId ?? '');

function game() {
    const id = gameId();
    if (!GAMES.has(id)) GAMES.set(id, { paced: 0, targets: new Set() });
    return GAMES.get(id);
}

export function _resetPace() { GAMES.clear(); }

/** The scanner's lines just added to `log`, waiting to be paced (terminal-format.js recordResult). */
export function markPaced(log, lines, offer) {
    if (!lines.length || !isScan(offer)) return;
    PENDING.set(log, { lines, action: offer.action, key: keyOf(offer) });
}

/** The answer to `offer` is in `log` (terminal-format.js recordResult): it is no longer asked for. */
export function answered(log, offer) {
    for (const entry of ASKED.get(log) ?? []) {
        if (keyOf(entry.offer) !== keyOf(offer)) continue;
        entry.answered = true;
        ASKED.get(log).delete(entry);
    }
}

/** True, once, for an answer to a request Ctrl+C stopped: none of its lines is to be drawn. */
export function takeStopped(log, offer) {
    return STOPPED.get(log)?.delete(keyOf(offer)) === true;
}

const textOf = (line) => line.map(s => s.text).join('');

/** Add the `ms` a report takes to draw to its closing line's time, which so far counts the request alone. */
function addDrawn(lines, ms) {
    for (const line of lines) {
        const at = line.findIndex(s => /^Nmap done: .* in \d+\.\d\d seconds$/.test(s.text));
        if (at < 0) continue;
        line[at] = { ...line[at], text: line[at].text.replace(/(\d+\.\d\d) seconds$/, (_, t) => `${(Number(t) + ms / 1000).toFixed(2)} seconds`) };
    }
}

function clock(ms) {
    // A second that has begun counts, so a scan under way never reads as having taken no time
    const s = Math.max(0, Math.ceil(ms / 1000));
    const two = (n) => String(n).padStart(2, '0');
    return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

/**
 * One console's reveal. `options.timers`: `{ setTimeout, clearTimeout }` (tests; giving it turns pacing on);
 * without it pacing is on in a game only. `onStep` after each line, `onDone` when it is over.
 */
export class Reveal {
    constructor({ timers = null, onStep, onDone } = {}) {
        this.timers = timers;
        this.onStep = onStep;
        this.onDone = onDone;
        this.spent = 0; // ms the last reveal ran
        this.range = null; // { done, total } hosts of the range scan the last request is part of
        this.now = null; // { log, action, hidden, total, reports, elapsed, gap, timer }
        this.out = new Set(); // scans sent and not yet answered
    }

    get active() { return this.now !== null; }

    /** A paced scan is out and has printed no answer yet. */
    get asked() { return [...this.out].some(e => !e.answered); }

    /** `offer` is about to be sent; call what comes back when it is answered. */
    sending(log, offer, onStop = null) {
        if (!log || !isScan(offer)) return () => {};
        STOPPED.get(log)?.delete(keyOf(offer));
        const entry = { log, offer, onStop };
        this.out.add(entry);
        if (!ASKED.has(log)) ASKED.set(log, new Set());
        ASKED.get(log).add(entry);
        return () => { this.out.delete(entry); ASKED.get(log)?.delete(entry); };
    }

    /** Ctrl+C before the answer: its lines are never drawn (what the server found still counts). */
    stopAsked() {
        for (const { log, offer, onStop, answered: done } of this.out) {
            if (done) continue;
            onStop?.();
            if (!STOPPED.has(log)) STOPPED.set(log, new Set());
            STOPPED.get(log).add(keyOf(offer));
        }
        this.out.clear();
    }

    /**
     * Start on the lines waiting for `log`, if any. `still`: show them at once (reduced motion, a run going).
     * True when a reveal began.
     */
    take(log, still = false) {
        const batch = PENDING.get(log);
        if (!batch) return false;
        PENDING.delete(log);
        const on = this.timers !== null || gameId() !== '';
        if (!on) return false;
        const seen = game();
        const again = seen.targets.has(batch.key);
        seen.targets.add(batch.key);
        if (still) return false;
        // A second answer while one is going joins its end
        if (this.now) {
            this.now.hidden.push(...batch.lines);
            addDrawn(batch.lines, this.now.elapsed + this.now.gap * this.now.hidden.length);
            return false;
        }
        const quick = again || seen.paced >= PACE.fullScans;
        seen.paced += 1;
        const cap = quick ? PACE.repeatMs : batch.action === 'sweep' ? PACE.sweepMs : PACE.hostMs;
        const done = batch.lines.map(textOf).map(t => /^Nmap done: (\d+) IP address/.exec(t)).find(Boolean);
        const gap = Math.min(PACE.lineMs, cap / batch.lines.length);
        // A range scan's clock runs on from its earlier hosts
        const elapsed = batch.action === 'scan' && this.range?.done ? this.spent : 0;
        addDrawn(batch.lines, elapsed + gap * batch.lines.length);
        this.now = {
            log, action: batch.action, hidden: batch.lines.slice(), total: done ? Number(done[1]) : 1,
            elapsed, reports: 0, gap, timer: null
        };
        this._next();
        return true;
    }

    /** The lines of `log` the screen has got to. */
    visible(log) {
        if (this.now?.log !== log) return log.lines;
        const at = log.lines.indexOf(this.now.hidden[0]);
        return at < 0 ? log.lines : log.lines.slice(0, at);
    }

    /** Enter or Space on an empty prompt: nmap's own status line, at the point the screen has got to. */
    stats() {
        const r = this.now;
        if (!r) return;
        const sweep = r.action === 'sweep';
        const range = r.action === 'scan' ? this.range : null;
        const done = sweep ? r.reports : range?.done ?? 0;
        const up = sweep ? r.reports : range?.total ?? 1;
        const left = sweep ? Math.max(0, r.total - r.reports) : up - done;
        const text = `Stats: ${clock(r.elapsed)} elapsed; ${done} hosts completed (${up} up), `
            + `${left} undergoing ${SCAN_TYPES[r.action]}`;
        const at = r.log.lines.indexOf(r.hidden[0]);
        if (at >= 0) r.log.lines.splice(at, 0, [{ text }]);
        this.onStep?.();
    }

    /** Ctrl+C: what has not been shown never is. */
    cancel() {
        const r = this.now;
        if (!r) return;
        const from = r.log.lines.indexOf(r.hidden[0]);
        const unseen = new Set(r.hidden);
        if (from >= 0) r.log.lines.splice(from, Infinity, ...r.log.lines.slice(from).filter(l => !unseen.has(l)));
        this._end();
    }

    /** Stop pacing and leave the lines to be drawn at once (`clear`, the console closing). */
    finish() {
        if (this.now) this._end();
    }

    _end() {
        const timers = this.timers ?? globalThis;
        timers.clearTimeout(this.now.timer);
        this.spent = this.now.elapsed;
        this.now = null;
        this.onDone?.();
    }

    _next() {
        const r = this.now;
        const timers = this.timers ?? globalThis;
        r.timer = timers.setTimeout(() => {
            if (this.now !== r) return;
            r.elapsed += r.gap;
            const line = r.hidden.shift();
            if (line && textOf(line).startsWith('Nmap scan report for ')) r.reports += 1;
            if (!r.hidden.length) { this._end(); return; }
            this.onStep?.();
            this._next();
        }, r.gap);
    }
}
