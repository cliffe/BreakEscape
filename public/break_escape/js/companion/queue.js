/**
 * companion/queue.js - when guide lines reach the chat (slice 3).
 *
 * Every proactive guide line is an `ask`; replies to the owner are `say` (a `handback` counts as
 * a reply). The owner's setting for guide questions decides what happens to asks:
 *   on    - shown, once nothing is in the way
 *   quiet - held (at most HELD_MAX, oldest dropped first) behind a "Questions waiting (n)" button,
 *           released when the owner taps it, sends a question, or switches back to on
 *   off   - dropped, and anything held is thrown away
 * Replies are never held or dropped.
 *
 * Nothing in the way means: no game voice playing (anyVoicePlaying), and for asks also no
 * minigame open. A reply gives up waiting for a voice after REPLY_VOICE_WAIT_MS; an ask waits as
 * long as it takes. Asks show in the order they came, and never before a reply that came first
 * and is still waiting. A reply may pass an ask that waits only for a minigame to close.
 *
 * The queue never opens the drawer or takes the focus. Lines are plain { kind, text } data; the
 * panel puts the text in with textContent.
 */
export const VOICE_CHECK_MS = 300;
export const REPLY_VOICE_WAIT_MS = 30000;
export const HELD_MAX = 10;
export const WAITING_MAX = 20;

/** A guide outbox line as { kind: 'ask'|'say', text }, or null for anything not shown in the chat. */
export function guideLineOf(line) {
    if (!line || typeof line !== 'object') return null;
    const text = line.kind === 'handback' ? line.why : (line.kind === 'say' || line.kind === 'ask') ? line.text : null;
    if (typeof text !== 'string' || !text) return null;
    return { kind: line.kind === 'ask' ? 'ask' : 'say', text };
}

export function createGuideQueue({
    win = globalThis,
    show = () => {},
    voicePlaying = () => false,
    minigameOpen = () => false,
    setting = 'on',
    onChange = () => {},
    now = () => Date.now(),
    saved = null
} = {}) {
    let mode = setting;
    // Lines not shown yet: { kind, text, since }
    let pending = [];
    // Asks held under quiet: { kind:'ask', text }
    let held = [];
    let timer = null;
    let stopped = false;

    const safe = (fn) => { try { return fn() === true; } catch (e) { return false; } };

    function changed() {
        try { onChange({ pending: pending.map(e => ({ kind: e.kind, text: e.text })), held: held.map(e => ({ kind: 'ask', text: e.text })) }); } catch (e) { /* storage */ }
    }

    function hold(text) {
        held.push({ kind: 'ask', text });
        if (held.length > HELD_MAX) held = held.slice(-HELD_MAX);
    }

    function schedule() {
        if (stopped || timer !== null || !pending.length) return;
        timer = win.setTimeout(() => { timer = null; flush(); }, VOICE_CHECK_MS);
    }

    /** Shows every line that may show now, in order; the rest wait for the next check. */
    function flush() {
        if (stopped) return;
        if (pending.length) {
            const voice = safe(voicePlaying);
            const mg = voice ? true : safe(minigameOpen);
            const keep = [];
            const out = [];
            let replyWaits = false;
            let askWaits = false;
            for (const e of pending) {
                if (e.kind === 'ask') {
                    if (askWaits || replyWaits || voice || mg) { askWaits = true; keep.push(e); continue; }
                } else if (replyWaits || (voice && now() - e.since < REPLY_VOICE_WAIT_MS)) {
                    replyWaits = true; keep.push(e); continue;
                }
                out.push(e);
            }
            pending = keep;
            if (out.length) {
                changed();
                for (const e of out) { try { show({ kind: e.kind, text: e.text }); } catch (err) { /* panel gone */ } }
            }
        }
        schedule();
    }

    function add(line, { since = now() } = {}) {
        if (line.kind === 'ask') {
            if (mode === 'off') return;
            if (mode === 'quiet') { hold(line.text); return; }
        }
        pending.push({ kind: line.kind, text: line.text, since });
        if (pending.length > WAITING_MAX) {
            // Over the cap: the oldest ask goes first, a reply only if there are no asks
            const i = pending.findIndex(e => e.kind === 'ask');
            pending.splice(i >= 0 ? i : 0, 1);
        }
    }

    // A reload: lines that were waiting go back in, as they were. Nothing shows until the first
    // setSetting (the status reply), which applies the owner's setting to them.
    if (saved && typeof saved === 'object') {
        for (const e of Array.isArray(saved.held) ? saved.held : []) {
            if (e && typeof e.text === 'string' && e.text) hold(e.text);
        }
        for (const e of Array.isArray(saved.pending) ? saved.pending : []) {
            if (e && typeof e.text === 'string' && e.text && (e.kind === 'ask' || e.kind === 'say')) add(e);
        }
    }

    return {
        /** New guide lines (outbox shape or { kind, text }), in seq order. */
        push(lines) {
            for (const l of lines) {
                const g = guideLineOf(l);
                if (g) add(g);
            }
            changed();
            flush();
        },
        /** The owner's setting (again): quiet holds waiting asks, off drops them, on releases. */
        setSetting(v) {
            mode = v === 'quiet' || v === 'off' ? v : 'on';
            if (mode === 'off') {
                held = [];
                pending = pending.filter(e => e.kind !== 'ask');
            } else if (mode === 'quiet') {
                for (const e of pending) if (e.kind === 'ask') hold(e.text);
                pending = pending.filter(e => e.kind !== 'ask');
            } else {
                release();
                return;
            }
            changed();
            flush();
        },
        /** Held questions go to the chat (still after any voice and minigame). */
        release,
        flush,
        get setting() { return mode; },
        get heldCount() { return held.length; },
        get waitingCount() { return pending.length; },
        /** Whether a reply is waiting for a voice to end. */
        get replyWaiting() { return pending.some(e => e.kind !== 'ask'); },
        stop() {
            stopped = true;
            if (timer !== null) win.clearTimeout(timer);
            timer = null;
        }
    };

    function release() {
        if (held.length) {
            const t = now();
            pending.push(...held.map(e => ({ kind: 'ask', text: e.text, since: t })));
            held = [];
        }
        changed();
        flush();
    }
}
