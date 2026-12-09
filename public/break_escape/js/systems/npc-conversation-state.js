/**
 * NPC Conversation State Manager
 * 
 * Persists NPC conversation state (Ink variables, choices, progress) across multiple conversations.
 * Stores serialized story state so NPCs remember their relationships and story progression.
 * 
 * @module npc-conversation-state
 */

// Ink VAR prefixes that live for one run only and are never saved (00 S7)
const RUN_SCOPED_PREFIXES = ['email_'];
// Engine-written call variables (phone calls plan 2.11): an exact list, not a `call_` prefix
const RUN_SCOPED_NAMES = ['call_answer_seconds', 'call_is_callback'];

// Cap on an NPC id and an ink variable name (game.rb MAX_NPC_INK_NAME_CHARS),
// in code points; the export mirrors it so the seed matches (SYNC_DELTAS_PLAN 2.1).
export const MAX_NPC_INK_NAME_CHARS = 100;

// Code-point helpers (SYNC_DELTAS_PLAN 2.1). Ruby counts code points, JavaScript
// counts UTF-16 units, so an astral character is cut at a different place on each
// side. exportNpcInkVariables measures by code points to mirror the server. A
// module-local copy (the same code lives in mail-scheduler.js and as NPCManager
// statics) so no node harness copy list changes; one node test
// (test/js/cp-helpers.test.mjs) runs every copy over the same astral strings.

/** True when s has at most n code points. */
export function cpWithin(s, n) {
    // A UTF-16 length never undercounts code points, so this fast path is exact.
    if (s.length <= n) return true;
    return Array.from(s).length <= n;
}

/** The first n code points of s. */
export function cpSlice(s, n) {
    if (s.length <= n) return s;
    return Array.from(s).slice(0, n).join('');
}

class NPCConversationStateManager {
    constructor() {
        this.conversationStates = new Map(); // { npcId: { storyState, variables, ... } }
        console.log('🗂️ NPC Conversation State Manager initialized');
    }

    /**
     * Save the current state of an NPC's conversation
     * 
     * Important: When story has ended, we save ONLY the variables (not the story state/progress).
     * This preserves character relationships and earned rewards while allowing the story to restart fresh.
     * 
     * @param {string} npcId - NPC identifier
     * @param {Object} story - The Ink story object
     * @param {boolean} forceFullState - If true, save full state even if story has ended (for in-progress saves)
     */
    saveNPCState(npcId, story, forceFullState = false) {
        if (!npcId || !story) return;

        try {
            const state = {
                timestamp: Date.now(),
                hasEnded: story.state.hasEnded
            };

            // Always save the variables (favour, items earned, flags, etc.)
            // These persist across conversations even when story ends
            if (story.variablesState) {
                // Filter out has_* variables (derived from itemsHeld, will be re-synced on load)
                const filteredVariables = {};
                for (const [key, value] of this.readDeclaredVariables(story)) {
                    // Skip dynamically-synced item inventory variables
                    if (!key.startsWith('has_lockpick') && 
                        !key.startsWith('has_workstation') && 
                        !key.startsWith('has_phone') && 
                        !key.startsWith('has_keycard')) {
                        filteredVariables[key] = value;
                    }
                }
                state.variables = filteredVariables;
                console.log(`💾 Saved variables for ${npcId}:`, state.variables);
            }

            // Save global variables snapshot for restoration
            state.globalVariablesSnapshot = { ...window.gameState.globalVariables };
            console.log(`💾 Saved global variables snapshot:`, state.globalVariablesSnapshot);

            // Only save full story state if story is still active OR if explicitly forced
            if (!story.state.hasEnded || forceFullState) {
                try {
                    state.storyState = story.state.ToJson();
                    console.log(`💾 Saved full story state for ${npcId} (active story)`);
                } catch (serializeError) {
                    // If serialization fails (due to dynamic variables), just save variables
                    console.warn(`⚠️ Could not serialize full story state for ${npcId}, saving variables only:`, serializeError.message);
                }
            } else {
                console.log(`💾 Saved variables only for ${npcId} (story ended - will restart fresh)`);
            }

            this.conversationStates.set(npcId, state);
            console.log(`✅ NPC state persisted for: ${npcId}`, {
                timestamp: new Date(state.timestamp).toLocaleTimeString(),
                hasEnded: state.hasEnded,
                hasVariables: !!state.variables,
                hasStoryState: !!state.storyState
            });
        } catch (error) {
            console.error(`❌ Error saving NPC state for ${npcId}:`, error);
        }
    }

