/**
 * The revolver (GUN_BUILD slices 1 and 3; T4_FIREARMS 4.2 to 4.4).
 *
 * Inert unless the scenario has `social.deduction.shot` (installPlayerGun is only called then) and the revolver is drawn.
 * Drawn, a tap on a person goes here first (core/game.js, one early call): a calm staff member, townsperson or
 * nonCombatant holsters and is talked to; a hostile, a calm case member or a declared calm target is shot (decideTap).
 * Doors and objects with nobody in front, and a downed member's search spot, are not ours: handleTap returns false and
 * the tap works as it does today. Floor under a person's feet walks.
 *
 * The decisions are pure functions with injected helpers (decideTap, clearShot, fireKeyTarget, ShotGate) so they can
 * be unit-tested in node; installPlayerGun wires them to the live game.
 *
 * A shot is one POST deduction/shot (deductionRuntime.shot) with a fresh shotId; a network failure resends the SAME
 * shotId, so the server spends one round however many copies arrive. One shot in flight. Damage, pose, flash and
 * sound come only after ok. The rounds are the server's: the saved `shot.roundsGlobal`, never a browser count.
 */
import { crossesAvoidRect } from './path-avoid.js';
import { watchers } from './fight-witness.js';

export const ROUNDS = 6;
export const FIRE_POSE_MS = 400;
/** The spark on the target of an accepted round (assets/objects/gun_hit_spark.png). */
export const HIT_SPARK = 'gun_hit_spark';
export const GUN_ITEM_TYPE = 'revolver';
export const DRAWN_CLASS = 'tray-gun-drawn';
export const RETRY_MS = [400, 1500];
/** How long after a shot the "Tap Punch" tip stays owed (combat-input.js): a gunshot is not the moment to teach fists. */
export const SHOT_QUIET_MS = 2000;
export const MSG = {
    blocked: "No clear shot. Something's in the way.",
    empty: 'Empty.',
    noTarget: 'No one to shoot at.',
    lost: 'No answer from the game. Nothing fired; try again.',
    refused: {
        bad_target: "You can't shoot them. The round stays in the gun.",
        finale_calm: "They aren't fighting you. The round stays in the gun.",
        busy: 'Not now. The round stays in the gun.',
        not_now: 'Nothing to hit yet. The round stays in the gun.',
        not_here: 'Not from here. The round stays in the gun.',
        sync: 'Not now. The round stays in the gun.'
    }
};

/** A boss round's share of its scaled maximum health when the scenario's shot.bossFraction is absent (T4 4.4). */
export const BOSS_FRACTION = 0.2;

/**
 * What one round takes (T4 4.4). Pure. Anyone but a boss: all their health (one round, one knockout). A boss:
 * `fraction` (shot.bossFraction, else BOSS_FRACTION) of its scaled maximum health, rounded up, so five rounds
 * empty a full stage; never more than the health it has left, so nothing carries into the next stage.
 */
export function roundDamage({ boss = false, fraction, maxHP, currentHP } = {}) {
    const hp = Math.max(0, Number(currentHP) || 0);
    if (!boss) return hp;
    const f = typeof fraction === 'number' && fraction > 0 && fraction <= 1 ? fraction : BOSS_FRACTION;
    const max = Number(maxHP) > 0 ? Number(maxHP) : hp;
    // 0.2 * 85 is 17.000000000000004 in floats: the epsilon keeps a whole share whole
    return Math.min(hp, Math.ceil(f * max - 1e-9));
}

/**
 * Is this NPC a boss for a round (T4 4.4)? Read from the scenario only: listed in social.deduction.accusation
 * .finaleBoss, or its hostile block draws a boss bar. Pure.
 */
export function isBossTarget(id, rec, deduction) {
    if (!id) return false;
    const listed = deduction?.accusation?.finaleBoss ?? deduction?.finaleBoss;
    if (Array.isArray(listed) && listed.includes(id)) return true;
    const h = rec?.behavior && typeof rec.behavior === 'object' ? rec.behavior.hostile : null;
    return !!h && typeof h === 'object' && h.bossBar !== undefined && h.bossBar !== null && h.bossBar !== false;
}

/** Ids the scenario declares shootable while calm (shot.calmTargets, optional, default none). Pure. */
export function calmTargetIds(shot) {
    return Array.isArray(shot?.calmTargets) ? shot.calmTargets.filter(id => typeof id === 'string' && id) : [];
}

