// Open hits and glancing hits (combat rework, proposal 10). Pure rules, no imports: the engine files
// (player-combat.js, npc-combat.js, npc-hostile.js) pass in the numbers and the clock.
//
// A punch on an authored foe that is "open" does full damage. Any other punch glances: damage falls with
// each glancing hit in an unbroken run on that foe, and a punch that glances off two or more foes is
// split between them. Poise damage and guard strain are never scaled.

/** True when any of the three open states holds for a foe at one moment. */
export function isOpenAt({ staggered = false, ringWindup = false, inPunishWindow = false } = {}) {
  return !!(staggered || ringWindup || inPunishWindow);
}

/**
 * Whether a punch counts as open: a riposte or guard-break double (forcedOpen), the foe open at the
 * landing, a fresh press with the foe open at the throw, or combo credit carried from a fresh opener.
 */
export function punchIsOpen({ forcedOpen = false, openAtLanding = false, fresh = false, openAtThrow = false, carried = false } = {}) {
  return !!(forcedOpen || openAtLanding || (fresh && openAtThrow) || carried);
}

/**
 * The punish window after a swing ends or a stagger ends: `endedAt` is the later of the two. It lasts
 * the longer of the style's recovery and the dial's `openAfterSwingMs`, and closes early at the foe's
 * next wind-up (`nextWindupAt`, or null). Returns { from, until }.
 */
export function punishWindow({ endedAt, recoveryMs = 0, openAfterSwingMs = 0, nextWindupAt = null } = {}) {
  const len = Math.max(recoveryMs || 0, openAfterSwingMs || 0);
  let until = endedAt + len;
  if (typeof nextWindupAt === 'number' && nextWindupAt < until) until = Math.max(endedAt, nextWindupAt);
  return { from: endedAt, until };
}

/** Is `now` inside a window { from, until }? The start is inclusive, the end is not. */
export function inWindow(win, now) {
  return !!win && now >= win.from && now < win.until;
}

/**
 * The glancing chain after a landed punch at `now`: it resets to 0 when more than `gapMs` has passed
 * since the last landed punch of any kind on the foe. Returns { n, reset }.
 */
export function nextChain({ n = 0, lastLandedAt = null } = {}, now, gapMs) {
  if (typeof lastLandedAt === 'number' && now - lastLandedAt > gapMs) return { n: 0, reset: n > 0 };
  return { n, reset: false };
}

/** The scale of the n-th glancing hit (from 0): the table's last entry repeats; `floor` lifts it (1 turns glancing off). */
export function glanceScale(n, scales, floor = null) {
  const table = Array.isArray(scales) && scales.length ? scales : [1];
  const s = table[Math.min(Math.max(0, n), table.length - 1)];
  return typeof floor === 'number' && floor > 0 ? Math.max(s, Math.min(1, floor)) : s;
}

/** A foe is split with others when the punch glances off two or more of them. */
export function cleaveSplit(closedCount) {
  return closedCount >= 2;
}

/** The damage of one glancing hit: rounded, never below minDamage. */
export function glancedDamage(damage, scale, split, cleaveShare, minDamage = 1) {
  return Math.max(minDamage, Math.round(damage * scale * (split ? cleaveShare : 1)));
}

/**
 * Combo credit. Called only by the call that really throws (never the one that queues a press).
 * `step` is the combo step being thrown (0 opens a combo), `length` the combo's punch count. A fresh opener
 * stores the foes open at its throw for the next length-1 punches; a queued opener stores nothing.
 * Returns { carry, carryOpen: Set | null }.
 */
export function nextCarry(carry, { step, fresh, openIds = [], length = 3 } = {}) {
  if (step === 0) {
    return { carry: fresh ? { ids: [...openIds], left: length - 1 } : null, carryOpen: null };
  }
  if (carry && carry.left > 0) {
    return { carry: { ids: carry.ids, left: carry.left - 1 }, carryOpen: new Set(carry.ids) };
  }
  return { carry, carryOpen: null };
}

/** The cleave share in force: the dial's, replaced by the scenario's (story takes the larger of the two). */
export function resolveCleaveShare({ dialName = 'standard', dialValue = 0.5, scenarioValue } = {}) {
  if (typeof scenarioValue !== 'number' || !(scenarioValue > 0)) return dialValue;
  return dialName === 'story' ? Math.max(dialValue, scenarioValue) : scenarioValue;
}

/**
 * A queued press counts as fresh when it is a lone deliberate press (a touch player's early reply tap), not a mash. `log` holds every
 * real press as { seq, t } (scene time); `thrownSeq` is the seq of the last press the previous throw used up. The press is lone when
 * exactly one press is waiting (a mash has two or more), no earlier press came within `windowMs` before it, and the press that threw
 * the previous punch was itself not within `windowMs` of an earlier one (a mash at 333 ms has every press 333 ms after the last, so
 * each queued press follows a pressed-in-a-run press; a combo tapped at its own 450 ms pace does not). The thrown press itself, the
 * one the reply tap follows closely, is not counted against the reply. `windowMs` 0 turns the rule off.
 */
export function isLonePress(log, thrownSeq, windowMs) {
  if (!(windowMs > 0) || !Array.isArray(log)) return false;
  const waiting = log.filter((e) => e.seq > thrownSeq);
  if (waiting.length !== 1) return false;
  const at = waiting[0].t;
  const earlier = log.filter((e) => e.seq < thrownSeq);
  if (earlier.some((e) => at - e.t <= windowMs)) return false;
  const thrown = log.find((e) => e.seq === thrownSeq);
  if (thrown && earlier.some((e) => thrown.t - e.t <= windowMs)) return false;
  return true;
}

/** The lone-press window in force: the scenario's combat.lonePressMs (0 to 1000, 0 = off) replaces the dial's value. */
export function resolveLonePressMs({ dialValue = 400, scenarioValue } = {}) {
  return typeof scenarioValue === 'number' && scenarioValue >= 0 ? scenarioValue : dialValue;
}
