/**
 * Health UI System
 * Player health as hearts or a bar (the player picks in the menu's Display
 * page; css/ui-themes.css shows one). Both sit at the bottom right of the
 * player portrait, inside #player-hud-buttons, once the HUD has built it.
 */

import { COMBAT_CONFIG } from '../config/combat-config.js';
import { CombatEvents } from '../events/combat-events.js';

/**
 * What each heart shows: 'full', 'half' or 'empty'. A player with any health
 * left always has at least half a heart: under half a heart's worth (1-9 HP of
 * 100) used to draw all five empty while they were still standing.
 */
export function heartStates(hp, maxHP, count) {
  const perHeart = maxHP / count;
  const full = Math.floor(hp / perHeart);
  const half = hp % perHeart >= perHeart / 2 || (full === 0 && hp > 0);
  return Array.from({ length: count }, (_, i) =>
    i < full ? 'full' : i === full && half ? 'half' : 'empty');
}

export class HealthUI {
  static GAIN_PULSE_MS = 400; // matches health-gain-pulse in css/ui-themes.css
  static BLINK_MS = 900; // matches mythos-bar-blink in css/hud.css
  static SEGMENT_PX = 30; // one whole job on the token bar (css/hud.css draws the notches)
  static TRACK_MAX_PX = 154; // a very large count squeezes the segments rather than reach the bag

  constructor() {
    this.container = null;
    this.hearts = [];
    this.currentHP = COMBAT_CONFIG.player.maxHP;
    this.maxHP = COMBAT_CONFIG.player.maxHP;
    this.isVisible = false;
    this.heartbeatSound = null;
    this.heartbeatPlaying = false;

    this.createUI();
    this.setupEventListeners();

    console.log('✅ Health UI initialized');
  }

  createUI() {
    // Create main container div
    this.container = document.createElement('div');
    this.container.id = 'health-ui-container';

    // Create hearts container
    const heartsContainer = document.createElement('div');
    heartsContainer.id = 'health-ui';
    heartsContainer.className = 'health-ui-display';

    // Create 5 heart slots
    for (let i = 0; i < COMBAT_CONFIG.ui.maxHearts; i++) {
      const heart = document.createElement('img');
      heart.className = 'health-heart';
      heart.src = '/break_escape/assets/icons/heart.png';
      heart.alt = 'HP';
      heartsContainer.appendChild(heart);
      this.hearts.push(heart);
    }

    // The bar alternative: a track with a fill whose width is the HP
    this.bar = document.createElement('div');
    this.bar.className = 'health-bar';
    this.bar.setAttribute('role', 'meter');
    this.bar.setAttribute('aria-label', 'Health');
    this.bar.setAttribute('aria-valuemin', '0');
    this.bar.innerHTML = '<div class="health-bar-track"><div class="health-bar-fill"></div></div>';
    this.barFill = this.bar.querySelector('.health-bar-fill');

    this.container.appendChild(heartsContainer);
    this.container.appendChild(this.bar);
    document.body.appendChild(this.container);
    this.mountBesidePortrait();

    // Always show hearts (changed from MVP requirement)
    this.show();
  }

  /** Move into the portrait group once the HUD has created it. */
  mountBesidePortrait(tries = 0) {
    const group = document.getElementById('player-hud-buttons');
    if (group) {
      group.appendChild(this.container);
    } else if (tries < 100) {
      setTimeout(() => this.mountBesidePortrait(tries + 1), 100);
    }
  }

  setupEventListeners() {
    if (!window.eventDispatcher) {
      console.warn('Event dispatcher not found, health UI will not update automatically');
      return;
    }

    // Listen for HP changes
    window.eventDispatcher.on(CombatEvents.PLAYER_HP_CHANGED, (data) => {
      this.updateHP(data.hp, data.maxHP);
    });

    // Listen for player KO
    window.eventDispatcher.on(CombatEvents.PLAYER_KO, () => {
      this.show(true); // Always show when KO
      this.stopHeartbeat();
    });
  }

  updateHP(hp, maxHP) {
    this.currentHP = hp;
    this.maxHP = maxHP;

    // Always keep hearts visible (changed from MVP requirement)
    this.show();

    // At a quarter health or less: heartbeat, and the hearts or bar pulse
    const low = hp > 0 && hp / maxHP <= 0.25;
    this.container.classList.toggle('health-low', low);
    if (low) {
      this.startHeartbeat();
    } else {
      this.stopHeartbeat();
    }

    // Bar
    const percent = maxHP > 0 ? Math.max(0, Math.min(100, (hp / maxHP) * 100)) : 0;
    this.barFill.style.width = `${percent}%`;
    this.bar.setAttribute('aria-valuemax', String(maxHP));
    this.bar.setAttribute('aria-valuenow', String(hp));

    // Update heart visuals
    const states = heartStates(hp, maxHP, this.hearts.length);
    this.hearts.forEach((heart, index) => {
      const half = states[index] === 'half';
      heart.src = `/break_escape/assets/icons/${half ? 'heart-half' : 'heart'}.png`;
      heart.style.opacity = states[index] === 'empty' ? '0.2' : '1';
    });
  }

  /**
   * Hearts mean nothing in a scenario with no combat ("disableAttacks": true, e.g. the awareness
   * training room and the SIS games) while the player is unhurt, so the HUD stays hidden there
   * (P3 N21). Any damage or a KO still shows it.
   */
  hiddenForNoCombat() {
    if (window.gameScenario?.disableAttacks !== true) return false;
    const hp = this.currentHP, max = this.maxHP;
    return !(Number.isFinite(hp) && Number.isFinite(max) && hp < max);
  }

