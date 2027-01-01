import { COMBAT_CONFIG } from '../config/combat-config.js';
import { CombatEvents } from '../events/combat-events.js';
import { closeMinigameOnDamage } from './player-damage-interrupt.js';

let state = null;

function createInitialState() {
  return {
    currentHP: COMBAT_CONFIG.player.maxHP,
    maxHP: COMBAT_CONFIG.player.maxHP,
    isKO: false
  };
}

export function initPlayerHealth() {
  state = createInitialState();
  console.log('✅ Player health system initialized');

  return {
    getHP: () => state.currentHP,
    getMaxHP: () => state.maxHP,
    isKO: () => state.isKO,
    damage: (amount, source) => damagePlayer(amount, source),
    heal: (amount) => healPlayer(amount),
    reset: () => { state = createInitialState(); },
    showDown: () => showPlayerDown(),
    exportState: () => exportPlayerHealth(),
    restore: (saved) => restorePlayerHealth(saved)
  };
}

/**
 * { hp, maxHP } for the server (state-sync.js playerHealth), so a reload
 * mid-fight is no longer a free full heal (m05 E6, user 2026-10-17).
 */
export function exportPlayerHealth() {
  if (!state) return null;
  return { hp: state.currentHP, maxHP: state.maxHP };
}

/**
 * Restore HP saved before a reload (savedPlayerHealth, game.js). A save at 0 HP
 * (a knockout) or anything invalid gives full health: the player wakes up. The
 * saved fraction of health is kept if the configured max HP has changed.
 * @param {{hp:number, maxHP:number}} saved
 * @returns {boolean} true if HP was set below full
 */
export function restorePlayerHealth(saved) {
  if (!state) return false;
  state = createInitialState();
  // Respawn (the KO screen) asked for full health: the reload must not bring back a
  // mid-fight save that its own sync did not overwrite in time (L7 Part 5: 65 HP)
  if (takeRespawnMark()) return false;
  if (!saved || typeof saved !== 'object') return false;
  const { hp, maxHP } = saved;
  if (!Number.isFinite(hp) || !Number.isFinite(maxHP) || maxHP <= 0 || hp <= 0 || hp >= maxHP) {
    return false;
  }
  const restored = maxHP === state.maxHP ? hp : Math.round((hp / maxHP) * state.maxHP);
  state.currentHP = Math.max(1, Math.min(state.maxHP, restored));
  if (state.currentHP >= state.maxHP) return false;
  console.log(`❤️ Restored player HP: ${state.currentHP}/${state.maxHP}`);
  return true;
}

/**
 * Who or what dealt a hit, kept to plain strings for the KO screen ("Knocked out by <name>").
 * `source` is { npcId, name } from an attacking NPC; anything else (or no name) gives null.
 */
export function normaliseDamageSource(source) {
  if (!source || typeof source !== 'object') return null;
  const clean = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '');
  const name = clean(source.name);
  const npcId = clean(source.npcId);
  if (!name) return null;
  // roleLabel: the NPC is named by a role ("An informant"), so the KO line may lower its article
  return source.roleLabel === true ? { npcId: npcId || null, name, roleLabel: true } : { npcId: npcId || null, name };
}

function damagePlayer(amount, source) {
  if (!state) {
    console.error('Player health not initialized');
    return false;
  }

  if (typeof amount !== 'number' || amount < 0) {
    console.error('Invalid damage amount:', amount);
    return false;
  }

  const oldHP = state.currentHP;
  state.currentHP = Math.max(0, state.currentHP - amount);

  // Emit HP changed event
  if (window.eventDispatcher) {
    window.eventDispatcher.emit(CombatEvents.PLAYER_HP_CHANGED, {
      hp: state.currentHP,
      maxHP: state.maxHP,
      delta: -amount
    });
  }

  // Mark the knockout before closing the open minigame: its onComplete can open
  // another (the notepad returns to the phone), and startMinigame refuses only
  // once isKO is set (m04 confirmation R2 N1)
  const knockedOut = state.currentHP <= 0 && !state.isKO;
  if (knockedOut) state.isKO = true;

  // Taking damage closes any open minigame so the player can respond (the
  // phone closes on the first hit of a fight, stays open if it was opened mid-fight unless the hit
  // is a knockout or low: player-damage-interrupt.js)
  // attackerId: who struck, so a lock panel can refuse to start while that attacker is still up (fightRefusesLock)
  closeMinigameOnDamage(amount, { ko: state.currentHP <= 0, attackerId: source?.npcId });

  // Check for KO
  if (knockedOut) {

    // Play death animation
    if (window.player) {
      playPlayerDeathAnimation();
    }

    // Play KO sounds: Wilhelm scream then body fall
    if (window.soundManager) {
      window.soundManager.play('wilhelm_scream');
      window.soundManager.play('body_fall', { delay: 400 });
    }

    if (window.eventDispatcher) {
      window.eventDispatcher.emit(CombatEvents.PLAYER_KO, { cause: normaliseDamageSource(source) });
    }
  }

  console.log(`Player HP: ${oldHP} → ${state.currentHP}`);
  return true;
}

// How far the fallen body is drawn below the standing one (originY, ~32px of the 80px frame)
const DOWN_ORIGIN_SHIFT = 0.4;

const COMPASS_BY_DIRECTION = {
  'down': 'south',
  'up': 'north',
  'left': 'west',
  'right': 'east',
  'down-left': 'south-west',
  'down-right': 'south-east',
  'up-left': 'north-west',
  'up-right': 'north-east'
};

function deathAnimKeyFor(player) {
  return `falling-back-death_${COMPASS_BY_DIRECTION[player.lastDirection || 'down'] || 'south'}`;
}

