/**
 * Asking the server to conclude the mission, and what the ending says when it
 * can't be asked (R14).
 *
 * The player reaching the end of the story must not lose the ending to a dropped
 * request, so a conclude that never gets an answer still rolls the credits. It no
 * longer rolls the server-confirmed MISSION COMPLETE, though: the header, the
 * status row and the title say the result is not recorded yet and will sync, and
 * the conclude is retried in the background until the server answers.
 *
 * No imports, so node tests can load it on its own.
 */

const TAG = '[ConcludeMission]';

/** Waits before each retry of a conclude that got no answer (ms). */
export const CONCLUDE_RETRY_DELAYS_MS = [1500, 4000];
/** Background retry period once the ending is showing offline (ms). */
export const BACKGROUND_RETRY_MS = 30000;

export const OFFLINE_HEADER = 'RESULT NOT YET RECORDED // WILL SYNC';
export const OFFLINE_STATUS = 'PENDING SYNC';
export const OFFLINE_TITLE = 'RESULT NOT YET RECORDED';
/** The ending when the server refuses the conclude (a 4xx answer): ended, not complete. */
export const REFUSED_TITLE = 'MISSION ENDED';
export const REFUSED_NOTE = 'The server did not accept this result.';
export const OFFLINE_NOTE = 'Your result has not reached the server yet. It will sync when the connection returns. Keep this page open.';
export const RECORDED_NOTICE = 'Mission result recorded.';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/** The page's CSRF token, re-read from the meta tag (a page that re-renders it, or a host that rotates it). */
function readCsrfMeta() {
    return typeof document !== 'undefined'
        ? document.querySelector('meta[name="csrf-token"]')?.content || '' : '';
}

/**
 * A fresh CSRF token after a stale answer. The app has no token endpoint, so: the meta tag again,
 * and when that is the token that just failed, the current page fetched (same origin, with the
 * session cookie) and its meta tag read. Resolves '' when no new token could be found.
 * @param {string} oldToken - the token that was rejected
 * @param {object} [deps] - refreshCsrf (replaces all of this), fetch
 */