    /**
     * Restore the state of an NPC's conversation
     * 
     * Strategy:
     * - If full story state exists (story was mid-conversation): restore it completely
     * - If only variables exist (story had ended): load variables but let story start fresh
     * 
     * @param {string} npcId - NPC identifier
     * @param {Object} story - The Ink story object to restore into
     * @returns {boolean|string} false if nothing restored; true if the full story state was restored;
     *   'variables-only' if the story had ended and only variables were restored (caller must navigate to a knot)
     */
    restoreNPCState(npcId, story) {
        if (!npcId || !story) return false;

        const state = this.conversationStates.get(npcId);
        if (!state) {
            console.log(`ℹ️ No saved state for NPC: ${npcId} (first conversation)`);
            return false;
        }

        try {
            // NOTE: We no longer restore globalVariablesSnapshot here!
            // Global variables are the single source of truth in window.gameState.globalVariables
            // They should NOT be overwritten when restoring individual NPC states, because
            // other NPCs may have changed global variables since this state was saved.
            // Instead, we sync FROM window.gameState.globalVariables TO the story after loading.

            // If we have saved story state, restore it completely (mid-conversation state)
            // NOTE: After LoadJson, global variables inside the story may be stale.
            // The caller should call syncGlobalVariablesToStory() after this returns.
            if (state.storyState) {
                story.state.LoadJson(state.storyState);
                console.log(`✅ Restored full story state for NPC: ${npcId}`, {
                    savedAt: new Date(state.timestamp).toLocaleTimeString(),
                    reason: 'In-progress conversation (global vars will be re-synced)'
                });
                return true;
            }

            // If we only have variables (story ended), restore just the NPC-specific variables
            if (state.variables) {
                // Load NPC-specific variables into the story
                // Skip global variables - they will be synced separately from window.gameState.globalVariables
                for (const [key, value] of Object.entries(state.variables)) {
                    // Skip global variables - they're managed by window.gameState.globalVariables
                    if (this.isGlobalVariable(key)) {
                        console.log(`⏭️ Skipping global variable in NPC restore: ${key} (will sync from gameState)`);
                        continue;
                    }
                    this.setDeclaredVariable(story, key, value);
                }
                console.log(`✅ Restored NPC-specific variables for NPC: ${npcId}`, {
                    savedAt: new Date(state.timestamp).toLocaleTimeString(),
                    reason: 'Story ended - restarting fresh with saved variables'
                });
                // Distinct truthy value: the story has no position, so the caller must navigate
                return 'variables-only';
            }

            console.log(`ℹ️ No saveable data for NPC: ${npcId}`);
            return false;
        } catch (error) {
            console.error(`❌ Error restoring NPC state for ${npcId}:`, error);
            return false;
        }
    }

    /**
     * Run-scoped ink variables (00 S7). The `email_` set describes one mail run:
     * the engine writes it before each run, so it is never recorded or exported
     * and never reaches a later run or the server.
     * @param {string} name - ink VAR name
     * @returns {boolean}
     */
    isRunScopedVariable(name) {
        return typeof name === 'string'
            && (RUN_SCOPED_NAMES.includes(name) || RUN_SCOPED_PREFIXES.some(prefix => name.startsWith(prefix)));
    }

    /**
     * Register a source of engine-written ink variables (00 S7; e.g. the pretext
     * session's pretext_* VARs). Every loader calls applyEngineVariables after it
     * has restored the story and synced globals, so a restored state or a sync can
     * never overwrite what the engine wrote. Registering an id again replaces it.
     * @param {string} id - writer id
     * @param {Function} writer - ({ npcId, story, channel }) => { varName: value } | null
     */
    registerEngineVariableWriter(id, writer) {
        if (!id || typeof writer !== 'function') return;
        if (!this.engineVariableWriters) this.engineVariableWriters = new Map();
        this.engineVariableWriters.set(id, writer);
    }

    /** @param {string} id - writer id given to registerEngineVariableWriter */
    unregisterEngineVariableWriter(id) {
        this.engineVariableWriters?.delete(id);
    }

