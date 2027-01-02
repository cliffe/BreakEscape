/**
 * Game Over Screen
 * Displayed when player is knocked out (0 HP)
 */

import { CombatEvents } from '../events/combat-events.js';
import { isAppWindow, appHomeUrl, safeShellUrl } from '../utils/desktop-app.js';
import { markRespawn } from '../systems/player-health.js';
import { respawnCheckpointFor } from '../core/respawn-checkpoint.js';

export const DEFEATED_TEXT = 'You have been defeated';
export const RESPAWN_LABEL = 'Respawn';
export const RESPAWN_NOTE = 'Your progress is kept. You wake at the start.';
export const STORY_LINK_TEXT = 'Fights too hard? Turn on Story mode (lighter enemy damage).';
export const STORY_ON_TEXT = 'Story mode is on. It applies when you respawn. Press this to turn it off.';
/** A pointer press on a KO panel button counts only if it began this long after the panel appeared. */
export const PRESS_GUARD_MS = 400;
export const CLOCK_NOTE_PREFIX = 'The clock keeps running:';
export const RESPAWN_NOTE_CHECKPOINT = 'Your progress is kept. You wake nearby.';

/** The note for the Respawn button: "nearby" when combat.respawnCheckpoint will apply to the reload, else "at the start". */
export function respawnNote(scenario, globals) {
  return respawnCheckpointFor(scenario, globals, true) ? RESPAWN_NOTE_CHECKPOINT : RESPAWN_NOTE;
}

/**
 * The KO card's line about Block, or '' when it is not owed: only when a hostile NPC (not a bystander)
 * landed the knockout, the player never raised Block since the page loaded (Respawn reloads the page)
 * and the scenario has attacks on. A held block from the front takes at most a fifth of a punch
 * (npc-combat.js, fight-styles.js blockedHit; a boss's blockChip can only lower it).
 */
export function blockHintText({ cause, bystander, hasBlocked, attacksDisabled, touch } = {}) {
  if (!cause?.npcId || bystander === true || hasBlocked === true || attacksDisabled === true) return '';
  return `${touch ? 'Hold Block' : 'Hold Q to block'} when they swing: it stops most of the damage.`;
}

/**
 * "Knocked out by <name>." when the cause names someone, else the generic line. A role label that opens
 * with "The" or "One of" reads mid-sentence in lower case ("Knocked out by one of the circle."). "A" and
 * "An" are also first names ("An Nguyen"), so those are lowered only before a lower-case word ("A deep one")
 * or when the NPC is flagged `roleLabel: true` in the scenario (cause.roleLabel).
 */
export function knockoutMessage(cause) {
  const name = cause && typeof cause.name === 'string' ? cause.name.trim() : '';
  if (!name) return DEFEATED_TEXT;
  const re = cause.roleLabel === true ? /^(The|One|An|A)(?= )/ : /^(The|One(?= of )|An?(?= \p{Ll}))(?= )/u;
  const mid = name.replace(re, (w) => w.toLowerCase());
  return `Knocked out by ${mid}.`;
}

/**
 * The KO card's kept-damage line: shown when a hostile NPC keeps its damage on Respawn (the default;
 * keepDamageOnRespawn: false opts out) and is below its starting HP, so the player knows the respawn keeps
 * that damage. The scenario's hostile.keptDamageLine (unvoiced) is used when it has one; otherwise a plain UI
 * fallback names the NPC ("<displayName> is still hurt.", BE0 21 Dec), and with no name there is no line.
 * The first such NPC in scenario (registration) order gives the one line.
 * @param {Iterable<[string, object]>} behaviors npcId -> behaviour (config.hostileBase / config.hostile)
 * @param {{getState:Function}} sys the hostile system
 * @param {(npcId:string) => (string|undefined)} [nameOf] the NPC's display name, for the fallback
 * @returns {string} '' when none qualifies
 */