  /**
   * The assistant's token bar, under the health display (ui/mythos-button.js, only in a mission
   * that has the assistant). `start` is the count the game started with, which sets the length;
   * `perJob` is the price of a typical whole job, one segment.
   */
  setTokens({ name, left, start, perJob }) {
    if (!this.container || !(perJob > 0)) return;
    const added = !this.tokenBar;
    if (added) {
      const el = (cls, parent) => {
        const node = document.createElement('div');
        node.className = cls;
        parent.appendChild(node);
        return node;
      };
      this.tokenBar = el('mythos-bar', this.container);
      this.tokenBar.setAttribute('role', 'meter');
      this.tokenBar.setAttribute('aria-valuemin', '0');
      this.tokenLabel = el('mythos-bar-label', this.tokenBar);
      this.tokenLabel.setAttribute('aria-hidden', 'true');
      this.tokenTrack = el('mythos-bar-track', this.tokenBar);
      this.tokenFill = el('mythos-bar-fill', this.tokenTrack);
      this.container.classList.add('has-tokens');
    }
    this.tokenStart = Math.max(this.tokenStart || 0, start || 0, left);
    const track = Math.min(HealthUI.TRACK_MAX_PX, Math.round(this.tokenStart / perJob * HealthUI.SEGMENT_PX));
    const segment = track * perJob / (this.tokenStart || perJob);
    const fill = this.tokenStart ? Math.round(left / this.tokenStart * track) : 0;
    this.tokenLabel.textContent = name;
    this.tokenTrack.style.width = `${track}px`;
    this.tokenTrack.style.setProperty('--mythos-segment', `${segment}px`);
    this.tokenFill.style.width = `${fill}px`;
    // The portrait group widens to hold the bar: frames, tuck and label (76px), then the track
    this.container.parentElement?.style.setProperty('--token-bar-width', `${track + 76}px`);
    this.tokenBar.setAttribute('aria-valuemax', String(this.tokenStart));
    this.tokenBar.setAttribute('aria-valuenow', String(left));
    this.tokenBar.setAttribute('aria-label', `${name} tokens: ${left} left`);
    const jobs = Math.floor(left / perJob);
    this.tokenBar.title = `${left.toLocaleString('en-GB')} ${name} tokens, about ${jobs} ${jobs === 1 ? 'machine' : 'machines'}`;
    if (added) this.show();
  }

  /** A run was refused for lack of tokens. No blink under reduced motion. */
  blinkTokens() {
    if (!this.tokenBar) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const cls = 'mythos-bar-refused';
    clearTimeout(this.blinkTimer);
    this.tokenBar.classList.remove(cls);
    void this.tokenBar.offsetWidth; // reflow, so the keyframes start again
    this.tokenBar.classList.add(cls);
    this.blinkTimer = setTimeout(() => this.tokenBar.classList.remove(cls), HealthUI.BLINK_MS);
  }

  show(force = false) {
    const off = !force && this.hiddenForNoCombat();
    // With a token bar the group stays: only the hearts and health bar go
    if (this.tokenBar) {
      this.container.classList.toggle('health-off', off);
      this.container.style.display = 'flex';
      this.isVisible = true;
      return;
    }
    if (off) {
      if (this.container) this.container.style.display = 'none';
      this.isVisible = false;
      return;
    }
    if (!this.isVisible) {
      this.container.style.display = 'flex';
      this.isVisible = true;
    }
  }

  /**
   * A short grow-then-shrink pulse of the hearts or bar when a consumable is used, so the
   * player sees that food and drink add health. Plays at full health too. Where the HUD is
   * hidden (a no-combat scenario at full health) there is nothing on screen, so it does nothing.
   * Calling it while a pulse plays restarts it. Skipped under reduced motion.
   */
  pulseGain() {
    if (!this.container) return;
    if (this.hiddenForNoCombat()) return; // no hearts on screen: nothing to pulse (P3 N21)
    const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduced) return;
    const cls = 'health-gain';
    clearTimeout(this.gainTimer);
    this.container.classList.remove(cls);
    void this.container.offsetWidth; // reflow, so the keyframes start again
    this.container.classList.add(cls);
    this.gainTimer = setTimeout(() => {
      this.gainTimer = null;
      this.container.classList.remove(cls);
    }, HealthUI.GAIN_PULSE_MS);
  }

  startHeartbeat() {
    if (this.heartbeatPlaying) return;
    try {
      if (window.game && window.game.sound) {
        if (!this.heartbeatSound) {
          this.heartbeatSound = window.game.sound.get('heartbeat') || window.game.sound.add('heartbeat');
        }
        this.heartbeatSound.play({ loop: true, volume: 0.6 });
        this.heartbeatPlaying = true;
      }
    } catch (e) {
      // Sound not available
    }
  }

  stopHeartbeat() {
    if (!this.heartbeatPlaying) return;
    try {
      if (this.heartbeatSound && this.heartbeatSound.isPlaying) {
        this.heartbeatSound.stop();
      }
    } catch (e) {
      // Sound not available
    }
    this.heartbeatPlaying = false;
  }

  hide() {
    if (this.isVisible) {
      this.container.style.display = 'none';
      this.isVisible = false;
    }
  }

  destroy() {
    clearTimeout(this.gainTimer);
    this.gainTimer = null;
    clearTimeout(this.blinkTimer);
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
    }
  }
}
