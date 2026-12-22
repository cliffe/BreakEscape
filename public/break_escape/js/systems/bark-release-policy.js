// Release policy for barks held while a minigame is open (npc-barks.js holds them,
// minigame-manager.js and person-chat call drainDeferredBarks when it closes).
// No imports, so node tests can load it on its own.
//
//  1. First in, first out.
//  2. Re-check at release: a bark may carry stillValid(), a function that re-runs the
//     conditions that gated it when it was queued (the eventMapping's `condition`
//     against the original event data, or a timed text's skipIfGlobal). False => dropped
//     as "stale". A bark with no stillValid() can't go stale.
//  3. One at a time: the next waits until HELD_BARK_GAP_MS after the last one showed, or
//     HELD_BARK_VOICE_PAUSE_MS after its voice ended, whichever is later. The wait also
//     follows the last bark if it was voiced, so a bark arriving while that voice plays
//     joins the line instead of talking over it. A voice that never settles
//     is waited for at most HELD_BARK_VOICE_CAP_MS. If a minigame opens mid-release (or
//     during that last wait), the rest wait for the next release.
//  4. Fresh at release: of several held barks from one NPC only the newest is kept, then
//     anything held longer than HELD_BARK_MAX_AGE_MS (payload.heldAt, stamped when it was
//     held) is dropped ("superseded" / "too old"): after a long dialog the player gets the
//     NPC's latest word, not a backlog about what they did a while ago. A bark that carries
//     something the player needs (isNeeded(payload), npc-barks.js _heldBarkNeeded) is never
//     dropped by this rule. Barks that remain are already spaced by rule 3: two NPCs' barks
//     are never closer than HELD_BARK_GAP_MS (4.5 s), which is above HELD_BARK_NPC_SPACING_MS (1.5 s),
//     the least spacing this policy promises between two NPCs.
//  5. Cap: if more than HELD_BARK_CAP are still waiting, the oldest beyond the newest
//     HELD_BARK_CAP are dropped ("capped"), but only barks with a persistent copy
//     (hasPersistentCopy(): the text is in a phone thread the player can reopen).
//     Barks with no persistent copy are never capped.
//  6. Every drop is logged with console.debug and its reason.

export const HELD_BARK_GAP_MS = 4500;   // same pace as timed phone texts (npc-manager.js, E6)
export const HELD_BARK_CAP = 3;
export const HELD_BARK_MAX_AGE_MS = 8000;      // older than this at release: it reacts to something the player did a while ago
export const HELD_BARK_NPC_SPACING_MS = 1500;  // least gap between two NPCs' barks (HELD_BARK_GAP_MS is above it)
export const HELD_BARK_VOICE_CAP_MS = 30000;
export const HELD_BARK_VOICE_PAUSE_MS = 300;   // silence between one voice and the next
// EH1 scene cards: a spoken card (speech from someone in the building, not a phone text) that
// has waited longer than this since its showBark call or its hold is not drawn at all. 30 s is
// past any ordinary short wait (a minigame or lock closing, the release spacing, a short chat)
// and well short of the minutes a card sat in the slot queue before it covered the terrace
// fight. Phone texts keep their thread; a pending reaction, an applyOnShow mapping and a hint
// are kept whatever their age (the player needs them, or their effect waits on the showing).
export const STALE_CARD_MS = 30000;

/**
 * Is this card too old to draw? `waitedMs`: since it was last handed to showBark or held;
 * `speech`: a spoken card (not a phone text); the rest are the exemptions above.
 */
export function staleSpokenCard({ waitedMs, speech, reactionPending = false, appliesOnShow = false, hint = false,
  maxMs = STALE_CARD_MS } = {}) {
  if (!speech || reactionPending || appliesOnShow || hint) return false;
  return Number.isFinite(waitedMs) && waitedMs > maxMs;
}

const textOf = (p) => (p && (p.text || p.message)) || '';

function drop(payload, reason, log) {
  log(`[barks] dropped held bark (${reason}):`, textOf(payload), payload && payload.npcId);
}

function isStale(payload) {
  if (!payload || typeof payload.stillValid !== 'function') return false;
  try { return !payload.stillValid(); } catch (e) { return false; }   // can't tell: keep it
}

/**
 * Drop stale barks, then the older barks of an NPC that has a newer one, then barks held too long
 * (neither touches a bark isNeeded() keeps), then apply the cap. Mutates and returns `queue`.
 * onDrop(payload, reason) runs for each bark dropped by the newest-wins / age rules, so the caller
 * can settle its reaction and once-only lifecycle.
 */
