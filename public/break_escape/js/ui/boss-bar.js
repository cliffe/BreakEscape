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

/*
 * Short screens (a phone held sideways): while the bar shows, body carries BOSS_SHORT_CLASS. css/boss-bar.css
 * then draws the bar as one slim row with the name on it, hides the tide bar and slims toasts and speech lines
 * to one lane at the top; hud-lanes.js places them (bossShortLayout). The class is worked out afresh on every
 * update(), so it clears with the bar (boss KO, player KO, leaving the room, a minigame) and on a resize.
 * SHORT_MAX_HEIGHT is hud-lanes.js COMPACT_MAX_HEIGHT (kept here as a number: this file has no imports).
 */
export const SHORT_MAX_HEIGHT = 500;
export const BOSS_SHORT_CLASS = 'hud-boss-short';
// A speech line from the shown boss, drawn on the bar instead of its card (the card is hidden by CSS)
export const BOSS_LINE_CLASS = 'boss-bar-line';

/** Whether the short-screen layout applies: the bar shows and the viewport is 500 CSS px tall or less. */
export function bossShortOn({ shown, vh }) {
  return shown === true && Number.isFinite(vh) && vh > 0 && vh <= SHORT_MAX_HEIGHT;
}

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
    // Any open minigame hides the bar on purpose (person-chat, inventory, notes, pop-ups all cover the screen),
    // and so does the player's own knock-out: the KO card prints its lines where the bar sits (u70, u76)
    const ui = !!this.deps.uiOpen?.() || !!this.deps.playerDown?.();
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
    this._setShort(false);
  }

  _setShort(on) {
    const body = this.doc.body;
    if (body && body.classList.contains(BOSS_SHORT_CLASS) !== on) {
      body.classList.toggle(BOSS_SHORT_CLASS, on);
      // The tide bar is about to hide: its open card would be left with no anchor
      if (on) this.deps.closeTideCard?.();
    }
    if (!on) this._dropLine();
  }

  /** The adopted speech card shows in its lane again (a card already fading out stays hidden). */
  _dropLine() {
    if (this._lineCard && !this._lineCard._removing) this._lineCard.classList.remove(BOSS_LINE_CLASS);
    this._lineCard = null;
    this._fit = null;
  }

  /**
   * Short screens: the boss's own speech line is drawn on the bar in place of the name, so it needs no row of
   * its own. Only a line that fits the bar whole is taken; a longer one stays a card in the lane (never cut).
   * The card keeps its own lifetime and voice (npc-barks.js); it is only hidden from sight (still read by a
   * screen reader) while the bar carries it. The bar must be shown before this measures it.
   */
  _adoptLine(npcId, title) {
    const card = this.deps.speechCards?.().find(c => c && c._npcId === npcId && !c._removing) || null;
    if (card !== this._lineCard) this._dropLine();
    const text = card ? (card.querySelector?.('.npc-bark-text')?.textContent || '').trim() : '';
    const n = this.nameEl;
    // No width: the bar is not laid out, so nothing is known to fit. The card stays; the next update measures.
    const width = card && text ? n.clientWidth : 0;
    if (!(width > 0)) { this._dropLine(); this._setName(title); return; }
    // Measured once per card, text and bar width (a resize or rotation measures again)
    const fit = this._fit;
    if (fit && fit.card === card && fit.text === text && fit.width === width) {
      this._setName(fit.ok ? text : title);
      return;
    }
    this._setName(text);
    const ok = !(n.scrollWidth > n.clientWidth);
    if (!ok) this._setName(title);
    card.classList.toggle(BOSS_LINE_CLASS, ok);
    this._lineCard = card;
    this._fit = { card, text, width, ok };
  }

  /** A new speech card is taken (or left) before it is first painted, not a frame later. */
  _watchSpeech() {
    if (this._speechWatch) return;
    const host = this.deps.speechHost?.();
    const Observer = this.doc.defaultView?.MutationObserver;
    if (!host || !Observer) return;
    this._speechWatch = new Observer(() => {
      if (this.shownId && this.doc.body?.classList.contains(BOSS_SHORT_CLASS)) this._adoptLine(this.shownId, this._title);
    });
    this._speechWatch.observe(host, { childList: true });
  }

  _setName(text) {
    if (this.nameEl.textContent !== text) this.nameEl.textContent = text;
  }

  _show(b, forceHP, now) {
    this._build();
    const st = b.state;
    const lay = bossBarLayout({ currentHP: forceHP ?? st.currentHP, maxHP: st.maxHP, startHP: st.startHP, fractions: b.spec.fractions });
    const short = bossShortOn({ shown: true, vh: this.deps.viewHeight?.() });
    this._setShort(short);
    // Shown before the line is measured: a hidden bar has no width
    this.el.classList.add('boss-bar--on');
    this._title = b.spec.title;
    this._watchSpeech();
    if (short) this._adoptLine(b.npcId, b.spec.title);
    else this._setName(b.spec.title);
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
    this.shownId = b.npcId;
    this.lastShownId = b.npcId;
  }
}

/** Window-wired deps: every boss-bar NPC the behaviour manager holds. */
export function windowDeps(win = window) {
  return {
    now: () => (win.game?.scene?.scenes?.[0]?.time?.now ?? Date.now()),
    uiOpen: () => { const m = win.MinigameFramework?.currentMinigame; return !!m && !m._ending; },
    viewHeight: () => win.innerHeight,
    // Knocked out, or the KO card is up (it stays until Respawn)
    playerDown: () => win.playerHealth?.isKO?.() === true
      || win.document?.getElementById?.('game-over-screen')?.style?.display === 'flex',
    speechHost: () => win.document?.getElementById?.('npc-speech-container'),
    closeTideCard: () => win.doomBarUI?.closeCard?.(),
    speechCards: () => Array.from(win.document?.querySelectorAll?.('#npc-speech-container .npc-bark') || []),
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
