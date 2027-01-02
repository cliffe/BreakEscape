/**
 * HUD (Heads-Up Display) System
 * Manages the player's HUD: the avatar button, and the Punch and Block
 * buttons for touch (and mouse) play. Click and tap always move or interact;
 * the old three-way mode toggle is gone.
 */

import { setHudLabel, clearHudLabel } from './info-label.js';
import { attacksDisabled } from '../systems/player-combat.js';
import { installFightButtonGuard, noteFightButtonUse } from './fight-button-guard.js';

// body.hud-fight: a fight is on and the player is not knocked out. On a phone held sideways the
// lanes (ui/hud-lanes.js FIGHT_CLASS) put speech, captions and toasts in a left column then, so the
// middle stays the fighters'. Polled from update() on a phone only (playerInCombat walks the NPCs),
// at most every FIGHT_POLL_MS; cleared when the scene pauses, sleeps or shuts down, and in destroy().
export const FIGHT_CLASS = 'hud-fight';
export const FIGHT_POLL_MS = 200;
// Only a phone held sideways this tall or less gets the class (ui/hud-lanes.js COMPACT_MAX_HEIGHT)
export const FIGHT_MAX_HEIGHT = 500;

export class PlayerHUD {
  constructor(scene) {
    this.scene = scene;
    this.isInitialized = false; // Prevent multiple initialization attempts
    
    // HTML elements
    this.avatarButton = null;
    this.avatarImg = null;
    this.combatButtons = null;
    this.punchButton = null;
    this.blockButton = null;

    console.log('✅ Player HUD initialized');
  }

  /**
   * Create HUD elements
   */
  create() {
    // Prevent multiple initialization
    if (this.isInitialized) {
      return;
    }

    // Get or create HUD elements in the inventory container
    const inventoryContainer = document.getElementById('inventory-container');
    
    if (!inventoryContainer) {
      console.error('❌ Inventory container not found, retrying in 100ms...');
      setTimeout(() => this.create(), 100);
      return;
    }

    console.log('✅ Inventory container found, adding HUD elements...');
    this.isInitialized = true;

    // Create HUD container if it doesn't exist
    let hudContainer = document.getElementById('player-hud-buttons');
    if (!hudContainer) {
      hudContainer = document.createElement('div');
      hudContainer.id = 'player-hud-buttons';
      hudContainer.style.cssText = 'display: flex; gap: 8px; margin-right: 16px;';
      inventoryContainer.insertBefore(hudContainer, inventoryContainer.firstChild);
    }

    // Create avatar button
    this.avatarButton = document.createElement('div');
    this.avatarButton.id = 'hud-avatar-button';
    this.avatarButton.className = 'hud-button';
    this.avatarButton.addEventListener('mouseenter', () => setHudLabel('Player Settings'));
    this.avatarButton.addEventListener('mouseleave', () => clearHudLabel());
    
    this.avatarImg = document.createElement('img');
    this.avatarImg.id = 'hud-avatar-img';
    this.avatarImg.alt = 'Player';
    this.avatarImg.style.imageRendering = 'pixelated';
    this.avatarImg.style.imageRendering = '-moz-crisp-edges';
    this.avatarImg.style.imageRendering = 'crisp-edges';
    this.avatarButton.appendChild(this.avatarImg);
    hudContainer.appendChild(this.avatarButton);

    // Set up avatar button
    this.setupAvatarButton();

    // Punch and Block buttons (none in scenarios without combat)
    if (!attacksDisabled()) {
      this.createCombatButtons();
    }
    // Near misses press, and a dead area round the buttons (also round the Cthulhu fight's Full ahead)
    this._removeButtonGuard = installFightButtonGuard({
      win: typeof window !== 'undefined' ? window : null,
      doc: typeof document !== 'undefined' ? document : null,
      actions: () => (this.combatButtons ? this.combatActions : null)
    });

    console.log('✅ HUD created');
  }

