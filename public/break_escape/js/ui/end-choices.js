/**
 * The choices after a case's credits (scenario `endChoices`, owner playtest 29 Dec point 3):
 * "Play again" deals a new mystery and "Next mission: <title>" opens the next case, beside the
 * screen's own way out (Return to missions).
 *
 * The page knows only that the setting is on (and showLines). What to offer comes from
 * GET /games/:id/end_choices, which answers only once the run has concluded and names a next
 * mission only when this player may open it. Play again uses the existing routes: POST /reset with
 * newCase (the Start over step's New mystery) or POST /new_session, as the server says.
 *
 * Next mission and Return to missions check the server answers at every press, so a dropped connection
 * never leaves the player on the browser's error page: nothing is left while the browser is offline, and a
 * check that fails while it says online can be overridden only by a press 3 seconds after the message.
 *
 * Before the page is left, the game's state is saved and a conclusion still waiting to be recorded
 * is sent; one press makes one game (the choice buttons are off until the request fails). Every request
 * gives up after 6 seconds, and Return to missions stays on throughout.
 *
 * Exposed as window.endChoices for ui/case-outcome.js, which builds the screen after the credits.
 */
import { postReset } from './session-restart-confirm.js';

export const PLAY_AGAIN_LABEL = 'Play again';
export const NEXT_PREFIX = 'Next mission: ';
export const PLAY_AGAIN_LINE = "Play again and you'll get a new mystery to solve.";
export const NEXT_LINE = 'Or go on to the next mission.';
export const CLOSED_HEADING = 'Case closed';
export const NOT_SAVED = 'Your result is not saved yet. Check your connection and try again.';
export const FAILED = 'That did not work. Please try again.';
export const RETRY_LABEL = 'Try again';
export const CANT_REACH = "Can't reach the game just now. Press again to go anyway.";
export const OFFLINE = "You're offline. Check your connection, then press again.";
export const MAY_BE_STARTING = 'The new game may still be starting, so reload before trying again.';
const RETRY_MS = 1000;
const TIMEOUT_MS = 6000;
export const PRESS_GAP_MS = 3000;

const win = () => (typeof window !== 'undefined' ? window : null);