export function keptDamageLineFor(behaviors, sys, nameOf) {
  if (!behaviors || !sys?.getState) return '';
  for (const [npcId, beh] of behaviors) {
    const base = beh?.config?.hostileBase || beh?.config?.hostile;
    if (!base || base.keepDamageOnRespawn === false) continue;
    const st = sys.getState(npcId);
    if (!st || !st.isHostile || st.isKO) continue;
    const start = st.startHP > 0 ? st.startHP : st.maxHP;
    if (!(st.currentHP < start)) continue;
    const authored = typeof base.keptDamageLine === 'string' ? base.keptDamageLine.trim() : '';
    if (authored) return authored;
    const rawName = typeof nameOf === 'function' ? nameOf(npcId) : '';
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    // npcManager fills a missing displayName with the id: a raw id is no name. An NPC whose
    // displayName is its id on purpose gets no fallback either; it can author keptDamageLine.
    if (name && name !== npcId) return `${name} is still hurt.`;
  }
  return '';
}

/**
 * Give a KO panel button its action, guarded against taps left over from the fight. A pointer click counts
 * only if its pointerdown was on this button at least PRESS_GUARD_MS after the panel appeared. A click with no
 * press behind it (event.detail 0: Enter, Space, assistive tools) acts at once, but a key held down since the
 * fight (repeating keydown) is stopped from clicking. An ignored press does not give the button focus either.
 * @param {HTMLButtonElement} button
 * @param {() => void} action
 * @param {() => number} shownAt when the panel appeared, on the now() clock (Infinity before it has)
 * @param {() => number} [now]
 */
export function guardPress(button, action, shownAt, now = () => performance.now()) {
  let pressedAt = null;
  let freshKey = false;
  const tooEarly = (at) => !(at !== null && at >= shownAt() + PRESS_GUARD_MS);
  button.addEventListener('pointerdown', () => { pressedAt = now(); });
  button.addEventListener('pointercancel', () => { pressedAt = null; });
  // Focus from an ignored press would let a later Space or Enter use the button
  button.addEventListener('mousedown', (e) => { if (tooEarly(pressedAt)) e.preventDefault(); });
  button.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.repeat) e.preventDefault();
    else freshKey = true;
  });
  // Space clicks on release: a release whose press this button never saw must not click
  button.addEventListener('keyup', (e) => {
    if (e.key !== ' ') return;
    if (!freshKey) e.preventDefault();
    freshKey = false;
  });
  button.onclick = (e) => {
    const began = pressedAt;
    pressedAt = null;
    if (e && e.detail !== 0 && tooEarly(began)) return;
    action();
  };
}

export class GameOverScreen {
  constructor() {
    this.overlay = null;
    this.isShowing = false;
    this.shownAt = Infinity;

    this.createUI();
    this.setupEventListeners();

    console.log('✅ Game over screen initialized');
  }