  /**
   * Set up avatar button with player headshot
   */
  setupAvatarButton() {
    // Get player sprite selection from config or default
    const playerSprite = this.getPlayerSprite();
    const headshotPath = this.getHeadshotPath(playerSprite);
    
    this.avatarImg.src = headshotPath;
    this.avatarImg.alt = playerSprite || 'Player';

    // Click handler to open player preferences
    this.avatarButton.addEventListener('click', () => {
      this.openPlayerPreferences();
    });

    console.log(`👤 Avatar button set up with sprite: ${playerSprite}`);
  }

  /**
   * Get player sprite from config or scene data
   */
  getPlayerSprite() {
    // Try to get from breakEscapeConfig
    if (window.breakEscapeConfig?.playerSprite) {
      return window.breakEscapeConfig.playerSprite;
    }
    
    // Try to get from player sprite texture key (Phaser standard property)
    if (window.player?.texture?.key) {
      return window.player.texture.key;
    }
    
    // Try to get from scenario player data
    if (window.gameScenario?.player?.spriteSheet) {
      return window.gameScenario.player.spriteSheet;
    }
    
    // Default fallback
    return 'male_hacker_hood_v2';
  }

  /**
   * Get headshot image path for a sprite
   */
  getHeadshotPath(spriteKey) {
    const assetsPath = window.breakEscapeConfig?.assetsPath || 'public/break_escape/assets';
    return `${assetsPath}/characters/${spriteKey}_headshot.png`;
  }

  /**
   * Open player preferences modal
   */
  openPlayerPreferences() {
    console.log('🎮 Opening player preferences modal');
    
    // Check if player preferences modal exists in the DOM
    const preferencesModal = document.getElementById('player-preferences-modal');
    if (preferencesModal) {
      // Initialize the sprite preview when opening
      if (typeof window.initPlayerPreferencesModal === 'function') {
        window.initPlayerPreferencesModal();
      }
      
      // Show the modal
      preferencesModal.style.display = 'flex';

      // Pause keyboard so WASD doesn't move the player while typing
      if (window.pauseKeyboardInput) {
        window.pauseKeyboardInput();
      }

      // Pause the game while modal is open
      if (this.scene && this.scene.scene.isPaused() === false) {
        this.scene.scene.pause();
      }
    } else {
      console.error('❌ Player preferences modal not found in DOM');
      alert('Player preferences modal is not available. Please refresh the page.');
    }
  }

  /**
   * Close player preferences modal
   */
  closePlayerPreferences() {
    console.log('🎮 Closing player preferences modal');
    
    const preferencesModal = document.getElementById('player-preferences-modal');
    if (preferencesModal) {
      preferencesModal.style.display = 'none';

      // Re-enable keyboard input
      if (window.resumeKeyboardInput) {
        window.resumeKeyboardInput();
      }

      // Resume the game
      if (this.scene && this.scene.scene.isPaused() === true) {
        this.scene.scene.resume();
      }
    }
  }

  /**
   * Update avatar sprite to a new sprite
   * @param {string} newSpriteKey - The key of the new sprite to display
   */
  updateAvatarSprite(newSpriteKey) {
    console.log('👤 Updating avatar sprite to:', newSpriteKey);
    
    if (!this.avatarImg) {
      console.error('❌ Avatar image element not found');
      return;
    }
    
    // Update the avatar image
    const headshotPath = this.getHeadshotPath(newSpriteKey);
    this.avatarImg.src = headshotPath;
    this.avatarImg.alt = newSpriteKey;
    
    console.log('✅ Avatar updated to:', newSpriteKey);
  }

