/**
 * NPCLazyLoader - Loads NPCs per-room on demand
 * Loads NPC Ink stories via Rails API endpoint
 * Uses in-memory caching only (no persistent storage between sessions)
 */
import { ensureCharacterTextures, spriteKeysForNPCs, collectCharacterSprites } from './character-textures.js';
import { avoidPlayerLookalike } from '../utils/npc-lookalike.js';
import { chosenPlayerSprite } from '../utils/player-avatar.js';
import { headlessNpcRecords } from './scenario-npc-records.js';

export default class NPCLazyLoader {
  constructor(npcManager) {
    this.npcManager = npcManager;
    this.loadedRooms = new Set();
    this.storyCache = new Map(); // In-memory cache for current session only
    this.gameId = window.breakEscapeConfig?.gameId;
    if (!this.gameId) {
      console.warn('⚠️ NPCLazyLoader: gameId not found in window.breakEscapeConfig');
    }
  }

  /**
   * Set the Phaser scene used to load character atlases on demand.
   * Called from game.js create(); the loader is constructed before the scene exists.
   * @param {Phaser.Scene} scene
   */
  setScene(scene) {
    this.scene = scene;
  }

  /**
   * Load all NPCs for a specific room
   * @param {string} roomId - Room identifier
   * @param {object} roomData - Room data containing npcs array
   * @returns {Promise<void>}
   */
  async loadNPCsForRoom(roomId, roomData) {
    // Skip if already loaded or no NPCs
    if (this.loadedRooms.has(roomId) || !roomData?.npcs?.length) {
      return;
    }
    // Two loads of one room can overlap (a door and an NPC's patrol both ask for it);
    // loadedRooms is only set once the stories arrive, so share the first load rather
    // than registering every NPC in the room twice (E21).
    this.inFlightRooms = this.inFlightRooms || new Map();
    if (this.inFlightRooms.has(roomId)) {
      return this.inFlightRooms.get(roomId);
    }
    const load = this._loadNPCsForRoom(roomId, roomData);
    this.inFlightRooms.set(roomId, load);
    try {
      return await load;
    } finally {
      this.inFlightRooms.delete(roomId);
    }
  }

  /**
   * Warm what loadNPCsForRoom reads (ink stories, character textures) without registering anyone,
   * so a later loadNPCsForRoom has nothing left to wait for. Room preload fetches here, outside
   * its build slot. Never throws; shares an in-flight prefetch of the same room.
   * @param {string} roomId
   * @param {object} roomData
   * @returns {Promise<void>}
   */
  async prefetchForRoom(roomId, roomData) {
    if (this.loadedRooms.has(roomId) || !roomData?.npcs?.length) return;
    this.prefetching = this.prefetching || new Map();
    if (!this.prefetching.has(roomId)) {
      const p = this._prefetch(roomId, roomData).catch(err => {
        console.error(`Prefetch for room ${roomId} failed: ${err.message}`);
      }).finally(() => this.prefetching.delete(roomId));
      this.prefetching.set(roomId, p);
    }
    return this.prefetching.get(roomId);
  }

  /** True when a story this room's NPCs name is not cached yet (a prefetch failed or was evicted). */
  prefetchIncomplete(roomData) {
    return (roomData?.npcs || []).some(npc => npc.storyPath && !this.storyCache.has(npc.storyPath));
  }

  async _prefetch(roomId, roomData) {
    // Separate NPCs with and without story paths
    const npcsWithStories = roomData.npcs.filter(npc => npc.storyPath && !this.storyCache.has(npc.storyPath));
    const npcsWithoutStories = roomData.npcs.filter(npc => !npc.storyPath);
    
    if (npcsWithoutStories.length > 0) {
      console.log(`⚠️  ${npcsWithoutStories.length} NPCs have no storyPath: ${npcsWithoutStories.map(n => n.id).join(', ')}`);
    }
    
    // Load all Ink stories in parallel (optimization)
    const storyPromises = npcsWithStories
      .map(npc => this._loadStory(npc.id, npc.storyPath).catch(err => {
        // Don't throw - log and continue so other NPCs can be registered
        console.error(`⚠️  Failed to load story for ${npc.id}: ${err.message}`);
        return null;
      }));
    
    if (storyPromises.length > 0) {
      console.log(`📖 Loading ${storyPromises.length} Ink stories for room ${roomId}`);
    }

    // P5-4: an NPC wearing the player's chosen avatar swaps to a free stock sprite (and its
    // stock portrait), so the learner and the host are never twins. The player's choice stands.
    const swapped = avoidPlayerLookalike(roomData.npcs, chosenPlayerSprite(),
      collectCharacterSprites(window.gameScenario || {}));
    if (swapped.length) console.log(`🎭 Swapped look-alike NPC sprite(s) away from the player's avatar: ${swapped.join(', ')}`);

    // Character atlases are preloaded from the scenario's characterSprites list.
    // This loads any the list missed, alongside the stories, before sprites are made.
    // window.game is the Phaser.Game until game.js create() swaps in the scene itself
    const scene = this.scene || (window.game?.load ? window.game : window.game?.scene?.scenes?.[0]);
    const texturePromise = scene
      ? ensureCharacterTextures(scene, spriteKeysForNPCs(roomData.npcs))
      : Promise.resolve();

    await Promise.all([...storyPromises, texturePromise]);
  }

