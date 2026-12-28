/**
 * Seen fight (Eldritch Hacker): a fight that a bystander really sees, or a shot outside a fight that one sees, adds
 * the scenario's `doom.witness.source` to the threat level, once per fight or shot.
 *
 * Opt-in per scenario: `doom.witness = { source, line }` (the server's public view carries both). Without it
 * installFightWitness returns null and nothing runs. The server caps the source (its `repeat`) and refuses it after
 * the finale record exists; the browser's report is trusted only to raise the player's own tide.
 *
 * Rules:
 * - A fight is an episode: it starts when a standing, visible, non-creature hostile person is in the player's room
 *   and ends after FIGHT_GAP_MS with none (so a retreat and return within the gap is the same fight). An accepted
 *   shot also opens or continues the episode, so a shot that starts a fight is that fight.
 * - One charge per episode, at the first moment a witness sees it (start or later).
 * - A witness: a person in any loaded room, visible, not a tide creature, not hostile, not knocked out, not held
 *   asleep, not a case member, not the shot's target, with a clear line to the player (walls and closed doors block,
 *   open doors do not). Without the sight helper, the player's room only.
 * - Nothing runs once the finale has begun; a tide-creature shot or fight never counts.
 * - The scenario's line shows once per game, only when the server applied the charge and its count is 1.
 *
 * Leaf module: no imports (player-gun.js uses `watchers`).
 */

export const FIGHT_GAP_MS = 10000;
export const POLL_MS = 500;

/**
 * NPC ids among `sprites` with a clear line to `from`: deduped, `exclude(sprite)` skipped. A sprite with no feet or no
 * sight helper counts (the caller's room filter is the only test then).
 */
export function watchers(sprites, { from, sight, feet, exclude = () => false } = {}) {
    const out = [];
    for (const n of sprites || []) {
        const id = n?.npcId;
        if (!id || out.includes(id) || exclude(n)) continue;
        const at = typeof feet === 'function' ? feet(n) : null;
        if (from && at && typeof sight?.isClearBetween === 'function' && !sight.isClearBetween(at, from)) continue;
        out.push(id);
    }
    return out;
}

/** Pure fight bookkeeping: one charge per episode, the first moment it is seen. */
export class WitnessTracker {
    constructor({ gapMs = FIGHT_GAP_MS, charge = () => {} } = {}) {
        this.gapMs = gapMs;
        this.charge = charge;
        this.episode = null; // { charged, lastAt }
    }

    /** A poll: `engaged` = a hostile person standing in the player's room; `witnesses` = how many see the player. */
    tick(now, { engaged = false, witnesses = 0 } = {}) {
        if (!engaged) return false;
        return this.#engage(now, witnesses);
    }

    /** An accepted shot. A tide-creature target never counts. In a fight (or within the gap) it is that fight. */
    shot(now, { witnesses = 0, creature = false } = {}) {
        if (creature) return false;
        return this.#engage(now, witnesses);
    }

    #engage(now, witnesses) {
        if (!this.episode || now - this.episode.lastAt > this.gapMs) this.episode = { charged: false, lastAt: now };
        this.episode.lastAt = now;
        if (this.episode.charged || !(witnesses > 0)) return false;
        this.episode.charged = true;
        try { this.charge(); } catch (e) { /* the bar logs its own faults */ }
        return true;
    }
}

const win = () => (typeof window !== 'undefined' ? window : globalThis);

function npcRoom(w, s) {
    const id = s?.npcId;
    return (id && (w.npcBehaviorManager?.getBehavior?.(id)?.roomId ?? w.npcManager?.getNPC?.(id)?.roomId)) || s?.roomId || null;
}
/** Same as player-gun.js: the physics body centre, else the position. */
function feetOf(s) {
    const c = s?.body?.center;
    if (c && Number.isFinite(c.x) && Number.isFinite(c.y)) return { x: c.x, y: c.y };
    return s && Number.isFinite(s.x) ? { x: s.x, y: s.y } : null;
}
function playerFrom(w) {
    const p = w.player;
    const c = p?.body?.center;
    if (c && Number.isFinite(c.x)) return { x: c.x, y: c.y };
    return p ? { x: p.x, y: p.y } : null;
}

/**
 * The browser side. deps (tests): now, setInterval, clearInterval, alert(line).
 * @returns {Object|null} the handle (also window.fightWitness), or null without `doom.witness` or a doom bar.
 */
