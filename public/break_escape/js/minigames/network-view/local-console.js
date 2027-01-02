/**
 * Looking round, as the Console uses it (CONTRACT_LOOK.md): what this page has learnt about each PC's own findings,
 * those findings laid into the view, the moves on them (sent with `pc`, no foothold), and the look itself.
 * Everything here is off unless the view carries `localLook: true`.
 */
import { offers as viewOffers, runAttack, sessionLive } from './view-controls.js';
import { findFinding, parseUseTarget, isWrongPick, hintMode, pendingKey } from './ops-model.js';
import { allHeldTried } from './hail-mary.js';
import { recordSent, recordResult, appendLine } from './terminal-format.js';
import { VIAS } from './cli-gen/local-look.js';
import { NO_SESSION_TEXT } from './view-texts.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v : []);

/** Per PC: `{ findings: Map, looked: Set, session, failed: Map }`, from this page's look, confirm and use answers. */
const LEARNT = new Map();

export const lookOn = (view) => view?.localLook === true;
export function resetLocal() { LEARNT.clear(); }

export { NO_SESSION_TEXT };

/** The server said there is no session at this PC: forget what was learnt there and mark it. */
export function noteGone(pcId) {
    LEARNT.delete(pcId);
    try { window.pcSessions?.markGone?.(pcId); } catch (e) { console.warn('[local-console] session not marked', e); }
}

const learnt = (pcId) => {
    let s = LEARNT.get(pcId);
    if (!s) { s = { findings: new Map(), looked: new Set(), session: null, failed: new Map() }; LEARNT.set(pcId, s); }
    return s;
};

const held = (pcId) => {
    try { return window.pcSessions?.get?.(pcId) ?? null; } catch (e) { return null; }
};

const localOf = (pcId) => {
    try { return window.pcSessions?.localOf?.(pcId) ?? null; } catch (e) { return null; }
};

/** How far along a finding is: an older copy never takes a newer one's place. */
const rank = (f) => (f.used === true || f.status === 'used' ? 2 : f.status && f.status !== 'unconfirmed' ? 1 : 0);

function mergeFinding(map, f) {
    if (!isObj(f) || typeof f.id !== 'string') return;
    const old = map.get(f.id);
    if (!old) map.set(f.id, { ...f });
    else map.set(f.id, rank(f) >= rank(old) ? { ...old, ...f } : { ...f, ...old });
}

/** The PC's own findings: the host row's, the signed-in session's, and this page's answers. */
export function localFindingsOf(row) {
    const map = new Map();
    for (const f of [...list(row?.localFindings), ...list(held(row?.id)?.localFindings),
        ...list(row?.session?.localFindings), ...(LEARNT.get(row?.id)?.findings.values() ?? [])]) mergeFinding(map, f);
    return [...map.values()].map(f => ({ ...f, local: true }));
}

/** The vias already sent for this PC, in the contract's order. */
export function lookedOf(row) {
    const all = new Set([...list(localOf(row?.id)?.looked), ...list(row?.session?.looked), ...list(row?.looked),
        ...(LEARNT.get(row?.id)?.looked ?? [])]);
    return VIAS.filter(v => all.has(v));
}

/** The session's `look` for this PC: the copy in pcSessions is read by localOf(), as get() leaves it out. */
export const lookOf = (row) => LEARNT.get(row?.id)?.session?.look ?? localOf(row?.id)?.look ?? row?.session?.look ?? [];

/** Whether the player is the administrator at this PC now, a step-up this page has just had included (as withLocal draws it). */
export function adminAt(row) {
    const up = LEARNT.get(row?.id)?.session;
    const now = held(row?.id);
    if (up && (!now || now.access === 'admin')) return (up.access ?? 'admin') === 'admin';
    return row?.session?.access === 'admin';
}

/** A found settings file's lines. */
export const localLinesOf = (row) => localFindingsOf(row).find(f => Array.isArray(f.lines))?.lines ?? [];

/** Keep what an answer said about a PC. */
export function learn(pcId, { findings = [], looked = [], session = null } = {}) {
    const s = learnt(pcId);
    list(findings).forEach(f => mergeFinding(s.findings, f));
    list(looked).forEach(v => s.looked.add(v));
    if (isObj(session)) {
        s.session = session;
        list(session.localFindings).forEach(f => mergeFinding(s.findings, f));
        list(session.looked).forEach(v => s.looked.add(v));
    }
}

