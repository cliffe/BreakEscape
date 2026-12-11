/**
 * test-bridge/combat.js - window.__test.combat: real-input punching and blocking, HP reads and the
 * fightProbe behaviour measurement (combat plan P0).
 *
 * Input goes in as the same keyboard events a player produces (F punches, Q blocks while held);
 * nothing here calls the combat code directly. Reads come from the live systems
 * (window.npcHostileSystem, window.playerHealth, window.npcCombat), sampled once per rendered frame.
 *
 * fightProbe(npcId, policy, opts) fights one NPC under a fixed policy and returns JSON:
 *   policy 'stand-still'           the player does nothing
 *   policy 'punch-spam'            the player walks next to the NPC first, then presses F every 140 ms
 *   policy 'punch-spam-approach'   the player presses F every 140 ms from the start, while walking in
 *   policy 'block-punish'          the player walks next to the NPC first, then Q is held through each swing; once the swing is over, two punches, then Q again
 * It reports swing opportunities (a swing begun with the player within 48 px), hits taken (player HP
 * drops, split into full hits and blocked hits), hits landed (NPC HP drops), swings cancelled (a swing
 * that ended before its windup time), hits taken per minute, fps, and why it stopped.
 * Absent opt-ins the numbers are today's behaviour: the committed baseline is
 * test/fixtures/combat_probe_baseline.json (tools/playtest/combat-baseline.mjs records it).
 */
import { keyDown, keyUp, sleepFrames } from './input.js';
import { COMBAT_CONFIG } from '../../config/combat-config.js';
import { isGone } from '../../utils/phaser-alive.js';

let _observer = null;
const OPPORTUNITY_PX = 48;
const PUNCH_EVERY_MS = 140;

const npcSprite = (npcId) => {
    for (const room of Object.values(window.rooms || {})) {
        const s = (room.npcSprites || []).find((x) => x && x.npcId === npcId && !isGone(x));
        if (s) return s;
    }
    return null;
};

function readHp(npcId) {
    if (npcId) {
        const st = window.npcHostileSystem?.getState?.(npcId);
        if (!st) return null;
        return { hp: st.currentHP, maxHP: st.maxHP, hostile: !!st.isHostile, ko: !!st.isKO };
    }
    const ph = window.playerHealth;
    if (!ph) return null;
    return { hp: ph.getHP(), maxHP: ph.getMaxHP(), ko: ph.isKO() };
}

async function tap(key, frames = 3) {
    keyDown(key);
    await sleepFrames(frames);
    keyUp(key);
}