/** `promise`, rejected after `ms`; `onLimit` then aborts whatever is behind it. */
export function withLimit(promise, ms = TIMEOUT_MS, onLimit) {
    let timer;
    const limit = new Promise((_, reject) => {
        timer = setTimeout(() => { onLimit?.(); reject(new Error('timed out')); }, ms);
    });
    return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

/** fetchFn with one deadline for the answer and its body. */
function limitedFetch(fetchFn, ms) {
    return async (url, req) => {
        const ctl = new AbortController();
        const end = Date.now() + ms;
        const res = await withLimit(Promise.resolve(fetchFn(url, { ...req, signal: ctl.signal })), ms, () => ctl.abort());
        return { ok: res.ok, status: res.status, json: () => withLimit(Promise.resolve(res.json()), Math.max(0, end - Date.now()), () => ctl.abort()) };
    };
}

/** True while this page's conclusion is still waiting to be recorded (music/conclude-mission.js). */
export function unsaved(w = win()) {
    const retry = w?.__concludeRetry;
    return typeof retry?.pending === 'function' && retry.pending();
}

/** True when the scenario turns the choices on (the bootstrap keeps only showLines). */
export function wanted() {
    const ec = win()?.gameScenario?.endChoices;
    return !!ec && typeof ec === 'object';
}

/**
 * The server's answer when it offers anything, else null; { failed: true } when no answer came at all.
 * One retry after a failure or `available: false`.
 */
export async function fetchChoices(deps = {}) {
    const get = deps.get || ((url) => win().ApiClient.get(url, { signal: globalThis.AbortSignal?.timeout?.(TIMEOUT_MS) }));
    const retryMs = deps.retryMs ?? RETRY_MS;
    const ms = deps.timeoutMs ?? TIMEOUT_MS;
    // A conclusion queued offline is sent first: the server offers nothing until it has it
    if (unsaved()) await saveBeforeLeaving(win(), ms);
    let answered = false;
    for (let attempt = 0; attempt < 2; attempt++) {
        if (attempt) await new Promise((r) => setTimeout(r, retryMs));
        try {
            const data = await withLimit(get('/end_choices'), ms);
            answered = true;
            if (data?.available === true) return usable(data);
        } catch (e) { /* the screen stands without the choices */ }
    }
    return answered ? null : { failed: true };
}

function usable(data) {
    const playAgain = data.playAgain === 'reset' || data.playAgain === 'new_session' ? data.playAgain : null;
    const n = data.next;
    const next = n && typeof n.title === 'string' && n.title.trim() && typeof n.url === 'string' ? { title: n.title, url: n.url } : null;
    return playAgain || next ? { playAgain, next } : null;
}

/** A same-origin link, or null: the next mission's address comes from the server, but is checked anyway. */
export function sameOriginUrl(raw, base = win()?.location?.href) {
    try {
        const u = new URL(raw, base);
        return u.origin === new URL(base).origin ? u.href : null;
    } catch (e) {
        return null;
    }
}

/**
 * Save before leaving: the state sync first, then a conclusion still queued for retry
 * (music/conclude-mission.js queueConcludeRetry). True when nothing is left unsaved.
 */
export async function saveBeforeLeaving(w = win(), ms = TIMEOUT_MS) {
    try { await withLimit(Promise.resolve(w?.stateSync?.sync?.()), ms); } catch (e) { /* the conclusion below is what counts */ }
    const retry = w?.__concludeRetry;
    if (typeof retry?.pending === 'function' && retry.pending()) {
        try { await withLimit(Promise.resolve(retry.attempt?.()), ms); } catch (e) { /* still pending */ }
        if (retry.pending()) return false;
    }
    return true;
}

async function postNewSession(w, fetchFn) {
    const cfg = w?.breakEscapeConfig || {};
    const res = await fetchFn(`${cfg.apiBasePath || ''}/new_session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': cfg.csrfToken || '' },
        credentials: 'same-origin'
    });
    const body = await res.json();
    if (!res.ok || !body || body.success === false || typeof body.redirect_url !== 'string') return null;
    return body.redirect_url;
}

let busy = false;

/** Test seam: forget a press (each page load starts with none). */
export function _reset() { busy = false; }

/**
 * Add the choices to the screen's button row (`row`, which keeps its own way out) and, with
 * showLines, the two lines above it. `data.unsaved` (the conclusion is still not recorded, so the server
 * offers nothing yet): the message and "Try again". `deps`: { fetchFn, navigate, reload, timeoutMs, endChoices,
 * now } test seams.
 */
export function place(overlay, row, data, deps = {}) {
    if (!overlay?.isConnected || !row || !data || overlay.querySelector('.end-choices-btn')) return;
    const w = win();
    const doc = overlay.ownerDocument || document;
    const ms = deps.timeoutMs ?? TIMEOUT_MS;
    const fetchFn = limitedFetch(deps.fetchFn || ((...a) => globalThis.fetch(...a)), ms);
    const navigate = deps.navigate || ((url) => { w.location.href = url; });

    const status = doc.createElement('p');
    status.className = 'end-choices-status';
    status.setAttribute('role', 'status');
    status.style.cssText = 'color:#ffaa00;font-size:18px;font-family:"VT323",monospace;margin:0;text-align:center;min-height:1em';

    if (w?.gameScenario?.endChoices?.showLines === true) {
        const lines = [];
        if (data.playAgain) lines.push(PLAY_AGAIN_LINE);
        if (data.next && data.playAgain) lines.push(NEXT_LINE);
        if (lines.length) {
            const p = doc.createElement('p');
            p.className = 'end-choices-lines';
            p.style.cssText = 'color:#cccccc;font-size:20px;font-family:"VT323",monospace;margin:0;text-align:center;max-width:680px;line-height:1.6';
            for (const [i, text] of lines.entries()) {
                if (i) p.appendChild(doc.createElement('br'));
                p.appendChild(doc.createTextNode(text));
            }
            overlay.insertBefore(p, row);
        }
    }

    const setBusy = (on) => {
        busy = on;
        for (const b of row.querySelectorAll('.end-choices-btn')) b.disabled = on;
    };
    // One press makes one game: the choices are off from the first press until a request fails.
    // `go` answers true when the page is being left, else false or the message to show.
    const press = (go) => async (event) => {
        if (busy) return;
        const button = event.currentTarget;
        const fail = (text) => { status.textContent = text; setBusy(false); button.focus(); };
        setBusy(true);
        status.textContent = '';
        try {
            if (!(await saveBeforeLeaving(w, ms))) return fail(NOT_SAVED);
            const done = await go();
            if (done !== true) fail(typeof done === 'string' ? done : FAILED);
        } catch (e) {
            fail(FAILED);
        }
    };

    // Any answer short of a server error: the next page will load rather than the browser's error page
    const reachable = async () => {
        try {
            const res = await fetchFn(`${w?.breakEscapeConfig?.apiBasePath || ''}/end_choices`, { credentials: 'same-origin' });
            return res.status ? res.status < 500 : res.ok;
        } catch (e) {
            return false;
        }
    };

    // Leaving the page (Next mission, Return to missions) shares one gate: a press while a check is running,
    // or within PRESS_GAP_MS of the last one checked, starts nothing (a double click reads as one press)
    const now = deps.now || (() => Date.now());
    let checking = false;
    let checkedAt = -Infinity;
    let warnedAt = Infinity;
    const tooSoon = () => checking || now() - checkedAt < PRESS_GAP_MS;
    // true to leave, else the message to show. The browser saying offline always holds the page; a check
    // that fails while it says online gives way to a later press, so a faulty check traps nobody
    const mayLeave = async (pressedAt) => {
        checking = true;
        checkedAt = pressedAt;
        const ok = await reachable();
        checking = false;
        if (w?.navigator?.onLine === false) { warnedAt = now(); return OFFLINE; }
        if (ok || pressedAt - warnedAt >= PRESS_GAP_MS) { warnedAt = Infinity; return true; }
        warnedAt = now();
        return CANT_REACH;
    };

    // Return to missions (ui/success-screen.js) is held until mayLeave; capture runs before its own handler
    const way = row.querySelector('#success-screen-return');
    if (way) {
        let cleared = false;
        row.addEventListener('click', async (event) => {
            if (event.target !== way || cleared) return;
            event.stopPropagation();
            if (tooSoon()) return;
            status.textContent = '';
            const answer = await mayLeave(now());
            if (answer === true) {
                cleared = true;
                way.click();
                cleared = false;
            } else {
                status.textContent = answer;
                way.focus();
            }
        }, true);
    }

    const make = (cls, label, onClick) => {
        const b = doc.createElement('button');
        b.type = 'button';
        b.className = `end-choices-btn ${cls}`;
        b.textContent = label;
        b.style.cssText = [
            'padding:12px 24px', 'font-size:13px', 'font-family:"Press Start 2P",monospace', 'line-height:1.6',
            'background:#1d3a4d', 'color:#dddddd', 'border:2px solid #44aaff', 'border-radius:0',
            'cursor:pointer', 'max-width:100%', 'white-space:normal'
        ].join(';');
        b.addEventListener('click', onClick);
        // A frame on the chosen button after a mouse press too, not only from the keyboard
        b.addEventListener('focus', () => { b.style.outline = '2px solid #ffffff'; b.style.outlineOffset = '2px'; });
        b.addEventListener('blur', () => { b.style.outline = ''; });
        return b;
    };

    const buttons = [];
    if (data.unsaved) {
        status.textContent = NOT_SAVED;
        buttons.push(make('end-choices-retry', RETRY_LABEL, async () => {
            if (busy) return;
            setBusy(true);
            status.textContent = '';
            const choices = await fetchChoices({ timeoutMs: ms, ...deps.endChoices });
            setBusy(false);
            if (!choices || choices.failed) {
                status.textContent = unsaved(w) ? NOT_SAVED : FAILED;
                overlay.querySelector('.end-choices-retry')?.focus();
                return;
            }
            for (const el of overlay.querySelectorAll('.end-choices-btn, .end-choices-status')) el.remove();
            place(overlay, row, choices, deps);
            row.querySelector('.end-choices-btn')?.focus();
        }));
    }
    if (data.playAgain) {
        buttons.push(make('end-choices-play-again', PLAY_AGAIN_LABEL, press(async () => {
            if (data.playAgain === 'reset') {
                const cfg = w?.breakEscapeConfig || {};
                let late = false;
                const timed = (url, req) => fetchFn(url, req).catch((e) => { late = e?.message === 'timed out'; throw e; });
                const res = await postReset({ win: w, fetchFn: timed, reload: deps.reload, apiBasePath: cfg.apiBasePath || '', csrfToken: cfg.csrfToken || '', newCase: true });
                return res.ok || (late && MAY_BE_STARTING);
            }
            const url = await postNewSession(w, fetchFn);
            const safe = url && sameOriginUrl(url, w?.location?.href);
            if (safe) navigate(safe);
            return !!safe;
        })));
    }
    if (data.next) {
        let pressedAt = 0;
        const depart = press(async () => {
            const safe = sameOriginUrl(data.next.url, w?.location?.href);
            if (!safe) return false;
            const answer = await mayLeave(pressedAt);
            if (answer !== true) return answer;
            navigate(safe);
            return true;
        });
        buttons.push(make('end-choices-next', NEXT_PREFIX + data.next.title, (event) => {
            if (tooSoon()) return;
            pressedAt = now();
            depart(event);
        }));
    }
    // The screen focuses the first choice, not its way out (ui/success-screen.js)
    if (buttons[0]) buttons[0].dataset.firstFocus = '';
    for (const b of buttons.reverse()) row.insertBefore(b, row.firstChild);
    overlay.insertBefore(status, row.nextSibling);
}

if (typeof window !== 'undefined') window.endChoices = { wanted, fetchChoices, place, unsaved, withLimit, CLOSED_HEADING };
