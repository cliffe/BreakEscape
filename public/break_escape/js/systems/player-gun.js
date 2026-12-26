/**
 * The revolver, grey box (GUN_BUILD slice 1; T4_FIREARMS 4.2 to 4.4). Stand-in art and sound, no server call.
 *
 * Inert unless the scenario sets `gunGreyBox: true` (installPlayerGun is only called then) and the revolver is drawn.
 * Drawn, a tap on a person goes here first (core/game.js, one early call): a calm staff member, townsperson or
 * nonCombatant holsters and the tap goes on to talk; a hostile or a calm case member is shot. Floor, doors and objects
 * with nobody in front, and a downed member's search spot, are not ours: handleTap returns false and the tap works as
 * it does today.
 *
 * The decisions are pure functions with injected helpers (decideTap, clearShot, fireKeyTarget, ShotGate) so they can
 * be unit-tested in node; installPlayerGun wires them to the live game.
 *
 * Seams for the next slices: fire asks `requestShot(target)` (async; by default the deduction case's shotFight, else
 * { ok: true }) and only one shot may be in flight. Damage, pose and sound come only after ok. No room confirm yet.
 */
import { crossesAvoidRect } from './path-avoid.js';

export const ROUNDS = 6;
export const FIRE_POSE_MS = 400;
export const GUN_ITEM_TYPE = 'revolver';
export const DRAWN_CLASS = 'tray-gun-drawn';
export const MSG = {
    blocked: "No clear shot. Something's in the way.",
    empty: 'Empty.',
    noTarget: 'No one to shoot at.'
};

/**
 * What a tap while drawn does (T4 4.2 priority table). Pure.
 * @param {object} tap - { drawn, spotUnderTap, people } (people: NPC sprites whose figure holds the tap, nearest first)
 * @param {object} is - { ko(n), hostile(n), member(n), nonCombatant(n) }
 * @returns {{ action: 'pass'|'talk'|'shoot', npc?: object }}
 */
export function decideTap({ drawn, spotUnderTap = false, people = [] } = {}, is = {}) {
    if (!drawn) return { action: 'pass' };
    // 1. A downed member's search spot: always the search, never a shot or a refusal
    if (spotUnderTap) return { action: 'pass' };
    // Downed people are not targets: what is behind them, or the floor, takes the tap
    const npc = people.find(n => n && !is.ko?.(n));
    if (!npc) return { action: 'pass' };   // 6. floor, doors, objects with nobody in front
    if (is.nonCombatant?.(npc)) return { action: 'talk', npc };                    // never a target
    if (is.hostile?.(npc)) return { action: 'shoot', npc };                        // 3. a hostile
    if (is.member?.(npc)) return { action: 'shoot', npc };                         // 4. a calm member (no confirm yet)
    return { action: 'talk', npc };                                                // 2. staff or townsfolk
}

const sameRect = (a, b) => !!a && !!b && a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom;

/**
 * Is there a clear line for a shot (GUN_BUILD check 3)? Pure.
 * 1. same room; 2. feet to feet through npcSightOcclusion.isClearBetween (walls, closed doors, tall props block; low
 * furniture does not), or isWallClearBetween when there is no sight helper; 3. the centre segment crosses no standing
 * body other than the target's own. Downed bodies are not in the list; a nonCombatant's body does not block (a punch
 * passes through them too, player-combat.js).
 * @param {object} h - { sight, bodyRects() -> [{ left, top, right, bottom, npcId? }], passesThrough(npcId), crosses }
 */