/** A PC's row with its own findings among the others, and the admin account once this page has been given it. */
function localRow(row) {
    if (!isObj(row) || row.kind !== 'pc') return row;
    // No session there now: its finds are not listed or offered (the server refuses them), nor kept from before
    if (!sessionLive(row, window.pcSessions)) {
        LEARNT.delete(row.id);
        return list(row.findings).some(f => f?.local) ? { ...row, findings: row.findings.filter(f => !f?.local) } : row;
    }
    const mine = localFindingsOf(row);
    const admin = LEARNT.get(row.id)?.session;
    const now = held(row.id);
    const stepped = admin && (!now || now.access === 'admin');
    if (!mine.length && !stepped) return row;
    const ids = new Set(mine.map(f => f.id));
    const out = { ...row, findings: [...list(row.findings).filter(f => !ids.has(f.id)), ...mine] };
    if (stepped && isObj(row.session)) {
        out.session = { ...row.session, access: admin.access ?? 'admin', username: admin.username, displayName: admin.displayName, via: admin.via };
    }
    return out;
}

export function withLocal(view) {
    if (!lookOn(view)) return view;
    const out = { ...view };
    if (Array.isArray(view.hosts)) out.hosts = view.hosts.map(localRow);
    if (Array.isArray(view.networks)) {
        out.networks = view.networks.map(n => (Array.isArray(n?.hosts) ? { ...n, hosts: n.hosts.map(localRow) } : n));
    }
    return out;
}

export const localFinding = (view, id) => {
    const hit = lookOn(view) ? findFinding(view, id) : null;
    return hit?.finding.local === true ? hit : null;
};

const findingOf = (offer) => offer?.ids?.findingId ?? (offer?.action === 'use' ? parseUseTarget(offer.target)?.finding : offer?.target);

export const isLocalOffer = (view, offer) => (offer?.action === 'confirm' || offer?.action === 'use') && !!localFinding(view, findingOf(offer));

/** The scene's offers, with a Check and an attack for each local finding (`view` is already `withLocal`). */
export function addLocalOffers(view, offers) {
    if (!lookOn(view)) return offers;
    // A use target is { card, finding }: pendingKey reads it, so each card on each finding keeps its own offer
    const key = (o) => pendingKey(o.action, o.target);
    const map = new Map(list(offers).map(o => [key(o), o]));
    const mine = [];
    let made = [];
    try { made = viewOffers(view, {}) || []; } catch (e) { made = []; }
    for (const o of made) if (isLocalOffer(view, o)) mine.push(o);
    const rows = [...list(view.hosts), ...list(view.networks).flatMap(n => list(n?.hosts))];
    for (const row of rows) {
        for (const f of list(row?.findings)) {
            if (f.local === true && (!f.status || f.status === 'unconfirmed')) mine.push({ action: 'confirm', target: f.id, ids: { findingId: f.id } });
        }
    }
    for (const o of mine) if (!map.has(key(o))) map.set(key(o), o);
    return [...map.values()];
}

const emit = (name, data, id) => {
    const d = window.eventDispatcher;
    if (!d || typeof d.emit !== 'function') return;
    try { d.emit(name, data); d.emit(`${name}:${id}`, data); } catch (e) { console.warn(`[local-console] ${name} listeners threw`, e); }
};

/**
 * Send one move on a local finding: the typed line in the log, the request with `pc`, what it changed, the result.
 * `ctx`: `{ view(), log, mode, kindShown, changed(), refetch?, won?, landed? }`. Resolves `{ sent, answer }`.
 */