/**
 * Lay the knocked-out player down: the fall's last frame, on whatever atlas the fall animation
 * now uses (core/player.js calls this after an avatar change).
 * @returns {boolean} true if the body was posed
 */
function showPlayerDown() {
  const player = window.player;
  if (!player?.scene || !state?.isKO) return false;
  const key = deathAnimKeyFor(player);
  const frames = player.scene.anims.get?.(key)?.frames;
  const last = frames?.[frames.length - 1];
  if (!last) return false;
  player.off('animationupdate');
  player.anims.play(key);
  player.anims.stop();
  player.setTexture(last.textureKey, last.textureFrame);
  const standing = player.standingOriginY ??= player.originY;
  player.setOrigin(player.originX, standing - DOWN_ORIGIN_SHIFT);
  return true;
}

/**
 * Play death animation for player
 */
function playPlayerDeathAnimation() {
  const player = window.player;
  if (!player || !player.scene) return;

  // Check if player uses atlas-based animations
  const texture = player.scene.textures.get(player.texture.key);
  const frames = texture ? texture.getFrameNames() : [];
  const isAtlas = frames.length > 0 && typeof frames[0] === 'string' && frames[0].includes('_frame_');
  
  if (isAtlas) {
    // Try atlas-based death animations
    const deathAnimKey = deathAnimKeyFor(player);
    
    if (player.scene.anims.exists(deathAnimKey)) {
      // Store original origin for visual shift
      const originalOriginY = player.standingOriginY ??= player.originY;
      
      // Add animation update listener to progressively shift visual display downward
      player.on('animationupdate', (anim, frame) => {
        if (anim.key === deathAnimKey) {
          // Calculate progress through animation (0 to 1)
          const totalFrames = anim.getTotalFrames();
          const currentFrame = frame.index;
          const progress = currentFrame / totalFrames;
          
          // Shift player's visual display downward by adjusting origin
          // Decrease originY by ~0.4 to shift texture down (~32px for 80px sprite)
          const originOffset = progress * DOWN_ORIGIN_SHIFT;
          player.setOrigin(player.originX, originalOriginY - originOffset);
        }
      });
      
      // Clean up listener when animation completes
      player.once('animationcomplete', (anim) => {
        if (anim.key === deathAnimKey) {
          player.off('animationupdate');
          // Origin stays shifted - defeated player appears lower but depth unchanged
        }
      });
      
      player.play(deathAnimKey);
      console.log(`💀 Playing player death animation: ${deathAnimKey}`);
    } else {
      console.warn(`⚠️ Death animation not found: ${deathAnimKey}`);
      // Log available death animations for debugging
      const deathAnims = Object.keys(player.scene.anims.anims.entries)
        .filter(key => key.includes('falling-back-death'));
      if (deathAnims.length > 0) {
        console.log(`   Available death animations: ${deathAnims.join(', ')}`);
      }
    }
  }
  
  // Disable player physics body to prevent further movement
  if (player.body) {
    player.body.setVelocity(0, 0);
    // Don't disable body entirely to keep collision detection for NPCs
  }
}

function healPlayer(amount) {
  if (!state) return false;

  const oldHP = state.currentHP;
  state.currentHP = Math.min(state.maxHP, state.currentHP + amount);

  if (window.eventDispatcher) {
    window.eventDispatcher.emit(CombatEvents.PLAYER_HP_CHANGED, {
      hp: state.currentHP,
      maxHP: state.maxHP,
      delta: amount
    });
  }

  console.log(`Player HP: ${oldHP} → ${state.currentHP}`);
  return true;
}

// The KO screen's Respawn marks the reload that follows it, per game, in sessionStorage.
// Respawn resets HP and syncs before reloading, but it waits at most 2 s for the sync
// (game-over-screen.js), and a sync still queued behind a slow one is lost with the
// page: the server then hands back the HP of the last save, taken mid-fight (L7 live
// runs, 3 Dec: every respawn came back at 65). The mark makes the reload full health.
const RESPAWN_MARK = 'break_escape_respawn_full_hp';

function sessionStore(storage) {
  if (storage) return storage;
  try { return globalThis.sessionStorage || null; } catch (e) { return null; }
}

function currentGameId(gameId) {
  if (gameId !== undefined && gameId !== null) return String(gameId);
  const id = globalThis.window?.breakEscapeConfig?.gameId;
  return id === undefined || id === null ? null : String(id);
}

/** Mark the next load of this game as a respawn (full health). */
export function markRespawn(storage = null, gameId = null) {
  const store = sessionStore(storage);
  const id = currentGameId(gameId);
  if (!store || !id) return false;
  // Read by npc-behavior.js (npc-chase-leash.js RESPAWN_GRACE_KEY): bosses hold back for a moment
  try { store.setItem('break_escape_respawn_grace', id); } catch (e) { /* no grace */ }
  try { store.setItem(RESPAWN_MARK, id); return true; } catch (e) { return false; }
}

/** True if this load follows a respawn of this game; the mark is left for takeRespawnMark. */
export function peekRespawnMark(storage = null, gameId = null) {
  const store = sessionStore(storage);
  const id = currentGameId(gameId);
  if (!store || !id) return false;
  try { return store.getItem(RESPAWN_MARK) === id; } catch (e) { return false; }
}

/** True once if this load follows a respawn of this game; the mark is cleared either way. */
export function takeRespawnMark(storage = null, gameId = null) {
  const store = sessionStore(storage);
  const id = currentGameId(gameId);
  if (!store) return false;
  let marked = null;
  try { marked = store.getItem(RESPAWN_MARK); store.removeItem(RESPAWN_MARK); } catch (e) { return false; }
  return !!id && marked === id;
}
