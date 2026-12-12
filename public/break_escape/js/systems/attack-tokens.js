/**
 * Attack tokens (combat rework, slice 5). A crowd of authored fighters may not all wind up in the same
 * window: at most `maxAttackers` of them hold a token at once, and only a holder may start a melee wind-up.
 * The token is taken when the attack record opens and given back when it closes for any reason (landed,
 * missed, cancelled, parried, staggered, KO'd). An audit every 2 s gives back any token whose holder has no
 * open record, so a path nobody thought of cannot leave the crowd short of tokens for good.
 *
 * Pure: no Phaser, no window, no imports, so node tests load it alone and the engine imports it as is.
 * Bystanders, area attacks and counter-jabs never take a token; the callers keep them out.
 */

export const AUDIT_MS = 2000;
/** A token-less NPC waits this far beyond its attack range, facing the player. */
export const HOLD_MARGIN_PX = 32;

/**
 * The count in force: story means story, so the Story toggle and a scenario whose fightDifficulty is "story"
 * both give 1; otherwise (standard, hard) the scenario's own value wins, then the dial's.
 */
export function resolveMaxAttackers({ storyToggle, dialName, scenarioValue, dialValue } = {}) {
  if (storyToggle === true || dialName === 'story') return 1;
  if (Number.isInteger(scenarioValue) && scenarioValue >= 1) return scenarioValue;
  if (Number.isInteger(dialValue) && dialValue >= 1) return dialValue;
  return 2;
}

/** Distance at which a token-less NPC holds. */
export function holdDistance(attackRange) {
  return (attackRange || 32) + HOLD_MARGIN_PX;
}

/** Is (x, y) inside any of the rects ({ left, right, top, bottom })? */
export function inAnyRect(x, y, rects) {
  if (!Array.isArray(rects)) return false;
  for (const r of rects) {
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
  }
  return false;
}

/**
 * The spot where a token-less NPC holds: on the ring of radius attackRange + 32 around the player, as near
 * the NPC's own bearing as it can be, never in a door gap. Tries the NPC's bearing first, then swings round
 * the player in 20 degree steps, alternating sides. Returns { x, y } or null when the whole ring is bad.
 * @param {{x:number,y:number}} npc
 * @param {{x:number,y:number}} player
 * @param {number} attackRange
 * @param {{ gapRects?: Array, blocked?: (x:number,y:number)=>boolean }} opts
 */
export function holdSpot(npc, player, attackRange, opts = {}) {
  const radius = holdDistance(attackRange);
  const base = Math.atan2(npc.y - player.y, npc.x - player.x);
  const bad = (x, y) => inAnyRect(x, y, opts.gapRects) || (typeof opts.blocked === 'function' && opts.blocked(x, y));
  const stepDeg = 20;
  for (let i = 0; i <= 9; i++) {
    for (const sign of i === 0 ? [1] : [1, -1]) {
      const a = base + sign * i * stepDeg * Math.PI / 180;
      const x = player.x + Math.cos(a) * radius;
      const y = player.y + Math.sin(a) * radius;
      if (!bad(x, y)) return { x, y };
    }
  }
  return null;
}

export class AttackTokens {
  /**
   * @param {object} deps
   * @param {() => number} deps.getMax        the count in force now (read every call, so a toggle applies at once)
   * @param {(npcId: string) => boolean} deps.hasOpenRecord  whether the NPC has an attack record open
   * @param {() => string[]} deps.listOpenMelee  ids of authored NPCs with an open melee record (for the audit)
   * @param {() => number} deps.now           scene time in ms
   */
  constructor({ getMax, hasOpenRecord, listOpenMelee, recordKey, now } = {}) {
    this.listOpenMelee = typeof listOpenMelee === 'function' ? listOpenMelee : () => [];
    this.recordKey = typeof recordKey === 'function' ? recordKey : () => undefined;
    this.unheldSeen = new Set(); // `${id}#${recordKey}` of token-less records already counted, so a stuck one counts once
    this.unheldOpen = 0; // debug: open token-needing wind-ups seen with no token at an audit (should stay 0)
    this.unheldNow = [];
    this.getMax = typeof getMax === 'function' ? getMax : () => 2;
    this.hasOpenRecord = typeof hasOpenRecord === 'function' ? hasOpenRecord : () => false;
    this.now = typeof now === 'function' ? now : () => Date.now();
    this.holders = new Set();
    this.lastAuditAt = null;
    this.reclaimed = 0; // debug: tokens the audit had to give back (should stay 0 when every close path releases)
  }

  holds(npcId) { return this.holders.has(npcId); }
  count() { return this.holders.size; }

  /**
   * Give back every token whose holder has no open record. Runs at most once per AUDIT_MS when called through `canAcquire`.
   * The other fault, an open melee wind-up that holds no token, is counted in `unheldOpen` (a running total of distinct
   * stuck records, each counted once however many audits see it) and `unheldNow` (the ids at the last audit); it should stay 0.
   */
  audit() {
    this.lastAuditAt = this.now();
    for (const id of [...this.holders]) {
      if (!this.hasOpenRecord(id)) { this.holders.delete(id); this.reclaimed += 1; }
    }
    const open = this.openTokenless();
    this.unheldNow = open;
    const live = new Set();
    for (const id of open) {
      const key = `${id}#${this.recordKey(id)}`;
      live.add(key);
      if (!this.unheldSeen.has(key)) { this.unheldSeen.add(key); this.unheldOpen += 1; }
    }
    for (const k of this.unheldSeen) if (!live.has(k)) this.unheldSeen.delete(k);
    return open;
  }

  /** Ids with an open melee wind-up from an authored NPC that hold no token. */
  openTokenless() {
    return this.listOpenMelee().filter((id) => !this.holders.has(id));
  }

  auditIfDue() {
    const t = this.now();
    if (this.lastAuditAt === null || t - this.lastAuditAt >= AUDIT_MS) this.audit();
  }

  /** May this NPC start a melee wind-up now? A holder always may (it is mid-attack). */
  canAcquire(npcId) {
    this.auditIfDue();
    return this.holders.has(npcId) || this.holders.size < this.getMax();
  }

  /** Take a token. Returns false when none is free (nothing is taken). */
  acquire(npcId) {
    if (!this.canAcquire(npcId)) return false;
    this.holders.add(npcId);
    return true;
  }

  release(npcId) { return this.holders.delete(npcId); }
  releaseAll() { this.holders.clear(); }
}