export function clearShot({ from, to, playerRoom, targetRoom, targetRect = null, targetId = null }, h = {}) {
    if (!from || !to) return false;
    if (!playerRoom || !targetRoom || playerRoom !== targetRoom) return false;
    const sight = h.sight || null;
    if (sight && typeof sight.isClearBetween === 'function') {
        if (!sight.isClearBetween(from, to)) return false;
    } else if (sight && typeof sight.isWallClearBetween === 'function') {
        if (!sight.isWallClearBetween(from, to)) return false;
    }
    const rects = (h.bodyRects?.() || []).filter(r => !sameRect(r, targetRect)
        && !(targetId && r.npcId === targetId)
        && !(r.npcId && h.passesThrough?.(r.npcId)));
    const crosses = h.crosses || crossesAvoidRect;
    return !crosses(from.x, from.y, to.x, to.y, rects, { halfWidth: 0, startAway: true });
}

/** F while drawn: the nearest hostile (never a calm member) with a clear line, or null. Pure. */
export function fireKeyTarget(candidates, { hostile, ko, distance, clear }) {
    const list = (candidates || []).filter(n => n && hostile(n) && !ko(n))
        .sort((a, b) => distance(a) - distance(b));
    for (const n of list) if (clear(n)) return n;
    return null;
}

/** The nearest of eight facing names for a vector (atlas names, as player.js uses). Pure. */
export function eightWay(dx, dy) {
    const ang = Math.atan2(dy, dx);   // y grows down
    const names = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
    const i = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
    return names[i];
}

/**
 * Rounds and the one-shot-in-flight rule. `request(target)` is the server seam (resolves { ok }).
 * fire() resolves 'empty' | 'busy' | 'refused' | 'fired'; onHit runs only after ok.
 */
export class ShotGate {
    constructor({ rounds = ROUNDS, request = async () => ({ ok: true }) } = {}) {
        this.rounds = rounds;
        this.request = request;
        this.inFlight = false;
    }
    async fire(target, { onEmpty = () => {}, onHit = () => {} } = {}) {
        if (this.inFlight) return 'busy';
        if (this.rounds <= 0) { onEmpty(); return 'empty'; }
        this.inFlight = true;
        try {
            let answer = null;
            try { answer = await this.request(target); } catch (e) { answer = null; }
            if (!answer || answer.ok !== true) return 'refused';
            this.rounds -= 1;
            onHit(target);
            return 'fired';
        } finally {
            this.inFlight = false;
        }
    }
}

// ---- the live game ------------------------------------------------------------------------------

const win = () => (typeof window !== 'undefined' ? window : {});

/** An NPC sprite's feet: its physics body centre, else its position. */
function feetOf(s) {
    const c = s?.body?.center;
    if (c && Number.isFinite(c.x) && Number.isFinite(c.y)) return { x: c.x, y: c.y };
    return s && Number.isFinite(s.x) ? { x: s.x, y: s.y } : null;
}
function rectOf(s) {
    const b = s?.body;
    return b ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null;
}
function npcRoom(s) {
    const w = win();
    const id = s?.npcId;
    return (id && (w.npcBehaviorManager?.getBehavior?.(id)?.roomId ?? w.npcManager?.getNPC?.(id)?.roomId)) || s?.roomId || null;
}
/** Standing NPC bodies with their ids: the filters of pathfindingManager.getNpcBodyRects (which carries no id). */
function standingBodyRects() {
    const w = win();
    const ko = w.npcHostileSystem;
    const out = [];
    for (const roomId in (w.rooms || {})) {
        for (const s of w.rooms[roomId]?.npcSprites || []) {
            const b = s?.body;
            if (!b || !b.enable || s.active === false || s.visible === false || s.scene === null) continue;
            if (s.npcId && ko?.isNPCKO?.(s.npcId)) continue;
            out.push({ left: b.left, top: b.top, right: b.right, bottom: b.bottom, npcId: s.npcId || null });
        }
    }
    return out;
}

/**
 * Wire the gun to the scene. deps from core/game.js (no static import there): facePlayerToward, stopClickToMove.
 * Returns the handle (also window.playerGun).
 */