async function sendLocal(offer, echo, ctx) {
    const api = window.ApiClient || window.APIClient;
    const findingId = findingOf(offer);
    const hit = localFinding(ctx.view(), findingId);
    if (!hit || !api) return { sent: false };
    const pc = hit.row.id;
    recordSent(ctx.log, offer, echo, ctx.view(), ctx.mode);
    let answer = null;
    let status = null;
    try {
        answer = offer.action === 'confirm'
            ? await api.networkConfirm(null, { findingId, pc })
            : await api.networkTechnique(null, { findingId, itemId: offer.ids?.itemId, pc });
    } catch (err) {
        answer = isObj(err?.body) ? err.body : null;
        status = err?.status ?? null;
    }
    if (status === 404) {
        noteGone(pc);
        appendLine(ctx.log, [{ text: NO_SESSION_TEXT, cls: 'note' }]);
        ctx.changed();
        ctx.refetch?.();
        return { sent: true, answer };
    }
    const before = ctx.view();
    const s = learnt(pc);
    const used = parseUseTarget(offer.target);
    if (offer.action === 'use' && isWrongPick(answer)) s.failed.set(findingId, (s.failed.get(findingId) ?? new Set()).add(used?.card));
    const wrong = offer.action === 'use' && isWrongPick(answer);
    const noneFit = wrong && allHeldTried(before, hit.row, hit.finding, s.failed, ctx.kindShown);
    if (isObj(answer?.finding)) learn(pc, { findings: [answer.finding] });
    if (answer?.success && offer.action === 'use') {
        learn(pc, { findings: [{ ...hit.finding, status: 'used', ...(isObj(answer.finding) ? answer.finding : {}) }] });
        if (answer.grant === 'session' && isObj(answer.session)) {
            learn(pc, { session: answer.session });
            try { window.pcSessions?.noteTechniqueSession?.(pc, answer.session, answer.endedPcIds ?? null, answer.tokenExpiredPcIds ?? null, answer.already === true); } catch (e) { console.warn('[local-console] session not noted', e); }
        }
    }
    ctx.changed();
    recordResult(ctx.log, offer, answer, ctx.view(), { askMode: !!hintMode(before), mode: ctx.mode, noneFit });
    ctx.changed();
    if (answer?.success) {
        if (offer.action === 'confirm') emit('network_finding_confirmed', { findingId, status: answer.finding?.status }, findingId);
        else emit('network_technique_used', { findingId, techniqueId: offer.ids?.techniqueId, grant: answer.grant }, findingId);
        if (answer.keyringChanged) refreshKeyring();
        // The scene's own view (the map) was not told: it asks the server again
        if (offer.action === 'use' && answer.grant === 'session' && ctx.won) {
            ctx.won();
            try { await ctx.refetch?.(); } catch (e) { console.warn('[local-console] refetch failed', e); }
            ctx.landed(findingId);
        } else ctx.refetch?.();
    }
    return { sent: true, answer };
}

/** The records window (records-panel.js), loaded only when `records` first opens it. */
export const loadRecords = () => import('../container/records-panel.js');

/** Call `ended` when the session at pcId signs out or locks. Returns the function that stops listening. */
export function watchSessionEnd(pcId, ended) {
    const events = window.eventDispatcher;
    if (!events?.on || !events?.off) return null;
    const names = ['pc_signed_out', 'pc_session_locked'];
    const heard = (d) => { if (d?.pcId === pcId) ended(); };
    for (const name of names) events.on(name, heard);
    return () => { for (const name of names) events.off(name, heard); };
}

export function refreshKeyring() {
    Promise.resolve().then(() => window.keyring?.refresh?.()).catch(() => {});
}

/** A move on a local finding; an attack runs its Check first when the finding has not had one. */
export function performLocal(offer, echo, ctx) {
    if (offer.action !== 'use') return sendLocal(offer, echo, ctx);
    const send = (o, i) => sendLocal(o, i === 0 ? echo : '', ctx);
    return runAttack(offer, ctx.offers(), ctx.view(), send);
}

/**
 * Post a look: `{ ok, added, before?, keyringChanged? }`, `before` the vias already looked at when it answered, `added` when it put a finding on the list that was not there,
 * `gone` on a 404. Any other failed post changes nothing, so the next look sends it again.
 */
export async function postLook(row, via) {
    const api = window.ApiClient || window.APIClient;
    let body = null;
    let status = null;
    try { body = await api.networkLook(row.id, via); } catch (e) { body = null; status = e?.status ?? null; }
    if (status === 404) {
        noteGone(row.id);
        return { ok: false, added: false, gone: true };
    }
    if (!body || body.success !== true) return { ok: false, added: false };
    const known = new Set(localFindingsOf(row).map(f => f.id));
    const added = list(body.findings).some(f => typeof f?.id === 'string' && !known.has(f.id));
    const looked = list(body.looked).length ? body.looked : via;
    const before = lookedOf(row);
    learn(row.id, { findings: body.findings, looked });
    // The map reads the looks done from pcSessions
    window.pcSessions?.noteLooked?.(row.id, looked);
    const keyringChanged = body.keyringChanged === true;
    if (keyringChanged) refreshKeyring();
    return { ok: true, added, before, keyringChanged };
}
