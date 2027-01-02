/**
 * NPC blocking: the look. Listens to the four guard events from npc-combat.js (events/combat-events.js) and
 * shows the player what the guard did:
 *  - up: a small grey shield over the fighter's head for as long as the guard holds (the pose itself is
 *    npc-behavior.js showGuardPose, polled each frame while isGuarding)
 *  - counter owed: the shield is red, with spikes and a white bar (stop), from the first punch into a guard that will counter until
 *    the counter's wind-up starts or it is called off (npcCombat.counterOwed); grey means none is owed
 *  - held (pressed on red): the red shield swells and the clink sounds an octave down; no "!" answer breaks it
 *  - hit: a clink (a lockpick sound pitched well up, higher with each punch on the same guard) and a small spark
 *    where the fist met the guard; no blood, no hurt flash, no shake (the number is left to player-combat.js)
 *  - dropped with no counter: a small cyan down-arrow (no motion, its own shape) for as long as the fighter is left open
 *  - broken: a white flash and a shake (neither with reduced motion), a heavier knock, and an amber cracked
 *    shield held for the stagger, the still sign that shows with reduced motion too
 *  - the first red shield of a game in this browser: one fight tip, started only with a red shield on screen,
 *    unless hints are off
 * Sounds go through soundManager.play, so mute and the volume settings apply. Marks go on a KO, the fighter
 * turning calm or hiding, a room change, the sprite going, or the guard dropping with no counter owed. Nothing runs
 * per frame while no mark is up.
 */

import { CombatEvents } from '../events/combat-events.js';
import { COMBAT_CONFIG } from '../config/combat-config.js';
import { overheadLift, fightMarkDepth } from '../utils/constants.js';

export const GUARD_TIP_KEY = 'guard_tip_shown';
export const GUARD_TIP_TEXT = 'Red shield: stop. Hit when you see the !';
export const GUARD_TIP_MS = 5000;
// All eight lockpick_* files are the same click. The revolver's empty chamber is that click at rate 1, so the clink is pitched
// far above it; a second name lets the break's low click overlap a clink
export const CLINK_SOUND = 'lockpick_binding';
export const CLINK_BASE_RATE = 1.6;
export const BREAK_CLICK_SOUND = 'lockpick_set';
export const BREAK_CLICK_RATE = 0.55;
export const CLINK_STEP = 0.08;
export const CLINK_MAX_RATE = 2.1;
export const CLINK_VOLUME = 0.3;    // quieter than a punch that lands (hit_impact plays at 0.35)
export const HELD_CLINK_RATE = 0.8; // the clink an octave down: the guard is holding (pressed on red)
export const HELD_VOLUME = 0.6;
export const HELD_SCALE = 1.6;      // and the red shield swells until the "!"
export const MARK_CELL = 2;          // world px per mark pixel (the shield is 20 px tall, like the 21 px "!")
export const MARK_LIFT = 58;         // over the sprite's centre: the shield's foot clears the top of the health bar (y - 47)
export const SPARK_MS = 90;
export const MARK_SAFETY_MS = 4000;  // a shield nothing hid goes anyway
export const COLOURS = { outline: 0x000000, shield: 0xd8d8d8, shine: 0xffffff, owed: 0xe8302c, broken: 0xffc233, crack: 0x000000, spark: 0xffffff, sparkTip: 0xffe066, open: 0x4fe3ff };

// '#' outline, 'o' fill, 'h' shine, '.' clear
export const SHIELD = [
  '.#######.',
  '#ooooooo#',
  '#ohooooo#',
  '#ohooooo#',
  '#ohooooo#',
  '.#ooooo#.',
  '.#ooooo#.',
  '..#ooo#..',
  '...#o#...',
  '....#....'
];
// A counter is owed: red, and another shape for those who can't tell by colour (spiked top, a white bar across as on a
// no-entry sign). No "!" in it: that is the sign to hit
export const SHIELD_OWED = [
  '#..###..#',
  '##ooooo##',
  '#ooooooo#',
  '#ohhhhho#',
  '#ohhhhho#',
  '.#ooooo#.',
  '.#ooooo#.',
  '..#ooo#..',
  '...#o#...',
  '....#....'
];
export const SHIELD_BROKEN = [
  '.#######.',
  '#ooo#ooo#',
  '#ohoo#oo#',
  '#oho#ooo#',
  '#oo#oooo#',
  '.#oo#oo#.',
  '.#o#ooo#.',
  '..#o#o#..',
  '...#o#...',
  '....#....'
];
// The guard is down: an arrow pointing at the fighter
export const OPEN_MARK = [
  '#########',
  '#ooooooo#',
  '.#ooooo#.',
  '..#ooo#..',
  '...#o#...',
  '....#....'
];
export const SPARK = [
  '..t..',
  '.t.t.',
  't.s.t',
  '.t.t.',
  '..t..'
];