  createUI() {
    // Create overlay
    this.overlay = document.createElement('div');
    this.overlay.id = 'game-over-screen';
    this.overlay.setAttribute('data-blocks-ring', '');   // hidden (display:none) until the KO shows
    this.overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.9);
      display: none;
      justify-content: center;
      align-items: center;
      z-index: 10000;
      flex-direction: column;
      gap: 30px;
    `;

    // Title
    const title = document.createElement('h1');
    title.textContent = 'KNOCKED OUT';
    title.style.cssText = `
      color: #ff0000;
      font-size: 48px;
      font-family: 'Press Start 2P', monospace;
      font-weight: normal;
      margin: 0;
      text-shadow: 4px 4px 8px rgba(0, 0, 0, 0.8);
      animation: pulse 2s infinite;
    `;

    // Message
    const message = document.createElement('p');
    message.textContent = DEFEATED_TEXT;
    this.message = message;
    message.style.cssText = `
      color: #ffffff;
      font-size: 24px;
      font-family: 'VT323', monospace;
      margin: 0;
    `;

    // Buttons container
    const buttonsContainer = document.createElement('div');
    buttonsContainer.style.cssText = `
      display: flex;
      gap: 20px;
    `;

    // Respawn button
    const restartBtn = document.createElement('button');
    restartBtn.textContent = RESPAWN_LABEL;
    restartBtn.id = 'game-over-respawn-btn';
    restartBtn.style.cssText = `
      padding: 15px 40px;
      font-size: 20px;
      font-family: 'VT323', monospace;
      background: #4CAF50;
      color: white;
      border: none;
      cursor: pointer;
      transition: background 0.3s;
    `;
    restartBtn.onmouseover = () => restartBtn.style.background = '#45a049';
    restartBtn.onmouseout = () => restartBtn.style.background = '#4CAF50';
    guardPress(restartBtn, () => this.restart(), () => this.shownAt);

    // Main menu button
    const menuBtn = document.createElement('button');
    menuBtn.textContent = 'Main Menu';
    menuBtn.style.cssText = `
      padding: 15px 40px;
      font-size: 20px;
      font-family: 'VT323', monospace;
      background: #555;
      color: white;
      border: none;
      cursor: pointer;
      transition: background 0.3s;
    `;
    menuBtn.onmouseover = () => menuBtn.style.background = '#666';
    menuBtn.onmouseout = () => menuBtn.style.background = '#555';
    guardPress(menuBtn, () => this.mainMenu(), () => this.shownAt);

    buttonsContainer.appendChild(restartBtn);
    buttonsContainer.appendChild(menuBtn);

    // The kept-damage line (textContent only; filled in show()), directly under "Knocked out by …"
    const kept = document.createElement('p');
    kept.id = 'game-over-kept-damage';
    kept.style.cssText = `
      color: #c9a0e8;
      font-size: 20px;
      font-family: 'VT323', monospace;
      margin: 0;
      display: none;
    `;
    this.keptLine = kept;

    this.overlay.appendChild(title);
    this.overlay.appendChild(message);
    this.overlay.appendChild(kept);

    // What Block does, for a player knocked out without ever raising it (filled in show())
    const blockHint = document.createElement('p');
    blockHint.id = 'game-over-block-hint';
    blockHint.style.cssText = `
      color: #ffffff;
      font-size: 20px;
      font-family: 'VT323', monospace;
      margin: 0;
      display: none;
    `;
    this.blockHint = blockHint;
    this.overlay.appendChild(blockHint);
    this.overlay.appendChild(buttonsContainer);

    // What Respawn does, so it is not mistaken for a wipe (the resume screen's Start over is)
    const note = document.createElement('p');
    note.id = 'game-over-respawn-note';
    note.textContent = RESPAWN_NOTE;
    note.style.cssText = `
      color: #aaaaaa;
      font-size: 20px;
      font-family: 'VT323', monospace;
      margin: 0;
    `;
    this.overlay.appendChild(note);

    // Any scenario clock on the HUD keeps running under this screen: say so, with the time left now
    const clockNote = document.createElement('p');
    clockNote.id = 'game-over-clock-note';
    clockNote.style.cssText = `
      color: #ffb74d;
      font-size: 20px;
      font-family: 'VT323', monospace;
      margin: 0;
      display: none;
    `;
    this.clockNote = clockNote;
    this.overlay.appendChild(clockNote);

    // One line that switches the Story fight difficulty on and off (display setting; applies from the respawn). textContent only.
    const storyLink = document.createElement('button');
    storyLink.id = 'game-over-story-link';
    storyLink.type = 'button';
    storyLink.textContent = STORY_LINK_TEXT;
    storyLink.style.cssText = `
      background: none;
      border: none;
      padding: 0;
      color: #8ab4f8;
      text-decoration: underline;
      font-size: 20px;
      font-family: 'VT323', monospace;
      cursor: pointer;
    `;
    guardPress(storyLink, () => {
      window.beSetStoryMode?.(window.beStoryMode !== true);
      this.renderStoryLink();
    }, () => this.shownAt);
    this.storyLink = storyLink;
    this.overlay.appendChild(storyLink);

    // Add CSS animation for pulse
    const style = document.createElement('style');
    style.textContent = `
      @keyframes pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.8; transform: scale(1.05); }
      }
      /* A short screen (a phone on its side): tighter sizes, so every line of the card fits; should it still
         not (a long kept-damage line, two clocks), the card scrolls and the title stays reachable */
      @media (max-height: 500px) {
        #game-over-screen {
          gap: 8px !important;
          box-sizing: border-box;
          padding: 8px;
          overflow-y: auto;
          overscroll-behavior: contain;
          touch-action: pan-y;
          justify-content: flex-start !important;
          justify-content: safe center !important;
          text-align: center;
        }
        #game-over-screen > * { flex-shrink: 0; }
        #game-over-screen h1 { font-size: 32px !important; line-height: 40px; }
        #game-over-screen p, #game-over-story-link { line-height: 20px; }
        #game-over-screen p { font-size: 20px !important; }
        #game-over-respawn-btn, #game-over-respawn-btn + button { padding: 4px 32px !important; line-height: 20px; }
      }
    `;
    document.head.appendChild(style);

    document.body.appendChild(this.overlay);
  }

  setupEventListeners() {
    if (!window.eventDispatcher) {
      console.warn('Event dispatcher not found');
      return;
    }

    // Listen for player KO
    window.eventDispatcher.on(CombatEvents.PLAYER_KO, (payload) => {
      // Who did it, when the hit said (player-health.js); textContent only, names are scenario data
      this.message.textContent = knockoutMessage(payload?.cause);
      this.lastCause = payload?.cause || null;
      // Toasts wait from now until Respawn (systems/notifications.js)
      window.holdToastsForKnockout?.();
      // Add 1 second delay before showing game over screen
      setTimeout(() => {
        this.show();
      }, 1000);
    });
  }

  /**
   * Whether the Story link can change anything: not when the fight is already story (the toggle is on, the
   * scenario is a story one such as m01, m02 or a lab), and not when a bystander landed the knockout (a
   * bystander's damage is never scaled).
   */
  storyModeWouldHelp() {
    if (window.beStoryMode === true) return false;
    const sys = window.npcHostileSystem;
    if (sys?.fightDifficulty?.() === 'story') return false;
    const npcId = this.lastCause?.npcId;
    if (npcId && sys?.getState?.(npcId)?.bystander === true) return false;
    return true;
  }

  /** Write the Story line's state in words. */
  renderStoryLink() {
    const storyLink = this.storyLink;
    if (!storyLink) return;
    const on = window.beStoryMode === true;
    if (on) storyLink.textContent = STORY_ON_TEXT;
    else storyLink.textContent = STORY_LINK_TEXT;
  }

  /** Rewrite the "clock keeps running" line from the live HUD clocks (hidden when none run). */
  refreshClockNote() {
    if (!this.clockNote) return;
    const lines = window.scenarioTimerUI?.runningClockLines?.() || [];
    this.clockNote.textContent = lines.length ? `${CLOCK_NOTE_PREFIX} ${lines.join(', ')}.` : '';
    this.clockNote.style.display = lines.length ? '' : 'none';
  }

  show() {
    if (!this.isShowing) {
      const note = this.overlay.querySelector('#game-over-respawn-note');
      if (note) note.textContent = respawnNote(window.gameScenario, window.gameState?.globalVariables);
      if (this.keptLine) {
        const line = keptDamageLineFor(window.npcBehaviorManager?.behaviors, window.npcHostileSystem, (id) => window.npcManager?.getNPC?.(id)?.displayName);
        this.keptLine.textContent = line;
        this.keptLine.style.display = line ? '' : 'none';
      }
      if (this.blockHint) {
        const npcId = this.lastCause?.npcId;
        const hint = blockHintText({
          cause: this.lastCause,
          bystander: !!npcId && window.npcHostileSystem?.getState?.(npcId)?.bystander === true,
          hasBlocked: window.playerCombat?.hasBlocked === true,
          attacksDisabled: window.gameScenario?.disableAttacks === true,
          touch: window.getTutorialManager?.()?.touchFirst === true
        });
        this.blockHint.textContent = hint;
        this.blockHint.style.display = hint ? '' : 'none';
      }
      this.refreshClockNote();
      // The clocks keep running under this screen, so the note follows them
      clearInterval(this.clockNoteTimer);
      this.clockNoteTimer = setInterval(() => this.refreshClockNote(), 500);
      this.clockNoteTimer?.unref?.();  // node tests: never keep the process alive
      if (this.storyLink) {
        this.renderStoryLink();
        this.storyLink.style.display = this.storyModeWouldHelp() ? '' : 'none';
      }
      this.overlay.style.display = 'flex';
      this.shownAt = performance.now();
      this.isShowing = true;

      // Close anything opened in the second since the knockout, so nothing
      // runs under this screen (m04 confirmation R2 N1)
      window.closeMinigameForKnockout?.();

      // Disable player movement
      if (window.player) {
        window.player.disableMovement = true;
      }
    }
  }

  /**
   * The fight marks drawn over the world (health and influence bars, the attack "!" and ring, area rings,
   * damage numbers, the first-fight hint) would show through this screen's backdrop, behind its text.
   * core/game.js calls this each frame after those systems have redrawn. Drawing only; nothing to restore,
   * since Respawn reloads the page.
   */
  hideFightMarks(win = window) {
    if (!this.isShowing) return;
    const off = (o) => o?.setVisible?.(false);
    win.npcHealthBars?.healthBars?.forEach((hb) => off(hb.graphics));
    win.npcInfluencePips?.pips?.forEach((pip) => off(pip.graphics));
    win.npcInfluencePips?.marks?.forEach((mark) => off(mark.text));
    win.attackTelegraph?.activeTelegraphs?.forEach((t) => { off(t.indicator); off(t.dangerCircle); });
    win.npcGuardLook?.marks?.forEach((m) => off(m.g));
    win.damageNumbers?.active?.forEach((item) => off(item.text));
    win.npcAreaAttacks?.deps?.view?.tells?.forEach((t) => { off(t.edge); off(t.fill); });
    const hint = win.document?.getElementById?.('combat-hint');
    if (hint) hint.style.visibility = 'hidden';
  }

  hide() {
    clearInterval(this.clockNoteTimer);
    this.clockNoteTimer = null;
    if (this.isShowing) {
      this.overlay.style.display = 'none';
      this.isShowing = false;
    }
  }

  async restart() {
    // reset() below clears the KO, but the reload is up to 2 s later (the sync). Scripted
    // conversations stay held until then (npc-manager.js _koHold): one opened in that window would
    // leave the saved hold and be lost with the page. In memory only, never saved.
    window.breakEscapeRespawning = true;
    // Full health, saved with the reset below, so the reload doesn't bring back
    // the HP from before the knockout (m05 E6)
    if (window.playerHealth) {
      window.playerHealth.reset();
    }
    // ...and marked, so the reload is full health even if that sync is late (player-health.js)
    markRespawn();

    // Hostile NPCs that aren't knocked out calm down and go back to their posts
    // (7.1d): the reset is saved before the reload, so the player doesn't wake
    // up beside an NPC still swinging at them
    try { window.npcHostileSystem?.resetHostilesForRespawn?.(); } catch (err) { console.warn('Respawn hostility reset failed:', err); }
    try {
      if (window.stateSync?.sync) {
        await Promise.race([
          window.stateSync.sync(),
          new Promise(resolve => setTimeout(resolve, 2000))
        ]);
      }
    } catch (err) {
      console.warn('Respawn sync failed:', err);
    }

    // Keep the unread toasts across the reload (after the sync, so its messages are in too)
    try { window.saveKnockoutToasts?.(); } catch (err) { console.warn('Respawn toasts not kept:', err); }

    // Re-enable player movement
    if (window.player) {
      window.player.disableMovement = false;
    }

    // Hide game over screen
    this.hide();

    // Reload the page to restart. skip_resume=1 stops show.html.erb opening the
    // "Resume session?" / "Other sessions" overlay: the player just chose Respawn, and
    // a plain reload has saved progress, so the overlay would otherwise appear.
    const url = new URL(window.location.href);
    url.searchParams.set('skip_resume', '1');
    window.location.href = url.toString();
    // In case the page is still here (a navigation that never happened): let conversations open again
    setTimeout(() => { window.breakEscapeRespawning = false; }, 30000)?.unref?.();
  }

  mainMenu() {
    // Navigate to scenario select or main menu. A host game shell names its own menu (the game
    // runs in the shell's tab). The Hacktivity desktop app has no missions page for players: the
    // host's root sends it back to its game's event page.
    const shellMenu = safeShellUrl(window.breakEscapeConfig?.shellMenuUrl);
    if (shellMenu) {
        window.location.href = shellMenu;
        return;
    }
    if (isAppWindow(window)) {
        window.location.href = appHomeUrl(window);
        return;
    }
    window.location.href = '/break_escape/missions';
  }

  destroy() {
    if (this.overlay && this.overlay.parentNode) {
      this.overlay.parentNode.removeChild(this.overlay);
    }
  }
}
