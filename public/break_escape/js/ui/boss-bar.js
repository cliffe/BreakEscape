/**
 * The boss bar (combat slice 7, plan 2.6): a name, a fill, a dim segment above the starting HP and a
 * notch at each phase threshold, for a hostile NPC whose config says `bossBar: true | "title"`.
 *
 * The element is the static hidden #boss-bar in show.html.erb. hud-lanes.js places it (below the top
 * bar, by arithmetic); this module only fills it and toggles boss-bar--on. All text is set with
 * textContent. No words live here: the title comes from the scenario.
 */

export const NOTCH_FLASH_MS = 120;
export const KO_HOLD_MS = 600;

/** { title, fractions } from a hostile base config, or null when the NPC has no boss bar. */
export function bossBarSpec(base, displayName, npcId) {
  const b = base?.bossBar;
  if (b !== true && !(typeof b === 'string' && b.trim())) return null;
  const title = typeof b === 'string' ? b.trim() : (displayName || npcId || '');
  const fractions = Array.isArray(base?.phases)
    ? base.phases.map(p => Number(p?.atHPFraction)).filter(f => f > 0 && f < 1)
    : [];
  return { title, fractions };
}

/** Fill, dim segment and notches, as percentages of the track. */
export function bossBarLayout({ currentHP, maxHP, startHP, fractions = [] }) {
  const max = maxHP > 0 ? maxHP : 1;
  const cur = Math.max(0, Math.min(max, currentHP || 0));
  const start = startHP > 0 && startHP < max ? startHP : max;
  return {
    fillPct: (cur / max) * 100,
    // the part of the track above the starting HP the boss never had
    dimPct: ((max - start) / max) * 100,
    notches: fractions.map(f => ({ pct: f * 100, crossed: cur / max <= f }))
  };
}

/**
 * Whether the bar shows. `engaged` is the per-page latch (the boss chased, started a ring or took
 * damage); `hurt` is HP below its starting HP, so a reload or Restart shows the bar at once.
 */
export function bossBarVisible({ inRoom, hostile, ko, wakeHeld, engaged, hurt, hidden }) {
  if (!inRoom || !hostile || ko || wakeHeld || hidden === true) return false;
  return engaged === true || hurt === true;
}

export class BossBar {
  /**
   * @param deps.bosses() -> [{ npcId, spec, state, inRoom, wakeHeld, chasing }]
   * @param deps.now() -> ms
   */
  constructor(doc, deps) {
    this.doc = doc;
    this.deps = deps;
    this.el = doc.getElementById('boss-bar');
    this.engaged = new Set();     // per-page latch
    this.chased = new Set();      // had a chase anchor on the last look (to clear the latch at a leash release)
    this.koAt = new Map();
    this.shownId = null;
    this.lastShownId = null;      // survives _hide(), so a KO that lands under a minigame still earns its linger
    this.flashUntil = 0;
    this.lastCrossed = new Map();
    this._built = false;
  }

  /** The boss started a ring wind-up or took damage (events call this). */
  noteEngaged(npcId) { this.engaged.add(npcId); }

  _build() {
    if (this._built || !this.el) return;
    const d = this.doc;
    this.nameEl = d.createElement('span');
    this.nameEl.className = 'boss-bar__name';
    this.track = d.createElement('div');
    this.track.className = 'boss-bar__track';
    this.dimEl = d.createElement('div');
    this.dimEl.className = 'boss-bar__dim';
    this.fillEl = d.createElement('div');
    this.fillEl.className = 'boss-bar__fill';
    this.track.append(this.dimEl, this.fillEl);
    this.el.append(this.nameEl, this.track);
    this.notchEls = [];
    this._built = true;
  }