export const combatBridge = {
    /** One real punch press (F): jab, jab, cross as presses follow each other. */
    async punch() { await tap('f'); return { ok: true }; },

    /** Hold (true) or release (false) the block key (Q). */
    block(on = true) { if (on) keyDown('q'); else keyUp('q'); return { ok: true, blocking: !!on }; },

    /** The outcome counters of an NPC (fixed keys; see npc-combat.js OUTCOME_KEYS), or null. */
    outcomes(npcId) { return window.npcCombat?.outcomesFor?.(npcId) ?? null; },

    /** Glancing-hit debug counters of an NPC: { openHits, glanceHits, guardedHits, maxChain, chainResets, cleaveGlances, windupHits } (in memory, never synced). */
    glancing(npcId) { return window.npcCombat?.glancingFor?.(npcId) ?? null; },

    /**
     * Turn glancing hits off (or back on) for the current game only: every punch does the damage it did before the rule (a G3 rule-off baseline).
     * A runtime switch, not a scenario edit; it lives on this object, so it ends with the page. player-combat.js reads `glancingRuleOff`.
     */
    setGlancingRuleOff(off = true) { combatBridge.glancingRuleOff = off === true; return { ok: true, glancingRuleOff: combatBridge.glancingRuleOff }; },

    /** Zero the glancing counters (one NPC, or all). */
    resetGlancing(npcId) { window.npcCombat?.resetGlancingCounts?.(npcId); return { ok: true }; },

    /** Boss phase crossings this page: [{ npcId, phase, at }], in order (see npc-hostile.js crossPhases). */
    phaseEvents() { return window.npcHostileSystem?.phaseEvents?.() ?? []; },

    /** Barks asked for this page (newest last, at most 100): [{ npcId, text, eventPattern, at }], `at` on the same clock as phaseEvents. */
    barkLog() { return (window.npcBarkSystem?.barkLog || []).map((b) => ({ ...b })); },

    /** Hostile NPCs that can still attack: not KO'd, not hidden by a mapping (the fight music's own test). */
    hostilesAlive() {
        const out = [];
        for (const npc of window.npcManager?.getAllNPCs?.() || []) {
            if (window.npcManager.isHiddenByMapping?.(npc.id)) continue;
            if (window.npcHostileSystem?.isNPCHostile?.(npc.id) && !window.npcHostileSystem?.isNPCKO?.(npc.id)) out.push(npc.id);
        }
        return out;
    },

    /** What a fight reads of one NPC: HP, phase, difficulty, melee numbers, ring spec, tint and the phase beat. Null for an unknown NPC. */
    npcInfo(npcId) {
        const st = window.npcHostileSystem?.getState?.(npcId);
        if (!st) return null;
        const beh = window.npcBehaviorManager?.getBehavior?.(npcId);
        const combat = window.npcCombat;
        const hostile = beh?.config?.hostile;
        const sprite = beh?.sprite;
        const hidden = window.npcManager?.isHiddenByMapping?.(npcId) === true;
        return {
            x: sprite ? sprite.x : null, y: sprite ? sprite.y : null,
            visible: !!sprite && sprite.visible !== false && sprite.active !== false && !hidden,
            hp: st.currentHP, maxHP: st.maxHP, hostile: !!st.isHostile, ko: !!st.isKO,
            phase: hostile?.phase ?? 1, dial: beh?._hostileDial ?? null,
            attackDamage: st.attackDamage, attackCooldown: st.attackCooldown,
            areaAttack: hostile?.areaAttack ? { ...hostile.areaAttack } : null,
            fightStyle: hostile?.fightStyle ?? null,
            tint: sprite?.isTinted ? sprite.tintTopLeft : null, tinted: sprite?.isTinted === true,
            inBeat: combat?.inPhaseBeat?.(npcId) === true,
            beatFrom: combat?.beatFrom?.get?.(npcId) ?? null, beatUntil: combat?.beatUntil?.get?.(npcId) ?? null,
            sceneNow: combat?.sceneNow?.() ?? null,
            windupMs: combat?.styleFor?.(npcId)?.windupMs ?? null, recoveryMs: combat?.styleFor?.(npcId)?.recoveryMs ?? null
        };
    },

    /** The guard events of an NPC (guardsRaised, guardedHits, guardBreaks, counters), or null. */
    events(npcId) { return window.npcCombat?.eventsFor?.(npcId) ?? null; },

    /** Zero the counters of one NPC (or all with no id). */
    resetOutcomes(npcId) { window.npcCombat?.resetOutcomes?.(npcId); return { ok: true }; },

    /**
     * Start a per-frame recorder for one NPC: time, player HP, NPC HP, the attack phase
     * ('windup' | 'swing' | null), whether the telegraph is up, the counters and the gap since the last frame.
     * observeStop() returns the rows with a summary (frames, fps).
     */
    observe(npcId) {
        if (_observer) cancelAnimationFrame(_observer.raf);
        const obs = { npcId, rows: [], t0: performance.now(), last: performance.now(), raf: 0 };
        const frame = () => {
            const now = performance.now();
            const p = readHp(), n = readHp(npcId);
            obs.rows.push({
                t: Math.round(now - obs.t0), dt: Math.round(now - obs.last),
                playerHp: p?.hp ?? null, npcHp: n?.hp ?? null,
                phase: window.npcCombat?.attackRecord?.(npcId)?.phase ?? null,
                telegraph: !!window.attackTelegraph?.isActive?.(npcId),
                counters: window.npcCombat?.outcomesFor?.(npcId) ?? null,
                guard: window.npcCombat?.eventsFor?.(npcId) ?? null
            });
            obs.last = now;
            obs.raf = requestAnimationFrame(frame);
        };
        _observer = obs;
        obs.raf = requestAnimationFrame(frame);
        return { ok: true };
    },

    observeStop() {
        const obs = _observer;
        if (!obs) return { ok: false, reason: 'not-observing' };
        cancelAnimationFrame(obs.raf);
        _observer = null;
        const ms = Math.max(1, performance.now() - obs.t0);
        return { ok: true, npcId: obs.npcId, frames: obs.rows.length, elapsedMs: Math.round(ms),
            fps: Math.round((obs.rows.length / ms) * 10000) / 10, rows: obs.rows };
    },

    /** { hp, maxHP, hostile, ko } of an NPC, or { hp, maxHP, ko } of the player with no id. */
    hp(npcId) { return readHp(npcId); },

    async fightProbe(npcId, policy = 'stand-still', opts = {}) {
        const durationMs = opts.durationMs ?? 30000;
        const policies = ['stand-still', 'punch-spam', 'punch-spam-approach', 'block-punish'];
        if (!policies.includes(policy)) return { ok: false, reason: 'unknown-policy', policies };
        if (!npcSprite(npcId)) return { ok: false, reason: 'no-sprite', npcId };

        const out = {
            ok: true, npcId, policy, swingOpportunities: 0, hitsTaken: 0, fullHitsTaken: 0, blockedHitsTaken: 0,
            damageTaken: 0, hitsLanded: 0, swingsCancelled: 0, staggers: null, stoppedBecause: 'duration'
        };
        const walk = () => window.__test.moveToNear(npcId, { timeoutMs: 20000 }).catch(() => null);
        let walking = null;
        if (policy === 'punch-spam' || policy === 'block-punish') await walk(); // block-punish needs the NPC in reach too
        else if (policy === 'punch-spam-approach') walking = walk();

        const t0 = performance.now();
        let frames = 0;
        let lastPlayerHp = readHp().hp, lastNpcHp = readHp(npcId).hp;
        let swinging = false, swingStart = 0, swingHit = false, lastPunch = -1e9;
        let postSwingPunches = 0, blocking = false;
        const fullHit = () => (window.npcHostileSystem.getState(npcId)?.attackDamage ?? 0) * 0.5;
        const windupFloor = () => (COMBAT_CONFIG.npc.attackWindupDuration);

        for (;;) {
            await sleepFrames(1);
            frames++;
            const now = performance.now();
            const elapsed = now - t0;
            const sp = npcSprite(npcId), pl = window.player;
            const n = readHp(npcId), p = readHp();
            if (!sp || !n || !p) { out.stoppedBecause = 'lost-sprite'; break; }

            const attacking = !!window.npcCombat?.npcAttacking?.has?.(npcId);
            const dist = Math.hypot(sp.x - pl.x, sp.y - pl.y);
            if (attacking && !swinging) {
                swinging = true; swingStart = now; swingHit = false; postSwingPunches = 0;
                if (dist <= OPPORTUNITY_PX) out.swingOpportunities++;
            }
            if (p.hp < lastPlayerHp) {
                const lost = lastPlayerHp - p.hp;
                out.hitsTaken++; out.damageTaken += lost;
                if (lost >= fullHit() && !blocking) out.fullHitsTaken++; else out.blockedHitsTaken++;
                swingHit = true;
            }
            if (n.hp < lastNpcHp) out.hitsLanded++;
            if (!attacking && swinging) {
                if (!swingHit && now - swingStart < windupFloor() && !n.ko) out.swingsCancelled++;
                swinging = false;
            }
            lastPlayerHp = p.hp; lastNpcHp = n.hp;

            if (n.ko) { out.stoppedBecause = 'npc-ko'; break; }
            if (p.ko) { out.stoppedBecause = 'player-ko'; break; }
            if (elapsed >= durationMs) break;

            if (policy === 'punch-spam' || policy === 'punch-spam-approach') {
                if (now - lastPunch >= PUNCH_EVERY_MS) { lastPunch = now; keyDown('f'); setTimeout(() => keyUp('f'), 50); }
            } else if (policy === 'block-punish') {
                if (attacking && !blocking) { keyDown('q'); blocking = true; }
                else if (!attacking && blocking) { keyUp('q'); blocking = false; postSwingPunches = 0; }
                if (!attacking && !blocking && dist <= 64 && postSwingPunches < 2 && now - lastPunch >= 260) {
                    lastPunch = now; postSwingPunches++; keyDown('f'); setTimeout(() => keyUp('f'), 50);
                }
                if (!attacking && !blocking && postSwingPunches >= 2) { keyDown('q'); blocking = true; }
            }
        }
        if (blocking) keyUp('q');
        await walking;
        const elapsedMs = Math.round(performance.now() - t0);
        out.elapsedMs = elapsedMs;
        out.fps = Math.round((frames / Math.max(1, elapsedMs)) * 1000 * 10) / 10;
        out.hitsTakenPerMinute = Math.round((out.hitsTaken / Math.max(1, elapsedMs)) * 60000 * 10) / 10;
        out.npc = readHp(npcId);
        out.player = readHp();
        return out;
    }
};
