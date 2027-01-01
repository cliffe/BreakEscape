// A PC's desktop list from the server (GET /container), for the screens and the console's session shell.
//
// The route query and the URL were taken out of container-minigame.js loadLoginDesktop unchanged (it imports them
// back). fetchDesktopAnswer is the console's own request: the same URL, header and sync-first wait a remote or
// routed desktop sends, with the answer sorted into ok / refused / failed and never thrown.

import { syncBeforeFetch } from './sync-before-fetch.js';
import { resolveObjectField } from './conditional-text.js';

/**
 * The query a desktop fetch names its route by: a remote desktop its foothold, a relay desktop relay=1, a desktop
 * reached from another desktop that PC (from=), a walk-up desktop nothing. (loadLoginDesktop's own rule.)
 */
export function desktopRouteQuery({ remote = null, relay = false, fromRoute = null } = {}) {
    return remote ? `?foothold=${encodeURIComponent(remote.footholdId)}`
        : (relay ? '?relay=1' : (fromRoute ? `?from=${encodeURIComponent(fromRoute.fromPcId)}` : ''));
}

/** The container route for an id, with its query. */
export function containerAnswerUrl(gameId, id, query = '') {
    return `/break_escape/games/${gameId}/container/${encodeURIComponent(id)}${query}`;
}

const isObj = (o) => o !== null && typeof o === 'object';

/** An item as the desktop shows it: its text and observations with their variants resolved (as isPageableFile reads them). */
function shownItem(item) {
    if (!isObj(item)) return item;
    const out = { ...item };
    for (const field of ['text', 'observations']) {
        let v = item[field];
        try { v = resolveObjectField(item, field, null); } catch (e) { v = item[field]; }
        if (v !== null && v !== undefined) out[field] = v;
    }
    return out;
}

/**
 * The console's fetch of a PC's desktop (id = the PC) or a folder on it (id = the folder), by the route its
 * session went: `from` when the session came from another desktop, else the foothold. Resolves
 * `{ ok: true, contents }`, `{ ok: false, status: 403, reason }` or `{ ok: false, failed: true }` (no answer, an
 * error status, a body that is not a list); never rejects.
 */
export async function fetchDesktopAnswer({ id, footholdId = null, fromPcId = null, win = (typeof window !== 'undefined' ? window : null) } = {}) {
    const gameId = win?.gameId || win?.breakEscapeConfig?.gameId;
    if (!gameId || typeof id !== 'string' || id === '' || typeof win?.fetch !== 'function') return { ok: false, failed: true };
    const query = typeof fromPcId === 'string' && fromPcId !== ''
        ? desktopRouteQuery({ fromRoute: { fromPcId } })
        : (typeof footholdId === 'string' && footholdId !== '' ? desktopRouteQuery({ remote: { footholdId } }) : '');
    try {
        await syncBeforeFetch();
        const response = await win.fetch(containerAnswerUrl(gameId, id, query), { headers: { 'Accept': 'application/json' } });
        if (response.status === 403) {
            let body = null;
            try { body = await response.json(); } catch (e) { body = null; }
            return { ok: false, status: 403, reason: typeof body?.reason === 'string' ? body.reason : null };
        }
        if (!response.ok) return { ok: false, failed: true };
        const data = await response.json();
        if (!isObj(data) || !Array.isArray(data.contents)) return { ok: false, failed: true };
        const out = { ok: true, contents: data.contents.map(shownItem) };
        if (isObj(data.records)) out.records = data.records; // the Console's `records`
        return out;
    } catch (e) {
        return { ok: false, failed: true };
    }
}

/**
 * The session bookkeeping a refused desktop does (loadLoginDesktop's foothold and `from` branches): an expired token
 * or no session held drops the client's copy; unreachable and not_responding keep it. Returns the reason the
 * screen closes for.
 */
export function noteDesktopRefused(pcId, reason, win = (typeof window !== 'undefined' ? window : null)) {
    const sessions = win?.pcSessions;
    if (reason === 'expired') {
        try { sessions?.dropLocal?.(pcId); } catch (e) { /* no sessions module */ }
        return 'expired';
    }
    const closed = ['unreachable', 'not_responding'].includes(reason) ? reason : 'no_session';
    try {
        if (closed === 'no_session') sessions?.dropLocal?.(pcId);
        sessions?.noteDesktopRefused?.(pcId, reason);
    } catch (e) { /* no sessions module */ }
    return closed;
}