  /**
   * The Punch and Block buttons, bottom right above the phone: Punch throws
   * the next punch of the combo (jab, jab, cross), Block guards while held.
   * Touch handlers call preventDefault so Phaser doesn't also take the touch
   * as a tap on the game (which would walk there); a finger on the canvas can
   * keep walking meanwhile.
   */
  createCombatButtons() {
    const box = document.createElement('div');
    box.id = 'combat-buttons';

    this.blockButton = this.makeCombatButton('hud-block-button', 'Block', 'Block — hold Q');
    this.punchButton = this.makeCombatButton('hud-punch-button', 'Punch', 'Punch — F or right-click; press again for jab, jab, cross');
    box.appendChild(this.blockButton);
    box.appendChild(this.punchButton);
    // Guard strain (slice 4): four pips in a 2px strip on the block button, shown only while strain is above 0
    this.strainStrip = document.createElement('div');
    this.strainStrip.id = 'hud-strain';
    this.strainStrip.setAttribute('aria-hidden', 'true');
    this.strainPips = [];
    for (let i = 0; i < 4; i++) {
      const pip = document.createElement('span');
      pip.className = 'strain-pip';
      this.strainStrip.appendChild(pip);
      this.strainPips.push(pip);
    }
    this.strainStrip.style.display = 'none';
    this.blockButton.appendChild(this.strainStrip);
    document.body.appendChild(box);
    this.combatButtons = box;

    const punch = (e) => {
      e.preventDefault();
      window.mythosCast?.disarm(); // fists, not Mythos
      window.endWaitingWalk?.(); // a punch ends a waiting walk
      noteFightButtonUse();
      window.playerCombat?.attack();
    };
    this.punchButton.addEventListener('touchstart', punch, { passive: false });
    this.punchButton.addEventListener('mousedown', (e) => { if (e.button === 0) punch(e); });

    const blockOn = (e) => {
      e.preventDefault();
      const source = e.type === 'touchstart' ? 'touch' : 'mouse';
      window.mythosCast?.disarm();
      noteFightButtonUse();
      if (window.playerCombat?.startBlock(source)) this.blockButton.classList.add('held');
    };
    const blockOff = (e) => {
      e?.preventDefault?.();
      if (this.blockButton.classList.contains('held')) noteFightButtonUse();
      window.playerCombat?.endBlock();
      this.blockButton.classList.remove('held');
    };
    this.blockButton.addEventListener('touchstart', blockOn, { passive: false });
    this.blockButton.addEventListener('touchend', blockOff, { passive: false });
    this.blockButton.addEventListener('touchcancel', blockOff, { passive: false });
    this.blockButton.addEventListener('mousedown', (e) => { if (e.button === 0) blockOn(e); });
    this.blockButton.addEventListener('mouseup', blockOff);
    this.blockButton.addEventListener('mouseleave', () => {
      if (this.blockButton.classList.contains('held')) blockOff();
    });
    // A near miss presses through the same handlers (fight-button-guard.js)
    this.combatActions = { punch, blockOn, blockOff };
    // Q (player.js) ends a block too: keep the button's look in step
    this._syncBlockLook = () => {
      if (!window.playerCombat?.isBlocking) this.blockButton.classList.remove('held');
    };
  }

  /** Grey the block button while the parry is locked out (blocking still works). */
  updateParryLock() {
    if (!this.blockButton) return;
    const locked = window.playerCombat?.parryLocked?.() === true;
    if (this._parryLocked === locked) return;
    this._parryLocked = locked;
    this.blockButton.classList.toggle('parry-locked', locked);
  }

  /** Show the guard strain as lit pips (a quarter each); hidden at 0. */
  updateStrain() {
    if (!this.strainStrip) return;
    const value = window.playerCombat?.strainValue?.() ?? 0;
    const max = window.playerCombat?.strainMax?.() ?? 100;
    const lit = value > 0 ? Math.max(1, Math.ceil((value / max) * this.strainPips.length)) : 0;
    if (this._strainLit === lit) return;
    this._strainLit = lit;
    this.strainStrip.style.display = lit > 0 ? '' : 'none';
    this.strainPips.forEach((pip, i) => pip.classList.toggle('on', i < lit));
    this.strainStrip.dataset.lit = String(lit);
  }

  makeCombatButton(id, text, label) {
    const button = document.createElement('div');
    button.id = id;
    button.className = 'combat-button';
    button.setAttribute('role', 'button');
    button.setAttribute('aria-label', text);
    const icon = document.createElement('span');
    icon.className = 'combat-button-icon';
    button.appendChild(icon);
    const caption = document.createElement('span');
    caption.className = 'combat-button-label';
    caption.textContent = text;
    button.appendChild(caption);
    button.addEventListener('mouseenter', () => setHudLabel(label));
    button.addEventListener('mouseleave', () => clearHudLabel());
    button.addEventListener('contextmenu', (e) => e.preventDefault());
    return button;
  }