    /**
     * Set the engine-written variables in a loaded story: each registered
     * writer's values, then `values` (a caller's own, e.g. the mail runner's
     * email_* set). Call last, after restore and every sync. Only declared VARs
     * are set (setDeclaredVariable). With no writers and no values it does nothing.
     * @param {string} npcId - NPC identifier
     * @param {Object} story - The Ink story object
     * @param {Object} [context] - { channel, values }
     * @returns {number} How many variables were set
     */
    applyEngineVariables(npcId, story, context = {}) {
        if (!story?.variablesState) return 0;
        const { values, ...rest } = context || {};
        const sets = [];
        for (const [id, writer] of this.engineVariableWriters || []) {
            try {
                const out = writer({ ...rest, npcId, story });
                if (out && typeof out === 'object') sets.push(out);
            } catch (e) {
                console.warn(`⚠️ Engine variable writer ${id} failed for ${npcId}:`, e.message);
            }
        }
        if (values && typeof values === 'object') sets.push(values);
        let applied = 0;
        for (const set of sets) {
            for (const [name, value] of Object.entries(set)) {
                if (this.setDeclaredVariable(story, name, value)) applied++;
            }
        }
        return applied;
    }

    /**
     * NPC-local ink variables of every NPC with saved state, for the server
     * (state-sync.js sends them with each sync). Globals are left out, since
     * they sync on their own, and so is anything that isn't a plain scalar.
     * @returns {Object} { npcId: { varName: value } }
     */
    exportNpcInkVariables() {
        const out = {};
        for (const [npcId, state] of this.conversationStates) {
            if (!state?.variables) continue;
            // Mirror merge_npc_ink_variables! (game.rb): an NPC id or a variable
            // name over MAX_NPC_INK_NAME_CHARS code points is dropped, so the seed
            // built from the bootstrap matches this export (SYNC_DELTAS_PLAN 2.1).
            if (!cpWithin(npcId, MAX_NPC_INK_NAME_CHARS)) continue;
            const vars = {};
            for (const [key, value] of Object.entries(state.variables)) {
                if (this.isGlobalVariable(key)) continue;
                if (this.isRunScopedVariable(key)) continue;
                if (!cpWithin(key, MAX_NPC_INK_NAME_CHARS)) continue;
                if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) {
                    vars[key] = value;
                }
            }
            out[npcId] = vars;
        }
        return out;
    }

    /**
     * Seed NPC-local ink variables saved on the server (called on load from
     * game.js). Each becomes a variables-only state: a person-chat NPC's next
     * conversation restores its own flags and restarts at its start knot (the
     * path a same-session re-talk takes), and phone-chat applies them with
     * applySavedInkVariables. In-session state wins.
     *
     * The server keeps variables only, never a story position, whether or not the
     * story had ended, so the state is marked seededFromSave: the person-chat restart
     * then applies whatever restartOnRetalk says (a one-shot NPC's ink must guard its
     * own replay with a synced global). The next save in this session replaces it.
     * @param {Object} saved - { npcId: { varName: value } }
     */
    importNpcInkVariables(saved) {
        if (!saved || typeof saved !== 'object') return;
        for (const [npcId, variables] of Object.entries(saved)) {
            if (this.conversationStates.has(npcId)) continue;
            if (!variables || typeof variables !== 'object') continue;
            this.conversationStates.set(npcId, { timestamp: 0, hasEnded: true, seededFromSave: true, variables: { ...variables } });
        }
        console.log(`🗂️ Seeded saved ink variables for ${Object.keys(saved).length} NPC(s)`);
    }

    /**
     * The story's declared VARs as [name, value] pairs. Object.entries on
     * story.variablesState does NOT do this: it is a Proxy over the inkjs
     * VariablesState object and lists its internals (patch,
     * _changedVariablesForBatchObs, ...), never the ink variables.
     * @param {Object} story - The Ink story object
     * @returns {Array<[string, *]>}
     */
    readDeclaredVariables(story) {
        const declared = story?.variablesState?._defaultGlobalVariables;
        if (!declared) return [];
        // $(name) reads the ink variable even if its name matches a VariablesState property
        return Array.from(declared.keys()).map(name => [name, story.variablesState.$(name)]);
    }

    /**
     * Set a declared VAR. Names the story doesn't declare are refused: through
     * the Proxy they would either throw or overwrite a VariablesState internal.
     * @returns {boolean} True if the variable was set
     */
    setDeclaredVariable(story, name, value) {
        const vs = story?.variablesState;
        if (!vs?._defaultGlobalVariables?.has(name)) return false;
        try {
            vs.$(name, value);
            return true;
        } catch (e) {
            console.warn(`⚠️ Could not set ink variable ${name}:`, e.message);
            return false;
        }
    }

    /**
     * Record only an NPC's ink variables (no story position). Phone chats keep
     * their position in npc.storyState; this is what lets their first-contact
     * flags reach the server so an intro doesn't replay after a reload.
     * @param {string} npcId - NPC identifier
     * @param {Object} story - The Ink story object
     */
    recordInkVariables(npcId, story) {
        if (!npcId || !story?.variablesState) return;
        const variables = {};
        for (const [key, value] of this.readDeclaredVariables(story)) {
            if (this.isGlobalVariable(key)) continue;
            if (this.isRunScopedVariable(key)) continue;
            if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) {
                variables[key] = value;
            }
        }
        const existing = this.conversationStates.get(npcId) || {};
        this.conversationStates.set(npcId, { ...existing, timestamp: Date.now(), variables });
    }

    /**
     * Copy an NPC's saved ink-local variables into a freshly loaded story.
     * Each assignment is separate, so a variable the ink no longer declares is
     * skipped rather than aborting the rest.
     * @param {string} npcId - NPC identifier
     * @param {Object} story - The Ink story object
     * @returns {number} How many variables were applied
     */
    applySavedInkVariables(npcId, story) {
        const variables = this.conversationStates.get(npcId)?.variables;
        if (!variables || !story?.variablesState) return 0;
        let applied = 0;
        for (const [key, value] of Object.entries(variables)) {
            if (this.isGlobalVariable(key)) continue;
            if (this.setDeclaredVariable(story, key, value)) {
                applied++;
            } else {
                console.warn(`⚠️ Saved ink variable ${key} no longer in ${npcId}'s story; skipped`);
            }
        }
        if (applied) console.log(`🗂️ Applied ${applied} saved ink variable(s) to ${npcId}`);
        return applied;
    }

    /**
     * Get the current state for an NPC (for debugging)
     * @param {string} npcId - NPC identifier
     * @returns {Object|null} Conversation state or null if not found
     */
    getNPCState(npcId) {
        return this.conversationStates.get(npcId) || null;
    }

    /**
     * Clear the state for an NPC (useful for resetting conversations)
     * @param {string} npcId - NPC identifier
     */
    clearNPCState(npcId) {
        if (this.conversationStates.has(npcId)) {
            this.conversationStates.delete(npcId);
            console.log(`🗑️ Cleared conversation state for NPC: ${npcId}`);
        }
    }

    /**
     * Clear all NPC states (useful for scenario reset)
     */
    clearAllStates() {
        const count = this.conversationStates.size;
        this.conversationStates.clear();
        console.log(`🗑️ Cleared all NPC conversation states (${count} NPCs)`);
    }

    /**
     * Get list of NPCs with saved state
     * @returns {Array<string>} Array of NPC IDs with persistent state
     */
    getSavedNPCs() {
        return Array.from(this.conversationStates.keys());
    }

    // ============================================================
    // GLOBAL VARIABLE MANAGEMENT (for cross-NPC narrative state)
    // ============================================================

    /**
     * Get list of global variable names from scenario
     * @returns {Array<string>} Names of global variables
     */
    getGlobalVariableNames() {
        const scenarioGlobals = window.gameScenario?.globalVariables || {};
        return Object.keys(scenarioGlobals);
    }

    /**
     * Record the scenario's declared globals (game.js, at load, before the
     * server's saved globals are merged in). These, plus the global_ prefix, are
     * the names that sync between gameState and the ink stories.
     * @param {Iterable<string>} names
     */
    setDeclaredGlobals(names) {
        this.declaredGlobalNames = new Set(names || []);
    }

    /**
     * Record the globals imported from earlier missions (scenario.importedGlobals,
     * docs/agents/CARRY_OVER_PLAN.md). They are read-only: ink assignments and
     * the #set_global / #set_variable tags are refused with a warning. This is a
     * guard against authoring mistakes; the server, which never stores a write to
     * an imported name, and the validator are what enforce it.
     * @param {Iterable<string>} names
     */
    setReadOnlyGlobals(names) {
        this.readOnlyGlobalNames = new Set(names || []);
    }

    /**
     * @param {string} name
     * @returns {boolean} True if the global was imported from an earlier mission
     */
    isReadOnlyGlobal(name) {
        return !!this.readOnlyGlobalNames && this.readOnlyGlobalNames.has(name);
    }

    /**
     * Check if a variable is a synced global: declared in the scenario's
     * globalVariables, or named with the global_ prefix.
     *
     * Membership of gameState.globalVariables is NOT the test. That object also
     * holds every key of the server's saved globals (merged, never pruned) and
     * anything set at runtime, so a global a scenario has since renamed away
     * (m03's old guard_hostile) would keep syncing over an ink's local VAR of the
     * same name in an old save. Those keys stay in gameState (engine code such as
     * the ransomware deadline reads them there); they just don't reach the inks.
     *
     * Without a recorded set (unit harnesses), the scenario's globalVariables is
     * read; with no scenario at all, gameState membership is the fallback.
     * @param {string} name - Variable name
     * @returns {boolean} True if variable is global
     */
    isGlobalVariable(name) {
        if (typeof name !== 'string') return false;
        // Naming convention
        if (name.startsWith('global_')) return true;
        if (this.declaredGlobalNames) return this.declaredGlobalNames.has(name);
        const scenarioGlobals = window.gameScenario?.globalVariables;
        if (scenarioGlobals && typeof scenarioGlobals === 'object') {
            return Object.prototype.hasOwnProperty.call(scenarioGlobals, name);
        }
        return !!window.gameState?.globalVariables &&
            Object.prototype.hasOwnProperty.call(window.gameState.globalVariables, name);
    }

    /**
     * Auto-discover global_* variables from story and add to global store
     * @param {Object} story - Ink story object
     */
    discoverGlobalVariables(story) {
        if (!story?.variablesState?._defaultGlobalVariables) return;
        
        const declaredVars = Array.from(story.variablesState._defaultGlobalVariables.keys());
        const globalVars = declaredVars.filter(name => name.startsWith('global_'));
        
        // Add to window.gameState.globalVariables if not already present
        globalVars.forEach(name => {
            if (!window.gameState.globalVariables.hasOwnProperty(name)) {
                const value = story.variablesState[name];
                window.gameState.globalVariables[name] = value;
                console.log(`🔍 Auto-discovered global variable: ${name} = ${value}`);
            }
        });
    }

    /**
     * Sync global variables from window.gameState to Ink story
     * @param {Object} story - Ink story object
     */
    syncGlobalVariablesToStory(story) {
        if (!story || !window.gameState?.globalVariables) return;
        
        // Sync the declared globals to this story. gameState can also hold
        // undeclared keys (an old save's renamed globals, engine-only values);
        // an ink VAR that happens to share such a name is the ink's own.
        Object.entries(window.gameState.globalVariables).forEach(([name, value]) => {
            if (!this.isGlobalVariable(name)) return;
            // Only sync if variable exists in this story
            if (story.variablesState.GlobalVariableExistsWithName(name)) {
                try {
                    story.variablesState[name] = value;
                    console.log(`✅ Synced ${name} = ${value} to story`);
                } catch (err) {
                    console.warn(`⚠️ Could not sync ${name}:`, err.message);
                }
            }
        });
    }

    /**
     * Sync global variables from Ink story back to window.gameState
     * @param {Object} story - Ink story object
     * @returns {Array} Array of changed variables
     */
    syncGlobalVariablesFromStory(story) {
        if (!story || !window.gameState?.globalVariables) return [];

        // Push back ONLY what this story actually changed.
        //
        // Every ink file declares its own `VAR cover_burned = false`, so a
        // loaded story holds a full copy of the globals it names. Scanning all
        // of them and copying any that differ means a story that never touched
        // a variable still overwrites it -- with whatever its own copy happens
        // to hold. Closing Dr Kim's dialogue reset cover_burned to false after
        // Agent 0x99 had set it true, which silently skipped Val Okonkwo's
        // cover-challenge confrontation. Nothing errored; the beat just never
        // happened.
        //
        // observeGlobalVariableChanges records the names this story assigned,
        // and writes each through as it happens, so this is a safety net rather
        // than the main path. The set is cleared afterwards so a value changed
        // once cannot be re-pushed later, by which time someone else may
        // legitimately own it.
        //
        // When the set is absent the observer never attached, and we have no
        // information about what this story touched -- fall back to the old
        // full scan rather than silently syncing nothing.
        const touched = story.__beChangedGlobals;
        const names = touched ? Array.from(touched) : Object.keys(window.gameState.globalVariables);

        const changed = [];
        names.forEach(name => {
            if (!(name in window.gameState.globalVariables)) return;
            if (!this.isGlobalVariable(name)) return;
            if (this.isReadOnlyGlobal(name)) return; // imported: never written back
            if (story.variablesState.GlobalVariableExistsWithName(name)) {
                // Use the indexer which automatically unwraps Ink's Value objects
                // According to Ink source: this[variableName] returns (varContents as Runtime.Value).valueObject
                const newValue = story.variablesState[name];
                
                // Compare and update if changed
                const oldValue = window.gameState.globalVariables[name];
                if (oldValue !== newValue) {
                    window.gameState.globalVariables[name] = newValue;
                    changed.push({ name, value: newValue });
                    console.log(`🔄 Global variable ${name} changed from ${oldValue} to ${newValue}`);
                }
            }
        });

        touched?.clear();

        return changed;
    }

    /**
     * Observe changes to global variables in Ink and sync back to window.gameState
     * @param {Object} story - Ink story object
     * @param {string} npcId - NPC ID for logging
     */
    observeGlobalVariableChanges(story, npcId) {
        if (!story?.variablesState) return;

        // Names this story has assigned. Its presence also tells
        // syncGlobalVariablesFromStory that the observer attached, so an
        // empty set means "changed nothing" rather than "unknown".
        story.__beChangedGlobals = story.__beChangedGlobals || new Set();

        // Use Ink's built-in variable change observer
        story.variablesState.variableChangedEvent = (variableName, newValue) => {
            // Check if this is a global variable
            if (this.isGlobalVariable(variableName)) {
                const unwrappedValue = newValue?.valueObject ?? newValue;

                // Not a change: syncGlobalVariablesToStory writing gameState's own
                // values into this story (it runs again after the observer is attached,
                // on every conversation start), or ink re-assigning the current value.
                // Emitting here re-fired global_variable_changed for every global the
                // story declares, so onceOnly eventMappings whose condition had since
                // become true fired spuriously (m01: three "Derek's contained" calls).
                if (window.gameState.globalVariables[variableName] === unwrappedValue) return;

                // Imported from an earlier mission: read-only. Put the story's copy
                // back. inkjs may already have used the written value for the rest
                // of this passage, so this is clean-up; the validator is the guard.
                if (this.isReadOnlyGlobal(variableName)) {
                    console.warn(`⚠️ Ink (${npcId}) tried to set imported read-only global ${variableName}; reverted`);
                    try {
                        story.variablesState[variableName] = window.gameState.globalVariables[variableName];
                    } catch (err) {
                        console.warn(`⚠️ Could not revert ${variableName}:`, err.message);
                    }
                    return;
                }

                story.__beChangedGlobals.add(variableName);
                console.log(`🌐 Global variable changed: ${variableName} = ${newValue} (from ${npcId})`);

                // Update window.gameState
                window.gameState.globalVariables[variableName] = unwrappedValue;
                
                // Broadcast to other loaded stories
                this.broadcastGlobalVariableChange(variableName, unwrappedValue, npcId);

                // Fire the game-wide event so timers, SIEM, and other systems react
                window.eventDispatcher?.emit(`global_variable_changed:${variableName}`, {
                    name: variableName,
                    value: unwrappedValue,
                    source: npcId   // the story that set it (an eventMapping skips writing back into that open chat)
                });

                // Save soon, as an eventMapping setGlobal does: otherwise an ink-set
                // global waits for the 30 s tick or the pagehide flush and a hard close
                // loses it. Debounced, and sync() sends deltas only.
                window.stateSync?.requestSoon?.();
            }
        };
    }

    /**
     * Broadcast a global variable change to all other loaded Ink stories
     * @param {string} variableName - Variable name
     * @param {*} value - New value
     * @param {string} sourceNpcId - NPC ID that triggered the change (to avoid feedback loop)
     */
    broadcastGlobalVariableChange(variableName, value, sourceNpcId) {
        if (!window.npcManager?.inkEngineCache) return;
        // Only declared globals reach the inks (see isGlobalVariable): an
        // undeclared name set at runtime stays in gameState
        if (!this.isGlobalVariable(variableName)) return;
        
        // Sync to all loaded stories except the source
        window.npcManager.inkEngineCache.forEach((inkEngine, npcId) => {
            if (npcId !== sourceNpcId && inkEngine?.story) {
                const story = inkEngine.story;
                if (story.variablesState.GlobalVariableExistsWithName(variableName)) {
                    try {
                        // Temporarily disable event to prevent loops
                        const oldHandler = story.variablesState.variableChangedEvent;
                        story.variablesState.variableChangedEvent = null;
                        
                        story.variablesState[variableName] = value;
                        
                        // Re-enable event
                        story.variablesState.variableChangedEvent = oldHandler;
                        
                        console.log(`📡 Broadcasted ${variableName} = ${value} to ${npcId}`);
                    } catch (err) {
                        console.warn(`⚠️ Could not broadcast to ${npcId}:`, err.message);
                    }
                }
            }
        });
    }

    /**
     * Sync inventory-based variables to story (items player has, tools available, etc.)
     * This checks what the player has in inventory and sets corresponding Ink variables.
     * Only sets variables that are declared in the story to avoid StoryException errors.
     * @param {Object} story - Ink story object
     * @param {Object} npc - NPC data (may have rfidCard property)
     */
    syncInventoryVariablesToStory(story, npc = null) {
        if (!story || !window.inventory?.items) return;

        // Helper to safely set a variable only if it exists in the story
        const safeSetVariable = (varName, value) => {
            try {
                if (story.variablesState[varName] !== undefined) {
                    story.variablesState[varName] = value;
                    return true;
                }
            } catch (error) {
                // Variable doesn't exist in this story, skip it
            }
            return false;
        };

        try {
            // Check for RFID cloner in inventory
            const hasRFIDCloner = window.inventory.items.some(item =>
                item?.scenarioData?.type === 'rfid_cloner'
            );
            if (safeSetVariable('has_rfid_cloner', hasRFIDCloner)) {
                console.log(`📱 Synced has_rfid_cloner = ${hasRFIDCloner}`);
            }

            // Check for keycards/items in inventory
            const hasItems = window.inventory.items.length > 0;
            if (safeSetVariable('has_keycard', hasItems)) {
                console.log(`🔑 Synced has_keycard = ${hasItems}`);
            }

            // If NPC has RFID card info, sync card protocol details
            if (npc?.rfidCard) {
                if (safeSetVariable('card_protocol', npc.rfidCard.rfid_protocol || '')) {
                    console.log(`📡 Synced card_protocol = ${npc.rfidCard.rfid_protocol}`);
                }
                if (safeSetVariable('card_name', npc.rfidCard.name || '')) {
                    console.log(`📡 Synced card_name = ${npc.rfidCard.name}`);
                }
                if (safeSetVariable('card_card_id', npc.rfidCard.card_id || '')) {
                    console.log(`📡 Synced card_card_id = ${npc.rfidCard.card_id}`);
                }

                // Set protocol-specific flags
                const isInstantClone = npc.rfidCard.rfid_protocol === 'EM4100' ||
                    npc.rfidCard.rfid_protocol === 'MIFARE_Classic_Weak_Defaults';
                if (safeSetVariable('card_instant_clone', isInstantClone)) {
                    console.log(`⚡ Synced card_instant_clone = ${isInstantClone}`);
                }

                const needsAttack = npc.rfidCard.rfid_protocol === 'MIFARE_Classic_Custom_Keys';
                if (safeSetVariable('card_needs_attack', needsAttack)) {
                    console.log(`🔓 Synced card_needs_attack = ${needsAttack}`);
                }

                const isUIDOnly = npc.rfidCard.rfid_protocol === 'MIFARE_DESFire';
                if (safeSetVariable('card_uid_only', isUIDOnly)) {
                    console.log(`🛡️ Synced card_uid_only = ${isUIDOnly}`);
                }
            }
        } catch (error) {
            console.warn(`⚠️ Error syncing inventory variables to story:`, error);
        }
    }
}

// Create global instance
const npcConversationStateManager = new NPCConversationStateManager();

// Export for use in modules
export default npcConversationStateManager;

// Also attach to window for global access
if (typeof window !== 'undefined') {
    window.npcConversationStateManager = npcConversationStateManager;
}
