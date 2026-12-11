// Pure parts of tools/playtest/combat-live-probe.mjs (Dagon slice, step B3): the ring step-out timing,
// the nearest-target choice, the restart rule, the player-HP step and the ring tally. No browser, no
// imports, so test/js/combat-live-probe-helpers.test.mjs can load it as is.

export const TILE_PX = 32;          // constants.js TILE_SIZE
export const WALK_SPEED_PX_S = 150; // constants.js MOVEMENT_SPEED
export const RING_PAD_PX = 24;      // end up this far outside the ring edge: covers the player's own body (>= 20 px), never the bare edge
export const STEP_OUT_MARGIN_MS = 800;

/** Policies that step out of a ring wind-up. mash and mash-approach stay in the ring on purpose. */
export const RING_AVOIDING_POLICIES = ['read', 'read-human', 'guess-early', 'read-punch', 'block-combo', 'kite'];
export const ringAvoiding = (policy) => RING_AVOIDING_POLICIES.includes(policy);

/** Milliseconds to walk from `distPx` from the ring's centre to just outside its edge (0 when already out). */
export function walkOutMs(radiusPx, distPx, { speed = WALK_SPEED_PX_S, padPx = RING_PAD_PX } = {}) {
  const need = radiusPx + padPx - distPx;
  return need > 0 ? Math.ceil((need / speed) * 1000) : 0;
}

/** Arrow keys that move the player away from `centre` along the line between them (the dominant axes). */
export function awayKeys(player, centre, deadPx = 8) {
  const dx = player.x - centre.x;
  const dy = player.y - centre.y;
  const keys = [];
  if (Math.abs(dx) > deadPx) keys.push(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
  if (Math.abs(dy) > deadPx || keys.length === 0) keys.push(dy >= 0 ? 'ArrowDown' : 'ArrowUp');
  return keys;
}

/**
 * The plan for one ring wind-up: whether the player is inside, how long after the wind-up began to start
 * walking out (keep punching until `windUpMs - walk-out time - 800 ms`), the keys, and when the wave lands.
 */
export function ringPlan({ windUpMs, radiusTiles, player, centre, marginMs = STEP_OUT_MARGIN_MS, speed = WALK_SPEED_PX_S }) {
  const radiusPx = radiusTiles * TILE_PX;
  const dist = Math.hypot(player.x - centre.x, player.y - centre.y);
  const needed = dist <= radiusPx + RING_PAD_PX;
  const walkMs = needed ? walkOutMs(radiusPx, dist, { speed }) : 0;
  return {
    needed,
    dist,
    radiusPx,
    walkMs,
    startAfterMs: needed ? Math.max(0, windUpMs - walkMs - marginMs) : null,
    landsAfterMs: windUpMs,
    keys: needed ? awayKeys(player, centre) : []
  };
}

/** Where a ring step-out stands `elapsedMs` after the wind-up began: 'punch' (keep fighting), 'step' (walk out), 'hold' (outside the ring: keys up until the wave lands), 'done' (the wave has landed). */
export function ringPhase(plan, elapsedMs, graceMs = 250) {
  if (elapsedMs >= plan.landsAfterMs + graceMs) return 'done';
  if (!plan.needed) return 'hold';
  return elapsedMs >= plan.startAfterMs ? 'step' : 'punch';
}

/**
 * --retarget nearest: the nearest live, visible, non-KO'd hostile. `candidates` are
 * { id, x, y, hostile, ko, visible }. Ties go to the first listed. Null when none qualifies.
 */
export function nearestTarget(candidates, player) {
  let best = null;
  let bestD = Infinity;
  for (const c of candidates || []) {
    if (!c || c.ko || !c.hostile || c.visible === false || c.x == null || c.y == null) continue;
    const d = Math.hypot(c.x - player.x, c.y - player.y);
    if (d < bestD) { best = c.id; bestD = d; }
  }
  return best;
}

/** --restart-on-ko <n>: click Respawn after a player KO while fewer than n restarts have been done. */
export function shouldRestart({ playerKo, restarts, max }) {
  return !!playerKo && Number.isFinite(max) && max > 0 && restarts < max;
}

/** --player-hp <n>: the damage that takes the player from `current` down to `target` (never to 0, never a heal). */
export function hpDamageTo(current, target) {
  const goal = Math.max(1, Math.floor(Number(target)));
  if (!Number.isFinite(goal) || !Number.isFinite(current)) return 0;
  return Math.max(0, current - goal);
}

/** Add a slice of time and damage to a per-target tally (the output's per-target time and damage). */
export function addTargetSlice(tally, id, dtMs, damage) {
  const row = (tally[id] ||= { ms: 0, damage: 0 });
  row.ms += Math.max(0, Math.round(dtMs));
  row.damage += Math.max(0, Math.round(damage));
  return tally;
}

/**
 * Pair each ring wave to the oldest unpaired wind-up of the same NPC and ring. `windups` are
 * { npcId, ring, stepped }, `waves` { npcId, ring, outcome } in event order. ringsTaken counts waves that hurt or were blocked
 * (the player was in the ring), ringsAvoided waves that missed after a step-out.
 */
export function tallyRings(windups, waves) {
  const open = (windups || []).map((w) => ({ ...w, used: false }));
  let ringsTaken = 0;
  let ringsAvoided = 0;
  let ringsSeen = 0;
  for (const w of waves || []) {
    const match = open.find((o) => !o.used && o.npcId === w.npcId && o.ring === w.ring);
    if (match) match.used = true;
    ringsSeen++;
    if (w.outcome === 'hit' || w.outcome === 'blocked') ringsTaken++;
    else if (w.outcome === 'miss' && match?.stepped) ringsAvoided++;
  }
  return { ringsSeen, ringsTaken, ringsAvoided, windups: open.length };
}

/**
 * Fight time runs from the first engagement: the player's first punch, the first punch that lands on the target, or the first hit the player takes.
 * `mark` returns the engagement time already held, or `now` when there is none and `engaged` is true.
 */
export function markEngaged(held, now, engaged) {
  if (held != null) return held;
  return engaged ? now : null;
}

/** Fight time (ms) from the first engagement to `endAt`, or null when the fight never began. Walk-in time is not counted. */
export function fightTimeMs(engagedAt, endAt) {
  if (engagedAt == null || !Number.isFinite(engagedAt) || !Number.isFinite(endAt)) return null;
  return Math.max(0, Math.round(endAt - engagedAt));
}

/**
 * --reveal: the hidden hostiles to reveal through the game's own action. On the first load of a fight, and again after a Respawn reload
 * (a reveal made through applyActions is a client action: it reaches the saved state only on the next sync, so a Respawn that
 * lands before that comes back with the foes still hidden). Revealing a foe that is already revealed changes nothing.
 */
export function revealPlan({ ids, reuseGame, afterRespawn }) {
  const list = (ids || []).filter((id) => typeof id === 'string' && id);
  if (!list.length) return [];
  return afterRespawn || !reuseGame ? list : [];
}