/** Pure: the playback rate of the clink for the `count`-th punch on one guard. */
export function clinkRate(count) {
  const n = Math.max(1, Math.floor(Number(count) || 1));
  return Math.min(CLINK_MAX_RATE, CLINK_BASE_RATE + CLINK_STEP * (n - 1));
}

/** Does the player ask for reduced motion? */
export function prefersReducedMotion(win = globalThis.window) {
  try { return !!win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; } catch (e) { return false; }
}

/** Pure: the cells of a pixel map as { x, y, colour } (no entry for clear cells). */
export function markCells(rows, palette) {
  const cells = [];
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const colour = palette[ch];
      if (colour !== undefined) cells.push({ x, y, colour });
    });
  });
  return cells;
}

const SHIELD_PALETTE = { '#': COLOURS.outline, o: COLOURS.shield, h: COLOURS.shine };
const OWED_PALETTE = { '#': COLOURS.outline, o: COLOURS.owed, h: COLOURS.shine };
const BROKEN_PALETTE = { '#': COLOURS.crack, o: COLOURS.broken, h: COLOURS.shine };
const OPEN_PALETTE = { '#': COLOURS.outline, o: COLOURS.open }; // cyan: not the "!"'s red or yellow
const SPARK_PALETTE = { s: COLOURS.spark, t: COLOURS.sparkTip };

function storage(win) {
  try { return win?.localStorage || null; } catch (e) { return null; }
}

