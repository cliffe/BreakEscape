/**
 * Call somebody away from their desk.
 *
 * A person can be called away when their record has `needs.called_away` and `needsHome`. Calling them
 * sets that need to 0 and the needs system walks them to whatever satisfies it; this module only
 * decides whether to ask, watches the trip and puts the need back when it can't happen. Client memory
 * only: nothing is saved, so a reload drops every trip and every waiting request.
 *
 * Somebody who can't go at this moment (mid-call, off screen) is waited for: every tick asks again and
 * they go, or are answered, as soon as that changes. After 20 s they are answered busy. Time the
 * player spends talking to them doesn't count, so a talk never times out. Times are on the needs
 * system's clock, which stops with the world (hidden tab, VM). A request made while one is
 * waiting joins it: if they go, nothing more is said; if not, each waiting email gets its own mail and
 * the event is raised under the first via and under any other phone or talk via that joined.
 *
 * Raised by the event `call_away:<npcId>` (a mapping's emitEvent; data may carry `via`) or by
 * window.callAway.request(npcId, { via, msgId }). Events out, all with { npcId, via, reason }:
 *
 *   call_away_started:<npcId>  reason null. They have the job and have left their desk.
 *   call_away_busy:<npcId>     reason 'busy' (can't leave), 'no_route' (no way to the place),
 *                              'turned_back' (stopped on the way) or 'already_away'
 *   call_away_silent:<npcId>   reason 'no_answer' (knocked out, gone or hostile)
 *   call_away_back:<npcId>     reason null. They are at their desk again.
 *
 * A request that doesn't end in a trip gets exactly one busy or silent event, except somebody knocked
 * out, hidden or turned hostile after `started`: no call is open then, so nothing is sent. `reason` is for
 * telling "no answer" and "already out" from "can't come": a mission writes one fixed "can't come"
 * line per person, whatever the cause, so the line never hints at anything.
 *
 * Email: when the reply job of a landed send whose ask is marked `callAway` is done, the person in the
 * target's inRoom is asked, via 'email'. Each busy event of that request also mails the target's
 * `replies.busy` back, once per send. Silent ones send nothing.
 */

export const CALL_NEED = 'called_away';
export const WAIT_MS = 20000;
/** 'going' this long with no job for the need: the walk never happened. */
export const NO_JOB_MS = 60000;
/** 'away' this long with no job and no return seen: forget the trip. */
export const LOST_RETURN_MS = 120000;
/** How long after the answer their "can't come" mail arrives. */
export const BUSY_MAIL_MS = 4000;

/** The id of the "can't come" mail answering one send, so each send gets at most one. */
export const busyMailId = (msgId) => `busy_${msgId}`;

/** The vias to raise an answer under: the first request's, then any other that isn't an email. */
function answerVias(via, joined) {
    return new Set([via, ...joined.map((r) => r.via).filter((v) => v !== 'email')]);
}

/** World states of somebody who can't answer. */
const NO_ANSWER = new Set(['ko', 'gone', 'hostile']);

