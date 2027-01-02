/**
 * Call somebody away from their desk.
 *
 * A person can be called away when their record has `needs.called_away` and `needsHome`. Calling them
 * sets that need to 0 and the needs system walks them to whatever satisfies it; this module only
 * decides whether to ask, watches the trip and puts the need back when it can't happen. Client memory
 * only: nothing is saved, so a reload drops every trip and every pending retry.
 *
 * Raised by the event `call_away:<npcId>` (a mapping's emitEvent; data may carry `via`) or by
 * window.callAway.request(npcId, { via, msgId }). Events out, all with { npcId, via, reason }:
 *
 *   call_away_started:<npcId>  reason null. They are going.
 *   call_away_busy:<npcId>     reason 'busy' (can't leave), 'no_route' (no way to the place),
 *                              'turned_back' (stopped on the way) or 'already_away'
 *   call_away_silent:<npcId>   reason 'no_answer' (knocked out, gone or hostile)
 *   call_away_back:<npcId>     reason null. They are at their desk again.
 *
 * A request that doesn't end in a trip always gets exactly one busy or silent event. `reason` is for
 * telling "no answer" and "already out" from "can't come": a mission writes one fixed "can't come"
 * line per person, whatever the cause, so the line never hints at anything.
 */

export const CALL_NEED = 'called_away';
export const RETRY_MS = 20000;
/** 'going' this long with no job for the need: the walk never happened. */
export const NO_JOB_MS = 60000;
/** 'away' this long with no job and no return seen: forget the trip. */
export const LOST_RETURN_MS = 120000;

/** decide() reasons that may pass by themselves, so the request waits and tries once more. */
const RETRY_WHY = new Set(['chat', 'desk-phone', 'answering', 'offstage', 'not-loaded', 'dormant', 'moment']);

export function canCallAway(record) {
    return !!(record && record.needs && record.needs[CALL_NEED] && record.needsHome);
}

/**
 * Pure. What to do with a request.
 * @param {{state: string, why: ?string}|null} world  npcPhoneMoment's world state
 * @param {object|null} needs  the person's needs state (npcNeedsSystem.states), null if not registered
 * @param {{trip?: object, moment?: boolean, record?: object|null}} [extra]
 *        trip: ours, if any; moment: a phone moment of theirs is running; record: their NPC record
 * @returns {'start'|'retry'|'busy'|'silent'|'away'|'ignore'}
 */
export function decide(world, needs, { trip = null, moment = false, record = null } = {}) {
    // A record that is there and can't be called. No record at all is somebody in a room not loaded yet
    if (needs ? !needs.needs?.[CALL_NEED] : (record && !canCallAway(record))) return 'ignore';
    const state = world?.state;
    const why = world?.why ?? null;
    if (state === 'ko' || state === 'gone' || state === 'hostile') return 'silent';
    if (needs?.scriptSuspended || needs?.holdPending || why === 'scripted') return 'busy';
    if (trip?.phase === 'going' || trip?.phase === 'away' || onTheJob(needs)) return 'away';
    // Not registered with the needs system: nobody to walk, now at least
    if (!needs || state === 'offscreen' || moment || RETRY_WHY.has(why)) return 'retry';
    return 'start';
}

/** The person's current job is for this need (the use itself, or the trip to open its room). */
function onTheJob(needs) {
    const job = needs?.job;
    return !!job && (job.need === CALL_NEED || job.visit?.data?.need === CALL_NEED);
}

export class CallAwaySystem {
    constructor() {
        this.trips = new Map();   // npcId -> { phase: 'waiting'|'going'|'away', since, retryAt, via, msgId, idleSince }
        this.env = null;
        this.now = 0;
        this._warned = new Set();
        this._handlers = [];
    }

