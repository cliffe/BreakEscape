/**
 * companion/beats.js - story beats for a listening guide (slice 3).
 *
 * A beat is an event name and a few ids, nothing else (review S2): the server's list in
 * BreakEscape::Companion::BEATS is the allowlist, and anything off it is never sent.
 * Sources: the test bridge's event ring (`__test.peekLog`, entries { seq, kind, event, data })
 * for rooms, aims, tasks and the mission end, and a comparison of
 * `MinigameFramework.currentMinigame` between ticks for minigames and conversations, which the
 * engine has no events for.
 *
 * The watcher runs on the companion's existing 1.5 s tick. It always moves its marks on (so
 * nothing from a time with no guide is sent later) and sends only while `enabled()` says so.
 * Every step is wrapped: a fault here never reaches the game.
 */

/** Same shape as the server's BEAT_ID. */
export const BEAT_ID = /^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,63}$/;
/** Ring entries read per tick: the whole ring (test-bridge/log.js MAX_ENTRIES), so a burst loses nothing. */
export const PEEK_N = 500;
/** Client cap, under the server's 60 a minute. */
export const BEATS_PER_MINUTE = 40;

const CHATS = new Set(['person-chat', 'phone-chat']);

function id(v) {
    return typeof v === 'string' && BEAT_ID.test(v) ? v : null;
}

/** A body with only the keys that hold good ids. */
function body(event, required, optional = {}) {
    const out = { event };
    for (const [k, v] of Object.entries(required)) {
        const good = id(v);
        if (!good) return null;
        out[k] = good;
    }
    for (const [k, v] of Object.entries(optional)) {
        const good = id(v);
        if (good) out[k] = good;
    }
    return out;
}

/**
 * The beat for one ring entry, or null. `room` is the player's room now (optional id).
 * Only first visits of a room count; a task completed by the load-time reconcile does not.
 */
export function beatFromEntry(e, room = null) {
    if (!e || e.kind !== 'event' || typeof e.event !== 'string') return null;
    const d = (e.data && typeof e.data === 'object') ? e.data : {};
    switch (e.event) {
        case 'room_entered':
            return d.firstVisit === true ? body('room_entered', { room: d.roomId }) : null;
        case 'objective_aim_completed':
            return body('aim_complete', { aim: d.aimId }, { room });
        case 'objective_task_completed':
            return d._reconcile ? null : body('task_complete', { task: d.taskId }, { aim: d.aimId, room });
        case 'mission_concluded':
            return body('mission_end', {}, { aim: d.aimId, room });
        default:
            return null;
    }
}

/** New beats from ring entries after `lastSeq`, in seq order, and the new mark. */
export function beatsFrom(entries, lastSeq, room = null) {
    const out = [];
    let last = lastSeq;
    if (!Array.isArray(entries)) return { beats: out, last };
    const fresh = entries.filter(e => e && Number.isInteger(e.seq) && e.seq > lastSeq).sort((a, b) => a.seq - b.seq);
    for (const e of fresh) {
        last = e.seq;
        const b = beatFromEntry(e, room);
        if (b) out.push(b);
    }
    return { beats: out, last };
}

/** The registry key a minigame was started under, as the bridge's activeMinigameSummary finds it. */
export function minigameKey(fw, mg) {
    if (!mg) return null;
    for (const [key, Cls] of Object.entries(fw?.registeredScenes || {})) {
        try { if (typeof Cls === 'function' && mg instanceof Cls) return key; } catch (e) { /* odd entry */ }
    }
    return mg.constructor?.name || null;
}

/** What is open: { mg, key, npc } or null. npc for a person or phone chat. */
export function openNow(win) {
    const fw = win?.MinigameFramework;
    const mg = fw?.currentMinigame;
    if (!mg) return null;
    const key = minigameKey(fw, mg);
    const npc = key === 'person-chat' ? mg.npcId : key === 'phone-chat' ? (mg.currentNPCId ?? mg.npcId) : null;
    return { mg, key, npc: typeof npc === 'string' ? npc : null };
}

function closeBeat(o, room) {
    if (CHATS.has(o.key)) return o.npc ? body('conversation_end', { npc: o.npc }, { room }) : null;
    return body('minigame_close', { minigame: o.key }, { room });
}

function openBeat(o, room) {
    if (CHATS.has(o.key)) return o.npc ? body('conversation_start', { npc: o.npc }, { room }) : null;
    return body('minigame_open', { minigame: o.key }, { room });
}

/**
 * Watches for beats. `send(body)` posts one (its promise is never awaited for order and its
 * failures are dropped); `enabled()` is true while a guide listens and the setting is not off.
 * `key` names this game: the rooms already visited are kept under it in sessionStorage, so a
 * reload does not report them as first visits again. `now()` is for tests.
 */
export function createBeatWatcher({ win, send, enabled = () => false, key = '', now = () => Date.now() } = {}) {
    let lastSeq = null;
    let open;
    let sentAt = [];
    const storeKey = 'be-companion-rooms:' + key;
    const visited = new Set();
    try {
        const kept = JSON.parse(win?.sessionStorage?.getItem(storeKey) || '[]');
        if (Array.isArray(kept)) for (const r of kept) if (id(r)) visited.add(r);
    } catch (e) { /* no storage: this page load only */ }

    /** Record a room; true when it is new to this game. */
    function visit(r) {
        if (!id(r) || visited.has(r)) return false;
        visited.add(r);
        try { win?.sessionStorage?.setItem(storeKey, JSON.stringify([...visited])); } catch (e) { /* full or blocked */ }
        return true;
    }

    const roomOf = e => (e?.kind === 'event' && e.event === 'room_entered' ? e.data?.roomId : null);

    function room() {
        try { return id(win?.currentPlayerRoom); } catch (e) { return null; }
    }

    function emit(b) {
        if (!b) return;
        const t = now();
        sentAt = sentAt.filter(s => t - s < 60000);
        if (sentAt.length >= BEATS_PER_MINUTE) return;
        sentAt.push(t);
        try { Promise.resolve(send(b)).catch(() => {}); } catch (e) { /* never into the game */ }
    }

    function tick() {
        try {
            const on = !!enabled();
            const r = room();
            const out = [];

            // Ring: the first tick only sets the mark, so nothing from before is sent
            const entries = win?.__test?.peekLog?.(PEEK_N);
            if (Array.isArray(entries)) {
                const top = entries.reduce((m, e) => (Number.isInteger(e?.seq) && e.seq > m ? e.seq : m), 0);
                if (lastSeq === null || top < lastSeq) {
                    for (const e of entries) visit(roomOf(e));
                    lastSeq = top;
                } else {
                    const got = beatsFrom(entries, lastSeq, r);
                    lastSeq = got.last;
                    for (const b of got.beats) if (b.event !== 'room_entered' || visit(b.room)) out.push(b);
                    // Return visits count too: the room is known from here on
                    for (const e of entries) visit(roomOf(e));
                }
            }
            // After the ring, so a first visit in this tick is still new above
            visit(r);

            // Minigames: a different instance from last tick closes the old and opens the new
            const o = openNow(win);
            if (open === undefined) open = o;
            else if ((o?.mg || null) !== (open?.mg || null)) {
                if (open) out.push(closeBeat(open, r));
                if (o) out.push(openBeat(o, r));
                open = o;
            } else if (o && open && o.npc && !open.npc) {
                // A chat whose npc was set after the first look
                out.push(openBeat(o, r));
                open = o;
            }

            if (on) for (const b of out) emit(b);
        } catch (e) { /* never into the game */ }
    }

    return { tick, get lastSeq() { return lastSeq; } };
}