  /** Call every frame (cheap); returns the shown npc id or null. */
  update() {
    if (!this.el) return null;
    const now = this.deps.now();
    // Any open minigame hides the bar on purpose (person-chat, inventory, notes, pop-ups all cover the screen)
    const ui = !!this.deps.uiOpen?.();
    let pick = null;
    for (const b of this.deps.bosses()) {
      const st = b.state;
      if (!st) continue;
      if (b.chasing) { this.engaged.add(b.npcId); this.chased.add(b.npcId); }
      else if (this.chased.has(b.npcId)) { this.chased.delete(b.npcId); this.engaged.delete(b.npcId); }
      const start = st.startHP > 0 ? st.startHP : st.maxHP;
      const hurt = st.currentHP < start;
      if (st.isKO) {
        // The linger starts on the first frame it can be seen: a KO under an open minigame waits for it to close
        if (!this.koAt.has(b.npcId) && !ui && b.inRoom && this.lastShownId === b.npcId) this.koAt.set(b.npcId, now);
        const t = this.koAt.get(b.npcId);
        if (t !== undefined && now - t < KO_HOLD_MS && b.inRoom) { pick = pick || { b, hold: true }; }
        continue;
      }
      this.koAt.delete(b.npcId);
      if (hurt && st.isHostile) this.engaged.add(b.npcId);
      const show = bossBarVisible({ inRoom: b.inRoom, hostile: st.isHostile, ko: st.isKO, wakeHeld: b.wakeHeld, hidden: b.hidden,
        engaged: this.engaged.has(b.npcId), hurt });
      if (show && !pick) pick = { b, hold: false };
    }
    // Intended: ANY minigame (not only a conversation) covers the screen, so the bar waits and returns when it closes
    if (!pick || ui) { this._hide(); return null; }
    this._show(pick.b, pick.hold ? 0 : null, now);
    return pick.b.npcId;
  }

  _hide() {
    if (!this.el) return;
    this.el.classList.remove('boss-bar--on');
    this.shownId = null;
  }

  _show(b, forceHP, now) {
    this._build();
    const st = b.state;
    const lay = bossBarLayout({ currentHP: forceHP ?? st.currentHP, maxHP: st.maxHP, startHP: st.startHP, fractions: b.spec.fractions });
    if (this.nameEl.textContent !== b.spec.title) this.nameEl.textContent = b.spec.title;
    this.fillEl.style.width = `${lay.fillPct}%`;
    this.dimEl.style.width = `${lay.dimPct}%`;
    while (this.notchEls.length < lay.notches.length) {
      const n = this.doc.createElement('div');
      n.className = 'boss-bar__notch';
      this.track.append(n);
      this.notchEls.push(n);
    }
    lay.notches.forEach((n, i) => {
      const el = this.notchEls[i];
      el.style.left = `calc(${n.pct}% - 1px)`;
      el.classList.toggle('boss-bar__notch--crossed', n.crossed);
      const key = `${b.npcId}:${i}`;
      const was = this.lastCrossed.get(key);
      this.lastCrossed.set(key, n.crossed);
      // one 120 ms step on a live crossing (was uncrossed, is crossed now); a first look flashes nothing
      if (was === false && n.crossed) { this.flashUntil = now + NOTCH_FLASH_MS; this._flashEl = el; }
    });
    if (this._flashEl) this._flashEl.classList.toggle('boss-bar__notch--flash', now < this.flashUntil);
    if (now >= this.flashUntil) this._flashEl = null;
    this.el.classList.add('boss-bar--on');
    this.shownId = b.npcId;
    this.lastShownId = b.npcId;
  }
}

/** Window-wired deps: every boss-bar NPC the behaviour manager holds. */
export function windowDeps(win = window) {
  return {
    now: () => (win.game?.scene?.scenes?.[0]?.time?.now ?? Date.now()),
    uiOpen: () => { const m = win.MinigameFramework?.currentMinigame; return !!m && !m._ending; },
    bosses() {
      const out = [];
      const mgr = win.npcBehaviorManager;
      const sys = win.npcHostileSystem;
      if (!mgr?.behaviors || !sys) return out;
      for (const [npcId, beh] of mgr.behaviors) {
        const base = beh.config?.hostileBase || beh.config?.hostile;
        if (!base?.bossBar) continue;
        const npc = win.npcManager?.getNPC?.(npcId);
        const spec = bossBarSpec(base, npc?.displayName, npcId);
        if (!spec) continue;
        out.push({
          npcId, spec, state: sys.getState(npcId),
          inRoom: !!win.currentPlayerRoom && beh.roomId === win.currentPlayerRoom,
          hidden: win.npcManager?.isHiddenByMapping?.(npcId) === true || beh.sprite?.visible === false,
          wakeHeld: sys.isNPCWakeHeld(npcId), chasing: !!beh._chaseAnchor
        });
      }
      return out;
    }
  };
}

export function installBossBar(win = window) {
  const doc = win.document;
  const bar = new BossBar(doc, windowDeps(win));
  win.eventDispatcher?.on?.('hostile_area_windup', (d) => { if (d?.npcId) bar.noteEngaged(d.npcId); });
  win.bossBar = bar;
  return bar;
}