export class NPCGuardLook {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} [deps] for tests: { win, dispatcher, spriteOf(npcId), now() }
   */
  constructor(scene, deps = {}) {
    this.scene = scene;
    this.win = deps.win || globalThis.window;
    this.dispatcher = deps.dispatcher || this.win?.eventDispatcher || null;
    this.spriteOf = deps.spriteOf || ((id) => this.win?.npcBehaviorManager?.getBehavior?.(id)?.sprite || null);
    this.now = deps.now || (() => (typeof scene?.time?.now === 'number' ? scene.time.now : Date.now()));
    this.marks = new Map();    // npcId -> { g, sprite, kind: 'guard' | 'broken', until, h }
    this.sparks = new Set();   // { g, timer }
    this.handled = new Map();  // npcId -> 'hit' | 'broken': the last guard event, for player-combat to read once
    this.listeners = [];
    const on = (ev, fn) => {
      if (!this.dispatcher?.on) return;
      this.dispatcher.on(ev, fn);
      this.listeners.push([ev, fn]);
    };
    on(CombatEvents.NPC_GUARD_UP, (d) => this.onUp(d));
    on(CombatEvents.NPC_GUARD_HIT, (d) => this.onHit(d));
    on(CombatEvents.NPC_GUARD_HELD, (d) => this.onHeld(d));
    on(CombatEvents.NPC_GUARD_DROPPED, (d) => this.onDropped(d));
    on(CombatEvents.NPC_GUARD_BROKEN, (d) => this.onBroken(d));
    on(CombatEvents.NPC_KO, (d) => this.clear(d?.npcId));
    on(CombatEvents.NPC_HOSTILE_CHANGED, (d) => { if (d?.isHostile === false) this.clear(d.npcId); });
    on('npc_hidden', (d) => this.clear(d?.npcId));
    on('room_entered', () => this.clearAll());
    this.updateFn = () => this.update();
    scene?.events?.on?.('update', this.updateFn);
    this.shutdownFn = () => this.destroy();
    scene?.events?.once?.('shutdown', this.shutdownFn);
  }

  /** player-combat.js: what the guard events said about this punch ('hit', 'broken' or null), read once. */
  take(npcId) {
    const v = this.handled.get(npcId) || null;
    this.handled.delete(npcId);
    return v;
  }

  onUp(d) {
    const sprite = d?.npcId && this.spriteOf(d.npcId);
    if (!sprite || sprite.active === false) return;
    this.showMark(d.npcId, sprite, 'guard');
  }

  onHit(d) {
    const npcId = d?.npcId;
    if (!npcId) return;
    this.handled.set(npcId, 'hit');
    const held = this.win?.npcCombat?.isGuardHeld?.(npcId) === true;
    this.win?.soundManager?.play?.(CLINK_SOUND, held
      ? { rate: HELD_CLINK_RATE, volume: HELD_VOLUME }
      : { rate: clinkRate(d.count), volume: CLINK_VOLUME });
    const sprite = this.spriteOf(npcId);
    if (sprite && sprite.active !== false) this.spark(sprite);
    const mark = this.marks.get(npcId);
    if (mark?.kind === 'guard') this.redraw(npcId, mark, this.owed(npcId));
  }

  /** The player pressed on red: the guard will hold. */
  onHeld(d) {
    const npcId = d?.npcId;
    if (!npcId) return;
    this.win?.soundManager?.play?.(CLINK_SOUND, { rate: HELD_CLINK_RATE, volume: HELD_VOLUME });
    const mark = this.marks.get(npcId);
    if (mark?.kind !== 'guard') return;
    this.redraw(npcId, mark, true);
    mark.scale = HELD_SCALE;
    mark.g.setScale?.(HELD_SCALE);
    this.place(npcId, mark);
  }

  /** The guard dropped: its shield goes, unless a counter is owed, when it stays red until the counter starts. */
  onDropped(d) {
    const mark = d?.counter === true && this.marks.get(d.npcId);
    if (!mark) {
      this.clear(d?.npcId, 'guard');
      const sprite = d?.openMs > 0 && this.spriteOf(d.npcId);
      if (sprite && sprite.active !== false) this.showMark(d.npcId, sprite, 'open', d.openMs);
      return;
    }
    if (mark.kind !== 'guard') return;
    mark.until = this.now() + MARK_SAFETY_MS;
    this.redraw(d.npcId, mark, true);
  }

  owed(npcId) {
    return this.win?.npcCombat?.counterOwed?.(npcId) === true;
  }

  redraw(npcId, mark, owed) {
    if (mark.owed === owed) return;
    const g = this.drawMap(owed ? SHIELD_OWED : SHIELD, owed ? OWED_PALETTE : SHIELD_PALETTE);
    if (!g) return;
    mark.g.destroy?.();
    mark.g = g;
    mark.owed = owed;
    if (mark.scale) g.setScale?.(mark.scale);
    this.place(npcId, mark);
  }

  onBroken(d) {
    const npcId = d?.npcId;
    if (!npcId) return;
    this.handled.set(npcId, 'broken');
    const sound = this.win?.soundManager;
    if (sound?.sounds?.combat_guard_break) {
      sound.play('combat_guard_break');
    } else {
      sound?.play?.(BREAK_CLICK_SOUND, { rate: BREAK_CLICK_RATE });
      sound?.play?.('hit_impact');
      sound?.play?.('punch_swipe_cross');
    }
    const sprite = this.spriteOf(npcId);
    if (!sprite || sprite.active === false) { this.clear(npcId); return; }
    if (!prefersReducedMotion(this.win)) {
      this.win?.spriteEffects?.flashTint?.(sprite, 0xffffff, 160);
      this.win?.screenEffects?.shakeNPCHit?.();
    }
    this.showMark(npcId, sprite, 'broken', COMBAT_CONFIG.npc.guardBreakStaggerMs);
  }

  /** Is a red shield on screen: owed, not hidden under the "!", and inside the camera's view. */
  redShowing() {
    const view = this.scene?.cameras?.main?.worldView;
    return [...this.marks.values()].some((m) => m.kind === 'guard' && m.owed && m.g.visible !== false &&
      (!view || (m.sprite.x >= view.x && m.sprite.x <= view.x + view.width &&
        m.sprite.y >= view.y && m.sprite.y <= view.y + view.height)));
  }

  /** The first red shield of a game (in this browser): one short tip in the fight-tip spot. Not with hints off. */
  maybeTip() {
    if (this.win?.beHintLayers === false) return;
    // A game belongs to one player, so on a shared PC each of them sees it
    const key = `${GUARD_TIP_KEY}:${this.win?.breakEscapeConfig?.gameId ?? 'local'}`;
    if (this.tipKey === key) return; // called each frame a shield is red, and storage may refuse the write
    const store = storage(this.win);
    try { if (store?.getItem?.(key)) return; } catch (e) { return; }
    const show = this.win?.showFightTip;
    if (typeof show !== 'function') return;
    // Another tip (a boss's) is up: leave it; a later frame with a red shield tries again
    if (this.win?.document?.getElementById?.('fight-tip')) return;
    show(GUARD_TIP_TEXT, GUARD_TIP_MS);
    this.tipKey = key;
    try { store?.setItem?.(key, '1'); } catch (e) { /* private mode: it may show again next load */ }
  }

  drawMap(rows, palette) {
    const g = this.scene?.add?.graphics?.();
    if (!g) return null;
    for (const c of markCells(rows, palette)) {
      g.fillStyle(c.colour, 1);
      g.fillRect(c.x * MARK_CELL, c.y * MARK_CELL, MARK_CELL, MARK_CELL);
    }
    g.setDepth?.(fightMarkDepth());
    return g;
  }

  showMark(npcId, sprite, kind, ms = MARK_SAFETY_MS) {
    this.clear(npcId);
    const owed = kind === 'guard' && this.owed(npcId);
    const [rows, palette] = kind === 'broken' ? [SHIELD_BROKEN, BROKEN_PALETTE]
      : kind === 'open' ? [OPEN_MARK, OPEN_PALETTE]
        : owed ? [SHIELD_OWED, OWED_PALETTE] : [SHIELD, SHIELD_PALETTE];
    const g = this.drawMap(rows, palette);
    if (!g) return;
    const mark = { g, sprite, kind, owed, until: this.now() + ms, w: rows[0].length * MARK_CELL, h: rows.length * MARK_CELL };
    this.marks.set(npcId, mark);
    this.place(npcId, mark);
  }

  place(npcId, mark) {
    const s = mark.sprite;
    const k = mark.scale || 1; // a swollen shield keeps its foot where it was, clear of the health bar
    const x = Math.round(s.x - (mark.w * k) / 2);
    const over = Math.round(s.y - MARK_LIFT - overheadLift(s) + mark.h / 2 - mark.h * k);
    // Out from under the bars at the top of a phone's screen
    const y = this.win?.fightMarkTop?.(this.scene, s.x, over, mark.w * k, mark.h * k, s.y) ?? over;
    mark.g.setPosition?.(x, y);
    // The "!" of a wind-up takes the same spot; a shield never sits on it
    const telegraph = this.win?.attackTelegraph?.isActive?.(npcId) === true;
    mark.g.setVisible?.(s.visible !== false && !telegraph);
  }

  spark(sprite) {
    const g = this.drawMap(SPARK, SPARK_PALETTE);
    if (!g) return;
    const player = this.win?.player;
    const side = player && typeof player.x === 'number' ? Math.sign(player.x - sprite.x) : 0;
    const half = (SPARK[0].length * MARK_CELL) / 2;
    g.setPosition?.(Math.round(sprite.x + side * 8 - half), Math.round(sprite.y - 12 - overheadLift(sprite) - half));
    const entry = { g, timer: null };
    this.sparks.add(entry);
    const end = () => { if (!this.sparks.has(entry)) return; this.sparks.delete(entry); g.destroy?.(); };
    entry.timer = this.scene?.time?.delayedCall?.(SPARK_MS, end) || null;
    if (!entry.timer) end();
  }

  /** Remove this NPC's mark (only a mark of `kind` when given). */
  clear(npcId, kind = null) {
    const mark = npcId && this.marks.get(npcId);
    if (!mark) return;
    if (kind && mark.kind !== kind) return;
    mark.g.destroy?.();
    this.marks.delete(npcId);
  }

  clearAll() {
    for (const id of [...this.marks.keys()]) this.clear(id);
    for (const s of [...this.sparks]) { s.timer?.remove?.(); s.g.destroy?.(); }
    this.sparks.clear();
    this.handled.clear();
  }

  update() {
    if (this.marks.size === 0) return;
    const now = this.now();
    const combat = this.win?.npcCombat;
    for (const id of [...this.marks.keys()]) {
      if (this.marks.get(id)?.kind === 'guard') combat?.settleGuard?.(id); // a guard out of reach drops on its time too
      const mark = this.marks.get(id);
      if (!mark) continue;
      const s = mark.sprite;
      const gone = !s || s.active === false || s.destroyed === true || !s.scene;
      let stale = now >= mark.until;
      if (!gone && !stale && mark.kind === 'guard') {
        const owed = this.owed(id);
        const held = combat?.reactiveGuardUntil?.has ? combat.reactiveGuardUntil.has(id) : true;
        stale = !owed && !held;
        if (!stale) this.redraw(id, mark, owed);
      }
      if (gone || stale) { this.clear(id); continue; }
      this.place(id, mark);
    }
    if (this.redShowing()) this.maybeTip();
  }

  destroy() {
    this.clearAll();
    for (const [ev, fn] of this.listeners) this.dispatcher?.off?.(ev, fn);
    this.listeners = [];
    this.scene?.events?.off?.('update', this.updateFn);
    this.scene?.events?.off?.('shutdown', this.shutdownFn);
  }
}
