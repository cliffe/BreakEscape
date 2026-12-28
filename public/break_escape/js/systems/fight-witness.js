/**
 * Seen fight (Eldritch Hacker): a fight that a bystander really sees, or a shot outside a fight that one sees, adds
 * the scenario's `doom.witness.source` to the threat level, once per fight or shot.
 *
 * Opt-in per scenario: `doom.witness = { source, line }` (the server's public view carries both). Without it
 * installFightWitness returns null and nothing runs. The server caps the source (its `repeat`) and refuses it after
 * the finale record exists; the browser's report is trusted only to raise the player's own tide.
 *
 * Rules:
 * - A fight is an episode: a poll counts as fighting while a standing, visible, non-creature hostile person is within
 *   ENGAGE_RANGE of the player (in any loaded room: they may be in a doorway or have followed) and window.playerInFight() is not false (without that function, the hostile alone). It ends after
 *   FIGHT_GAP_MS with no such poll (so a retreat and return within the gap is the same fight). Polls are skipped while
 *   the player is knocked out. An accepted shot also opens or continues the episode, so a shot that starts a fight is
 *   that fight.
 * - One charge per episode, at the first moment a witness sees it (start or later).
 * - A witness: a person in any loaded, awake room, visible, not a tide creature, not hostile, not knocked out, not
 *   held asleep, not a case member, not the shot's target, within WITNESS_RANGE of the player, with a clear line to
 *   the player (walls and closed doors block, open doors do not; darkness and facing are ignored). Without the sight
 *   helper, the player's room only.
 * - Nothing runs once the finale has begun; a tide-creature shot or fight never counts.
 * - The scenario's line shows once per game: on the first answer for the source that applied, or that the server had
 *   already applied ('done', a re-send). The global `doom_witness_told` then records it across reloads. With it set
 *   at install, a fight beginning within FIGHT_GAP_MS is the one already charged (a reload mid-fight adds nothing).
 *
 * Leaf module: no imports (player-gun.js uses `watchers`).
 */

export const FIGHT_GAP_MS = 10000;
export const POLL_MS = 500;
export const WITNESS_RANGE = 320; // px (10 tiles): how far away a witness can be
export const ENGAGE_RANGE = 320; // px: how near a hostile person must be for playerInFight() to be a fight with them
export const TOLD_GLOBAL = 'doom_witness_told';

/**
 * NPC ids among `sprites` with a clear line to `from`: deduped, `exclude(sprite)` skipped. A sprite with no feet or no
 * sight helper counts (the caller's room filter is the only test then). Stops once `limit` ids are found.
 */
export function watchers(sprites, { from, sight, feet, exclude = () => false, limit = Infinity } = {}) {
    const out = [];
    for (const n of sprites || []) {
        const id = n?.npcId;
        if (!id || out.includes(id) || exclude(n)) continue;
        const at = typeof feet === 'function' ? feet(n) : null;
        if (from && at && typeof sight?.isClearBetween === 'function' && !sight.isClearBetween(at, from)) continue;
        out.push(id);
        if (out.length >= limit) break;
    }
    return out;
}

/** Pure fight bookkeeping: one charge per episode, the first moment it is seen. */
export class WitnessTracker {
    /** `chargedBefore`: an episode that starts at or before this time was charged already (a reload mid-fight). */
    constructor({ gapMs = FIGHT_GAP_MS, charge = () => {}, chargedBefore = -Infinity } = {}) {
        this.gapMs = gapMs;
        this.chargedBefore = chargedBefore;
        this.charge = charge;
        this.episode = null; // { charged, lastAt }
    }

    /**
     * A poll: `engaged` = the player is fighting; `witnesses` = how many see the player, or a function returning
     * that, called only while the episode is not yet charged.
     */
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
        if (!this.episode || now - this.episode.lastAt > this.gapMs) {
            this.episode = { charged: now <= this.chargedBefore, lastAt: now };
        }
        this.episode.lastAt = now;
        if (this.episode.charged) return false;
        if (!((typeof witnesses === 'function' ? witnesses() : witnesses) > 0)) return false;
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

    const dormant = (roomId) => w.roomDormancy?.isAwake?.(roomId) === false; // previewed: its people are not drawn
    function spritesIn(roomIds) {
        const out = [];
        for (const r of roomIds) if (!dormant(r)) for (const n of w.rooms?.[r]?.npcSprites || []) if (shown(n)) out.push(n);
        return out;
    }
    /**
     * A hostile, standing, non-creature person near the player, whatever room they are listed in: an attacker in a
     * doorway's shared rows, or one who followed the player next door, is listed in the other room.
     */
    function engaged() {
        const from = playerFrom(w);
        return spritesIn(Object.keys(w.rooms || {})).some(n => {
            const id = n.npcId;
            if (!id || !hostile(id) || ko(id) || asleep(id) || creature(id)) return false;
            const at = feetOf(n);
            return from && at ? Math.hypot(at.x - from.x, at.y - from.y) <= ENGAGE_RANGE : npcRoom(w, n) === w.currentPlayerRoom;
        });
    }
    /** Who sees the player now (ids, at most `limit`), never the shot's target. */
    function witnessIds(targetId = null, limit = Infinity) {
        const room = w.currentPlayerRoom;
        if (!room) return [];
        const sight = w.npcSightOcclusion;
        const canSeeOtherRooms = typeof sight?.isClearBetween === 'function';
        const rooms = canSeeOtherRooms ? Object.keys(w.rooms || {}) : [room];
        const from = playerFrom(w);
        const tooFar = (n) => {
            const at = feetOf(n);
            return !!(from && at) && Math.hypot(at.x - from.x, at.y - from.y) > WITNESS_RANGE;
        };
        return watchers(spritesIn(rooms), {
            from, sight, feet: feetOf, limit,
            exclude: (n) => {
                const id = n.npcId;
                return id === targetId || creature(id) || hostile(id) || ko(id) || asleep(id) || member(id)
                    || (!canSeeOtherRooms && npcRoom(w, n) !== room) || tooFar(n);
            }
        });
    }

    const told = () => w.gameState?.globalVariables?.[TOLD_GLOBAL] === true;
    function onAnswer(answer) {
        if (!(answer?.applied === true || answer?.reason === 'done') || !line || told()) return;
        const alert = deps.alert || ((text) => w.gameAlert?.(text, 'info', '', 4000, { plainText: true }));
        try { alert(line); } catch (e) { /* cosmetic */ }
        bar.saveGlobal?.(TOLD_GLOBAL, true);
    }
    const offAnswer = typeof bar.onSourceAnswer === 'function' ? bar.onSourceAnswer(source, onAnswer) : null;

    const tracker = new WitnessTracker({
        charge: () => bar.addSource(source),
        chargedBefore: told() ? now() + FIGHT_GAP_MS : -Infinity
    });
    const seen = (targetId) => () => witnessIds(targetId, 1).length;
    const poll = () => {
        try {
            if (finale() || w.playerIsKnockedOut?.() === true) return;
            if (w.playerInFight?.() === false || !engaged()) return;
            tracker.tick(now(), { engaged: true, witnesses: seen(null) });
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
                return tracker.shot(now(), { witnesses: seen(id), creature: !!id && creature(id) });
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
