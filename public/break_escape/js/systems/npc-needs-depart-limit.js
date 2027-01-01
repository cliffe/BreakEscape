/**
 * needsDepartLimit (scenario level, opt-in): how many needs NPCs may set off from their posts
 * together. `{ "count": 3, "windowS": 20 }`: once three people have left their posts within the
 * last 20 s of the needs clock, the next one who would leave for a need of their own waits
 * DEPART_RETRY_MS and tries again, for at most DEPART_MAX_WAIT_MS in all, then goes. Rooms stay
 * lively; six people never stand up in the same moment. Spec: docs/achitechture/NPC_NEEDS_SYSTEM.md 3.5.
 *
 * Only a person's own routine waits: an urgent (or starved) need picked at their post by the idle
 * tick. Never held: a lure (a magnet pick, a tempted pick), a sent visit, a borrow, a mapping's or
 * test's `set` that made a need urgent (noteDepartSend marks it), a phone at the seat, a use of
 * the NPC's own post object, interests and print errands (no need), and every job started
 * anywhere else (visits, exchanges, call-outs, walks home, mends, phone answers): the idle tick is
 * the only caller of departWaits.
 *
 * Counted: every departure from a post, held kind or not (this system's _leavePost, wrapped the
 * first time the setting is read on), plus anyone winding up to leave. Nothing is saved or synced:
 * a reload (a new system) starts the count again. Who waits depends only on timing and the order
 * the NPCs tick in, never on role, guilt or dealt data.
 *
 * Imports nothing, so test harnesses that copy npc-needs.js need only add this file.
 */

export const DEPART_RETRY_MS = 3000;
export const DEPART_MAX_WAIT_MS = 15000;
export const DEPART_LIMIT_MAX_COUNT = 50;
export const DEPART_LIMIT_MAX_WINDOW_S = 600;
// NEEDS_TICK_MS in npc-needs.js (not imported, to keep this file import-free)
const TICK_MS = 250;

const leavesBySys = new WeakMap();   // system -> needs-clock ms of each recent departure
const waits = new WeakMap();         // NPC state -> { since, last, until }
const sends = new WeakMap();         // NPC state -> Set of needs a mapping or test made urgent

/** The scenario's needsDepartLimit as { count, windowMs }, or null (unset or a bad shape: off). */
export function departLimitOf(scenario) {
    const v = scenario?.needsDepartLimit;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    const { count, windowS } = v;
    if (!Number.isInteger(count) || count < 1 || count > DEPART_LIMIT_MAX_COUNT) return null;
    if (typeof windowS !== 'number' || !(windowS > 0 && windowS <= DEPART_LIMIT_MAX_WINDOW_S)) return null;
    return { count, windowMs: windowS * 1000 };
}

/**
 * The one marker at a mapping's `set` (NPCNeedsSystem.control): a need set at or below urgentAt is
 * a story send, so its pick never waits. Harmless when the setting is off.
 */
export function noteDepartSend(s, name) {
    const n = s?.needs?.[name];
    if (!n || !(s.levels[name] <= n.urgentAt)) return;
    let set = sends.get(s);
    if (!set) sends.set(s, (set = new Set()));
    set.add(name);
    if (waits.has(s)) s.selectRetryAt = 0;   // waiting now: look again at once
}

function watchLeaves(sys) {
    let leaves = leavesBySys.get(sys);
    if (leaves) return leaves;
    leaves = [];
    // Anyone already away when the count starts: their last leave
    for (const o of sys.states.values()) if (!o.atPost && o.leaveCount > 0 && o.leftAtMs > 0) leaves.push(o.leftAtMs);
    // In time order (the states are in Map order): the prune below drops a stale prefix only
    leaves.sort((a, b) => a - b);
    const orig = sys._leavePost;
    sys._leavePost = function (s, ...rest) {
        const was = !!s.atPost;
        const out = orig.call(this, s, ...rest);
        if (was && !s.atPost) { leaves.push(this.clockMs); waits.delete(s); }
        return out;
    };
    leavesBySys.set(sys, leaves);
    return leaves;
}

/** A story send still pending for this NPC: a marked need that is still urgent. */
function sentPending(s) {
    const set = sends.get(s);
    if (!set) return false;
    for (const name of [...set]) {
        const n = s.needs?.[name];
        if (!n || !(s.levels[name] <= n.urgentAt)) set.delete(name);
    }
    if (!set.size) { sends.delete(s); return false; }
    return true;
}

function ownRoutine(sys, s, pick) {
    if (s.mode !== 'idle' || !s.atPost) return false;
    if (!pick.need || pick.kind === 'self' || pick.magnet || pick.tempted || pick.borrowed || pick.visit || pick.phoneCall) return false;
    if (pick.targetId && sys._magnets?.has?.(pick.targetId)) return false;
    if (s.borrow && s.borrow.need === pick.need) return false;
    if (s.homeSkip?.has?.(pick.need)) return false;
    if (s.home?.objectId && pick.targetId === s.home.objectId) return false;   // never leaves the post
    if (sentPending(s)) { sends.get(s).delete(pick.need); return false; }
    return true;
}

/**
 * The idle tick's one call, after _select and before _startJob. true: this NPC waits (its pick is
 * dropped and chosen again in DEPART_RETRY_MS); false: go on as without the setting.
 */
export function departWaits(sys, s, pick, scenario = globalThis.window?.gameScenario) {
    const lim = departLimitOf(scenario);
    if (!lim || !pick) return false;
    const leaves = watchLeaves(sys);
    if (!ownRoutine(sys, s, pick)) { waits.delete(s); return false; }
    const now = sys.clockMs;
    let w = waits.get(s);
    // A wait that lapsed (the need passed, the NPC was busy) is over; a new one starts from now
    if (w && now - w.last > DEPART_RETRY_MS + 1000) { waits.delete(s); w = null; }
    if (w && now < w.until) return true;   // selectBackoff off: the system does not skip the tick for us
    const from = now - lim.windowMs;
    let i = 0;
    while (i < leaves.length && !(leaves[i] > from && leaves[i] <= now)) i++;
    if (i) leaves.splice(0, i);
    let setOff = leaves.length;
    for (const o of sys.states.values()) if (o !== s && o.atPost && o.job?.windupUntil > 0) setOff++;   // winding up to leave
    if (setOff < lim.count) { waits.delete(s); return false; }
    if (!w) waits.set(s, (w = { since: now, last: now, until: 0 }));
    if (now - w.since >= DEPART_MAX_WAIT_MS) {
        waits.delete(s);
        sys._log?.(s.npcId, 'depart_wait_over', { need: pick.need, waitedMs: now - w.since });
        return false;
    }
    w.last = now;
    w.until = now + DEPART_RETRY_MS;
    s.selectRetryAt = sys.tickCount + Math.ceil(DEPART_RETRY_MS / TICK_MS);
    sys._log?.(s.npcId, 'depart_wait', { need: pick.need, setOff, waitedMs: now - w.since });
    return true;
}