export async function refreshCsrfToken(oldToken, deps = {}) {
    if (deps.refreshCsrf) return (await deps.refreshCsrf(oldToken)) || '';
    const fromMeta = readCsrfMeta();
    if (fromMeta && fromMeta !== oldToken) return fromMeta;
    const fetchImpl = deps.fetch ?? (typeof fetch === 'function' ? fetch : null);
    if (!fetchImpl || typeof location === 'undefined') return '';
    try {
        const res = await fetchImpl(location.href, { credentials: 'same-origin', headers: { Accept: 'text/html' } });
        if (!res.ok) return '';
        const m = /<meta[^>]*name=["']csrf-token["'][^>]*content=["']([^"']+)["']/i.exec(await res.text());
        return m && m[1] !== oldToken ? m[1] : '';
    } catch (err) {
        return '';
    }
}

/**
 * postConclude, refreshing the CSRF token and trying once more when the answer says the token or
 * session is stale. A stale answer that persists is { failed: true }: offline handling, never a refusal.
 */
async function postConcludeFresh(gameId, deps) {
    let result = await postConclude(gameId, deps);
    if (!result.stale) return result;
    const used = deps.csrf ?? readCsrfMeta();
    const token = await refreshCsrfToken(used, deps);
    if (!token) return { failed: true, why: `HTTP ${result.status}: session or token stale and no fresh token found` };
    deps.csrf = token;
    result = await postConclude(gameId, deps);
    if (result.stale) return { failed: true, why: `HTTP ${result.status}: session or token still stale after a refresh` };
    return result;
}

/**
 * One conclude request. Resolves { concluded, missing } when the server answered,
 * { refused: true, status } when it definitively refused (410, a 4xx body with refused: true, or a 404
 * with our JSON error body; any other 4xx, 403 included, is { failed } and retried; 401, 419 and a 422 invalid-token body give
 * { stale: true, status }, which is not an answer about the result), or { failed: true, why } when it gave no usable
 * answer (network error, 5xx, a body that is not JSON).
 * @param {string|number} gameId
 * @param {object} [deps] - fetch, csrf
 */
export async function postConclude(gameId, deps = {}) {
    const fetchImpl = deps.fetch ?? (typeof fetch === 'function' ? fetch : null);
    if (!fetchImpl) return { failed: true, why: 'no fetch' };
    const csrf = deps.csrf ?? (typeof document !== 'undefined'
        ? document.querySelector('meta[name="csrf-token"]')?.content || '' : '');
    let response;
    try {
        response = await fetchImpl(`/break_escape/games/${gameId}/conclude`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        });
    } catch (err) {
        return { failed: true, why: `request did not reach the server (${err?.message || err})` };
    }
    if (!response.ok) {
        // A stale CSRF token (Rails answers 422 with error: invalid_authenticity_token) or an expired
        // session (401, 419) is not the server judging the result: the caller refreshes and retries.
        if (response.status === 401 || response.status === 419) return { stale: true, status: response.status };
        if (response.status === 422) {
            let body = null;
            try { body = await response.json?.(); } catch (err) { body = null; }
            if (body && body.error === 'invalid_authenticity_token') return { stale: true, status: 422 };
        }
        // Only a definitive answer is a refusal: the server saying so (body.refused), a 410, or a 404 whose
        // body is our own JSON error (a proxy's HTML 404 is not). Everything else, 403 (Pundit, which an
        // expired session also gets) and 400 included, is not a verdict on the result: retry and queue.
        if (response.status === 410) return { refused: true, status: 410 };
        if (response.status >= 400 && response.status < 500) {
            let body = null;
            try { body = await response.json?.(); } catch (err) { body = null; }
            const ours = body && typeof body === 'object';
            if (ours && (body.refused === true || (response.status === 404 && (body.error || body.success === false)))) {
                return { refused: true, status: response.status };
            }
        }
        return { failed: true, why: `HTTP ${response.status}` };
    }
    try {
        const json = await response.json();
        return {
            concluded: !!(json.success || json.alreadyConcluded),
            missing: json.missing || [],
            score: Number.isFinite(json.score) ? json.score : null,
            ...(json.scoreCounts ? { scoreCounts: json.scoreCounts } : {}),
        };
    } catch (err) {
        return { failed: true, why: 'a 200 that is not JSON' };
    }
}

/**
 * Conclude, retrying a request that got no answer. Resolves
 * { concluded, missing, offline }: offline is true when every attempt failed, and
 * concluded is then true too (the fail-open choice: the player keeps the ending).
 * @param {string|number} gameId
 * @param {object} [deps] - fetch, csrf, delays, wait
 */
export async function concludeWithRetry(gameId, deps = {}) {
    if (!gameId) return { concluded: true, missing: [], offline: false };
    deps = { ...deps };
    const delays = deps.delays ?? CONCLUDE_RETRY_DELAYS_MS;
    const wait = deps.wait ?? sleep;
    let last;
    for (let attempt = 0; attempt <= delays.length; attempt++) {
        if (attempt > 0) await wait(delays[attempt - 1]);
        last = await postConcludeFresh(gameId, deps);
        // A refusal is an answer: no retry, and not offline.
        if (last.refused) return { concluded: false, missing: [], offline: false, refused: true, status: last.status };
        if (!last.failed) return { ...last, offline: false };
        console.warn(`${TAG} conclude attempt ${attempt + 1} failed: ${last.why}`);
    }
    console.error(`${TAG} conclude never reached the server (${last?.why}). ` +
        'Showing the ending as not yet recorded, and retrying in the background.');
    return { concluded: true, missing: [], offline: true };
}

/**
 * The credits options for an ending the server has not recorded: the scenario's
 * own credits, with any plain "MISSION COMPLETE" title replaced and a note that the
 * result will sync. Never the server-confirmed wording.
 * @param {object} opts - the BondVisualiser.open options the ending would use
 * @returns {object} a copy with headerText, statusText and credits changed
 */
export function offlineEndingOptions(opts = {}) {
    const credits = Array.isArray(opts.credits) ? opts.credits : [];
    const textOf = (line) => (typeof line === 'string' ? line : line?.text);
    const out = [];
    let titled = false;
    for (const line of credits) {
        const text = textOf(line);
        if (!titled && typeof text === 'string' && /^\s*mission complete\s*$/i.test(text)) {
            out.push(typeof line === 'string' ? OFFLINE_TITLE : { ...line, text: OFFLINE_TITLE });
            out.push({ text: OFFLINE_NOTE, style: 'warning' });
            titled = true;
            continue;
        }
        out.push(line);
    }
    if (!titled) {
        out.unshift({ text: OFFLINE_TITLE, style: 'title' }, { text: OFFLINE_NOTE, style: 'warning' });
    }
    return { ...opts, credits: out, headerText: OFFLINE_HEADER, statusText: OFFLINE_STATUS };
}

/**
 * The credits options for a conclude the server refused (a 4xx answer): the header and
 * title say MISSION ENDED, with no "complete" and none of the scenario's success credits.
 * @param {object} opts - the BondVisualiser.open options the ending would use
 * @returns {object} a copy with headerText, statusText and credits changed
 */
export function refusedEndingOptions(opts = {}) {
    return {
        ...opts,
        credits: [{ text: REFUSED_TITLE, style: 'title' }, { text: REFUSED_NOTE, style: 'warning' }],
        headerText: REFUSED_TITLE,
        statusText: 'NOT RECORDED',
    };
}

/**
 * The credits with the server's score as their last line, so the ending shows the
 * result the verifier holds. A missing or non-numeric score leaves the credits alone.
 * @param {Array} credits - the credits lines
 * @param {number|null} score - the score the conclude request returned
 * @param {object|null} [counts] - the server's scoreCounts; adds a line under the score saying how it was made
 * @returns {Array} a new array
 */
export function withScoreLine(credits, score, counts) {
    const lines = Array.isArray(credits) ? credits : [];
    if (!Number.isFinite(score)) return lines;
    const added = endScoreShown() ? [{ text: scoreLabel(score), style: 'entry' }] : [];
    const made = scoreCountsLabel(counts);
    // `counts` marks the line "How you did" replaces: ui/case-outcome.js sets `omit` on it when the list has rows
    if (made) added.push({ text: made, style: 'entry', counts: true });
    const last = lines[lines.length - 1];
    // A teaser is the closing beat: the score goes before it.
    if (last && last.style === 'teaser') return [...lines.slice(0, -1), ...added, last];
    return [...lines, ...added];
}

/** "Tasks 7 of 8, aims 5 of 5", or null without counts (an old save). Aims are left out when the scenario has none. */
function scoreCountsLabel(counts) {
    const { tasksDone, tasksTotal, aimsDone, aimsTotal } = counts || {};
    if (!Number.isInteger(tasksDone) || !(tasksTotal > 0)) return null;
    const tasks = `Tasks ${tasksDone} of ${tasksTotal}`;
    return Number.isInteger(aimsDone) && aimsTotal > 0 ? `${tasks}, aims ${aimsDone} of ${aimsTotal}` : tasks;
}

/** The line a deduction mission's credits end on: the case is closed and EXIT MISSION is the way out (FUN_AUDIT item 11). */
export const CASE_CLOSED_LINE = "Case closed. Exit when you're ready.";

/**
 * The credits with the case-closed line added for a scenario that has a deduction case (social.deduction),
 * before a closing teaser like the score line. Other scenarios are returned unchanged. Idempotent.
 * @param {Array} credits - the credits lines
 * @param {object|null} scenario - the scenario (window.gameScenario)
 * @param {{caseClosedLine?: boolean}} [opts] - the music event's own caseClosedLine; false leaves the line out
 * @returns {Array}
 */
export function withCaseClosedLine(credits, scenario, opts) {
    const lines = Array.isArray(credits) ? credits : [];
    if (!scenario?.social?.deduction) return lines;
    // A music event with caseClosedLine: false (a lost case, the cult penalty LOST ending) says no such line
    if (opts && opts.caseClosedLine === false) return lines;
    if (lines.some((l) => l && l.text === CASE_CLOSED_LINE)) return lines;
    const line = { text: CASE_CLOSED_LINE, style: 'entry' };
    const last = lines[lines.length - 1];
    if (last && last.style === 'teaser') return [...lines.slice(0, -1), line, last];
    return [...lines, line];
}

/** The one score format, in the credits and in the STATUS row: "SCORE 89 / 100". */
export function scoreLabel(score) {
    return `SCORE ${Math.round(score)} / 100`;
}

/** False when the mission's mission.json says "showEndScore": false: the ending then leaves the SCORE figure out (the task and aim counts stay). */
function endScoreShown() {
    return typeof window === 'undefined' || window.breakEscapeConfig?.showEndScore !== false;
}

/** The STATUS-row text that stays once the credits end, or undefined with no usable score. */
export function scoreStatusNote(score) {
    return Number.isFinite(score) && endScoreShown() ? scoreLabel(score) : undefined;
}

/**
 * Keep trying the conclude in the background (every BACKGROUND_RETRY_MS, and as
 * soon as the browser says it is back online) until the server answers.
 * @param {string|number} gameId
 * @param {object} [deps] - fetch, csrf, window, every, notify, sync
 * @returns {{ stop: Function, attempt: Function }}
 */
export function queueConcludeRetry(gameId, deps = {}) {
    const w = deps.window ?? (typeof window !== 'undefined' ? window : null);
    const every = deps.every ?? BACKGROUND_RETRY_MS;
    const notify = deps.notify ?? ((msg, type, title) => w?.gameAlert?.(msg, type, title, 5000));
    deps = { ...deps };
    let timer = null;
    let done = false;
    let busy = false;

    const stop = () => {
        done = true;
        if (timer) clearInterval(timer);
        timer = null;
        w?.removeEventListener?.('online', attempt);
    };

    async function attempt() {
        if (done || busy) return null;
        busy = true;
        try {
            await (deps.sync ?? w?.stateSync?.sync?.bind(w.stateSync))?.();
            const result = await postConcludeFresh(gameId, deps);
            if (result.failed) return result;
            if (result.refused) { stop(); return result; }
            stop();
            if (result.concluded) {
                // The row said PENDING SYNC: replace it with the score the server now holds,
                // or with a plain word when the mission leaves the figure out.
                const note = endScoreShown() ? scoreStatusNote(result.score) : 'RECORDED';
                if (note) w?.BondVisualiser?.setEndNote?.(note, { replace: true });
                notify(RECORDED_NOTICE, 'success', 'Synced');
            } else {
                console.warn(`${TAG} late conclude refused; missing:`, result.missing);
                notify('The server has not recorded this mission as finished: there is outstanding work on their network.',
                    'warning', 'Not Recorded');
            }
            return result;
        } finally {
            busy = false;
        }
    }

    timer = setInterval(attempt, every);
    w?.addEventListener?.('online', attempt);
    // pending: the conclusion is not recorded yet (the end screen's choices wait for it before leaving)
    return { stop, attempt, pending: () => !done };
}