/** The rounds left: the saved global the server writes, else the config's full count (a game not yet seeded). Pure. */
export function roundsLeft(shot, globals) {
    const v = shot && globals ? globals[shot.roundsGlobal] : undefined;
    if (Number.isInteger(v)) return Math.max(0, v);
    return Number.isInteger(shot?.rounds) ? shot.rounds : ROUNDS;
}

/** A fresh shot id the server accepts (/\A[A-Za-z0-9_-]{1,64}\z/). */
export function newShotId() {
    const rnd = Math.random().toString(36).slice(2, 10) || '0';
    return `shot-${Date.now().toString(36)}-${rnd}`;
}

/** No status (offline, aborted) or a 5xx: the request may not have been heard, so it is sent again unchanged. */
export const isNetworkFailure = (e) => !!e && !(Number.isInteger(e.status) && e.status < 500);

/**
 * The server's authored-fighter rule (deduction_accusation.rb deduction_shot_fighter?, game.rb authored_fighter?), for
 * a target who is not a case member: an NPC record with a `behavior.hostile` block that is no bystander, never
 * nonCombatant, never a phone, never account-only. Staff and townsfolk have no such block. Pure.
 */
export function isAuthoredFighter(rec) {
    if (!rec || typeof rec !== 'object') return false;
    if (rec.nonCombatant === true || rec.npcType === 'phone' || rec.accountOnly === true) return false;
    const h = rec.behavior && typeof rec.behavior === 'object' ? rec.behavior.hostile : null;
    return !!h && typeof h === 'object' && !Array.isArray(h) && h.bystander !== true;
}

/** How far above the foot of a person's collision box a tap still counts as floor (the shoe line and below). */
export const FEET_FLOOR_PX = 2;
/** A tap at or under a walking figure's feet is a tap on the floor, not on them. A static prop NPC has no feet. Pure. */
export function tapBelowFeet(sprite, y) {
    if (!sprite || sprite._staticNpc || !Number.isFinite(y)) return false;
    const b = sprite.body?.bottom;
    return Number.isFinite(b) && y >= b - FEET_FLOOR_PX;
}

/**
 * What a tap while drawn does (T4 4.2 priority table). Pure.
 * 1. a downed member's search spot searches; 2. staff, townsfolk or a nonCombatant: holster and talk; 3. a hostile is
 * shot (a hostile the server would refuse: holster, the tap goes on and the player punches); 4. a calm case member is
 * shot after the room confirm, refused in the finale; 5. a declared calm target (shot.calmTargets, and an authored
 * fighter so the server takes it) is shot; anyone else calm is talked to;
 * 6. the floor walks. A person wins over what is behind them; only people in the player's room count; a tap under a
 * person's feet with nothing else there is floor. A target that cannot be hurt at this moment (not yet revealed,
 * held asleep, koImmune) is refused before anything is sent ('not_now'): nothing spent.
 * @param {object} tap - { drawn, spotUnderTap, people (figure holds the tap, nearest first), underFeet, thingUnderTap }
 * @param {object} is - { ko, hostile, member, nonCombatant, sameRoom, staff, fighter, calmTarget, untouchable, eligible (n), finale () }
 * @returns {{ action: 'pass'|'walk'|'talk'|'punch'|'refuse'|'shoot', npc?: object, reason?: string }}
 */