    /** env: { dispatcher, needs(), moment(), npc(id), now() }. Listens on the dispatcher. */
    install(env) {
        this.uninstall();
        this.env = env;
        // A new game (the scene starting again) keeps nothing
        this.trips.clear();
        this._warned.clear();
        const on = (pattern, fn) => {
            const handler = (data, name) => {
                const id = data?.npcId || (typeof name === 'string' ? name.slice(name.indexOf(':') + 1) : null);
                if (id) fn(id, data || {}, name);
            };
            env.dispatcher?.on?.(pattern, handler);
            this._handlers.push([pattern, handler]);
        };
        // The id is the event's suffix; a mapping's emitEventData has no npcId of its own
        const call = (data, name) => {
            const id = typeof name === 'string' ? name.slice('call_away:'.length) : data?.npcId;
            if (id) this.request(id, { via: data?.via, msgId: data?.msgId });
        };
        env.dispatcher?.on?.('call_away:*', call);
        this._handlers.push(['call_away:*', call]);

        on('npc_ko:*', (id) => this._interrupted(id, 'silent'));
        on('npc_became_hostile', (id) => this._interrupted(id, 'silent'));
        on('npc_hostile_changed', (id, data) => { if (data.hostile !== false) this._check(id); });
        on('npc_job_failed:*', (id, data) => { if (data.need === CALL_NEED) this._interrupted(id, 'busy'); });
        on('npc_need_parked:*', (id, data) => { if (data.need === CALL_NEED) this._interrupted(id, 'busy'); });
        on('npc_visit_dropped:*', (id, data) => {
            // 'reset' is the needs system rebuilding itself, not a failure of this trip
            if (data.data?.need === CALL_NEED && data.reason !== 'reset') this._interrupted(id, 'busy');
        });
        on('npc_returned_post:*', (id) => {
            if (this.trips.get(id)?.phase === 'away') this._back(id);
        });
        return this;
    }

    uninstall() {
        for (const [pattern, handler] of this._handlers) this.env?.dispatcher?.off?.(pattern, handler);
        this._handlers = [];
    }

    stateFor(npcId) {
        const trip = this.trips.get(npcId);
        return trip ? { ...trip } : null;
    }

    _clock(nowMs) {
        if (Number.isFinite(nowMs)) this.now = nowMs;
        else if (this.env?.now) this.now = this.env.now();
        return this.now;
    }

    _needs(npcId) {
        return this.env?.needs?.()?.states?.get?.(npcId) || null;
    }

    _world(npcId) {
        return this.env?.moment?.()?.worldStateOf?.(npcId) || { state: 'free', why: null };
    }

    _decide(npcId, trip) {
        const record = this.env?.npc?.(npcId) || null;
        const needs = this._needs(npcId);
        const moment = !!this.env?.moment?.()?.active?.has?.(npcId);
        return decide(this._world(npcId), needs, { trip, moment, record });
    }

    _emit(what, npcId, via, reason = null, extra = {}) {
        this.env?.dispatcher?.emit?.(`call_away_${what}:${npcId}`, { npcId, via, reason, ...extra });
    }

    _warnOnce(key, text) {
        if (this._warned.has(key)) return;
        this._warned.add(key);
        console.warn(`[call-away] ${text}`);
    }

    /** Ask somebody to leave their desk. Returns decide()'s answer. */
    request(npcId, { via = 'event', msgId = null } = {}) {
        const trip = this.trips.get(npcId) || null;
        // Already waiting on the retry: that one's outcome is on its way
        if (trip?.phase === 'waiting') return 'retry';
        const action = this._decide(npcId, trip);
        this._act(action, npcId, { via: via || 'event', msgId });
        return action;
    }

    _act(action, npcId, { via, msgId }) {
        const now = this._clock();
        if (action === 'start') {
            this.trips.set(npcId, { phase: 'going', since: now, retryAt: null, via, msgId, idleSince: null });
            this.env.needs()?.control?.(npcId, { set: { [CALL_NEED]: 0 } });
            // A park or a failure inside control() has already answered and dropped the trip
            if (this.trips.has(npcId)) this._emit('started', npcId, via, null, { roomId: this.env?.npc?.(npcId)?.roomId ?? null });
        } else if (action === 'retry') {
            this.trips.set(npcId, { phase: 'waiting', since: now, retryAt: now + RETRY_MS, via, msgId, idleSince: null });
        } else if (action === 'busy') {
            this._emit('busy', npcId, via, 'busy');
        } else if (action === 'silent') {
            this._emit('silent', npcId, via, 'no_answer');
        } else if (action === 'away') {
            this._emit('busy', npcId, via, 'already_away');
        } else {
            this._warnOnce(`ignore:${npcId}`, `${npcId} can't be called away (needs.called_away and needsHome)`);
        }
    }

