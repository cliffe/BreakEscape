/**
 * companion/transport.js - the two slice 1 requests (tmp/handover/companion/S1_CONTRACT.md).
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

/** The JSON body for one item, cut to the server's caps (context first, then the picture). */
export function feedbackBody({ kind = null, text = '', context = null, picture = null }) {
    const body = {
        kind: KINDS.includes(kind) ? kind : null,
        text: String(text ?? '').trim().slice(0, TEXT_MAX),
        context: context ? fitContext(context, CONTEXT_MAX - 2048) : null
    };
    if (picture) {
        const withPic = JSON.stringify({ ...body, picture });
        if (byteLength(withPic) <= BODY_MAX - 1024) return withPic;
        body.picture_dropped = true;
    }
    return JSON.stringify(body);
}

export function createTransport({ feedbackUrl, statusUrl, fetchImpl, doc } = {}) {
    const doFetch = fetchImpl || ((...a) => globalThis.fetch(...a));
    const d = doc || globalThis.document;
    let off = false;

    async function readJson(res) {
        try { return await res.json(); } catch (e) { return null; }
    }

    return {
        get off() { return off; },

        /** { ok:true, n, seq } on 201; { ok:false, status, error } otherwise; status 404 sets off. */
        async sendFeedback(item) {
            if (off) return { ok: false, status: 404, error: 'off' };
            let res;
            try {
                res = await doFetch(feedbackUrl, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        'Content-Type': BODY_TYPE,
                        Accept: 'application/json',
                        'X-CSRF-Token': csrfToken(d)
                    },
                    body: feedbackBody(item)
                });
            } catch (e) {
                return { ok: false, status: 0, error: 'network' };
            }
            if (res.status === 404) { off = true; return { ok: false, status: 404, error: 'off' }; }
            const json = await readJson(res);
            if (res.status === 201 && json?.ok) return { ok: true, n: json.n, seq: json.seq };
            return { ok: false, status: res.status, error: (json && typeof json.error === 'string') ? json.error : 'http_' + res.status };
        },

        /** The status reply, or null (404 sets off). */
        async status() {
            if (off) return null;
            try {
                const res = await doFetch(statusUrl, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
                if (res.status === 404) { off = true; return null; }
                return res.ok ? await readJson(res) : null;
            } catch (e) {
                return null;
            }
        }
    };
}

/** Plain words for a failed save, shown in the panel. */
export function errorMessage(r) {
    switch (r?.error) {
        case 'rate': return 'Too many items this minute. Try again shortly.';
        case 'folder_full': return 'Feedback folder is full. Not saved.';
        case 'text_too_long': return 'Too long: 2,000 characters at most.';
        case 'empty': return 'Type something or pick a chip.';
        case 'network': return 'Server not reachable. Not saved.';
        case 'off': return 'Companion is off for this game.';
        case 'folder_refused': return 'Feedback folder was refused. Not saved.';
        default: return 'Not saved (' + String(r?.error || r?.status || 'error').slice(0, 40) + ').';
    }
}