export function installFightWitness(deps = {}) {
    const w = win();
    const cfg = w.gameScenario?.doom?.witness;
    const bar = deps.doomBar || w.doomBar;
    if (!cfg || typeof cfg.source !== 'string' || !cfg.source || typeof bar?.addSource !== 'function') return null;
    if (w.fightWitness?.uninstall) { try { w.fightWitness.uninstall(); } catch (e) { /* gone either way */ } }

    const source = cfg.source;
    const line = typeof cfg.line === 'string' ? cfg.line : '';
    const now = deps.now || (() => Date.now());
    const hs = () => w.npcHostileSystem;
    const record = (id) => w.npcManager?.getNPC?.(id) || null;
    const creature = (id) => record(id)?.tideCreature === true;
    const ko = (id) => hs()?.isNPCKO?.(id) === true;
    const asleep = (id) => hs()?.isNPCWakeHeld?.(id) === true;
    const hostile = (id) => hs()?.isNPCHostile?.(id) === true;
    const member = (id) => {
        const sus = w.gameScenario?.social?.deduction?.suspects;
        return Array.isArray(sus) && sus.includes(id);
    };
    const shown = (n) => n && n.visible !== false && n.active !== false && !w.npcManager?.isHiddenByMapping?.(n.npcId);
    const finale = () => w.deductionRuntime?.inFinale?.() === true;

    function spritesIn(roomIds) {
        const out = [];
        for (const r of roomIds) for (const n of w.rooms?.[r]?.npcSprites || []) if (shown(n)) out.push(n);
        return out;
    }
    /** A hostile, standing, non-creature person in the player's room. */
    function engaged() {
        const room = w.currentPlayerRoom;
        if (!room) return false;
        return spritesIn([room]).some(n => n?.npcId && npcRoom(w, n) === room && hostile(n.npcId) && !ko(n.npcId)
            && !asleep(n.npcId) && !creature(n.npcId));
    }
    /** Who sees the player now (ids), never the shot's target. */
    function witnessIds(targetId = null) {
        const room = w.currentPlayerRoom;
        if (!room) return [];
        const sight = w.npcSightOcclusion;
        const canSeeOtherRooms = typeof sight?.isClearBetween === 'function';
        const rooms = canSeeOtherRooms ? Object.keys(w.rooms || {}) : [room];
        return watchers(spritesIn(rooms), {
            from: playerFrom(w), sight, feet: feetOf,
            exclude: (n) => {
                const id = n.npcId;
                return id === targetId || creature(id) || hostile(id) || ko(id) || asleep(id) || member(id)
                    || (!canSeeOtherRooms && npcRoom(w, n) !== room);
            }
        });
    }

    function onAnswer(answer) {
        if (answer?.applied === true && answer.count === 1 && line) {
            const alert = deps.alert || ((text) => w.gameAlert?.(text, 'info', '', 4000, { plainText: true }));
            try { alert(line); } catch (e) { /* cosmetic */ }
        }
    }
    const offAnswer = typeof bar.onSourceAnswer === 'function' ? bar.onSourceAnswer(source, onAnswer) : null;

    const tracker = new WitnessTracker({ charge: () => bar.addSource(source) });
    const poll = () => {
        try {
            if (finale()) return;
            if (!engaged()) return;
            tracker.tick(now(), { engaged: true, witnesses: witnessIds().length });
        } catch (e) { /* a missing system this frame: the next poll tries again */ }
    };
    const setI = deps.setInterval || setInterval;
    const clearI = deps.clearInterval || clearInterval;
    const timer = setI(poll, POLL_MS);

    const handle = {
        tracker,
        poll,
        witnessIds,
        engaged,
        /** An accepted shot at `npc` (player-gun onHit): counts unless the finale is on or the target is a creature. */
        shot(npc) {
            try {
                const id = npc?.npcId || null;
                if (finale()) return false;
                return tracker.shot(now(), { witnesses: witnessIds(id).length, creature: !!id && creature(id) });
            } catch (e) { return false; }
        },
        uninstall() {
            clearI(timer);
            if (typeof offAnswer === 'function') offAnswer();
            if (w.fightWitness === handle) delete w.fightWitness;
        }
    };
    w.fightWitness = handle;
    return handle;
}