  /** True when the Punch and Block buttons are on screen on a touch device (a coarse pointer): the parry cue then uses the touch window. */
  touchButtonsShown() {
    if (!this.combatButtons || this._combatHidden) return false;
    const mm = typeof window !== 'undefined' ? window.matchMedia : null;
    if (typeof mm !== 'function') return false;
    // The two queries are made once (per matchMedia function): a telegraph asks every frame
    if (this._mq?.fn !== mm) this._mq = { fn: mm, pointer: mm.call(window, '(pointer: coarse)'), any: mm.call(window, '(any-pointer: coarse)') };
    return !!(this._mq.pointer?.matches || this._mq.any?.matches);
  }

  /**
   * Update HUD (called every frame)
   */
  update() {
    this.syncFightClass();
    this._syncBlockLook?.();
    this.updateStrain();
    this.updateParryLock();
    // No fight buttons over the knockout screen, nor while a scene hides them (the Cthulhu fight: nothing to punch)
    if (this.combatButtons) {
      const hide = window.playerHealth?.isKO?.() === true || !!window.__combatButtonsHiddenBy;
      if (this._combatHidden !== hide) {
        this._combatHidden = hide;
        this.combatButtons.style.display = hide ? 'none' : '';
      }
    }

    // Check if player sprite has changed and update avatar if needed
    if (window.player?.texture?.key) {
      const currentSprite = this.avatarImg.alt;
      const newSprite = window.player.texture.key;
      
      if (currentSprite !== newSprite) {
        const headshotPath = this.getHeadshotPath(newSprite);
        this.avatarImg.src = headshotPath;
        this.avatarImg.alt = newSprite;
        console.log(`👤 Avatar updated to: ${newSprite}`);
      }
    }
  }