  async _loadNPCsForRoom(roomId, roomData) {
    console.log(`📦 Loading ${roomData.npcs.length} NPCs for room ${roomId}`);
    // A prefetch of this room may be in flight: share it rather than fetching twice
    await (this.prefetching?.get(roomId) || this._prefetch(roomId, roomData));
    
    // Register NPCs (synchronous now that stories are cached)
    for (const npcDef of roomData.npcs) {
      npcDef.roomId = roomId;  // Add roomId for compatibility
      
      // registerNPC accepts either registerNPC(id, opts) or registerNPC({ id, ...opts })
      // We use the second form - passing the full object
      this.npcManager.registerNPC(npcDef);
      console.log(`✅ Registered NPC: ${npcDef.id} (${npcDef.npcType}) in room ${roomId}`);
      // NPC needs (npc-needs.js): no-op for NPCs without a needs/interests block
      window.npcNeedsSystem?.register?.(npcDef.id);
      
      // Check if NPC was defeated in a previous session (isKO state persisted)
      if (npcDef.isKO === true && window.npcHostileSystem) {
        console.log(`💀 NPC ${npcDef.id} has persisted KO state from server - restoring hostile state`);
        
        // Restore hostile state with KO status
        const npcState = window.npcHostileSystem.getState(npcDef.id);
        npcState.isKO = true;
        npcState.currentHP = npcDef.currentHP || 0;
        npcState.isHostile = true; // Mark as hostile so behavior system knows it's combat-related
        
        // Note: When sprite is created, it will check isKO and render death animation
      }
    }
    
    this.loadedRooms.add(roomId);
  }

  /**
   * Register the scenario's headless NPC records (social.characters.*.emailRecord,
   * data contract 00 S8) at game start: no room, no sprite. Their stories load on
   * first use, through the same ink endpoint as room NPCs. A scenario with no
   * `social` key registers nothing.
   * @param {object} scenario - the bootstrap scenario (window.gameScenario)
   * @returns {string[]} ids registered
   */
  registerHeadlessRecords(scenario) {
    const registered = [];
    for (const record of headlessNpcRecords(scenario)) {
      // A room NPC already registered under this id keeps it (the server's
      // scenario_npc_records drops the clashing record the same way)
      if (this.npcManager.getNPC?.(record.id)) continue;
      this.npcManager.registerNPC(record);
      registered.push(record.id);
    }
    if (registered.length) {
      console.log(`✅ Registered ${registered.length} headless NPC record(s): ${registered.join(', ')}`);
    }
    return registered;
  }

  /**
   * Load an Ink story file from Rails API endpoint
   * Caches in memory for current session only
   * @private
   */
  async _loadStory(npcId, storyPath) {
    try {
      if (!this.gameId) {
        throw new Error('Game ID not configured - cannot load story from server');
      }
      
      // Use Rails API endpoint: GET /games/:id/ink?npc=:npc_id
      const endpoint = `/break_escape/games/${this.gameId}/ink?npc=${encodeURIComponent(npcId)}`;
      
      const response = await fetch(endpoint);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const story = await response.json();
      
      // Store in memory for this session only
      this.storyCache.set(storyPath, story);
      console.log(`✅ Loaded story: ${storyPath}`);
    } catch (error) {
      console.error(`❌ Failed to load story: ${storyPath}`, error);
      throw error; // Re-throw to allow caller to handle
    }
  }

  /**
   * Get cached story (used by NPCManager if needed)
   * @param {string} storyPath - Path to story file
   * @returns {object|null} Story JSON or null if not cached
   */
  getCachedStory(storyPath) {
    return this.storyCache.get(storyPath) || null;
  }
}