export function installPlayerGun(scene, deps = {}) {
    const w = win();
    let drawn = false;
    // A case member's shot opens the accusation first (deduction-runtime.js); everyone else, and no case, is ok
    const askCase = async (npc) => (await w.deductionRuntime?.shotFight?.(npc?.npcId)) ?? { ok: true };
    const gate = new ShotGate({ request: deps.requestShot || askCase });

    const hostileSys = () => w.npcHostileSystem;
    const nonCombatantId = (id) => !!(id && hostileSys()?.isNPCNonCombatant?.(id));
    const is = {
        ko: (n) => !!(n?.npcId && hostileSys()?.isNPCKO?.(n.npcId)),
        hostile: (n) => !!(n?.npcId && hostileSys()?.isNPCHostile?.(n.npcId)),
        member: (n) => {
            const sus = w.gameScenario?.social?.deduction?.suspects;
            return Array.isArray(sus) && !!n?.npcId && sus.includes(n.npcId);
        },
        nonCombatant: (n) => nonCombatantId(n?.npcId)
    };
    const playerFrom = () => {
        const p = w.player;
        const c = p?.body?.center;
        if (c && Number.isFinite(c.x)) return { x: c.x, y: c.y };
        return p ? { x: p.x, y: p.y } : null;
    };
    const lineTo = (npc) => clearShot({
        from: playerFrom(), to: feetOf(npc), playerRoom: w.currentPlayerRoom || null, targetRoom: npcRoom(npc),
        targetRect: rectOf(npc), targetId: npc?.npcId || null
    }, { sight: w.npcSightOcclusion, bodyRects: standingBodyRects, passesThrough: nonCombatantId });

    const say = (text, type = 'warning') => {
        try { w.gameAlert?.(text, type, 'Revolver', 2500, { plainText: true }); } catch (e) { /* cosmetic */ }
    };
    const playSound = (key) => { try { w.soundManager?.play?.(key); } catch (e) { /* cosmetic */ } };

    function gunItems() {
        return (w.inventory?.items || []).filter(it => it?.scenarioData?.type === GUN_ITEM_TYPE);
    }
    /** The drawn state on the revolver's tray slot: a red frame and a "DRAWN n" tag (n = rounds left). */
    /** One tray item; the tray refresh (inventory.js) calls this too, so a redraw keeps the frame and tag. */
    function decorateSlot(item) {
        const slot = item?.parentElement;
        if (item?.scenarioData?.type !== GUN_ITEM_TYPE || !slot?.classList) return;
        slot.classList.toggle(DRAWN_CLASS, drawn);
        let label = slot.querySelector?.(':scope > .tray-gun-label');
        if (drawn) {
            if (!label && typeof document !== 'undefined') {
                label = document.createElement('span');
                label.className = 'tray-gun-label';
                slot.appendChild(label);
            }
            if (label) label.textContent = `DRAWN ${gate.rounds}`;
        } else if (label) label.remove();
    }
    const decorate = () => gunItems().forEach(decorateSlot);

    function stopAndFace(npc) {
        try { w.endWaitingWalk?.(); } catch (e) { /* none waiting */ }
        try { deps.stopClickToMove?.(); } catch (e) { /* not walking */ }
        try { w.player?.body?.setVelocity?.(0, 0); } catch (e) { /* no body */ }
        const p = w.player, to = feetOf(npc), from = playerFrom();
        if (!p || !to || !from) return;
        try { deps.facePlayerToward?.(p.x + (to.x - from.x), p.y + (to.y - from.y)); } catch (e) { /* cosmetic */ }
        const dir = eightWay(to.x - from.x, to.y - from.y);
        p.direction = dir; p.lastDirection = dir;
    }

    function flash(npc) {
        try {
            const p = w.player;
            if (p && scene?.add?.rectangle) {
                const r = scene.add.rectangle(p.x, p.y - 8, 10, 10, 0xffffff, 1);
                r.setDepth?.(200000);
                scene.time?.delayedCall?.(70, () => { try { r.destroy(); } catch (e) { /* gone */ } });
            }
            if (npc) w.spriteEffects?.flashTint?.(npc, 0xffffff, 120);
        } catch (e) { /* cosmetic */ }
    }

    /** The KO a finishing punch gives: landPunch turns a calm target hostile and takes its HP through applyDamage. */
    async function knockOut(npc) {
        const id = npc?.npcId;
        const hs = hostileSys();
        if (!id || !hs) return;
        const hp = Math.max(1, Number(hs.getState?.(id)?.currentHP) || 100);
        try {
            const { landPunch } = await import('./player-combat.js');
            if (w.playerCombat) landPunch(w.playerCombat, id, hp, undefined, npc, 'cross');
        } catch (e) { console.warn('[gun] punch path failed', e); }
        // A guard can take a share of a punch; a round knocks out outright (T4 4.4), by the same damageNPC
        if (!hs.isNPCKO?.(id)) {
            const left = Math.max(1, Number(hs.getState?.(id)?.currentHP) || hp);
            try { hs.damageNPC?.(id, left); } catch (e) { /* the punch path stands */ }
        }
    }

    async function fireAt(npc) {
        if (gate.inFlight) return 'busy';
        if (gate.rounds > 0 && !lineTo(npc)) { say(MSG.blocked); return 'blocked'; }
        if (gate.rounds > 0) stopAndFace(npc);
        const result = await gate.fire(npc, {
            onEmpty: () => { playSound('lockpick_click'); say(MSG.empty, 'info'); },
            onHit: (t) => {
                try { w.playerPoses?.fire?.(FIRE_POSE_MS); } catch (e) { /* cosmetic */ }
                flash(t);
                playSound('punch_swipe_cross');
                knockOut(t);
            }
        });
        decorate();
        return result;
    }

    const handle = {
        rounds: () => gate.rounds,
        inFlight: () => gate.inFlight,
        isDrawn: () => drawn,
        ownsItem: (data) => data?.type === GUN_ITEM_TYPE,
        decorateSlot,
        draw() { if (drawn) return; drawn = true; decorate(); },
        holster() { if (!drawn) return; drawn = false; decorate(); },
        toggle() { if (drawn) handle.holster(); else handle.draw(); },
        onMinigameStart() { handle.holster(); },
        /** The early call from the scene's pointerdown. True when the gun took the tap. */
        handleTap(worldX, worldY, { people = [], objects = [] } = {}) {
            if (!drawn) return false;
            const spotUnderTap = objects.some(o => o?.scenarioData?.type === 'body_search');
            const d = decideTap({ drawn, spotUnderTap, people }, is);
            if (d.action === 'pass') return false;
            if (d.action === 'talk') { handle.holster(); return false; }   // the tap goes on to talk
            fireAt(d.npc);
            return true;
        },
        /** F while drawn: the nearest hostile with a clear line; never a calm member. */
        fireKey() {
            if (!drawn) return false;
            if (gate.inFlight) return true;
            const room = w.currentPlayerRoom;
            const sprites = (room && w.rooms?.[room]?.npcSprites) || [];
            const from = playerFrom();
            const target = fireKeyTarget(sprites, {
                hostile: is.hostile, ko: is.ko, clear: lineTo,
                distance: (n) => { const f = feetOf(n); return f && from ? Math.hypot(f.x - from.x, f.y - from.y) : Infinity; }
            });
            if (!target) {
                if (gate.rounds <= 0) { playSound('lockpick_click'); say(MSG.empty, 'info'); return true; }
                say(sprites.some(n => is.hostile(n) && !is.ko(n)) ? MSG.blocked : MSG.noTarget);
                return true;
            }
            fireAt(target);
            return true;
        },
        _fireAt: fireAt,
        _gate: gate
    };
    w.playerGun = handle;
    return handle;
}

export default installPlayerGun;
