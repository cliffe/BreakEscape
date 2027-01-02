/**
 * PhoneChatConversation - Ink Story Management
 * 
 * Manages Ink story execution for NPC conversations, interfacing with InkEngine.
 * Handles story loading, continuation, choices, and state management.
 * 
 * @module phone-chat-conversation
 */

import { phoneStepLines, callStartKnots, classifyPhoneLine } from './phone-chat-speaker.js';

// A preload in progress, per NPC entry. The inventory (on pickup) and the phone-chat
// minigame (on open) both preload; a second caller waits for the first instead of
// running its own copy and adding the opening twice (E1).
const openingPreloads = new WeakMap();

/**
 * Is a hostile NPC in the player's room right now?
 *
 * A chasing hostile moves only its behaviour record's room; the NPC data's roomId keeps the
 * authored room. So the room comes from the behaviour record, falling back to the NPC data when
 * there is none. Hostile and knocked-out come from the hostile system (isNPCHostile, which has no
 * side effects). Hidden NPCs (a setVisible false, or initiallyHidden never revealed) do not count.
 * Pure: every dependency is passed in, and it never throws.
 *
 * @param {Object} o
 * @param {Array} o.npcs - NPC entries (npcManager.getAllNPCs())
 * @param {{getBehavior: Function}} o.behaviors - npcBehaviorManager
 * @param {{isNPCHostile: Function, isNPCKO: Function}} o.hostileSystem
 * @param {string} o.playerRoom
 * @param {Map} [o.roomBounds] - pathfindingManager.roomBounds; with it the room is worked out from where the NPC stands now
 * @param {Function} [o.owns] - window.roomOwnsPoint
 * @param {string} [o.who] - '' for any hostile, or one NPC id
 * @returns {boolean}
 */
function roomFromPosition(behavior, roomBounds, owns) {
    try {
        if (!roomBounds || typeof behavior?.npcBodyPos !== 'function') return null;
        const { x, y } = behavior.npcBodyPos();
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        let found = null;
        for (const [id, b] of roomBounds) {
            if (!(x >= b.worldX && x <= b.worldX + b.mapWidth * 32 && y >= b.worldY && y <= b.worldY + b.mapHeight * 32)) continue;
            if (typeof owns !== 'function' || owns(id, x, y)) return id;
            if (found === null) found = id;
        }
        return found;
    } catch (e) {
        return null;
    }
}

export function hostileInPlayerRoom({ npcs, behaviors, hostileSystem, playerRoom, who, roomBounds, owns } = {}) {
    try {
        if (!npcs || !behaviors || !hostileSystem || !playerRoom) return false;
        const wanted = typeof who === 'string' ? who : '';
        for (const npc of npcs) {
            if (!npc || !npc.id) continue;
            if (wanted && npc.id !== wanted) continue;
            if (!hostileSystem.isNPCHostile(npc.id)) continue;
            if (hostileSystem.isNPCKO?.(npc.id)) continue;
            if (npc.isVisible === false) continue;
            if (npc.behavior?.initiallyHidden === true && npc.isVisible !== true) continue;
            const behavior = behaviors.getBehavior?.(npc.id);
            // Where the NPC stands now (the behaviour's room is only refreshed on its own update tick,
            // so it can lag a frame or more behind a guard that has just crossed a door)
            const room = roomFromPosition(behavior, roomBounds, owns) ?? behavior?.roomId ?? npc.roomId;
            if (room === playerRoom) return true;
        }
        return false;
    } catch (e) {
        return false;
    }
}

export default class PhoneChatConversation {
    /**
     * Create a PhoneChatConversation instance
     * @param {string} npcId - NPC identifier
     * @param {Object} npcManager - NPCManager instance
     * @param {Object} inkEngine - InkEngine instance
     */
    constructor(npcId, npcManager, inkEngine) {
        if (!npcId) {
            throw new Error('PhoneChatConversation requires an npcId');
        }
        
        if (!npcManager) {
            throw new Error('PhoneChatConversation requires an npcManager instance');
        }
        
        if (!inkEngine) {
            throw new Error('PhoneChatConversation requires an inkEngine instance');
        }
        
        this.npcId = npcId;
        this.npcManager = npcManager;
        this.engine = inkEngine;
        this.storyLoaded = false;
        this.storyEnded = false;
        // Set false for throwaway preload runs so ink writes don't leak into window.gameState.globalVariables
        this.observeGlobals = true;
        // Voiced call (F20): the call's knots (set by the minigame) and the lines printed from them
        this.callKnots = null;
        this.callLines = new Set();
        
        console.log(`💬 PhoneChatConversation initialized for NPC: ${npcId}`);
    }
    