  /**
   * body.hud-fight on or off (FIGHT_CLASS). Written only when it changes, and only then are the
   * lanes placed again. Off at once on a knockout, off a phone or held upright; the fight itself is asked about
   * at most every FIGHT_POLL_MS.
   */
  syncFightClass(now = (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
    const body = typeof document !== 'undefined' ? document.body : null;
    if (!body) return;
    this._watchFightPause();
    let on;
    // Upright, the lanes keep their places in a fight: the class is off, and comes back when turned
    // sideways again mid-fight (the resize places the lanes again too)
    const sideways = window.innerWidth > window.innerHeight && window.innerHeight <= FIGHT_MAX_HEIGHT;
    // The boss bar's own short-screen layout (ui/boss-bar.js BOSS_SHORT_CLASS) replaces the fight view
    const bossShort = body.classList.contains('hud-boss-short');
    if (!body.classList.contains('hud-compact') || !sideways || bossShort || window.playerHealth?.isKO?.() === true) {
      on = false;
      this._fightAskedAt = null;
    } else if (this._fightAskedAt != null && now - this._fightAskedAt < FIGHT_POLL_MS) {
      return;
    } else {
      this._fightAskedAt = now;
      let inFight = false;
      try { inFight = window.playerInCombat?.() === true; } catch (e) { /* no fight state yet */ }
      on = inFight;
    }
    this._setFightClass(on);
  }

  _setFightClass(on) {
    const body = typeof document !== 'undefined' ? document.body : null;
    if (!body || body.classList.contains(FIGHT_CLASS) === on) return;
    body.classList.toggle(FIGHT_CLASS, on);
    // A body class change is not one the lanes watch for
    try { window.hudLanesRelayout?.(); } catch (e) { /* the lanes re-place on their own frame */ }
  }

  /** A paused, sleeping or ending scene runs no update(): the class comes off then, and the next update asks afresh. */
  _watchFightPause() {
    const events = this.scene?.events;
    if (this._fightPauseOff || typeof events?.on !== 'function') return;
    const off = () => { this._fightAskedAt = null; this._setFightClass(false); };
    const names = ['pause', 'sleep', 'shutdown', 'destroy'];
    for (const n of names) events.on(n, off);
    this._fightPauseOff = () => { for (const n of names) events.off?.(n, off); };
  }

  /**
   * Clean up HUD when scene shuts down
   */
  destroy() {
    this._fightPauseOff?.();
    this._fightPauseOff = null;
    this._fightAskedAt = null;
    this._setFightClass(false);
    // Remove event listeners
    if (this.avatarButton) {
      this.avatarButton.replaceWith(this.avatarButton.cloneNode(true));
    }
    this._removeButtonGuard?.();
    this._removeButtonGuard = null;
    if (this.combatButtons) {
      this.combatButtons.remove();
      this.combatButtons = null;
    }

    console.log('🗑️  HUD destroyed');
  }
}

// Export singleton instance creator
export function createPlayerHUD(scene) {
  const hud = new PlayerHUD(scene);
  
  // Store reference globally for easy access
  window.playerHUD = hud;

  // One lane per HUD message type (UI decision H1): placed from the start, not from the first
  // bark. Loaded on demand so modules that import this one need no new file.
  import('./hud-lanes.js').then(m => {
    if (!window.__hudLanesDisabled && typeof window.MutationObserver === 'function') m.startHudLanes(document, window);
  }).catch(e => console.debug('[hud-lanes] not started:', e));

  // The "new" count on the carried casebook's tray slot. Dynamic, like hud-lanes, so no static import.
  import('./casebook-button.js').then(m => {
    if (typeof document !== 'undefined' && !window.__casebookButtonDisabled) m.startCasebookButton(document, window);
  }).catch(e => console.debug('[casebook-button] not started:', e));

  // The Techniques button: the held technique cards, from anywhere
  import('./techniques-button.js').then(m => {
    if (typeof document !== 'undefined' && !window.__techniquesButtonDisabled) m.startTechniquesButton(document, window);
  }).catch(e => console.debug('[techniques-button] not started:', e));

  // The Mythos button, only where the mission sets the assistant up. Both modules load on demand.
  Promise.all([import('../systems/mythos-run.js'), import('./mythos-button.js')]).then(([api, m]) => {
    if (typeof document !== 'undefined') m.startMythosButton({ api, scene, doc: document, w: window });
    api.sayInterrupted?.(); // a run a reload cut off
  }).catch(e => console.debug('[mythos] not started:', e));
  // #show_item:<item> in ink: the item's icon over the conversation for a moment
  import('./item-flash.js').then(m => {
    if (typeof document !== 'undefined') m.startItemFlash(document, window);
  }).catch(e => console.debug('[item-flash] not started:', e));

  // The torch switch: shown only while the player's room is dark enough for the phone torch to matter
  import('./torch-button.js').then(m => {
    if (typeof document !== 'undefined' && !window.__torchButtonDisabled) m.startTorchButton(document, window);
  }).catch(e => console.debug('[torch-button] not started:', e));

  // A click on a HUD control leaves focus where it was, so Space still jumps (hud-pointer-focus.js)
  import('./hud-pointer-focus.js').then(m => {
    if (typeof document !== 'undefined') m.startHudPointerFocus(document);
  }).catch(e => console.debug('[hud-pointer-focus] not started:', e));


  // The bag (inventory-bag.js): kit row, two pins, the Bag button and its panel, in every mission
  import('./inventory-bag.js').then(m => {
    if (typeof document !== 'undefined' && !window.__inventoryBagDisabled) m.startInventoryBag(document, window);
  }).catch(e => console.debug('[inventory-bag] not started:', e));

  // The clue achievement popup (a deduction case with cluePopup: true). Dynamic, like the casebook button.
  import('./clue-popup.js').then(m => {
    if (typeof document !== 'undefined' && !window.__cluePopupDisabled) m.startCluePopup(document, window);
  }).catch(e => console.debug('[clue-popup] not started:', e));

  return hud;
}