/** decide() reasons that may pass by themselves, so the request waits. */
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
    if (NO_ANSWER.has(state)) return 'silent';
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
        this.trips = new Map();   // npcId -> { phase: 'waiting'|'going'|'away', since, via, msgId, joined, started, idleSince, waited, lastAt }
        this.env = null;
        this.now = 0;
        this._warned = new Set();
        this._handlers = [];
    }

    /** env: { dispatcher, needs(), moment(), npc(id), now(), mail(), scenario() }. Listens on the dispatcher. */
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
        on('npc_left_post:*', (id) => {
            if (this.trips.get(id)?.phase === 'going' && onTheJob(this._needs(id))) this._started(id);
        });
        // The id is the event's suffix; a mapping's emitEventData has no npcId of its own
        const call = (data, name) => {
            const id = typeof name === 'string' ? name.slice('call_away:'.length) : data?.npcId;
            if (id) this.request(id, { via: data?.via, msgId: data?.msgId });
        };
        env.dispatcher?.on?.('call_away:*', call);
        this._handlers.push(['call_away:*', call]);

        const mailed = (data) => this._onMailJob(data?.job);
        env.dispatcher?.on?.('mail_job_done', mailed);
        this._handlers.push(['mail_job_done', mailed]);

        on('npc_ko:*', (id) => this._interrupted(id, 'silent'));
        on('npc_became_hostile', (id) => this._interrupted(id, 'silent'));
        on('npc_hostile_changed', (id, data) => { if (data.hostile !== false) this._check(id); });
        // What a punch or npcHostileSystem.setNPCHostile raises (the line above is the behaviour's own)
        on('npc_hostile_state_changed', (id, data) => { if (data.isHostile === true) this._check(id); });
        on('npc_job_failed:*', (id, data) => { if (data.need === CALL_NEED) this._interrupted(id, 'busy'); });
        on('npc_need_parked:*', (id, data) => { if (data.need === CALL_NEED) this._interrupted(id, 'busy'); });
        on('npc_visit_dropped:*', (id, data) => {
            // 'reset' is the needs system rebuilding itself, not a failure of this trip
            // 'superseded' is somebody else opening the room first: they go on to the object itself
            if (data.data?.need === CALL_NEED && data.reason !== 'reset' && data.reason !== 'superseded') this._interrupted(id, 'busy');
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
        if (this.env?.now) this.now = this.env.now();
        else if (Number.isFinite(nowMs)) this.now = nowMs;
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

    /**
     * A busy answer, and for each emailed request the mail that says so. `joined` are the requests
     * that arrived while this one waited: their mails go back too, and a phone or talk among them
     * gets the event under its own via.
     */
    _busy(npcId, via, reason, msgId, joined = []) {
        for (const v of answerVias(via, joined)) this._emit('busy', npcId, v, reason);
        for (const r of [{ via, msgId }, ...joined]) if (r.via === 'email') this._mailBusy(r.msgId);
    }

    /** No answer: never a mail, whoever asked. */
    _silent(npcId, via, joined = []) {
        for (const v of answerVias(via, joined)) this._emit('silent', npcId, v, 'no_answer');
    }

    /** The sent record of a landed marked ask and its target, else null. */
    _mailedAsk(msgId) {
        const record = msgId ? this.env?.mail?.()?.findMessage?.(msgId) : null;
        if (!record || record.folder !== 'sent' || record.landed !== true) return null;
        const social = this.env?.scenario?.()?.social;
        if (social?.templates?.[record.templates?.ask]?.callAway !== true) return null;
        const target = Object.values(social.phishTargets || {}).find((t) => t && t.id === record.targetId);
        return target ? { record, target } : null;
    }

    /** Their busy mail for this send is on its way, or in the saved mail. */
    _busyMailed(record) {
        const mail = this.env?.mail?.();
        const id = busyMailId(record.id);
        return !!mail?.state?.jobs?.some((j) => j.messageId === id) || !!mail?.findMessage?.(id);
    }

    _mailBusy(msgId) {
        const sent = this._mailedAsk(msgId);
        const text = sent?.target.replies?.busy;
        if (!text || this._busyMailed(sent.record)) return;
        this.env.mail().scheduleTextJob({
            targetId: sent.target.id, accountId: sent.record.fromAccount, msgId, text, delayMs: BUSY_MAIL_MS,
            messageId: busyMailId(msgId)
        });
    }

    /** A reply job is done: they have read it, so a marked ask calls them now. */
    _onMailJob(job) {
        if (!job || (job.kind !== 'text' && job.kind !== 'ink') || job.chaser) return;
        const sent = this._mailedAsk(job.msgId);
        // Already answered busy (a job replayed after a reload, or the busy mail's own job)
        if (!sent?.target.inRoom || this._busyMailed(sent.record)) return;
        this.request(sent.target.inRoom, { via: 'email', msgId: job.msgId });
    }

    _warnOnce(key, text) {
        if (this._warned.has(key)) return;
        this._warned.add(key);
        console.warn(`[call-away] ${text}`);
    }

    /** Ask somebody to leave their desk. Returns decide()'s answer. */
    request(npcId, { via = 'event', msgId = null } = {}) {
        const trip = this.trips.get(npcId) || null;
        // Already waiting: join it, and get the same answer
        if (trip?.phase === 'waiting') {
            (trip.joined ||= []).push({ via: via || 'event', msgId });
            return 'retry';
        }
        const action = this._decide(npcId, trip);
        this._act(action, npcId, { via: via || 'event', msgId });
        return action;
    }

    _act(action, npcId, { via, msgId, joined = [] }) {
        const now = this._clock();
        if (action === 'start') {
            // 'started' waits until they really leave: the needs system may still park the need
            this.trips.set(npcId, { phase: 'going', since: now, via, msgId, started: false, idleSince: null, joined });
            this.env.needs()?.control?.(npcId, { set: { [CALL_NEED]: 0 } });
        } else if (action === 'retry') {
            this.trips.set(npcId, { phase: 'waiting', since: now, via, msgId, waited: 0, lastAt: now });
        } else if (action === 'busy') {
            this._busy(npcId, via, 'busy', msgId, joined);
        } else if (action === 'silent') {
            this._silent(npcId, via, joined);
        } else if (action === 'away') {
            this._busy(npcId, via, 'already_away', msgId, joined);
        } else {
            this._warnOnce(`ignore:${npcId}`, `${npcId} can't be called away (needs.called_away and needsHome)`);
        }
    }

    _started(npcId) {
        const trip = this.trips.get(npcId);
        if (!trip || trip.started) return;
        trip.started = true;
        this._emit('started', npcId, trip.via, null, { roomId: this.env?.npc?.(npcId)?.roomId ?? null });
    }

    /** Put the need back and forget the trip. */
    reset(npcId, why = 'reset') {
        this.env?.needs?.()?.control?.(npcId, { set: { [CALL_NEED]: 100 } });
        this.trips.delete(npcId);
    }

    /**
     * Something stopped a trip. Before they arrive the player is told once: `kind` 'silent', or 'busy'
     * with no_route (before `started`) or turned_back (after it, on the way). 'silent' after `started` says
     * nothing. Once they have arrived the trip happened, so it is only cleared. A request still
     * waiting is left to the tick.
     */
    _interrupted(npcId, kind) {
        const trip = this.trips.get(npcId);
        if (!trip || trip.phase === 'waiting') return;
        // A walk can stop before anything says why: somebody turned hostile has their job dropped
        // by the needs tick while the fight is still going, ahead of npc_ko. So look at them.
        if (kind === 'busy' && NO_ANSWER.has(this._world(npcId).state)) kind = 'silent';
        const arrived = trip.phase === 'away' || this._arrived(this._needs(npcId));
        const left = this._needs(npcId)?.atPost === false;
        // Dropped first: reset() calls control(), which can raise these events again
        this.trips.delete(npcId);
        this.reset(npcId, kind);
        if (arrived) return;
        if (kind === 'silent') {
            if (!trip.started) this._silent(npcId, trip.via, trip.joined);
            return;
        }
        // Away from the desk isn't enough: they may have been out already, and never said they were off
        const reason = trip.started && left ? 'turned_back' : 'no_route';
        console.warn(`[call-away] ${npcId}: trip stopped (${reason})`);
        this._busy(npcId, trip.via, reason, trip.msgId, trip.joined);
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
        if (NO_ANSWER.has(world.state)) {
            this._interrupted(npcId, 'silent');
            return;
        }
        const s = this._needs(npcId);
        if (!s) {   // forgotten by the needs system: nothing left to watch
            this.trips.delete(npcId);
            if (!trip.started) this._busy(npcId, trip.via, 'no_route', trip.msgId, trip.joined);
            return;
        }
        if (s.scriptSuspended || s.holdPending) { this._interrupted(npcId, 'busy'); return; }
        const now = this.now;
        if (this._arrived(s)) { this._started(npcId); trip.phase = 'away'; trip.idleSince = null; return; }
        if (onTheJob(s)) {
            trip.idleSince = null;
            if (s.atPost === false) this._started(npcId);
            return;
        }
        if (trip.phase === 'going') {
            if (trip.idleSince === null) trip.idleSince = now;
            // Level met with no use of ours: something else filled it
            if (s.levels?.[CALL_NEED] > 50 || now - trip.idleSince >= NO_JOB_MS) this._interrupted(npcId, 'busy');
        } else if (s.atPost) {
            this._back(npcId);
        } else {
            // Time in a talk with them doesn't count: they are held where they stand
            if (trip.idleSince === null || world.why === 'chat') trip.idleSince = now;
            if (now - trip.idleSince >= LOST_RETURN_MS) this.trips.delete(npcId);
        }
    }

    /** Called once a second. The clock is env.now; nowMs only when there is none. */
    tick(nowMs) {
        const now = this._clock(nowMs);
        for (const [npcId, trip] of [...this.trips]) {
            if (trip.phase !== 'waiting') { this._check(npcId); continue; }
            let action = this._decide(npcId, null);
            if (action === 'retry') {
                // Never negative: the clock changes over when the needs system comes up
                const passed = Math.max(0, now - trip.lastAt);
                trip.lastAt = now;
                if (this._world(npcId).why !== 'chat') trip.waited += passed;
                if (trip.waited < WAIT_MS) continue;
                action = 'busy';
            }
            this.trips.delete(npcId);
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
        now: () => w.npcNeedsSystem?.clockMs ?? Date.now(),
        mail: () => w.mailScheduler,
        scenario: () => w.gameScenario
    });
}