    /**
     * Load the Ink story for this NPC
     * @param {string|Object} storyPathOrJSON - Path to Ink JSON file OR direct JSON object
     * @returns {Promise<boolean>} True if loaded successfully
     */
    async loadStory(storyPathOrJSON) {
        if (!storyPathOrJSON) {
            console.error('❌ No story path or JSON provided');
            return false;
        }
        
        try {
            let storyJson;
            
            // Check if we received a JSON object directly
            if (typeof storyPathOrJSON === 'object') {
                console.log(`📖 Loading story from inline JSON for ${this.npcId}`);
                storyJson = storyPathOrJSON;
            } else {
                // It's a path, fetch the JSON
                console.log(`📖 Loading story from: ${storyPathOrJSON}`);
                
                const response = await fetch(storyPathOrJSON);
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }
                
                storyJson = await response.json();
            }
            
            // Load into InkEngine
            this.engine.loadStory(storyJson);
            this.storyJson = storyJson; // read for a voiced call's knots (F20)
            
            // Note: We don't set npc_name variable here because it causes issues with state serialization.
            // The NPC display name is handled in the UI layer instead.

            this.storyLoaded = true;
            this.storyEnded = false;

            // Set up external functions
            this.setupExternalFunctions();

            // Sync NPC items to Ink variables
            this.syncItemsToInk();
            
            // Set up event listener for item changes
            if (window.eventDispatcher) {
                this._itemsChangedListener = (data) => {
                    if (data.npcId === this.npcId) {
                        this.syncItemsToInk();
                    }
                };
                window.eventDispatcher.on('npc_items_changed', this._itemsChangedListener);
            }
            
            // Set up global variable observer to sync changes back to window.gameState
            // This is critical for cross-NPC variable sharing
            if (window.npcConversationStateManager && this.engine.story) {
                window.npcConversationStateManager.discoverGlobalVariables(this.engine.story);
                window.npcConversationStateManager.syncGlobalVariablesToStory(this.engine.story);
                if (this.observeGlobals) {
                    window.npcConversationStateManager.observeGlobalVariableChanges(this.engine.story, this.npcId);
                    console.log(`🌐 Global variable observer set up for ${this.npcId}`);
                }
            }
            
            console.log(`✅ Story loaded successfully for ${this.npcId}`);
            
            return true;
        } catch (error) {
            console.error(`❌ Error loading story for ${this.npcId}:`, error);
            this.storyLoaded = false;
            return false;
        }
    }
    
    /**
     * Set up external functions for Ink story
     * These allow Ink to call game functions and get dynamic values
     */
    setupExternalFunctions() {
        if (!this.engine || !this.engine.story) return;

        // Bind EXTERNAL functions that return values
        // These are called from ink scripts with parentheses: {player_name()}

        // Player name - return player's agent name or default
        this.engine.bindExternalFunction('player_name', () => {
            return window.gameState?.playerName || 'Agent';
        });

        // Current mission ID - return active mission identifier
        this.engine.bindExternalFunction('current_mission_id', () => {
            return window.gameState?.currentMissionId || 'mission_001';
        });

        // NPC location - where the conversation is happening
        this.engine.bindExternalFunction('npc_location', () => {
            const npc = this.npcManager.getNPC(this.npcId);
            // Return location based on NPC or default
            if (this.npcId === 'dr_chen' || npc?.id === 'dr_chen') {
                return window.gameState?.npcLocation || 'lab';
            } else if (this.npcId === 'director_netherton' || npc?.id === 'director_netherton') {
                return window.gameState?.npcLocation || 'office';
            } else if (this.npcId === 'agent_0x99' || npc?.id === 'agent_0x99') {
                return window.gameState?.npcLocation || 'handler_station';
            }
            return window.gameState?.npcLocation || 'safehouse';
        });

        // Mission phase - what part of the mission we're in
        this.engine.bindExternalFunction('mission_phase', () => {
            return window.gameState?.missionPhase || 'downtime';
        });

        // Operational stress level - for handler conversations
        this.engine.bindExternalFunction('operational_stress_level', () => {
            return window.gameState?.operationalStressLevel || 'low';
        });

        // Equipment status - for Dr. Chen conversations
        this.engine.bindExternalFunction('equipment_status', () => {
            return window.gameState?.equipmentStatus || 'nominal';
        });

        // Is a hostile NPC in the player's room? who is '' (any) or one NPC id.
        // Reads the behaviour room, which a chasing hostile updates (npcData.roomId goes stale).
        this.engine.bindExternalFunction('hostile_in_player_room', (who) => {
            return hostileInPlayerRoom({
                npcs: window.npcManager?.getAllNPCs?.(),
                behaviors: window.npcBehaviorManager,
                hostileSystem: window.npcHostileSystem,
                playerRoom: window.currentPlayerRoom,
                roomBounds: window.pathfindingManager?.roomBounds,
                owns: window.roomOwnsPoint,
                who
            });
        });

        console.log(`✅ External functions bound for ${this.npcId}`);
    }

    /**
     * Navigate to a specific knot in the story
     * @param {string} knotName - Name of the knot to navigate to
     * @returns {boolean} True if navigation successful
     */
    goToKnot(knotName) {
        if (!this.storyLoaded) {
            console.error('❌ Cannot navigate to knot: story not loaded');
            return false;
        }
        
        if (!knotName) {
            console.warn('⚠️ No knot name provided');
            return false;
        }
        
        try {
            this.engine.goToKnot(knotName);
            
            // Update NPC's current knot in manager
            const npc = this.npcManager.getNPC(this.npcId);
            if (npc) {
                npc.currentKnot = knotName;
                // Remembered separately so a later external change to currentKnot
                // (npc-manager setting the NPC's next knot) can be told apart
                npc.lastEnteredKnot = knotName;
            }
            
            console.log(`🎯 Navigated to knot: ${knotName}`);
            return true;
        } catch (error) {
            console.error(`❌ Error navigating to knot ${knotName}:`, error);
            return false;
        }
    }

    /**
     * The knot to enter a contact at for its first conversation. A scenario may set an
     * NPC's currentKnot to its intro knot (m01, m02 and m04 HaX: "first_call") while the
     * ink's own `start` knot is what records that the intro has happened (m02:
     * `{first_contact: ~ first_contact = false -> first_call}`). Entering the intro
     * directly skips that, so a later restart at `start` replays the intro.
     *
     * If running `start` produces exactly what running `knot` does (same lines, tags and
     * choices), the two are the same entry and `start` is used, so its routing state is
     * set. Otherwise the scenario's knot wins. Both runs are dry runs: the state is put
     * back and the global observer is detached while they run.
     * @param {string} knot - the knot the caller would enter at
     * @returns {string} 'start' or knot
     */
    resolveEntryKnot(knot) {
        const story = this.engine?.story;
        if (!this.storyLoaded || !story || !knot || knot === 'start') return knot;
        const saved = story.state.ToJson();
        const observer = story.variablesState.variableChangedEvent;
        story.variablesState.variableChangedEvent = null;
        const run = name => {
            story.state.LoadJson(saved);
            story.ChoosePathString(name);
            const steps = PhoneChatConversation.collectSteps(story);
            return { steps, choices: (story.currentChoices || []).map(c => c.text) };
        };
        try {
            const viaStart = run('start');
            const direct = run(knot);
            const same = viaStart.steps.length === direct.steps.length &&
                viaStart.steps.every((st, i) => PhoneChatConversation.sameStep(st, direct.steps[i])) &&
                JSON.stringify(viaStart.choices) === JSON.stringify(direct.choices);
            return same ? 'start' : knot;
        } catch (e) {
            return knot;     // no `start` knot, or it errors: keep the scenario's knot
        } finally {
            try { story.state.LoadJson(saved); } catch (e) { /* fresh story */ }
            story.variablesState.variableChangedEvent = observer;
        }
    }

    /**
     * goToKnot for a first entry (preload, first open): see resolveEntryKnot.
     * @returns {boolean} True if navigation successful
     */
    goToEntryKnot(knotName) {
        const entry = this.resolveEntryKnot(knotName);
        if (entry !== knotName) {
            console.log(`🚪 ${this.npcId}: entering via "${entry}" (same opening as "${knotName}")`);
        }
        return this.goToKnot(entry);
    }

    /**
     * True when the story served now has this knot, or knot.stitch. Compiled ink is read live
     * from the tree while a game keeps the scenario (and saves) it was created with, so a knot
     * a save or the scenario names can be gone after a deploy.
     * @param {string} path - "knot" or "knot.stitch"
     */
    hasKnotPath(path) {
        const story = this.engine?.story;
        if (!this.storyLoaded || !story || !path) return false;
        const [knot, stitch] = String(path).split('.');
        const named = story.mainContentContainer?.namedContent;
        if (!named || typeof named.get !== 'function') return true;     // not a real inkjs story: can't tell
        try {
            const container = named.get(knot);
            if (!container) return false;
            return !stitch || !!container.namedContent?.has(stitch);
        } catch (e) {
            return false;
        }
    }

    /**
     * Where to go when a knot is missing: the contact's home knot (callHomeKnot in
     * phone-call-voice.js: npc.homeKnot, else currentKnot, else start), then the NPC's
     * current knot, then `start`, each only if the story has it.
     * @param {string} missing - the knot that is gone (never offered back)
     * @returns {string[]}
     */
    entryFallbackKnots(missing) {
        const npc = this.npcManager?.getNPC?.(this.npcId);
        const knotOf = (path) => String(path || '').split('.')[0];
        const out = [];
        for (const knot of [knotOf(npc?.homeKnot || npc?.currentKnot || 'start'), knotOf(npc?.currentKnot), 'start']) {
            if (knot && knot !== knotOf(missing) && !out.includes(knot) && this.hasKnotPath(knot)) out.push(knot);
        }
        return out;
    }

    /**
     * goToKnot (or goToEntryKnot, with entry: true), but a knot the story no longer has is
     * replaced by the contact's entry knot (entryFallbackKnots), with one warning, so the
     * chat opens on a working conversation and not on the story's empty root. With nothing
     * to fall back to it behaves as goToKnot does today (logs, returns null, no throw).
     * goToKnot itself is left strict: some callers read its result as "the move worked".
     * @param {string} knotName
     * @param {{ entry?: boolean }} [opts]
     * @returns {string|null} the knot entered (knotName, or the fallback), or null
     */
    goToKnotOrEntry(knotName, { entry = false } = {}) {
        const go = (knot) => (entry ? this.goToEntryKnot(knot) : this.goToKnot(knot));
        if (!this.storyLoaded || !knotName || this.hasKnotPath(knotName)) {
            return go(knotName) ? knotName : null;
        }
        const fallbacks = this.entryFallbackKnots(knotName);
        if (fallbacks.length === 0) return go(knotName) ? knotName : null;
        console.warn(`⚠️ ${this.npcId}: knot "${knotName}" is not in the story; entering "${fallbacks[0]}" instead`);
        for (const knot of fallbacks) {
            if (this.goToEntryKnot(knot)) return knot;
        }
        return null;
    }

    /**
     * After restoreState: true when the restored position can still be read. A save made
     * inside a stitch that a later deploy renamed loads without error and its first Continue
     * throws (or, with an error handler, warns and reads approximated content), so the thread
     * would show as ended on every open. Reads one step (global
     * observer detached, effectful externals stubbed) and puts the state back either way.
     * A story resting on choices, or with nothing to read, counts as readable.
     * @returns {boolean}
     */
    restoredStoryRuns() {
        const story = this.engine?.story;
        if (!this.storyLoaded || !story || !story.canContinue) return true;
        let saved = null;
        const vs = story.variablesState;
        const observer = vs.variableChangedEvent;
        vs.variableChangedEvent = null;
        const priorOnError = story.onError;
        // The game sets no onError, so in play an ink warning throws on Continue too. A save whose
        // place a deploy renamed loads with "approximated to ..." warnings and reads wrong content.
        let inkError = false;
        story.onError = () => { inkError = true; };
        try {
            saved = story.state.ToJson();
            const step = () => story.Continue();
            if (typeof this.engine.withEffectfulExternalsStubbed === 'function') this.engine.withEffectfulExternalsStubbed(step);
            else step();
            return !inkError && !story.state.hasError && !story.state.hasWarning;
        } catch (e) {
            return false;
        } finally {
            if (saved) { try { story.state.LoadJson(saved); } catch (e) { /* keep the story as it is */ } }
            vs.variableChangedEvent = observer;
            story.onError = priorOnError;
            try { story.ResetErrors(); } catch (e) { /* older ink */ }
        }
    }

    /**
     * Re-talk after the story ran to DONE/END: give the restored (position-less) story
     * somewhere to start. A knot the scenario set on the NPC since the last visit wins;
     * otherwise 'start' (an NPC whose currentKnot is just the knot it was last in, e.g. a
     * first_call intro, would replay that intro every time); otherwise currentKnot.
     * Knots the story served now lacks are skipped; with none left it falls back to the
     * contact's entry knot (goToKnotOrEntry).
     * @returns {boolean} True if navigation succeeded
     */
    restartAfterEnd() {
        const candidates = this._restartCandidates();
        for (const knot of candidates) {
            if (knot && this.hasKnotPath(knot) && this.goToKnot(knot)) {
                this.storyEnded = false;
                return true;
            }
        }
        const [pending, , current] = candidates;
        if (this.goToKnotOrEntry(pending || current || 'start')) {
            this.storyEnded = false;
            return true;
        }
        return false;
    }

    /** [pending, 'start', currentKnot]: restartAfterEnd's order (pending: set since the last entry). */
    _restartCandidates() {
        const npc = this.npcManager.getNPC(this.npcId);
        const current = npc?.currentKnot;
        const pending = current && current !== npc.lastEnteredKnot ? current : null;
        return [pending, 'start', current];
    }

    /** The knot restartAfterEnd would enter now, or null (it would fall back to the entry knot). */
    restartKnot() {
        return this._restartCandidates().find(k => k && this.hasKnotPath(k)) || null;
    }
    
    /**
     * True when the restored story has only the divert to DONE/END left: the call ended
     * `line / #exit_conversation / -> DONE` and was saved before the tag line was read, so
     * getCurrentState() says canContinue and the thread would be shown as unfinished.
     * Reads one step straight from the engine (no tag processing, so nothing fires). If
     * that step is empty with no choices the story is spent and is left that way for
     * restartAfterEnd(); anything else is put back exactly as it was.
     * @returns {boolean}
     */
    restoredStoryHasOnlyTheEnd() {
        const story = this.engine?.story;
        if (!this.storyLoaded || !story || story.currentChoices?.length > 0 || !story.canContinue) return false;
        let saved;
        try {
            saved = story.state.ToJson();
            // Detach the global observer for the look-ahead: a `~ g = g + 1` in the
            // probed step must not write gameState or fire events for unread content.
            const vs = story.variablesState;
            const hadOwn = Object.prototype.hasOwnProperty.call(vs, 'variableChangedEvent');
            const observer = hadOwn ? vs.variableChangedEvent : undefined;
            vs.variableChangedEvent = null;
            let step;
            try {
                step = this.engine.withEffectfulExternalsStubbed(() => this.engine.continue());
            } finally {
                if (hadOwn) vs.variableChangedEvent = observer;
                else delete vs.variableChangedEvent;
            }
            const tags = step.tags || [];
            const spent = !(step.text && step.text.trim()) && !(step.choices && step.choices.length > 0) &&
                !step.canContinue && !tags.some(t => String(t).trim().toLowerCase() === 'end_conversation');
            story.state.LoadJson(saved);
            if (spent) {
                // Commit the spent step for real, observer attached, so any global it
                // assigns is applied once.
                this.engine.continue();
                return true;
            }
            return false;
        } catch (error) {
            console.error('❌ Error probing the restored story:', error);
            if (saved) { try { story.state.LoadJson(saved); } catch (e) { /* keep the story as it is */ } }
            return false;
        }
    }

    /** Names of the has_<item> VARs the story declares. */
    _declaredHasVars(story) {
        const defaults = story?.variablesState?._defaultGlobalVariables;
        return defaults ? Array.from(defaults.keys()).filter(n => n.startsWith('has_')) : [];
    }

    /**
     * Sync NPC's held items to Ink variables
     * Sets has_<type> based on itemsHeld array
     * IMPORTANT: Also sets variables to false for items NOT in inventory
     */
    syncItemsToInk() {
        if (!this.engine || !this.engine.story) return;
        
        const npc = this.npcManager.getNPC(this.npcId);
        // A contact with no itemsHeld holds nothing to mirror: leave every has_* as the ink has it
        if (!npc || !npc.itemsHeld) return;
        
        const varState = this.engine.story.variablesState;
        if (!varState._defaultGlobalVariables) return;
        
        // Count items by type
        const itemCounts = {};
        npc.itemsHeld.forEach(item => {
            itemCounts[item.type] = (itemCounts[item.type] || 0) + 1;
        });
        
        // Get all declared has_* variables from the story
        const declaredVars = Array.from(varState._defaultGlobalVariables.keys());
        const hasItemVars = declaredVars.filter(varName => varName.startsWith('has_'));
        
        // Sync the has_* variables that mirror items: true if NPC has the item, false if not.
        // Left alone: a scenario global (the scenario owns it, e.g. m01 has_lockpick means the
        // player holds the lockpick; HaX never does) and a VAR the ink assigns itself
        // (helper-npc's has_greeted). The global observer is detached while writing, so a
        // resync never reaches gameState or the server.
        // Also left alone: has_rfid_cloner. It says the PLAYER carries a cloner and is set from
        // their inventory when a person chat opens (syncInventoryVariablesToStory).
        const manager = window.npcConversationStateManager;
        const inkAssigned = this.engine.getInkAssignedVarNames?.() || new Set();
        const vs = this.engine.story.variablesState;
        const hadOwn = Object.prototype.hasOwnProperty.call(vs, 'variableChangedEvent');
        const observer = hadOwn ? vs.variableChangedEvent : undefined;
        vs.variableChangedEvent = null;
        try {
            hasItemVars.forEach(varName => {
                if (varName === 'has_rfid_cloner') return;
                if (inkAssigned.has(varName) || manager?.isGlobalVariable?.(varName)) return;
                // Extract item type from variable name (e.g., "has_lockpick" -> "lockpick")
                const itemType = varName.replace(/^has_/, '');
                const hasItem = (itemCounts[itemType] || 0) > 0;

                try {
                    this.engine.setVariable(varName, hasItem);
                    console.log(`✅ Synced ${varName} = ${hasItem} for NPC ${npc.id} (${itemCounts[itemType] || 0} items)`);
                } catch (err) {
                    console.warn(`⚠️ Could not sync ${varName}:`, err.message);
                }
            });
        } finally {
            if (hadOwn) vs.variableChangedEvent = observer;
            else delete vs.variableChangedEvent;
        }
    }
    
    /**
     * Continue the story and get the next text/choices
     * @returns {Object} Story result { text, choices, tags, canContinue, hasEnded }
     */
    continue() {
        if (!this.storyLoaded) {
            console.error('❌ Cannot continue: story not loaded');
            return { text: '', choices: [], tags: [], canContinue: false, hasEnded: true };
        }
        
        if (this.storyEnded) {
            console.log('ℹ️ Story has ended');
            return { text: '', choices: [], tags: [], canContinue: false, hasEnded: true };
        }
        
        try {
            const result = this.engine.continue();
            this._noteCallStep(result.text, result.tags, PhoneChatConversation.stepKnot(this.engine.story));
            // The story has just come to rest on choices: they were evaluated under the globals it
            // holds right now, before any tag of this step runs (a tag can set a global)
            if (!result.canContinue && result.choices && result.choices.length > 0) this.recordChoiceGlobals();

            // Process tags for side effects (like #exit_conversation)
            if (result.tags && result.tags.length > 0) {
                this.processTags(result.tags);
            }

            // Check if story has ended (no more content and no choices)
            if (!result.canContinue && (!result.choices || result.choices.length === 0)) {
                this.storyEnded = true;
                result.hasEnded = true;
                console.log('🏁 Story has ended');
            } else {
                result.hasEnded = false;
            }

            return result;
        } catch (error) {
            console.error('❌ Error continuing story:', error);
            return { text: '', choices: [], tags: [], canContinue: false, hasEnded: true };
        }
    }

    /**
     * Process conversation-specific Ink tags (like #exit_conversation)
     * Note: Game action tags (#set_global, #unlock_door, etc.) are processed
     * later by processGameActionTags in phone-chat-minigame.js
     * @param {Array} tags - Tags from current line
     */
    processTags(tags) {
        if (!tags || tags.length === 0) return;

        tags.forEach(tag => {
            // Tag format: "action:param1:param2"
            const [action, ...params] = tag.split(':');

            switch (action.trim().toLowerCase()) {
                case 'end_conversation':
                    // end_conversation: Ink-style graceful close (story already at hub).
                    // Dispatches npc-conversation-ended so the minigame layer closes cleanly.
                    console.log(`🏷️ Processing conversation tag: ${tag}`);
                    this.handleEndConversation();
                    break;

                // NOTE: exit_conversation is intentionally NOT handled here.
                // Both person-chat-minigame.js and phone-chat-minigame.js detect it in
                // their own shouldExit checks and close the minigame themselves.
                // Handling it here would fire endMinigame prematurely (mid-makeChoice),
                // tearing down the UI before the NPC's farewell text is shown.

                default:
                    // Other tags are game action tags - will be processed by minigame layer
                    // Don't log them here to avoid confusion
                    break;
            }
        });
    }

    /**
     * Handle end_conversation tag - signal conversation should close
     * Tag: #end_conversation
     * The ink script has already diverted to mission_hub, preserving state.
     * This signals the UI layer to close the conversation window.
     * Next time player talks to this NPC, it will resume from mission_hub.
     */
    handleEndConversation() {
        console.log(`👋 End conversation for ${this.npcId} - conversation state preserved at mission_hub`);

        // Dispatch event for UI layer to close the conversation window
        const event = new CustomEvent('npc-conversation-ended', {
            detail: {
                npcId: this.npcId,
                preservedAtHub: true
            }
        });
        window.dispatchEvent(event);

        console.log(`✅ Conversation ended, will resume from mission_hub on next interaction`);
    }
    
    /**
     * Make a choice and continue the story
     * @param {number} choiceIndex - Index of the choice to make
     * @returns {Object} Story result after choice
     */
    makeChoice(choiceIndex) {
        if (!this.storyLoaded) {
            console.error('❌ Cannot make choice: story not loaded');
            return { text: '', choices: [], tags: [], canContinue: false, hasEnded: true };
        }
        
        if (this.storyEnded) {
            console.log('ℹ️ Cannot make choice: story has ended');
            return { text: '', choices: [], tags: [], canContinue: false, hasEnded: true };
        }
        
        try {
            // Make the choice
            this.engine.choose(choiceIndex);
            console.log(`👆 Made choice ${choiceIndex}`);
            
            // Continue after choice
            return this.continue();
        } catch (error) {
            console.error(`❌ Error making choice ${choiceIndex}:`, error);
            return { text: '', choices: [], tags: [], canContinue: false, hasEnded: true };
        }
    }
    
    /**
     * Get current state without continuing (for reopening conversations)
     * @returns {Object} Current story state { choices, canContinue, hasEnded }
     */
    getCurrentState() {
        if (!this.storyLoaded) {
            console.error('❌ Cannot get state: story not loaded');
            return { choices: [], canContinue: false, hasEnded: true };
        }
        
        if (this.storyEnded) {
            return { choices: [], canContinue: false, hasEnded: true };
        }
        
        try {
            // Get current choices without continuing
            const choices = this.engine.currentChoices || [];
            const canContinue = this.engine.story?.canContinue || false;
            const hasEnded = !canContinue && choices.length === 0;
            
            return { choices, canContinue, hasEnded };
        } catch (error) {
            console.error('❌ Error getting current state:', error);
            return { choices: [], canContinue: false, hasEnded: true };
        }
    }
    
    /**
     * Get an Ink variable value
     * @param {string} name - Variable name
     * @returns {*} Variable value or null
     */
    getVariable(name) {
        if (!this.storyLoaded) {
            console.warn('⚠️ Cannot get variable: story not loaded');
            return null;
        }
        
        try {
            return this.engine.getVariable(name);
        } catch (error) {
            console.error(`❌ Error getting variable ${name}:`, error);
            return null;
        }
    }
    
    /**
     * Set an Ink variable value
     * @param {string} name - Variable name
     * @param {*} value - Variable value
     * @returns {boolean} True if set successfully
     */
    setVariable(name, value) {
        if (!this.storyLoaded) {
            console.warn('⚠️ Cannot set variable: story not loaded');
            return false;
        }
        
        try {
            this.engine.setVariable(name, value);
            console.log(`✅ Set variable ${name} = ${value}`);
            return true;
        } catch (error) {
            console.error(`❌ Error setting variable ${name}:`, error);
            return false;
        }
    }
    
    /**
     * Save the current story state
     * @returns {string|null} Serialized state or null on error
     */
    saveState() {
        if (!this.storyLoaded) {
            console.warn('⚠️ Cannot save state: story not loaded');
            return null;
        }
        
        try {
            const state = this.engine.story.state.ToJson();
            console.log('💾 Saved story state');
            return state;
        } catch (error) {
            console.error('❌ Error saving state:', error);
            return null;
        }
    }
    
    /**
     * Restore a previously saved story state
     * @param {string} state - Serialized state from saveState()
     * @returns {boolean} True if restored successfully
     */
    restoreState(state) {
        if (!this.storyLoaded) {
            console.warn('⚠️ Cannot restore state: story not loaded');
            return false;
        }
        
        if (!state) {
            console.warn('⚠️ No state provided');
            return false;
        }
        
        let before = null;
        try {
            before = this.engine.story.state.ToJson();
            this.engine.story.state.LoadJson(state);
            this.storyEnded = false; // Reset ended flag
            this._choiceGlobals = null; // what the restored choices were evaluated under is unknown until a reopen
            console.log('📂 Restored story state');
            return true;
        } catch (error) {
            console.error('❌ Error restoring state:', error);
            // A save from an older story (a deploy removed the knot it was in) throws part-way
            // through the load and leaves a pending ink warning that makes every later Continue
            // throw: put the story back as it was before the load.
            if (before) {
                try { this.engine.story.state.LoadJson(before); } catch (e) { /* keep what we have */ }
            }
            try { this.engine.story.ResetErrors?.(); } catch (e) { /* older ink */ }
            return false;
        }
    }
    
    /**
     * Check if the story has ended
     * @returns {boolean} True if story has ended
     */
    hasEnded() {
        return this.storyEnded;
    }

    /**
     * The path to re-run a reopened thread from: the stitch holding the first saved choice
     * ("knot.stitch" from "knot.stitch.0.c-0"), or null when the choice sits in the knot
     * itself (or in a labelled gather, which is not a place to start from).
     */
    _reopenEntryPath(story, sourcePath) {
        const parts = String(sourcePath || '').split('.');
        if (parts.length < 2 || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(parts[1])) return null;
        try {
            const knotContainer = story.mainContentContainer.namedContent.get(parts[0]);
            const stitchOnly = knotContainer?.namedOnlyContent;
            return stitchOnly && stitchOnly.has(parts[1]) ? `${parts[0]}.${parts[1]}` : null;
        } catch (e) {
            return null;
        }
    }

    /**
     * True when the saved choices are one silent way out: a single choice whose run prints
     * nothing, fires no game-action tag (only exit_conversation / end_conversation / speaker /
     * delivery are allowed), changes no story VAR (a `~` assignment counts, synced or not) and
     * leaves no choices, so the story ends or closes. A lone "[Understood.]" that sets nothing
     * is one. Anything it says or sets would be lost if the reopen jumped away from it (m09's
     * tesseract_call "[Understood.]" sets tesseract_call_closed), and a decision menu is never
     * one, even when every option closes. The choice is tried on `state` (the synced story)
     * with the observer detached, and the story is put back to `state` afterwards.
     */
    _savedChoicesAreExits(story, state) {
        const count = story.currentChoices?.length || 0;
        return count === 1 && this._choiceIsExit(story, state, 0);
    }

    /**
     * True when taking choice `index` now would only leave the thread: it prints nothing, fires no
     * game-action tag, sets no VAR, and ends the story or closes with #exit_conversation. Nothing
     * is sent by such a choice (a message to someone in the building). The story is left as it was.
     */
    choiceOnlyLeaves(index) {
        const story = this.engine?.story;
        if (!story?.currentChoices?.[index]) return false;
        return this._choiceIsExit(story, story.state.ToJson(), index, { closeIsEnough: true });
    }

    /** `closeIsEnough`: a close tag leaves the thread even when the story goes on to more choices. */
    _choiceIsExit(story, state, index, { closeIsEnough = false } = {}) {
        const observer = story.variablesState.variableChangedEvent;
        story.variablesState.variableChangedEvent = null;
        // A save from an older layout can hold a choice thread the story no longer has: ink then
        // only warns and runs on to a false dead end. Any ink error or warning means "not sure",
        // which is not "an exit".
        const priorOnError = story.onError;
        let inkTrouble = false;
        story.onError = () => { inkTrouble = true; };
        // Public save format, not a private inkjs field: a rename there must not turn the rule off
        const snapshot = () => JSON.stringify(JSON.parse(story.state.ToJson()).variablesState || {});
        const silentTag = t => /^(exit_conversation|end_conversation|speaker|delivery|kind)$/i
            .test(String(t).split(':')[0].trim());
        try {
            story.state.LoadJson(state);
            const before = snapshot();
            story.ChooseChoiceIndex(index);
            const steps = PhoneChatConversation.collectSteps(story);
            if (inkTrouble || story.state.hasWarning || story.state.hasError) return false;
            // Still choices after it: a branch, not a way out
            const closes = closeIsEnough && steps.some(st => (st.tags || []).some(t =>
                /^(exit_conversation|end_conversation)$/i.test(String(t).split(':')[0].trim())));
            if (!closes && story.currentChoices?.length > 0) return false;
            // It says something, or fires a game action
            if (steps.some(st => phoneStepLines(st.text, st.tags).length > 0 ||
                (st.tags || []).some(t => !silentTag(t)))) return false;
            // It sets a VAR
            const after = snapshot();
            return before === after;
        } catch (e) {
            return false;
        } finally {
            try { story.state.LoadJson(state); } catch (e) { /* keep what we have */ }
            story.variablesState.variableChangedEvent = observer;
            story.onError = priorOnError;
            try { story.ResetErrors(); } catch (e) { /* older ink */ }
        }
    }

    /** True when the story has a top-level knot of that name. */
    _hasKnot(story, name) {
        try {
            return !!story.mainContentContainer.namedContent.has(name);
        } catch (e) {
            return false;
        }
    }

    /**
     * Reopening a thread whose story was restored (E10/E13).
     *
     * A restored story's choices were evaluated with the globals of the time it was
     * saved. This syncs today's globals in; if any the story holds changed and it is
     * resting on choices, it re-runs from the entry (the knot top, else the stitch that
     * owns the first choice) whose run under the old globals lands on the choices the
     * player is looking at, so the choices and any new branch reflect the change. If
     * no entry reproduces them (the player is past a gather inside a stitch) the saved
     * choices stay. Either way a knot-top guard that the new globals have just made fire
     * (diverting to another knot, or ending the thread) wins; a guard that already fired
     * under the old globals does not.
     *
     * What the re-run prints is split in two. It is compared, step by step, with a
     * baseline run of the same knot from the same saved state under the OLD globals:
     * the common prefix is the knot's leading output that the player has already seen
     * (text and tags), and is dropped. From the first step that differs, the output is
     * new and is returned to be shown, with its tags, as a normal continue would.
     * The baseline runs with the global observer detached, so it writes nothing.
     *
     * @param {Function} syncGlobals - (story) => void, writes the current globals in
     * @param {Object} [opts]
     * @param {boolean} [opts.force] - re-run even if no global changed. A fresh pretext
     *   call needs this: its opening choices were baked by the preload with the card VARs
     *   still empty, and syncGlobals fills them as story-LOCAL VARs, which the global
     *   comparison never sees. Re-running re-bakes the choices with the filled VARs and,
     *   as always, drops the leading output the player has already read (M2 / lab F1).
     * @param {string} [opts.homeKnot] - the contact's home knot (npc.homeKnot, default `start`),
     *   tried last when the re-run shows nothing new.
     * @returns {{ renavigated: boolean, knot?: string, messages?: string[], tags?: string[],
     *             replayedSteps?: number, result?: Object }}
     */
    reopenWithCurrentGlobals(syncGlobals, { force = false, homeKnot = 'start' } = {}) {
        const story = this.engine?.story;
        if (!this.storyLoaded || !story) return { renavigated: false };

        const savedState = story.state.ToJson();           // as saved: old globals
        const gameGlobals = (typeof window !== 'undefined' && window.gameState?.globalVariables) || {};
        const globalsBefore = {};
        Object.keys(gameGlobals).forEach(name => {
            if (story.variablesState.GlobalVariableExistsWithName(name)) {
                globalsBefore[name] = story.variablesState[name];
            }
        });
        // The has_<item> VARs mirror what the NPC holds (the room payload's itemsHeld, which the
        // server filters on npc_given_items). A save from before the ink declared them, or taken
        // before a give landed, holds them stale, and the load-time sync was overwritten by the
        // restore. Bring them up to date and count a change like a global's, so the choices
        // that read them are re-evaluated (m06 relay asks after a reload). The values are
        // derived from itemsHeld, but recordInkVariables does save them, so a flip is one
        // npcInkVariables value delta on the next sync (the key already exists: no growth).
        // Scenario globals and ink-assigned VARs are skipped inside syncItemsToInk.
        const hasBefore = {};
        for (const name of this._declaredHasVars(story)) hasBefore[name] = story.variablesState[name];
        this.syncItemsToInk();
        if (typeof syncGlobals === 'function') syncGlobals(story);
        const globalsChanged = Object.keys(globalsBefore)
            .some(name => story.variablesState[name] !== globalsBefore[name]) ||
            Object.keys(hasBefore).some(name => story.variablesState[name] !== hasBefore[name]);
        // What the choices on screen were evaluated under: the saved (old) values when a global has
        // moved since, so a later live refresh can still tell they are stale
        this.recordChoiceGlobals(globalsChanged ? { ...hasBefore, ...globalsBefore } : null);
        if ((!globalsChanged && !force) || !(story.currentChoices?.length > 0)) {
            return { renavigated: false };
        }

        const firstChoice = story.currentChoices[0];
        const sourcePath = firstChoice.sourcePath ||
            (firstChoice._sourcePath && firstChoice._sourcePath.toString());
        const knot = sourcePath ? sourcePath.split('.')[0] : null;
        if (!knot) return { renavigated: false };

        const syncedState = story.state.ToJson();          // today's globals, not yet re-run
        const savedChoiceTexts = story.currentChoices.map(c => c.text);

        // Dry run of one path: the leading output the player has seen under the OLD globals
        // (baseline) against what today's globals print (steps). The observer is detached so
        // neither run writes anything; the state is put back to syncedState afterwards.
        const pathOf = c => (c && (c.sourcePath || (c._sourcePath && c._sourcePath.toString()))) || '';
        // Each run also records which declared game globals its `~` assignments touched and the
        // value each held at the end of the run (inkjs reports every assignment to a non-null
        // observer, even one that stores the same value). The real re-run uses these to tell a
        // replayed assignment from a genuine one (see below).
        const dryRun = path => {
            const observer = story.variablesState.variableChangedEvent;
            let assigned = new Set();
            story.variablesState.variableChangedEvent = name => { assigned.add(name); };
            const writesOf = () => {
                const out = {};
                for (const name of assigned) {
                    if (Object.prototype.hasOwnProperty.call(globalsBefore, name)) out[name] = story.variablesState[name];
                }
                assigned = new Set();
                return out;
            };
            try {
                let baseline;
                let baselineKey = null;
                let baselineFirst = null;
                let baselinePaths = [];
                let baselineWrites = null;
                try {
                    story.state.LoadJson(savedState);
                    story.ChoosePathString(path);
                    baseline = PhoneChatConversation.collectSteps(story);
                    baselineKey = JSON.stringify((story.currentChoices || []).map(c => c.text));
                    baselineFirst = pathOf(story.currentChoices?.[0]);
                    baselinePaths = (story.currentChoices || []).map(pathOf);
                    baselineWrites = writesOf();
                } catch (e) {
                    console.warn(`⚠️ Baseline run of "${path}" failed; showing the whole re-run:`, e.message);
                    baseline = [];
                }
                assigned = new Set();
                story.state.LoadJson(syncedState);
                story.ChoosePathString(path);
                const steps = PhoneChatConversation.collectSteps(story);
                const writes = writesOf();
                const choices = (story.currentChoices || []).map(c => c.text);
                let common = 0;
                while (common < steps.length && common < baseline.length &&
                       PhoneChatConversation.sameStep(steps[common], baseline[common])) common++;
                return { path, steps, baseline, baselineKey, baselineFirst, baselinePaths, choices,
                         baselineWrites, writes,
                         firstPath: pathOf(story.currentChoices?.[0]),
                         replayed: common, fresh: steps.length - common };
            } catch (e) {
                console.warn(`⚠️ Could not re-navigate to "${path}":`, e.message);
                return null;
            } finally {
                story.state.LoadJson(syncedState);
                story.variablesState.variableChangedEvent = observer;
            }
        };

        // Choose where to re-run from by its BASELINE: the entry (the knot top first, so its
        // guards stay live, then the stitch that owns the saved choices) whose run under the
        // OLD globals lands on the choices the player is looking at. Re-running from there
        // under today's globals re-evaluates exactly what the player sat on. A knot top that
        // diverts elsewhere (m09's identity scene goes to `opening`) loses to its stitch; a
        // stitch menu whose knot top holds the guard (m10 Elena/Vance "R10-m2") keeps the
        // knot top.
        const savedKey = JSON.stringify(savedChoiceTexts);
        const entries = [knot];
        const stitchEntry = this._reopenEntryPath(story, sourcePath);
        if (stitchEntry && stitchEntry !== knot) entries.push(stitchEntry);
        const runs = entries.map(dryRun).filter(Boolean);
        let chosen = runs.find(r => r.baselineKey === savedKey && r.baselineFirst === sourcePath) || null;
        // A save taken against an older layout of the same knot (choices once in the knot
        // itself, now in a `menu` stitch behind a guard that sends a fresh entry to the hub)
        // has a sourcePath the new story does not contain, so no entry matches it exactly.
        // Fall back to the knot's own `menu` stitch when it reproduces the same visible menu
        // under the old globals. The re-run still drops what the baseline already showed, so
        // no line replays and no tag fires twice.
        // Safety conditions: no entry matched and the saved choice is not in a stitch (a saved
        // stitch whose re-run drifted must keep its choices); the same visible texts; and EVERY
        // choice of that run sits in this knot (a menu that diverts or threads in another knot's
        // choices is not the thread the player sat on).
        // Known limit: a statement before the choices in the `menu` stitch (`~ x++`) runs on
        // this reopen, because the re-run starts at the stitch, not past its prelude; its lines
        // and tags are dropped as already seen. On a synced game global the write is a replay
        // (the baseline run makes it too) and is undone; an ink-local VAR is not synced, so a
        // prelude counter on one still counts again on every reopen that re-runs the stitch.
        // Keep ink-local counters and other side effects out of a menu stitch's prelude.
        if (!chosen && !stitchEntry) {
            const menuEntry = this._reopenEntryPath(story, `${knot}.menu`);
            const viaMenu = menuEntry ? dryRun(menuEntry) : null;
            if (viaMenu && viaMenu.baselineKey === savedKey && viaMenu.baselinePaths.length > 0 &&
                viaMenu.baselinePaths.every(pt => String(pt || '').split('.')[0] === knot)) {
                chosen = viaMenu;
            }
        }
        // A guard at the knot top that today's globals have just made fire wins over the
        // saved choices and over a stitch entry (m10 "already dead", a recruiter call ended
        // once the deck is chosen). "Just made fire" means
        // the top's run under the OLD globals stayed in the knot and offered choices, while
        // today's run leaves for another knot or ends. A guard that already fired under the
        // old globals (m09 hour_read sets its own flag on its first line; m02 Ghost sets
        // ghost_contacted_player before its first menu) is not new, so the saved menu stays.
        // If the new run ends the thread, the phone closes on open, as tapping the choice would.
        const top = runs.find(r => r.path === knot);
        if (top && top !== chosen && String(top.baselineFirst || '').split('.')[0] === knot) {
            const nowEnds = top.choices.length === 0;
            const nowLeaves = top.choices.length > 0 && top.firstPath.split('.')[0] !== knot;
            if (nowEnds || nowLeaves) chosen = top;
        }

        // Nothing new and the same choices as before: the thread's home knot may now divert
        // (the hub's read-outs are reached from it, and a stitch or hub re-run never passes
        // through it). Use it only when it prints something new. This runs the home knot's
        // guards for real, with the effects of a fresh open (it can print and tag a close
        // such as #exit_conversation, or set the flags it sets on entry). A contact without
        // that knot in its story just skips it.
        // Known gap (R3 m1): m02 Ghost's first menu lives in `start`, its home knot, so the
        // fallback is never tried there. A reopen resting on a later intro menu (ransom demand,
        // philosophy) after ransom_decision_made lands on the ending lines; the first menu
        // keeps its choices. Dialogue only, no globals written, so left as is.
        const home = String(homeKnot || 'start').split('.')[0];
        const sameChoices = !chosen || JSON.stringify(chosen.choices) === savedKey;
        // The player is looking at nothing but ways out (m09's identity call ends on a lone
        // "Understood.") and a global has changed since that was saved: the thread's resting
        // point is a dead end, and what the home knot now has pending (a hub read-out) has not
        // been seen from here. Play the home knot in full, not trimmed against its own run under
        // the old globals: a read-out that was already pending then (e.g. a catalogue read the
        // player skipped) would run identically in both and read as "nothing new".
        // Only when the home run is a read-out: it prints something or closes the phone AND
        // carries a state-changing tag. A plain hub greeting leaves the kept exit alone.
        if (knot !== home && this._hasKnot(story, home)) {
            // Cheap question first: only a home run that reads out (n3), then the exit test
            const full = dryRun(home);
            const closesHome = tags => (tags || []).some(t =>
                /^(exit_conversation|end_conversation)$/i.test(String(t).split(':')[0].trim()));
            // A read-out is a hub beat that changes state (#set_global, #unlock_task ...); a plain
            // hub greeting ("What now?") carries none and must not displace a kept exit.
            const changesState = tags => (tags || []).some(t =>
                /^(set_global|set_variable|unlock_task|complete_task|skip_task|unlock_aim|set_objective|give_item)$/i
                    .test(String(t).split(':')[0].trim()));
            // A read-out written as `~ synced_var = true` with no tag is not seen here (n2): the
            // check is conservative, it leaves the kept exit in place.
            if (full && full.steps.some(st => changesState(st.tags)) &&
                full.steps.some(st => phoneStepLines(st.text, st.tags).length > 0 || closesHome(st.tags)) &&
                this._savedChoicesAreExits(story, syncedState)) {
                full.baseline = [];
                full.replayed = 0;
                full.fresh = full.steps.length;
                full.fromHome = true;
                chosen = full;
            }
        }
        if ((!chosen || chosen.fresh === 0) && sameChoices && knot !== home && this._hasKnot(story, home)) {
            const viaHome = dryRun(home);
            // Visible output only: a tag-only step (m02 support_hub opens with one) is a
            // change the player cannot see, and would drop a kept follow-up menu. A tag that
            // closes the phone (#exit_conversation, #end_conversation) is visible, so a home
            // path that is only that close still runs and closes it instead of leaving a stale menu.
            const closesPhone = tags => (tags || []).some(t =>
                /^(exit_conversation|end_conversation)$/i.test(String(t).split(':')[0].trim()));
            const showsSomething = viaHome && viaHome.steps.slice(viaHome.replayed)
                .some(st => phoneStepLines(st.text, st.tags).length > 0 || closesPhone(st.tags));
            if (showsSomething) {
                viaHome.fromHome = true;
                chosen = viaHome;
            }
        }
        if (!chosen) return { renavigated: false };
        const path = chosen.path;
        const baseline = chosen.baseline;

        // The real re-run, with the observer attached as for any continue. Replay rule: a declared
        // game global is a REPLAY when the baseline run (saved state, old globals) and this run (today's
        // globals) both assign it and end it on the same value, and that value differs from the one
        // the sync just brought in. The baseline run reproduces the path the player already walked to
        // the saved choices, so an assignment that comes out the same whatever the new globals are is
        // a statement the player has passed, run again (`~ helpdesk_lodge_desk_result = ""` above the
        // #helpdesk_request tag, a knot-top `~ calls++`). Its observer writes are skipped and the
        // story's copy is put back to the synced value, so the newer value (the form's result) wins.
        // Any other write is genuine and goes through exactly as before: one whose value depends on
        // the changed globals (the two runs end differently: `~ silent = other_flag`), or one the old
        // run never made (`{not door_locked: ~ door_locked = true}` after the engine unlocked it),
        // even when it restores the saved value. This needs no "moved since the save" test, so a
        // second reopen after a form return (story already holds the result) is judged the same way.
        // Home-knot runs (read-out, fallback) count as a fresh open, not a walked path: no replays.
        // Known limit: inside the run, a line or choice condition after the replayed assignment reads
        // the replayed value; only the end state is put back (choices that read it would be built
        // from the old value, and recordChoiceGlobals below records the restored one).
        const vs = story.variablesState;
        const replayEnd = {};
        if (!chosen.fromHome && chosen.baselineWrites && chosen.writes) {
            for (const [name, end] of Object.entries(chosen.writes)) {
                if (Object.prototype.hasOwnProperty.call(chosen.baselineWrites, name) &&
                    chosen.baselineWrites[name] === end && vs[name] !== end) replayEnd[name] = end;
            }
        }
        const replays = Object.keys(replayEnd);
        const syncedValue = Object.fromEntries(replays.map(name => [name, vs[name]]));
        const ownObserver = Object.prototype.hasOwnProperty.call(vs, 'variableChangedEvent') ? vs.variableChangedEvent : null;
        if (replays.length > 0 && typeof ownObserver === 'function') {
            vs.variableChangedEvent = (name, value) => {
                if (replays.includes(name)) return;
                return ownObserver.call(vs, name, value);
            };
        }
        let steps;
        try {
            story.state.LoadJson(syncedState);
            story.ChoosePathString(path);
            steps = PhoneChatConversation.collectSteps(story);
        } catch (e) {
            console.warn(`⚠️ Could not re-navigate to "${path}":`, e.message);
            try { story.state.LoadJson(syncedState); } catch (e2) { /* keep what we have */ }
            return { renavigated: false };
        } finally {
            if (replays.length > 0 && typeof ownObserver === 'function') vs.variableChangedEvent = ownObserver;
        }
        // Put back only a story copy still holding the replayed value: one that something else wrote
        // into this story during the run (a broadcast from an event mapping) is newer and stays.
        const replayedVars = replays.filter(name => vs[name] === replayEnd[name]);
        if (replayedVars.length > 0) {
            const hadOwn = Object.prototype.hasOwnProperty.call(vs, 'variableChangedEvent');
            const observer = vs.variableChangedEvent;
            vs.variableChangedEvent = null;
            try {
                for (const name of replayedVars) vs[name] = syncedValue[name];
            } finally {
                if (hadOwn) vs.variableChangedEvent = observer;
                else delete vs.variableChangedEvent;
            }
        }

        let replayed = 0;
        while (replayed < steps.length && replayed < baseline.length &&
               PhoneChatConversation.sameStep(steps[replayed], baseline[replayed])) {
            replayed++;
        }
        const fresh = steps.slice(replayed);
        const messages = [];
        const tags = [];
        const messageTags = [];     // parallel to messages: the tags whose #delivery: note a line carries
        // Tags of steps that printed nothing go to the next visible line (InkEngine.continue).
        // The run starts with the empty steps that end the replayed part: a tag there is
        // already seen, but its note still belongs to the first fresh line.
        let carried = [];
        for (let i = replayed - 1; i >= 0 && phoneStepLines(steps[i].text, steps[i].tags).length === 0; i--) {
            carried.unshift(...steps[i].tags);
        }
        // A fresh step identical to a later baseline step (taken in order) was already shown and its
        // tags already fired: a changed line above it (`Status {other_flag}.`) does not make the
        // #helpdesk_request below it new, so the form does not open a second time. The line still
        // shows; only its tags are not processed again. This also mutes a tag-only step (a lone
        // `#set_global:x:true`) that matches a later baseline step, even if the engine has changed
        // `x` since: it fired when the player first walked it, as the common prefix's tags did.
        let seenFrom = replayed;
        fresh.forEach(step => {
            let seenAt = -1;
            for (let j = seenFrom; j < baseline.length; j++) {
                if (PhoneChatConversation.sameStep(step, baseline[j])) { seenAt = j; break; }
            }
            if (seenAt >= 0) seenFrom = seenAt + 1;
            else tags.push(...step.tags);
            const stepLines = phoneStepLines(step.text, step.tags);
            messages.push(...stepLines);
            if (stepLines.length) {
                messageTags.push(...PhoneChatConversation.lastLineTags(stepLines.length, [...carried, ...step.tags]));
                carried = [];
            } else {
                carried.push(...step.tags);
            }
            this._noteCallStep(step.text, step.tags, step.knot);
        });
        if (tags.length > 0) this.processTags(tags);

        const choices = PhoneChatConversation.uiChoices(story);
        const hasEnded = !story.canContinue && choices.length === 0;
        if (hasEnded) this.storyEnded = true;
        this.recordChoiceGlobals();     // the re-run's choices were evaluated under today's globals
        console.log(`🔄 Re-navigated to "${path}" with updated globals: ${replayed} step(s) already seen, ${fresh.length} new`);
        return {
            renavigated: true,
            knot: path,
            messages,
            messageTags,
            tags,
            replayedSteps: replayed,
            result: { text: '', choices, tags, canContinue: false, hasEnded }
        };
    }

    /** The story's resting choices as the UI takes them; tags carry `#kind:` and the like. */
    static uiChoices(story) {
        return (story.currentChoices || []).map((c, i) =>
            ({ text: c.text, index: i, tags: Array.isArray(c.tags) ? c.tags.slice() : [] }));
    }

    /**
     * Remember the values of the story's declared globals that the choices now resting in the
     * story were evaluated under (primitives only). The live refresh judges "stale" against this,
     * not against the story's current VARs: a writeGlobal() (npc-manager setGlobal mappings,
     * state-sync server writes) puts the new value into the open story before it emits
     * global_variable_changed, so the story alone never looks out of date.
     * @param {Object|null} [overrides] - values to use in place of the story's own
     */
    recordChoiceGlobals(overrides = null) {
        const story = this.engine?.story;
        const defaults = story?.variablesState?._defaultGlobalVariables;
        if (!defaults) { this._choiceGlobals = null; return; }
        const snap = {};
        for (const name of defaults.keys()) {
            let v;
            try { v = story.variablesState[name]; } catch (e) { continue; }
            if (v === null || (typeof v !== 'object' && typeof v !== 'function' && v !== undefined)) snap[name] = v;
        }
        this._choiceGlobals = overrides ? { ...snap, ...overrides } : snap;
    }

    /**
     * Names of game globals (gameState.globalVariables) the story declares whose value now differs
     * from the one the resting choices were evaluated under. Cheap: no story state is copied.
     * @returns {string[]}
     */
    choiceGlobalsChanged() {
        const story = this.engine?.story;
        const prior = this._choiceGlobals;
        if (!prior || !story) return [];
        const game = (typeof window !== 'undefined' && window.gameState?.globalVariables) || {};
        const out = [];
        for (const name of Object.keys(prior)) {
            if (!Object.prototype.hasOwnProperty.call(game, name)) continue;
            // An ink VAR that merely shares a name with a game key is the ink's own: the sync never closes that gap
            const mgr = typeof window !== 'undefined' ? window.npcConversationStateManager : null;
            if (mgr?.isGlobalVariable && !mgr.isGlobalVariable(name)) continue;
            if (game[name] !== prior[name]) out.push(name);
        }
        return out;
    }

    /**
     * Re-evaluate the choices the thread is resting on after a global changed, WHILE the player
     * is reading it (not a reopen). Strictly safer than reopenWithCurrentGlobals, and it declines
     * rather than guess:
     *  - the entry (knot top, else the stitch owning the first choice) must reproduce the choices
     *    on screen when run under the globals they were evaluated under (`_choiceGlobals`); the
     *    home-knot fallbacks and the read-out replay of a reopen are never used, so the player is
     *    never pulled out of the topic knot they are in;
     *  - the run under today's globals must print exactly what the baseline printed (no new line,
     *    no tag: nothing is shown or fired twice), stay in the same knot(s) (a knot-top guard that
     *    now diverts or ends is left for the next choice to meet) and change no VAR (a `~`
     *    assignment, counter or sequence that moves state means "do nothing");
     *  - the story is then put on the re-run's end state with ink's visit counts and turn indices
     *    put back, so the re-entry counts as nothing.
     * Observer detached throughout, so nothing is written or emitted.
     * @param {Function} syncGlobals - (story) => void, writes the current globals in
     * @returns {{status: 'none'|'unchanged'|'refreshed', choices?: {text: string, index: number, tags: string[]}[]}}
     */
    reevaluateChoicesLive(syncGlobals) {
        const story = this.engine?.story;
        const prior = this._choiceGlobals;
        if (!this.storyLoaded || this.storyEnded || !story || !prior) return { status: 'none' };
        if (story.canContinue || !(story.currentChoices?.length > 0)) return { status: 'none' };

        const savedKey = JSON.stringify(story.currentChoices.map(c => c.text));
        const pathOf = c => (c && (c.sourcePath || (c._sourcePath && c._sourcePath.toString()))) || '';
        const sourcePath = pathOf(story.currentChoices[0]);
        const knot = sourcePath ? sourcePath.split('.')[0] : null;
        if (!knot) return { status: 'none' };
        const topKnot = p => String(p || '').split('.')[0];

        const observer = story.variablesState.variableChangedEvent;
        story.variablesState.variableChangedEvent = null;
        const priorOnError = story.onError;
        let inkTrouble = false;
        story.onError = () => { inkTrouble = true; };
        const before = story.state.ToJson();
        let syncedState = before;
        try {
            if (typeof syncGlobals === 'function') syncGlobals(story);
            syncedState = story.state.ToJson();
            const synced = JSON.parse(syncedState);

            // The story as the choices on screen were evaluated: today's state, prior globals written back
            for (const [name, value] of Object.entries(prior)) {
                if (story.variablesState.GlobalVariableExistsWithName(name) && story.variablesState[name] !== value) {
                    story.variablesState[name] = value;
                }
            }
            const oldState = story.state.ToJson();
            story.state.LoadJson(syncedState);

            const runFrom = (state, path) => {
                story.state.LoadJson(state);
                story.ChoosePathString(path);
                const steps = PhoneChatConversation.collectSteps(story);
                const choices = story.currentChoices || [];
                return { path, steps, texts: choices.map(c => c.text), paths: choices.map(pathOf), end: story.state.ToJson() };
            };
            const entries = [knot];
            const stitchEntry = this._reopenEntryPath(story, sourcePath);
            if (stitchEntry && stitchEntry !== knot) entries.push(stitchEntry);

            let base = null;
            for (const path of entries) {
                let run = null;
                try { run = runFrom(oldState, path); } catch (e) { run = null; }
                if (run && JSON.stringify(run.texts) === savedKey && run.paths[0] === sourcePath) { base = run; break; }
            }
            if (!base || inkTrouble) return { status: 'none' };

            const now = runFrom(syncedState, base.path);
            if (inkTrouble || now.texts.length === 0) return { status: 'none' };
            const sameOutput = now.steps.length === base.steps.length &&
                now.steps.every((st, i) => PhoneChatConversation.sameStep(st, base.steps[i]));
            const knots = new Set(base.paths.map(topKnot));
            const staysPut = now.paths.every(p => knots.has(topKnot(p)));
            const endState = JSON.parse(now.end);
            const noVarChange = JSON.stringify(endState.variablesState || {}) === JSON.stringify(synced.variablesState || {});
            if (!sameOutput || !staysPut || !noVarChange) return { status: 'none' };
            if (JSON.stringify(now.texts) === savedKey && JSON.stringify(now.paths) === JSON.stringify(base.paths)) return { status: 'unchanged' };

            // Apply: the re-run's state, with the re-entry's visits and turn counts undone
            endState.visitCounts = synced.visitCounts;
            endState.turnIndices = synced.turnIndices;
            if (synced.turnIdx !== undefined) endState.turnIdx = synced.turnIdx;
            story.state.LoadJson(JSON.stringify(endState));
            const landed = (story.currentChoices || []).map(c => c.text);
            if (JSON.stringify(landed) !== JSON.stringify(now.texts)) {
                story.state.LoadJson(syncedState);
                return { status: 'none' };
            }
            syncedState = null;     // applied: keep it
            return { status: 'refreshed', choices: PhoneChatConversation.uiChoices(story) };
        } catch (e) {
            console.warn('⚠️ Live choice re-evaluation failed:', e.message);
            return { status: 'none' };
        } finally {
            if (syncedState) { try { story.state.LoadJson(syncedState); } catch (e) { /* keep what we have */ } }
            story.variablesState.variableChangedEvent = observer;
            story.onError = priorOnError;
            try { story.ResetErrors(); } catch (e) { /* older ink */ }
            // Whatever the outcome, these globals have had their turn: do not repeat the work on
            // every later event (a refused case stays as before until the next choice)
            this.recordChoiceGlobals();
        }
    }

    /**
     * Preload a contact's opening into its thread, so the phone shows a waiting message
     * before the player opens it. Shared by the phone-chat minigame and the inventory
     * (when the phone is first added), so both record the same thing in the same order.
     *
     * A dry run: the global observer is off, and the intro's synced-global writes and
     * game-action tags are kept on the NPC (deferredGlobals / deferredTags) to apply
     * when the player first opens the thread; a deferred global is applied only if
     * nothing has set it since (deferredGlobalsBase holds its value at preload).
     * Runs the whole opening up to its choices (or end), adds every line as a
     * preloaded message, and saves the story position.
     * Only for a contact with no thread yet. Records the knot it ran in
     * npc.preloadedKnot, so phone-chat can tell an explicit start at that same knot
     * (a pickup mapping's targetKnot) from a new one, and not play it a second time.
     * @param {Object} npc - the NPC entry
     * @param {Object} npcManager
     * @param {Object} inkEngine - an InkEngine to run it in (its story is replaced)
     * @returns {Promise<number>} lines preloaded
     */
    static async preloadOpening(npc, npcManager, inkEngine) {
        if (!npc) return 0;
        const inFlight = openingPreloads.get(npc);
        if (inFlight) {
            await inFlight.catch(() => 0);
            return 0;
        }
        const run = PhoneChatConversation._preloadOpeningOnce(npc, npcManager, inkEngine);
        openingPreloads.set(npc, run);
        try {
            return await run;
        } finally {
            openingPreloads.delete(npc);
        }
    }

    /**
     * Wait for any preload of this NPC's opening that is still running.
     * @param {Object} npc - the NPC entry
     */
    static async waitForPreload(npc) {
        const inFlight = npc && openingPreloads.get(npc);
        if (inFlight) await inFlight.catch(() => 0);
    }

    /**
     * The line the contact list should preview for an opted-in looping hint contact
     * (NPC config "livePreview": true; lab R5 F4).
     *
     * A hint hub writes its stage line into the thread only when the thread is
     * opened: the reopen re-runs the knot under today's globals and appends what is
     * new (reopenWithCurrentGlobals). Until then the list's preview, which reads the
     * thread, shows the line from the last open, or the preloaded opening if the
     * player never opened it. This works out what that reopen would append, without
     * doing it: a throwaway story restored from npc.storyState, globals synced the
     * way the minigame syncs them, no global observer, no tags run, nothing added to
     * the thread and npc.storyState untouched.
     *
     * @param {Object} npc - the NPC entry (needs livePreview, storyState and a story)
     * @param {Object} npcManager
     * @param {Object} inkEngine - a spare InkEngine (its story is replaced)
     * @param {Object} [opts]
     * @param {Function} [opts.syncGlobals] - (story) => void, as the minigame's reopen
     * @param {string|Object} [opts.storySource] - JSON or a URL; default as preloadOpening
     * @returns {Promise<string|null>} the raw newest line ("Name: text"), or null when
     *   opening the thread would add nothing (the thread's own last line stands)
     */
    static async previewReopen(npc, npcManager, inkEngine, { syncGlobals, storySource } = {}) {
        if (!npc || npc.livePreview !== true || !npc.storyState) return null;
        // A pretext call's thread is a call log, not a hint hub
        if (npc.pretextCallId || npc.callId) return null;
        let source = storySource || npc.storyJSON;
        if (!source && npc.storyPath) {
            const gameId = typeof window !== 'undefined' ? window.breakEscapeConfig?.gameId : null;
            if (gameId) source = `/break_escape/games/${gameId}/ink?npc=${encodeURIComponent(npc.id)}`;
        }
        if (!source) return null;

        const temp = new PhoneChatConversation(npc.id, npcManager, inkEngine);
        temp.observeGlobals = false;
        temp.processTags = () => {};      // a dry run: no tag reaches the game
        try {
            if (!(await temp.loadStory(source))) return null;
            if (!temp.restoreState(npc.storyState)) return null;
            const story = temp.engine.story;
            const sync = s => {
                if (typeof syncGlobals === 'function') syncGlobals(s);
                // An intro's held-back globals count as applied, as on a real open
                // (applyDeferredGlobals: only where the global still has its preload value)
                const deferred = npc.deferredGlobals;
                const base = npc.deferredGlobalsBase || {};
                const globals = (typeof window !== 'undefined' && window.gameState?.globalVariables) || {};
                if (deferred && typeof deferred === 'object') {
                    for (const [name, value] of Object.entries(deferred)) {
                        if (!s.variablesState.GlobalVariableExistsWithName(name)) continue;
                        const current = globals[name] === undefined ? null : globals[name];
                        if (Object.prototype.hasOwnProperty.call(base, name) && current !== base[name]) continue;
                        s.variablesState[name] = value;
                    }
                }
            };
            const reopen = temp.reopenWithCurrentGlobals(sync);
            let messages = reopen.renavigated ? reopen.messages : [];
            if (!reopen.renavigated && story.canContinue && !(story.currentChoices?.length > 0)) {
                // Saved part-way through a knot: an open continues it (showCurrentChoices)
                messages = [];
                PhoneChatConversation.collectSteps(story)
                    .forEach(step => messages.push(...phoneStepLines(step.text, step.tags)));
            }
            const lines = (messages || []).map(m => String(m || '').trim()).filter(Boolean);
            return lines.length > 0 ? lines[lines.length - 1] : null;
        } catch (e) {
            console.warn(`⚠️ Live preview for ${npc.id} failed:`, e.message);
            return null;
        } finally {
            temp.cleanup();
        }
    }

    /**
     * True when opening this NPC at `knot` would replay the opening a preload has
     * already put in the thread: the knot is the one the preload ran, the thread holds
     * only preloaded lines (the player hasn't answered yet), and the preload's story
     * position is there to resume from.
     * @param {Object} npc - the NPC entry
     * @param {string|null} knot - the explicit start knot
     * @param {Array} conversationHistory - the thread, without barks and timed texts
     */
    static isPreloadedOpening(npc, knot, conversationHistory) {
        return !!(npc && knot && npc.storyState && npc.preloadedKnot === knot &&
            conversationHistory.length > 0 &&
            conversationHistory.every(msg => msg.preloaded));
    }

    /**
     * Write `#set_global:name:value` tags into a story's own variables (only those the
     * story declares), so the next line of a dry run reads them as the live game would.
     * Parses the value as chat-helpers' set_global does. Touches nothing outside `story`.
     * @param {Object} story - the inkjs Story
     * @param {string[]} tags
     */
    static mirrorSetGlobalTags(story, tags) {
        const vars = story?.variablesState;
        if (!vars || !Array.isArray(tags)) return;
        for (const tag of tags) {
            const text = String(tag).trim();
            const i = text.indexOf(':');
            if (i < 0 || text.slice(0, i).trim().toLowerCase() !== 'set_global') continue;
            const parts = text.slice(i + 1).trim().split(':');
            const name = parts[0]?.trim();
            const raw = parts[1]?.trim();
            if (!name || !vars.GlobalVariableExistsWithName(name)) continue;
            if (typeof window !== 'undefined' && window.npcConversationStateManager?.isReadOnlyGlobal?.(name)) continue;
            let value = raw;
            if (raw === 'true') value = true;
            else if (raw === 'false') value = false;
            else if (raw !== undefined && raw !== '' && !isNaN(raw)) value = Number(raw);
            try { vars[name] = value; } catch (e) { /* a type the story rejects: leave it */ }
        }
    }

    static async _preloadOpeningOnce(npc, npcManager, inkEngine) {
        if (npcManager.getConversationHistory(npc.id).filter(m => m.type !== 'call').length > 0) return 0;
        if (!npc.storyPath && !npc.storyJSON) return 0;

        const tempConversation = new PhoneChatConversation(npc.id, npcManager, inkEngine);
        tempConversation.observeGlobals = false;

        // Load from storyJSON (pre-cached) or via Rails API
        let storySource = npc.storyJSON;
        if (!storySource && npc.storyPath) {
            const gameId = window.breakEscapeConfig?.gameId;
            if (gameId) storySource = `/break_escape/games/${gameId}/ink?npc=${encodeURIComponent(npc.id)}`;
        }
        if (!storySource || !(await tempConversation.loadStory(storySource))) return 0;

        // After a reload: restore this contact's own ink flags (e.g. first_contact)
        // so its start knot skips an intro the player already read
        window.npcConversationStateManager?.applySavedInkVariables?.(npc.id, tempConversation.engine?.story);
        // Engine-written VARs (00 S7) last, after the load's sync and the saved flags
        window.npcConversationStateManager?.applyEngineVariables?.(npc.id, tempConversation.engine?.story, { channel: 'phone-preload' });

        const entryKnot = npc.currentKnot || 'start';
        // A voiced call's knot is not preloaded: its opening is shown and spoken when the
        // call opens (F20). The contact's home knot still preloads as before.
        const callKnot = entryKnot.split('.')[0];
        if (callKnot !== (npc.homeKnot || 'start').split('.')[0] && callStartKnots(npc).has(callKnot)) return 0;
        tempConversation.goToEntryKnot(entryKnot);

        // Accumulate all intro messages and game action tags until we hit choices or end
        const allMessages = [];
        const allTags = [];
        const allTagLines = [];     // parallel to allTags: the index of the line each tag follows (E5)
        const allNoteTags = [];     // parallel to allMessages: the step's tags on its last line (A1 R1 M1)
        for (let guard = 0; guard < 500; guard++) {
            const result = tempConversation.continue();
            const stepLines = phoneStepLines(result.text, result.tags);
            allMessages.push(...stepLines);
            allNoteTags.push(...PhoneChatConversation.lastLineTags(stepLines.length, result.tags));
            if (result.tags && result.tags.length > 0) {
                allTags.push(...result.tags);
                // E5: the line each tag goes with (the step's last line; -1 = no line yet)
                allTags.forEach((t, k) => { if (allTagLines[k] === undefined) allTagLines[k] = allMessages.length - 1; });
                // The game applies these on first open, but a later line of this dry run
                // must already see them (F16), so mirror them into the temp story only
                PhoneChatConversation.mirrorSetGlobalTags(tempConversation.engine?.story, result.tags);
            }
            if (result.hasEnded || (result.choices && result.choices.length > 0) || !result.canContinue) break;
        }
        if (allMessages.length === 0) return 0;
        // The story loaded asynchronously; if the thread gained lines meanwhile (the
        // player opened it), that run already showed the opening
        if (npcManager.getConversationHistory(npc.id).filter(m => m.type !== 'call').length > 0) return 0;

        // Without an in-game clock the intro reads as sent an hour ago (wall time).
        // With one, it is stamped now: an hour back put the first texts before the
        // story's start time (m05 E3: 15:30 above a 16:30 start).
        const clock = window.gameClock;
        const preloadStamp = clock?.configured
            ? { timestamp: Date.now(), gameTime: clock.elapsedMs() }
            : { timestamp: Date.now() - 3600000 };
        allMessages.forEach((message, i) => {
            // The line's #delivery: tag(s), kept so a voiced call speaks the opening with its
            // note (phone-chat-minigame.js _speakPreloadedOpening). Never shown.
            const noteTags = (allNoteTags[i] || []).filter(PhoneChatConversation.isDeliveryTag);
            npcManager.addMessage(npc.id, 'npc', message.trim(), {
                preloaded: true,
                ...(noteTags.length ? { deliveryTags: noteTags } : {}),
                ...preloadStamp
            });
        });

        // Save the story state after preloading, so the intro doesn't replay when opened
        npc.storyState = tempConversation.saveState();
        npc.preloadedKnot = entryKnot;

        // The observer was off, so synced globals the intro assigned (~ x = true) were
        // not written. Keep them, and the tags, for when the player first opens the chat.
        // Each is kept with the value the global held now (deferredGlobalsBase): if
        // something else sets it before the chat is opened, the newer value stands.
        const preloadStory = tempConversation.engine?.story;
        const globals = window.gameState?.globalVariables;
        const stateManager = window.npcConversationStateManager;
        if (preloadStory?.variablesState && globals) {
            const changed = {};
            const base = {};
            Object.keys(globals).forEach(name => {
                if (stateManager?.isGlobalVariable && !stateManager.isGlobalVariable(name)) return;
                if (!preloadStory.variablesState.GlobalVariableExistsWithName(name)) return;
                const value = preloadStory.variablesState[name];
                if (value !== globals[name]) {
                    changed[name] = value;
                    base[name] = globals[name] === undefined ? null : globals[name];
                }
            });
            if (Object.keys(changed).length > 0) {
                npc.deferredGlobals = changed;
                npc.deferredGlobalsBase = base;
            }
        }
        if (allTags.length > 0) {
            npc.deferredTags = allTags;
            npc.deferredTagLines = allTagLines;   // memory only: after a reload the tags all run at open
        }

        console.log(`📝 Preloaded ${allMessages.length} intro message(s) for ${npc.id}`);
        return allMessages.length;
    }

    /**
     * A voicemail (phone calls plan 2.6): the contact's `voicemailKnot` run silently into its thread,
     * like a preload. Restores the contact's saved story (so ink-local VARs and visit counts carry
     * over), goes to the voicemail knot, continues to its end, collects its lines and tags, adds the
     * lines to the thread, then, on the same loaded story, moves the position to the home knot with
     * goToKnot and saves it once. Until that single save `npc.storyState` still holds the position
     * from before the call, so a thread opened while this loads shows the old state, never a
     * half-run voicemail knot. The global observer is on: a voicemail is a real event, so what it
     * sets (`~ x = true` on a synced global, `#set_global`) is applied now.
     *
     * @param {Object} npc - the NPC entry
     * @param {Object} npcManager
     * @param {Object} inkEngine - an InkEngine to run it in (its story is replaced)
     * @param {string} knot - the voicemail knot
     * @param {Object} [opts]
     * @param {(tags: string[], conversation: PhoneChatConversation) => void} [opts.applyTags] - runs the
     *   knot's game-action tags (`#set_global:` and the like); the caller owns that module
     * @param {boolean} [opts.withheld] - the caller's number was withheld (the row text)
     * @param {() => boolean} [opts.isBlocked] - asked once the story has loaded, just before anything is
     *   written: true when the contact's thread was opened meanwhile (its story would overwrite this
     *   save), so nothing is run or written and the result says `blocked` (A6 R1 M1)
     * @returns {Promise<{ran: boolean, blocked?: boolean, lines: string[], tags: string[]}>}
     */
    static async runVoicemail(npc, npcManager, inkEngine, knot, opts = {}) {
        const none = { ran: false, lines: [], tags: [] };
        if (!npc || !npcManager || !knot || (!npc.storyPath && !npc.storyJSON)) return none;
        const conversation = new PhoneChatConversation(npc.id, npcManager, inkEngine);
        try {
            let storySource = npc.storyJSON;
            if (!storySource && npc.storyPath) {
                const gameId = window.breakEscapeConfig?.gameId;
                if (gameId) storySource = `/break_escape/games/${gameId}/ink?npc=${encodeURIComponent(npc.id)}`;
            }
            if (!storySource || !(await conversation.loadStory(storySource))) return none;
            // Checked again here, after the load: from now to the save everything is synchronous
            if (typeof opts.isBlocked === 'function' && opts.isBlocked()) return { ...none, blocked: true };
            const story = conversation.engine?.story;
            const manager = window.npcConversationStateManager;
            manager?.applySavedInkVariables?.(npc.id, story);
            // The saved story, if there is one: its ink-local VARs and visit counts carry over
            if (npc.storyState) conversation.restoreState(npc.storyState);
            // Always: a first voicemail has no saved story, and its knot read the ink defaults
            // ("" team_assignment fell into the San Francisco line; m07 blind part 2)
            manager?.syncGlobalVariablesToStory?.(story);
            // The knot reads call_is_callback, call_answer_seconds: the defaults, as for any preload
            manager?.applyEngineVariables?.(npc.id, story, { channel: 'phone-preload' });

            // goToKnot moves the contact's currentKnot; it goes back below
            const home = String(npc.homeKnot || npc.currentKnot || 'start').split('.')[0];
            const previousKnot = npc.currentKnot;
            const previousEntered = npc.lastEnteredKnot;
            if (!conversation.goToKnot(knot)) return none;

            const lines = [];
            const tags = [];
            for (let guard = 0; guard < 500; guard++) {
                const result = conversation.continue();
                lines.push(...phoneStepLines(result.text, result.tags));
                if (result.tags && result.tags.length > 0) {
                    tags.push(...result.tags);
                    PhoneChatConversation.mirrorSetGlobalTags(story, result.tags);
                }
                if (result.hasEnded || !result.canContinue) break;
            }
            if (typeof opts.applyTags === 'function' && tags.length > 0) {
                try { opts.applyTags(tags, conversation); } catch (e) { console.error('voicemail: applying tags failed', e); }
            }
            // The row that introduces the message, then its lines, unread
            npcManager.addCallRow?.(npc.id, 'voicemail', { withheld: opts.withheld === true });
            lines.forEach((line) => {
                if (line && line.trim()) npcManager.addMessage(npc.id, 'npc', line.trim());
            });

            // The thread opens on the home knot; ink-local VARs the knot set persist in this one save
            conversation.goToKnot(home);
            npc.currentKnot = previousKnot;
            npc.lastEnteredKnot = previousEntered;
            npc.storyState = conversation.saveState();
            manager?.recordInkVariables?.(npc.id, story);
            if (typeof window !== 'undefined' && window.updatePhoneBadge && npc.phoneId) {
                try { window.updatePhoneBadge(npc.phoneId); } catch (e) { /* inventory not ready yet */ }
            }
            return { ran: true, lines, tags };
        } finally {
            try { conversation.cleanup(); } catch (e) { /* nothing to clean */ }
        }
    }

    /**
     * A reload found the thread's saved story inside a ringer call (A5 R1 M1): its position is on the
     * call's choices, which would show as silent text. Restore it, move it to the home knot as
     * `_resetAfterRingerCall` does at End, put the contact's knots back there and save it once.
     * @param {Object} npc
     * @param {Object} npcManager
     * @param {Object} inkEngine - an InkEngine to run it in (its story is replaced)
     * @returns {Promise<boolean>} true when the story was moved
     */
    static async resetToHome(npc, npcManager, inkEngine) {
        if (!npc || !npcManager || typeof npc.storyState !== 'string' || !npc.storyState) return false;
        if (!npc.storyPath && !npc.storyJSON) return false;
        const saved = npc.storyState;   // as it was when the reset was asked for
        const conversation = new PhoneChatConversation(npc.id, npcManager, inkEngine);
        conversation.observeGlobals = false;
        try {
            let storySource = npc.storyJSON;
            if (!storySource && npc.storyPath) {
                const gameId = window.breakEscapeConfig?.gameId;
                if (gameId) storySource = `/break_escape/games/${gameId}/ink?npc=${encodeURIComponent(npc.id)}`;
            }
            if (!storySource || !(await conversation.loadStory(storySource))) return false;
            if (!conversation.restoreState(saved)) return false;
            // A thread that moved on while the story loaded is no longer ours to reset
            if (npc.storyState !== saved) return false;
            const home = String(npc.homeKnot || 'start').split('.')[0];
            if (!conversation.goToKnot(home)) return false;
            // The thread already shows the home knot's lines, so leave the story resting on its choices
            // (as `_resetAfterRingerCall` does at End); left at the top of the knot, the next open would
            // post its greeting a second time. A line the thread has never shown still comes at the open.
            conversation.callKnots = npcManager._ringerCallKnots(npc);
            conversation.settleOnSeenLines(npcManager.getConversationHistory?.(npc.id));
            npc.currentKnot = home;
            npc.lastEnteredKnot = home;
            npc.storyState = conversation.saveState();
            window.npcConversationStateManager?.recordInkVariables?.(npc.id, conversation.engine?.story);
            return true;
        } finally {
            try { conversation.cleanup(); } catch (e) { /* nothing to clean */ }
        }
    }

    /**
     * Apply a preload's deferred globals when the thread is first opened (the
     * phone-chat minigame). Each is written only if the global still holds the value
     * it had at preload (npc.deferredGlobalsBase): a global something else has set
     * since keeps that newer value. A deferred value the global already holds is not
     * a change and emits nothing. A deferral saved without a base (before the base
     * was recorded) is applied as it was. Clears both fields.
     * @param {Object} npc - the NPC entry
     * @returns {{ applied: string[], kept: string[] }} names written, names left alone
     */
    static applyDeferredGlobals(npc) {
        const out = { applied: [], kept: [] };
        const deferred = npc?.deferredGlobals;
        const base = npc?.deferredGlobalsBase;
        if (npc) {
            npc.deferredGlobals = null;
            npc.deferredGlobalsBase = null;
        }
        const globals = (typeof window !== 'undefined') && window.gameState?.globalVariables;
        if (!deferred || typeof deferred !== 'object' || !globals) return out;
        const stateManager = window.npcConversationStateManager;
        const norm = v => (v === undefined ? null : v);
        // Announced after the loop: jsonb sorts the keys, so a row on one must see the rest.
        const announce = [];
        for (const [name, value] of Object.entries(deferred)) {
            if (stateManager?.isGlobalVariable && !stateManager.isGlobalVariable(name)) {
                out.kept.push(name);
                continue;
            }
            const current = globals[name];
            const hasBase = !!base && typeof base === 'object' &&
                Object.prototype.hasOwnProperty.call(base, name);
            if (hasBase && norm(current) !== norm(base[name])) {
                console.log(`📱 Deferred ${name} = ${value} from ${npc.id}'s intro not applied: set to ${current} since`);
                out.kept.push(name);
                continue;
            }
            if (current === value) {
                out.kept.push(name);
                continue;
            }
            globals[name] = value;
            stateManager?.broadcastGlobalVariableChange?.(name, value, npc.id);
            announce.push({ name, value, oldValue: current });
            out.applied.push(name);
        }
        // A key a listener has since changed is skipped: that write announced itself.
        announce.forEach(data => {
            if (Object.is(globals[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
        });
        return out;
    }

    /**
     * Tags for each of a step's printed lines: the step's tags belong to its last line (the line
     * the tag ends), the others get none. Parallel to the lines; stepDeliveries does the same
     * for notes, but this module takes no imports.
     * @param {number} lineCount
     * @param {string[]} tags
     * @returns {string[][]}
     */
    static lastLineTags(lineCount, tags) {
        const out = Array.from({ length: Math.max(0, lineCount) }, () => []);
        if (out.length && Array.isArray(tags)) out[out.length - 1] = tags.slice();
        return out;
    }

    /** True for a `#delivery:` tag (tts-delivery.js reads the note from it). */
    static isDeliveryTag(tag) {
        return typeof tag === 'string' && /^\s*delivery\s*:/i.test(tag);
    }

    /**
     * Run the story, silently, from where it is to its next choices, when the thread already shows
     * everything that run prints (A3 R1 m1). A ringer call's reset moves the story to the contact's
     * home knot without continuing; the thread's next open would then continue the knot and print its
     * first line a second time (the player has it in the thread already, preloaded or read). This
     * reads the knot out now instead, so the next open finds the story resting on its choices and
     * shows them, with no new line.
     *
     * Nothing is written: the global observer is off, no tag runs, nothing goes to the thread. The
     * run is undone, leaving the story where it was, when
     *   - a printed line is not already in the thread (the knot has never been shown, or prints
     *     something new now), so a first open still shows it;
     *   - a step came from one of the call's own knots (a home router that diverts into a call knot
     *     would leave that call's choices on the thread as texts);
     *   - it does not end on choices, or throws.
     * @param {Array<{type?: string, text?: string}>} history - the thread's messages
     * @returns {boolean} true when the story was settled on the home knot's choices
     */
    settleOnSeenLines(history) {
        const story = this.engine?.story;
        if (!this.storyLoaded || !story || !story.canContinue) return false;
        const seen = new Set();
        for (const m of Array.isArray(history) ? history : []) {
            if (m && typeof m.text === 'string' && m.text.trim()) seen.add(m.text.trim());
        }
        const before = story.state.ToJson();
        const observer = story.variablesState.variableChangedEvent;
        story.variablesState.variableChangedEvent = null;
        let ok = false;
        try {
            const steps = PhoneChatConversation.collectSteps(story);
            const lines = steps.flatMap(step => phoneStepLines(step.text, step.tags));
            const inCall = steps.some(step => step.knot && this.callKnots?.has(step.knot));
            const shown = line => seen.has(line) || seen.has(classifyPhoneLine('npc', line).text);
            ok = !inCall && (story.currentChoices?.length || 0) > 0 && lines.every(shown);
        } catch (e) {
            console.warn('⚠️ Could not read the home knot ahead; leaving the story on it:', e.message);
        }
        if (!ok) {
            try { story.state.LoadJson(before); } catch (e) { console.warn('⚠️ Could not restore the story after a read-ahead:', e.message); }
        }
        story.variablesState.variableChangedEvent = observer;
        if (ok) this.recordChoiceGlobals();     // the settled menu was evaluated under today's globals
        return ok;
    }

    /**
     * Run the story to its next choice point, one line per step.
     * @returns {Array<{text: string, tags: string[]}>}
     */
    static collectSteps(story, limit = 500) {
        const steps = [];
        while (story.canContinue && steps.length < limit) {
            const text = story.Continue() || '';
            steps.push({ text, tags: [...(story.currentTags || [])], knot: PhoneChatConversation.stepKnot(story) });
        }
        return steps;
    }

    /**
     * The knot the last Continue()'s line came from: the path of its first text in the
     * output stream. Null when no text sits in the story (a line printed from a variable).
     */
    static stepKnot(story) {
        const stream = story?.state?.outputStream || [];
        for (const obj of stream) {
            if (obj && obj.parent && typeof obj.value === 'string' && obj.value.trim()) {
                return String(obj.path?.toString?.() || '').split('.')[0] || null;
            }
        }
        return null;
    }

    /** Voiced call (F20): remember a step's lines when they came from one of the call's knots. */
    _noteCallStep(text, tags, knot) {
        if (!this.callKnots || !knot || !this.callKnots.has(knot)) return;
        phoneStepLines(text, tags).forEach(line => this.callLines.add(line));
    }

    /** True when a line printed in this session came from the voiced call's knots (F20). */
    isCallLine(raw) {
        return this.callLines.has(String(raw || '').trim());
    }

    static sameStep(a, b) {
        return a.text.trim() === b.text.trim() &&
            a.tags.length === b.tags.length && a.tags.every((t, i) => t === b.tags[i]);
    }

    /**
     * Reset the story (reload from beginning)
     * @param {string} storyPath - Path to Ink JSON file
     * @returns {Promise<boolean>} True if reset successfully
     */
    async reset(storyPath) {
        console.log('🔄 Resetting conversation...');
        this.storyLoaded = false;
        this.storyEnded = false;
        return await this.loadStory(storyPath);
    }
    
    /**
     * Get all available tags from the current story state
     * @returns {Array<string>} Array of tag strings
     */
    getCurrentTags() {
        if (!this.storyLoaded) {
            return [];
        }
        
        try {
            return this.engine.story.currentTags || [];
        } catch (error) {
            console.error('❌ Error getting tags:', error);
            return [];
        }
    }
    
    /**
     * Clean up resources (event listeners, etc.)
     */
    cleanup() {
        // Remove event listener
        if (window.eventDispatcher && this._itemsChangedListener) {
            window.eventDispatcher.off('npc_items_changed', this._itemsChangedListener);
        }
    }
    
    /**
     * Get conversation metadata (variables, state)
     * @returns {Object} Metadata about the conversation
     */
    getMetadata() {
        if (!this.storyLoaded) {
            return {
                loaded: false,
                ended: false,
                variables: {}
            };
        }
        
        // Try to get common variables
        const commonVars = ['trust_level', 'conversation_count', 'npc_name'];
        const variables = {};
        
        commonVars.forEach(varName => {
            try {
                const value = this.getVariable(varName);
                if (value !== null && value !== undefined) {
                    variables[varName] = value;
                }
            } catch (error) {
                // Variable doesn't exist, skip
            }
        });
        
        return {
            loaded: this.storyLoaded,
            ended: this.storyEnded,
            variables,
            tags: this.getCurrentTags()
        };
    }
}