    /** Put the need back and forget the trip. */
    reset(npcId, why = 'reset') {
        this.env?.needs?.()?.control?.(npcId, { set: { [CALL_NEED]: 100 } });
        this.trips.delete(npcId);
    }

    /**
     * Something stopped a trip. Before they arrive the player is told once: `kind` 'silent', or 'busy'
     * with no_route (still at the desk) or turned_back (on the way). Once they have arrived the trip
     * happened, so it is only cleared. A request still waiting for its retry is left to the retry.
     */
    _interrupted(npcId, kind) {
        const trip = this.trips.get(npcId);
        if (!trip || trip.phase === 'waiting') return;
        const arrived = trip.phase === 'away' || this._arrived(this._needs(npcId));
        const left = this._needs(npcId)?.atPost === false;
        // Dropped first: reset() calls control(), which can raise these events again
        this.trips.delete(npcId);
        this.reset(npcId, kind);
        if (arrived) return;
        if (kind === 'silent') { this._emit('silent', npcId, trip.via, 'no_answer'); return; }
        const reason = left ? 'turned_back' : 'no_route';
        console.warn(`[call-away] ${npcId}: trip stopped (${reason})`);
        this._emit('busy', npcId, trip.via, reason);
    }

    _arrived(needs) {
        const job = needs?.job;
        return !!job && job.need === CALL_NEED && job.kind === 'use' && job.phase === 'using';
    }

    _back(npcId) {
        const trip = this.trips.get(npcId);
        this.trips.delete(npcId);
        this._emit('back', npcId, trip?.via || 'event');
    }

    /** No event exists for a story hold, and an event can be missed: look at the person. */
    _check(npcId) {
        const trip = this.trips.get(npcId);
        if (!trip || trip.phase === 'waiting') return;
        const world = this._world(npcId);
        if (world.state === 'ko' || world.state === 'gone' || world.state === 'hostile') {
            this._interrupted(npcId, 'silent');
            return;
        }
        const s = this._needs(npcId);
        if (!s) return;
        if (s.scriptSuspended || s.holdPending) { this._interrupted(npcId, 'busy'); return; }
        const now = this.now;
        if (this._arrived(s)) { trip.phase = 'away'; trip.idleSince = null; return; }
        if (onTheJob(s)) { trip.idleSince = null; return; }
        if (trip.phase === 'going') {
            if (trip.idleSince === null) trip.idleSince = now;
            // Level met with no use of ours: something else filled it
            if (s.levels?.[CALL_NEED] > 50 || now - trip.idleSince >= NO_JOB_MS) this._interrupted(npcId, 'busy');
        } else if (s.atPost) {
            this._back(npcId);
        } else {
            if (trip.idleSince === null) trip.idleSince = now;
            if (now - trip.idleSince >= LOST_RETURN_MS) this.trips.delete(npcId);
        }
    }

    /** About once a frame or slower. nowMs is the clock the retry and the watchdog use. */
    tick(nowMs) {
        const now = this._clock(nowMs);
        for (const [npcId, trip] of [...this.trips]) {
            if (trip.phase !== 'waiting') { this._check(npcId); continue; }
            if (now < trip.retryAt) continue;
            this.trips.delete(npcId);
            let action = this._decide(npcId, null);
            if (action === 'retry') action = 'busy';
            this._act(action, npcId, trip);
        }
    }
}

/** Make window.callAway once and point it at the live systems. */
export function installCallAway(w = typeof window !== 'undefined' ? window : null) {
    if (!w) return null;
    if (!w.callAway) w.callAway = new CallAwaySystem();
    return w.callAway.install({
        dispatcher: w.eventDispatcher,
        needs: () => w.npcNeedsSystem,
        moment: () => w.npcPhoneMoment,
        npc: (id) => w.npcManager?.getNPC?.(id),
        now: () => Date.now()
    });
}