export function decideTap({ drawn, spotUnderTap = false, people = [], underFeet = false, thingUnderTap = false } = {}, is = {}) {
    if (!drawn) return { action: 'pass' };
    if (spotUnderTap) return { action: 'pass' };                                   // 1. the search
    // Downed people and anyone in another room are not targets: what is behind them, or the floor, takes the tap
    const npc = people.find(n => n && !is.ko?.(n) && is.sameRoom?.(n) !== false);
    if (!npc) return { action: underFeet && !thingUnderTap ? 'walk' : 'pass' };     // 6. floor, doors, objects
    if (is.nonCombatant?.(npc)) return { action: 'talk', npc };                    // 2. never a target
    const member = !!is.member?.(npc);
    const shoot = () => (is.untouchable?.(npc) === true ? { action: 'refuse', npc, reason: 'not_now' } : { action: 'shoot', npc });
    if (is.hostile?.(npc)) {                                                       // 3. a hostile
        return member || is.fighter?.(npc) ? shoot() : { action: 'punch', npc };
    }
    if (member) {                                                                  // 4. a calm member
        if (is.finale?.() === true) return { action: 'refuse', npc, reason: 'finale_calm' };
        return is.eligible?.(npc) === false ? { action: 'talk', npc } : shoot();
    }
    if (is.staff?.(npc)) return { action: 'talk', npc };                           // 2. staff
    if (is.calmTarget?.(npc) && is.fighter?.(npc)) return shoot();                 // 5. a declared calm target
    return { action: 'talk', npc };                                                // 2. townsfolk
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

/** Names joined for a line: "A", "A and B", "A, B and C". Pure. */
export function joinNames(names) {
    const list = (names || []).filter(n => typeof n === 'string' && n);
    if (list.length <= 1) return list[0] || '';
    return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

/** The room confirm's text: the members it names, then one line for any staff who will see. Pure. */
export function confirmText(S, memberNames, staffNames = []) {
    const fill = (t, names) => String(t).replace(/<names>/g, joinNames(names));
    const lines = [fill(S.shotConfirm, memberNames)];
    if (staffNames.length) lines.push(fill(S.shotWitnesses, staffNames));
    return lines.join('\n');
}
export const CONFIRM_DEFAULTS = {
    shotConfirm: 'Fire here? <names> will take it as an accusation.',
    shotConfirmYes: 'Fire',
    shotWitnesses: '<names> will see it.',
    fightConfirmNotYet: 'Not yet'
};

/** The nearest of eight facing names for a vector (atlas names, as player.js uses). Pure. */
export function eightWay(dx, dy) {
    const ang = Math.atan2(dy, dx);   // y grows down
    const names = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
    const i = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
    return names[i];
}

/**
 * The one-shot-in-flight rule and the request. `request(body)` is the server seam: resolves the 2xx answer, throws
 * ApiClient's error (`status`, `body`) otherwise. `rounds()` reads the server's count. fire() resolves
 * 'busy' | 'empty' | 'refused' | 'stale' | 'lost' | 'fired'; onHit runs only after ok.
 * A network failure is retried with the same shotId (RETRY_MS); if every try fails the id is kept, and the next shot
 * at the same target sends it again, so a round the server spent unheard is never spent twice.
 */
export class ShotGate {
    constructor({ request = async () => ({ ok: true }), rounds = () => ROUNDS, retryMs = RETRY_MS,
        wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), newId = newShotId } = {}) {
        this.request = request;
        this.rounds = rounds;
        this.retryMs = retryMs;
        this.wait = wait;
        this.newId = newId;
        this.inFlight = false;
        this.unsent = null; // { target, shotId } of a shot no answer came back for
    }
    async fire(target, { body = {}, onEmpty = () => {}, onHit = () => {}, onRefused = () => {}, onLost = () => {} } = {}) {
        if (this.inFlight) return 'busy';
        if (this.rounds() <= 0) { onEmpty(); return 'empty'; }
        this.inFlight = true;
        try {
            const key = body.target ?? target;
            const shotId = this.unsent && this.unsent.target === key ? this.unsent.shotId : this.newId();
            this.unsent = { target: key, shotId };
            const payload = { ...body, shotId };
            let answer = null, error = null;
            for (let i = 0; ; i++) {
                try { answer = await this.request(payload); error = null; break; } catch (e) { error = e || new Error('shot'); }
                if (!isNetworkFailure(error) || i >= this.retryMs.length) break;
                await this.wait(this.retryMs[i]);
            }
            if (error && isNetworkFailure(error)) { onLost(); return 'lost'; }
            // shot.accuses "target": a shot held back by a failed sync was never sent, so its id stays for the retry
            if (error || answer?.reason !== 'sync') this.unsent = null;
            if (error && error.status === 410) return 'stale'; // a shot from before a Start over: dropped quietly
            const reason = (error ? error.body?.reason : answer?.reason) || 'refused';
            if (error || !answer || answer.ok !== true) {
                if (reason === 'empty') { onEmpty(); return 'empty'; }
                onRefused(reason);
                return 'refused';
            }
            onHit(target, answer);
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
    const shotCfg = () => w.gameScenario?.social?.deduction?.shot || null;
    const rounds = () => roundsLeft(shotCfg(), w.gameState?.globalVariables);
    // The case's shot route (deduction-runtime.js): it applies the server writes and doom, and mirrors the accusations
    const askServer = (body) => {
        const rt = w.deductionRuntime;
        if (typeof rt?.shot !== 'function') return Promise.reject(Object.assign(new Error('no case'), { status: 404 }));
        return rt.shot(body);
    };
    const gate = new ShotGate({ request: deps.requestShot || askServer, rounds, ...(deps.gate || {}) });

    const hostileSys = () => w.npcHostileSystem;
    const nonCombatantId = (id) => !!(id && hostileSys()?.isNPCNonCombatant?.(id));
    const is = {
        ko: (n) => !!(n?.npcId && hostileSys()?.isNPCKO?.(n.npcId)),
        hostile: (n) => !!(n?.npcId && hostileSys()?.isNPCHostile?.(n.npcId)),
        member: (n) => {
            const sus = w.gameScenario?.social?.deduction?.suspects;
            return Array.isArray(sus) && !!n?.npcId && sus.includes(n.npcId);
        },
        nonCombatant: (n) => nonCombatantId(n?.npcId),
        sameRoom: (n) => !!w.currentPlayerRoom && npcRoom(n) === w.currentPlayerRoom,
        staff: (n) => { try { return w.socialInfluence?.isSocialCharacter?.(n?.npcId) === true; } catch (e) { return false; } },
        // Or a robed figure at the rite: it has no fight block, and turns hostile when punched or accused. The server
        // marks the ones it takes (riteFigure, apply_finale_payload!), only once the finale has begun
        fighter: (n) => {
            const rec = w.npcManager?.getNPC?.(n?.npcId);
            return isAuthoredFighter(rec) || (rec?.riteFigure === true && rec.nonCombatant !== true);
        },
        calmTarget: (n) => !!n?.npcId && calmTargetIds(shotCfg()).includes(n.npcId),
        // Not hurtable this moment (an intro before the reveal, a stage not yet up, held asleep, koImmune): the same
        // tests a punch makes, so the shot is refused before it is sent and nothing is spent
        untouchable: (n) => {
            const id = n?.npcId;
            if (!id) return false;
            if (n.visible === false || n.active === false) return true;
            return hostileSys()?.isNPCWakeHeld?.(id) === true || hostileSys()?.isNPCKOImmune?.(id) === true;
        },
        // A calm member the room confirm would name (not settled, the case open): else she is talked to
        eligible: (n) => {
            const rt = w.deductionRuntime;
            return typeof rt?.shotMembers === 'function' ? rt.shotMembers([n?.npcId]).length > 0 : true;
        },
        finale: () => w.deductionRuntime?.inFinale?.() === true
    };
    /** A target the server takes: a case member, an authored fighter, or a robed figure at the rite. */
    const shootable = (n) => is.member(n) || is.fighter(n);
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
            if (label) label.textContent = `DRAWN ${rounds()}`;
        } else if (label) label.remove();
    }
    const decorate = () => gunItems().forEach(decorateSlot);
    /** Anyone hostile still standing in the player's room. */
    function attackerStanding() {
        const room = w.currentPlayerRoom;
        return !!room && roomSprites().some(n => n?.npcId && npcRoom(n) === room && is.hostile(n) && !is.ko(n));
    }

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
            if (npc) w.spriteEffects?.flashTint?.(npc, 0xffffff, 120);
            // The muzzle flash is drawn with the fire pose (player-poses.js)
            if (npc && scene?.textures?.exists?.(HIT_SPARK)) {
                const s = scene.add.image(npc.x, npc.y - 8 * (npc.scaleY ?? 1), HIT_SPARK);
                s.setScale?.(npc.scaleX ?? 1, npc.scaleY ?? 1);
                s.setDepth?.((npc.depth || 0) + 1);
                scene.time?.delayedCall?.(120, () => { try { s.destroy(); } catch (e) { /* gone */ } });
            }
        } catch (e) { /* cosmetic */ }
    }

    const isBoss = (id) => isBossTarget(id, w.npcManager?.getNPC?.(id), w.gameScenario?.social?.deduction);
    /** The target's stage as the shot is sent: a reply is applied only to the same stage (T4 4.4). */
    function stageOf(npc) {
        const st = hostileSys()?.getState?.(npc?.npcId);
        return { ko: !!(st?.isKO || is.ko(npc)), phase: st?.phase ?? 1, maxHP: st?.maxHP };
    }
    /**
     * What an accepted round does, through a finishing punch's path (landPunch: a calm target turns hostile, the
     * stagger, the flash, the boss bar and HUD), with the exact damage roundDamage gives (no guard, glance or double).
     * A target that went down, changed stage or turned unhurtable while the request was out takes nothing: the
     * round never lands on the next stage.
     */
    async function roundHit(npc, sent) {
        const id = npc?.npcId;
        const hs = hostileSys();
        if (!id || !hs) return;
        const st = hs.getState?.(id);
        if (!st || st.isKO || hs.isNPCKO?.(id) || is.untouchable(npc)) return;
        const boss = isBoss(id);
        if (sent && (sent.ko || (boss && ((st.phase ?? 1) !== sent.phase || st.maxHP !== sent.maxHP)))) return;
        const damage = roundDamage({ boss, fraction: shotCfg()?.bossFraction, maxHP: st.maxHP, currentHP: st.currentHP });
        if (!(damage > 0)) return;
        try {
            const { landPunch } = await import('./player-combat.js');
            if (w.playerCombat) landPunch(w.playerCombat, id, damage, undefined, npc, 'cross', { exact: true });
        } catch (e) { console.warn('[gun] punch path failed', e); }
        // Anyone but a boss goes down to the one round, by the same damageNPC, whatever the punch path did
        if (!boss && !hs.isNPCKO?.(id)) {
            const left = Math.max(1, Number(hs.getState?.(id)?.currentHP) || damage);
            try { hs.damageNPC?.(id, left); } catch (e) { /* the punch path stands */ }
        }
    }

    /** The NPC sprites the player can see in their room: someone who has left keeps a hidden sprite here. */
    function roomSprites() {
        const room = w.currentPlayerRoom;
        const all = (room && w.rooms?.[room]?.npcSprites) || [];
        return all.filter(n => n && n.visible !== false && n.active !== false && !w.npcManager?.isHiddenByMapping?.(n.npcId));
    }
    /** Calm, standing, unsettled case members in the player's room: every one is sent, and the server accuses them. */
    function roomMembers() {
        const ids = roomSprites().filter(n => n?.npcId && npcRoom(n) === w.currentPlayerRoom && !is.ko(n)).map(n => n.npcId);
        const rt = w.deductionRuntime;
        if (typeof rt?.shotMembers === 'function') return rt.shotMembers(ids);
        return [...new Set(ids)].filter(id => is.member({ npcId: id }) && !is.hostile({ npcId: id }));
    }
    const nameOf = (id) => {
        const n = w.npcManager?.getNPC?.(id);
        return n?.displayName || n?.name || id;
    };
    /** Staff (an influence character who is no case member) standing in the room with a clear line to the player. */
    function staffWatching() {
        return watchers(roomSprites(), {
            from: playerFrom(), sight: w.npcSightOcclusion, feet: feetOf,
            exclude: (n) => is.member(n) || is.ko(n) || npcRoom(n) !== w.currentPlayerRoom || !is.staff(n)
        });
    }
    /**
     * Staff who saw an accepted shot cool one step (T4 4.4): once per staff member per shot, never past cold
     * (social-influence.js notPastCold). In the browser only, after ok.
     */
    function coolStaff(targetId) {
        const cfg = shotCfg();
        const delta = Number.isInteger(cfg?.staffCool) ? cfg.staffCool : -20;
        if (delta === 0 || typeof w.applyActions !== 'function') return;
        const ids = staffWatching().filter(id => id !== targetId);
        if (!ids.length) return;
        try {
            w.applyActions(ids.map(id => ({ type: 'influence', npc: id, delta, reason: 'shot_seen', oneStage: true, notPastCold: true })),
                { source: 'shot' });
        } catch (e) { console.warn('[gun] staff cooling failed', e); }
    }
    /**
     * The handler's gun warning (T4 2.1): the first draw sets `shot.warnGlobal` true, once per game (the saved global
     * remembers it). The words live in the scenario, on that global's change; nothing is said here.
     */
    function warnOnce() {
        const g = shotCfg()?.warnGlobal;
        const globals = w.gameState?.globalVariables;
        if (typeof g !== 'string' || !g || !globals || globals[g] === true) return;
        try {
            if (typeof w.applyActions === 'function') { w.applyActions([{ type: 'set_global', key: g, value: true }], { source: 'shot' }); return; }
            const old = globals[g];
            globals[g] = true;
            w.eventDispatcher?.emit?.(`global_variable_changed:${g}`, { name: g, value: true, oldValue: old });
        } catch (e) { console.warn('[gun] warning global failed', e); }
    }
    let confirming = false;
    let lastShotAt = -Infinity;
    const now = deps.now || (() => Date.now());
    /** Ask before a shot that accuses: true to fire. Attackers hold while it is open (npc-attack-guard.js). */
    async function askRoom(members) {
        const S = { ...CONFIRM_DEFAULTS, ...(w.deductionStrings || {}) };
        const text = confirmText(S, members.map(nameOf), staffWatching().map(nameOf));
        const ask = deps.confirm || w.gameConfirm;
        if (typeof ask !== 'function') return false;
        confirming = true;
        try {
            return (await ask(text, S.shotConfirmYes, S.fightConfirmNotYet, { safeFirst: true })) === true;
        } catch (e) {
            return false;
        } finally {
            confirming = false;
        }
    }

    function shotBody(npc, members) {
        let run = null;
        try { run = w.stateSync?.runStamp?.() || null; } catch (e) { run = null; }
        return { target: npc.npcId, ...(members ? { members } : {}), ...(run && typeof run === 'object' ? run : {}) };
    }

    async function fireAt(npc) {
        if (gate.inFlight || confirming) return 'busy';
        // T4 4.4: once the finale has begun no confirm, no accusation and no staff cooling: only the round
        const finale = is.finale() === true;
        let loaded = rounds() > 0;
        if (loaded && !lineTo(npc)) { say(MSG.blocked); return 'blocked'; }
        // T5: a tide creature (tideCreature: true) is no case member's business: no confirm, no accusation, no cooling
        const tide = w.npcManager?.getNPC?.(npc?.npcId)?.tideCreature === true;
        let members = loaded && !finale && !tide ? roomMembers() : [];
        // shot.accuses "target": the confirm names the target alone (when calm here); no members are sent
        const targetOnly = shotCfg()?.accuses === 'target';
        if (targetOnly) members = members.filter(id => id === npc.npcId);
        // T4 4.3: any calm standing member in the room makes it an accusation: ask first, even mid-fight
        if (members.length) {
            try { deps.stopClickToMove?.(); } catch (e) { /* not walking */ }
            if (!(await askRoom(members))) return 'not yet';
            if (gate.inFlight) return 'busy';
            // Only names the confirm showed are sent; whoever has since left, gone down or turned is dropped
            const now = roomMembers();
            members = members.filter(id => now.includes(id));
            if (is.ko(npc)) return 'gone';
            loaded = rounds() > 0;
            if (loaded && !lineTo(npc)) { say(MSG.blocked); return 'blocked'; }
        }
        if (is.ko(npc)) return 'gone';
        // Unhurtable this moment (an intro, a stage change): refused before it is sent, nothing spent
        if (loaded && is.untouchable(npc)) { say(MSG.refused.not_now); return 'not now'; }
        if (loaded) stopAndFace(npc);
        const sent = stageOf(npc);
        const result = await gate.fire(npc.npcId, {
            body: shotBody(npc, targetOnly ? null : members),
            onEmpty: () => { playSound('lockpick_click'); say(MSG.empty, 'info'); },
            // not_dealt: the case file has already said the accusation's own refusal line (deduction-runtime.js shot())
            onRefused: (reason) => { if (reason !== 'not_dealt') say(MSG.refused[reason] || MSG.refused.bad_target); },
            onLost: () => say(MSG.lost),
            onHit: (_target, answer) => {
                // Answered behind the rite screen (deduction-runtime.js shot()): the server took the round, but nothing
                // lands, sounds or is seen; the runtime holds the accusation until the screen closes
                if (answer?.dropped === 'rite') return;
                lastShotAt = now();
                // Seen fight (fight-witness.js): only when the scenario opts in; it skips the finale and tide creatures
                try { w.fightWitness?.shot?.(npc); } catch (e) { /* the shot stands */ }
                try { w.playerPoses?.fire?.(FIRE_POSE_MS); } catch (e) { /* cosmetic */ }
                flash(npc);
                playSound('revolver_shot');
                if (!finale && !tide) coolStaff(npc.npcId);
                // Holstered once nobody is left standing to fight; drawn through a fight (no re-draw per round)
                roundHit(npc, sent).finally(() => { if (!attackerStanding()) handle.holster(); });
                try { w.eventDispatcher?.emit?.(`npc_shot:${npc.npcId}`, { npcId: npc.npcId }); } catch (e) { /* cosmetic */ }
            }
        });
        decorate();
        return result;
    }

    const handle = {
        rounds,
        inFlight: () => gate.inFlight,
        /** True while the room confirm is open: hostiles hold their attacks (npc-attack-guard.js). */
        holdsAttacks: () => confirming,
        /** True for SHOT_QUIET_MS after an accepted shot: the punch tip waits (combat-input.js). */
        shotRecently: () => now() - lastShotAt < SHOT_QUIET_MS,
        isDrawn: () => drawn,
        ownsItem: (data) => data?.type === GUN_ITEM_TYPE,
        tapBelowFeet,
        decorateSlot,
        draw() { if (drawn) return; w.mythosCast?.disarm?.(); drawn = true; warnOnce(); decorate(); },
        holster() { if (!drawn) return; drawn = false; decorate(); },
        toggle() { if (drawn) handle.holster(); else handle.draw(); },
        onMinigameStart() { handle.holster(); },
        /**
         * The early call from the scene's pointerdown. True when the gun took the tap. `talk(npc)` is the scene's own
         * tapped-person path, so a person wins over a door or object behind them; `walk()` the floor walk.
         */
        handleTap(worldX, worldY, { people = [], objects = [], underFeet = false, thingUnderTap = false, talk = null, walk = null } = {}) {
            if (!drawn) return false;
            const spotUnderTap = objects.some(o => o?.scenarioData?.type === 'body_search');
            const d = decideTap({ drawn, spotUnderTap, people, underFeet, thingUnderTap }, is);
            switch (d.action) {
                case 'pass': return false;
                case 'walk':
                    if (typeof walk !== 'function') return false;
                    walk();
                    return true;
                case 'talk':
                    handle.holster();
                    if (typeof talk !== 'function') return false;   // the tap goes on to talk
                    talk(d.npc);
                    return true;
                case 'punch': handle.holster(); return false;     // the server would refuse her: no round, fists
                case 'refuse': say(MSG.refused[d.reason] || MSG.refused.bad_target); return true;
                default:
                    fireAt(d.npc);
                    return true;
            }
        },
        /** F while drawn: the nearest hostile with a clear line; never a calm member. */
        fireKey() {
            if (!drawn) return false;
            if (gate.inFlight) return true;
            const sprites = roomSprites();
            const from = playerFrom();
            const target = fireKeyTarget(sprites, {
                hostile: (n) => is.hostile(n) && shootable(n) && !is.untouchable(n), ko: is.ko, clear: lineTo,
                distance: (n) => { const f = feetOf(n); return f && from ? Math.hypot(f.x - from.x, f.y - from.y) : Infinity; }
            });
            if (!target) {
                if (rounds() <= 0) { playSound('lockpick_click'); say(MSG.empty, 'info'); return true; }
                const standing = sprites.filter(n => is.hostile(n) && shootable(n) && !is.ko(n));
                say(standing.some(n => !is.untouchable(n)) ? MSG.blocked : standing.length ? MSG.refused.not_now : MSG.noTarget);
                return true;
            }
            fireAt(target);
            return true;
        },
        _fireAt: fireAt,
        _gate: gate
    };
    w.playerGun = handle;
    // The tray tells the truth from the start: a fresh install (a reload, a Start over) is holstered, so a frame or tag
    // left on a slot goes; a room change and the server's rounds refresh the tag
    decorate();
    try {
        const bus = w.eventDispatcher;
        bus?.on?.('room_entered', decorate);
        const g = shotCfg()?.roundsGlobal;
        if (typeof g === 'string' && g) bus?.on?.(`global_variable_changed:${g}`, decorate);
    } catch (e) { /* no dispatcher in a test */ }
    return handle;
}

export default installPlayerGun;