export function pruneHeldBarks(queue, {
  hasPersistentCopy = () => false, cap = HELD_BARK_CAP, log = console.debug,
  isNeeded = () => false, onDrop = () => {}, now = () => Date.now(), maxAgeMs = HELD_BARK_MAX_AGE_MS
} = {}) {
  for (let i = 0; i < queue.length;) {
    if (isStale(queue[i])) { drop(queue[i], 'stale', log); queue.splice(i, 1); } else i++;
  }
  // a continuation belongs to the line on screen: not a fresh remark, never aged or superseded
  const freshable = (p) => p && p.continuation !== true && !isNeeded(p);
  const newestOf = new Map();
  queue.forEach((p, i) => { if (p && p.npcId && p.continuation !== true) newestOf.set(p.npcId, i); });
  const t = now();
  for (let i = 0; i < queue.length;) {
    const p = queue[i];
    let why = null;
    if (freshable(p)) {
      if (p.npcId && newestOf.get(p.npcId) > i) why = 'superseded';
      else if (typeof p.heldAt === 'number' && t - p.heldAt > maxAgeMs) why = 'too old';
    }
    if (why) {
      drop(p, why, log);
      queue.splice(i, 1);
      newestOf.forEach((idx, k) => { if (idx > i) newestOf.set(k, idx - 1); });
      try { onDrop(p, why); } catch (e) { log('[barks] onDrop failed', e); }
    } else i++;
  }
  let excess = queue.length - cap;
  for (let i = 0; i < queue.length && excess > 0;) {
    if (hasPersistentCopy(queue[i])) { drop(queue[i], 'capped', log); queue.splice(i, 1); excess--; } else i++;
  }
  return queue;
}

/**
 * Release held barks in order, one at a time.
 * @param {Array} queue           held payloads, oldest first (mutated; barks pushed while it
 *                                runs are released too, in order)
 * @param {Object} o
 * @param {Function} o.shouldHold   () => true while a minigame is open
 * @param {Function} o.render       (payload) => optional { voiceEnd }: voiceEnd is a promise
 *                                  that settles when its voice has ended, true if a voice played
 * @param {Function} [o.sleep]      (ms) => Promise
 * @param {Function} [o.hasPersistentCopy]
 * @param {Function} [o.isNeeded]     (payload) => true: carries something the player needs, never dropped as superseded / too old
 * @param {Function} [o.onDrop]       (payload, reason) => void, for superseded / too old drops
 * @param {Function} [o.now]
 * @param {number}   [o.gapMs]
 * @param {number}   [o.voiceCapMs]  longest wait for one voice to end
 * @param {number}   [o.pauseMs]     silence after a voice before the next bark
 * @param {Function} [o.log]
 * @returns {Promise<number>} how many barks were shown
 */
export async function releaseHeldBarks(queue, o) {
  const {
    shouldHold, render, hasPersistentCopy = () => false, isNeeded, onDrop, now, gapMs = HELD_BARK_GAP_MS,
    voiceCapMs = HELD_BARK_VOICE_CAP_MS, pauseMs = HELD_BARK_VOICE_PAUSE_MS,
    sleep = (ms) => new Promise(r => setTimeout(r, ms)), log = console.debug
  } = o;
  if (queue.length === 0 || shouldHold()) return 0;
  pruneHeldBarks(queue, { hasPersistentCopy, log, isNeeded, onDrop, now });
  let shown = 0;
  while (queue.length > 0) {
    if (shouldHold()) break;                 // a minigame opened: the rest wait for it
    const payload = queue.shift();
    if (isStale(payload)) { drop(payload, 'stale', log); continue; }
    const out = await render(payload);
    shown++;
    const voiceEnd = out && typeof out === 'object' ? out.voiceEnd : null;
    if (!voiceEnd) {
      if (queue.length > 0) await sleep(gapMs);
      continue;
    }
    // Wait for max(voice end + pause, shown + gap); the voice wait is capped. After the last
    // bark, wait only if it spoke: a bark that came in meanwhile is now queued and goes next.
    const gap = sleep(gapMs);
    let ended = false, capTimer = null;
    const spoke = await Promise.race([
      Promise.resolve(voiceEnd).then(v => { ended = true; return !!v; }, () => { ended = true; return false; }),
      new Promise(r => { capTimer = setTimeout(r, voiceCapMs); }).then(() => {
        if (!ended) log('[barks] held bark voice wait capped:', textOf(payload));
        return true;
      })
    ]).finally(() => clearTimeout(capTimer));   // the wait settled: drop the cap timer
    if (spoke) await Promise.all([gap, sleep(pauseMs)]);
    else if (queue.length > 0) await gap;
  }
  return shown;
}
