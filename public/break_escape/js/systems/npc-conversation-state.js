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
// and the hearsay deal's hearsay_dealt (hearsay-stances.js); its stance VARs join at run time
// (addRunScopedNames), as their names come from GET /ink
const RUN_SCOPED_NAMES = ['call_answer_seconds', 'call_is_callback', 'hearsay_dealt'];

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

// Per-NPC person-chat story states (MI2 npcstate, tmp/handover/mi2/npcstate/PLAN.md
// sections 2-5). These mirror the server's checks (game.rb clean_npc_story_entry), so the
// client never sends an entry the server would refuse.
export const NPC_STORY_MAX_ENTRY_BYTES = 24 * 1024;   // the whole entry as the server encodes it (storedJsonBytes)
export const NPC_STORY_MAX_TOTAL_BYTES = 256 * 1024;
export const NPC_STORY_MAX_ENTRIES = 100;
const NPC_STORY_MAX_DELTA_NAMES = 50;
const NPC_STORY_MAX_DELTA_STRING_BYTES = 200;
const NPC_STORY_ID = /^[A-Za-z0-9_.-]{1,100}$/;
const NPC_STORY_HASH = /^[0-9a-f]{14}$/;
const NPC_STORY_KNOT = /^[A-Za-z0-9_.]{1,200}$/;
const NPC_STORY_DELTA_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,99}$/;
const NPC_STORY_BANNED_NAMES = new Set(['__proto__', 'constructor', 'prototype']);

/** UTF-8 bytes of a string (the server counts bytesize). */
function utf8Bytes(s) {
    return new TextEncoder().encode(s).length;
}

/**
 * The bytes the server weighs an entry at (game.rb npc_story_weight): the whole entry as
 * ActiveSupport::JSON.encode writes it, which is JSON.stringify plus HTML-safe escaping,
 * < > & as \u003c (5 bytes more each) and U+2028 / U+2029 as \u2028 (3 more each).
 * Measuring s raw would let a save the server refuses through, losing it on reload.
 * A small number JS writes as 1e-7 Ruby writes as 0.0000001: each number outside a
 * string with an e-N exponent is counted N bytes heavier, never less than Ruby's width.
 */
export function storedJsonBytes(value) {
    const json = JSON.stringify(value);
    let extra = 0;
    let inString = false;
    for (let i = 0; i < json.length; i++) {
        const ch = json.charCodeAt(i);
        if (inString) {
            if (ch === 0x5c) i++;
            else if (ch === 0x22) inString = false;
            else if (ch === 0x3c || ch === 0x3e || ch === 0x26) extra += 5;
            else if (ch === 0x2028 || ch === 0x2029) extra += 3;
        } else if (ch === 0x22) {
            inString = true;
        } else if (ch === 0x65 && json.charCodeAt(i + 1) === 0x2d) {
            const m = /^\d+/.exec(json.slice(i + 2));
            if (m) extra += Number(m[0]);
        }
    }
    return utf8Bytes(json) + extra;
}

/** A scalar `d` may hold: a boolean, a finite number within the safe-integer range (the server's bound), or a string of at most 200 bytes. */
function isDeltaScalar(v) {
    if (typeof v === 'boolean') return true;
    if (typeof v === 'number') return Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER;
    if (typeof v === 'string') return utf8Bytes(v) <= NPC_STORY_MAX_DELTA_STRING_BYTES;
    return false;
}

/** A `d` name the format allows (scenario membership is checked separately). */
function isDeltaName(name) {
    return typeof name === 'string' && NPC_STORY_DELTA_NAME.test(name) && !NPC_STORY_BANNED_NAMES.has(name);
}

/**
 * A clean, null-prototype copy of a `d` from outside (the server's bootstrap), or null
 * when any part breaks the format rules: like the server, one bad name or value refuses
 * the whole `d`. Scenario membership and read-only names are checked when it is applied.
 */
function cleanDelta(raw) {
    const out = Object.create(null);
    if (raw === undefined || raw === null) return out;
    if (typeof raw !== 'object' || Array.isArray(raw)) return null;
    const names = Object.keys(raw);
    if (names.length > NPC_STORY_MAX_DELTA_NAMES) return null;
    for (const name of names) {
        if (!isDeltaName(name)) return null;
        const pair = raw[name];
        if (!Array.isArray(pair) || pair.length !== 2 || !isDeltaScalar(pair[0]) || !isDeltaScalar(pair[1])) return null;
        out[name] = [pair[0], pair[1]];
    }
    return out;
}

/** True when s parses as an ink save: an integer inkSaveVersion and a flows object or callstackThreads array. */
function isInkSave(s) {
    let o;
    try { o = JSON.parse(s); } catch (e) { return false; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
    if (!Number.isInteger(o.inkSaveVersion)) return false;
    const flowsOk = o.flows && typeof o.flows === 'object' && !Array.isArray(o.flows);
    return !!(flowsOk || Array.isArray(o.callstackThreads));
}

// Rest ids are module-wide, never per minigame instance: instance A's rest 3 and
// instance B's rest 3 would otherwise collide, and revertToSettled would compare
// against the wrong rest (BUILD_HANDOVER deviation 2).
let restCounter = 0;

class NPCConversationStateManager {
    constructor() {
        this.conversationStates = new Map(); // { npcId: { storyState, variables, ... } }
        // The last settled s a sync was requested for, per NPC (one sync per new rest)
        this._storySyncRequested = new Map();
        // Story ids whose entry was left out of the export over a cap (logged once each)
        this._storyCapLogged = new Set();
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

            // Carry the settled snapshot (and the variables, when this save produced none)
            // over from the existing entry: a save must never wipe what the server is sent.
            // seededFromSave is NOT carried: an in-session save replaces the seed
            // (person-chat-seeded-restart.test.mjs; BUILD_HANDOVER deviation 1).
            const existing = this.conversationStates.get(npcId);
            if (existing?.settled) state.settled = existing.settled;
            if (!state.variables && existing?.variables) state.variables = existing.variables;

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
            // The first restore of a position seeded from the server (importNpcStoryStates):
            // validated and probed on a throwaway Story before the real one is touched.
            if (state.storyState && state.settledFromServer === true) {
                const fault = this._seededStateFault(state, story);
                if (fault) {
                    console.warn(`⚠️ Saved story position for ${npcId} not used (${fault}); restoring its variables only`);
                    this._dropSeededPosition(state);
                } else {
                    try {
                        story.state.LoadJson(state.storyState);
                    } catch (loadError) {
                        // The probe passed but the real load threw: the story may be half
                        // loaded, so the caller rebuilds it and restores again (variables only).
                        console.warn(`⚠️ Saved story position for ${npcId} failed to load after the probe:`, loadError?.message);
                        this._dropSeededPosition(state);
                        return 'load-failed';
                    }
                    state.settledFromServer = false;
                    const settled = state.settled;
                    state.seededRestore = { k: settled?.k, c: settled?.c, x: settled?.x === true, w: settled?.w === true };
                    // Undo the globals a click before the reload changed, so the replayed
                    // click counts once (PLAN section 2 (a), "When to apply")
                    this._applyDelta(settled?.d);
                    console.log(`✅ Restored the saved story position for NPC: ${npcId}`);
                    return true;
                }
            }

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
                    // Typed: a saved value whose type no longer matches the declared
                    // default (an int VAR that was a bool) keeps the new default
                    this.setDeclaredVariable(story, key, value, { typeChecked: true });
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
            && (RUN_SCOPED_NAMES.includes(name) || RUN_SCOPED_PREFIXES.some(prefix => name.startsWith(prefix))
                || this.extraRunScopedNames?.has(name) === true);
    }

    /**
     * Mark more ink VAR names as run-scoped (engine-written each load, never exported).
     * The hearsay deal's stance VARs: their names arrive with GET /ink.
     * @param {Iterable<string>} names
     */
    addRunScopedNames(names) {
        if (!this.extraRunScopedNames) this.extraRunScopedNames = new Set();
        for (const name of names || []) {
            if (typeof name === 'string' && name) this.extraRunScopedNames.add(name);
        }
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
    setDeclaredVariable(story, name, value, { typeChecked = false } = {}) {
        const vs = story?.variablesState;
        if (!vs?._defaultGlobalVariables?.has(name)) return false;
        try {
            if (typeChecked) {
                const current = vs.$(name);
                if (typeof current !== typeof value || current === null || value === null) {
                    console.warn(`⚠️ Saved ${name} has a different type from its declared default; kept the default`);
                    return false;
                }
            }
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

    // ============================================================
    // PER-NPC STORY STATES (MI2 npcstate): the settled snapshot
    // ============================================================
    //
    // The server only ever gets a settled snapshot of a person chat: a ToJson()
    // taken when every tag of every step read has run and every line read is on
    // screen. The person-chat minigame decides when that is and calls
    // settleNPCState; in-memory storyState keeps its old meaning. The API is
    // documented for the minigame in tmp/handover/mi2/npcstate/CLIENT_A.md.

    /**
     * A new rest id, unique across every minigame instance on the page. Take one
     * at each choice rest and pass it to settleNPCState as meta.rest; keep the id
     * of the rest a click was made from for revertToSettled.
     * @returns {number}
     */
    nextRestId() {
        restCounter += 1;
        return restCounter;
    }

    /**
     * Store a settled snapshot of an NPC's story: settled = { s, h, k, c, x, at, rest }.
     * Clears the click delta `d` (the snapshot now holds those changes). With
     * meta.sync, asks for a sync soon, but only when s differs from the last s a
     * sync was asked for (one sync per new rest, none for a cleanup at the same rest).
     * @param {string} npcId
     * @param {Object} story - the live inkjs Story (story.__beHash set by InkEngine)
     * @param {Object} [meta]
     * @param {string} [meta.k] - npc.lastEnteredKnot
     * @param {string} [meta.c] - npc.currentKnot (the export reads the live value anyway)
     * @param {boolean} [meta.x] - closed by exit
     * @param {boolean} [meta.w] - with x: the goodbye had words
     * @param {number} [meta.rest] - the rest id (nextRestId) that produced it
     * @param {boolean} [meta.sync] - request a sync (choice rests, exit, end, cleanup)
     * @returns {Object|null} the settled snapshot, or null if the story could not be read
     */
    settleNPCState(npcId, story, meta = {}) {
        if (!npcId || !story?.state) return null;
        let s;
        try {
            s = story.state.ToJson();
        } catch (e) {
            console.warn(`⚠️ Could not settle ${npcId}'s story state:`, e.message);
            return null;
        }
        const entry = this.conversationStates.get(npcId) ||
            { timestamp: Date.now(), hasEnded: !!story.state.hasEnded };
        const settled = {
            s,
            h: typeof story.__beHash === 'string' ? story.__beHash : null,
            k: typeof meta.k === 'string' ? meta.k : undefined,
            c: typeof meta.c === 'string' ? meta.c : undefined,
            x: meta.x === true ? true : undefined,
            w: meta.x === true && meta.w === true ? true : undefined,
            at: Date.now(),
            rest: Number.isInteger(meta.rest) ? meta.rest : null
        };
        // settled is replaced whole, so the click delta `d` starts empty again
        entry.settled = settled;
        // A fresh snapshot is not a server seed: the next restore is an in-memory one
        entry.settledFromServer = false;
        if (!this.conversationStates.has(npcId)) this.conversationStates.set(npcId, entry);
        if (meta.sync && this._storySyncRequested.get(npcId) !== s) {
            this._storySyncRequested.set(npcId, s);
            try { window.stateSync?.requestSoon?.(); } catch (e) { /* the periodic sync sends it */ }
        }
        return settled;
    }

    /**
     * After the person-chat cleanup save, when a pending reply with an unrun
     * ending_check was dropped (PLAN section 2, revertToSettled; BUILD_HANDOVER
     * deviation 3: it must run after the cleanup save, which would otherwise
     * overwrite the reverted storyState).
     * - settled.rest === clickRestId: copy settled.s into storyState and undo the
     *   click's globals (`d`, no events).
     * - no settled: delete storyState, so the reopen starts fresh.
     * - settled from an older rest: do nothing (reverting would undo real progress).
     * @param {string} npcId
     * @param {number|null} clickRestId - the rest id the click was made from
     * @returns {'reverted'|'cleared'|'kept'|'none'}
     */
    revertToSettled(npcId, clickRestId) {
        const entry = this.conversationStates.get(npcId);
        if (!entry) return 'none';
        const settled = entry.settled;
        if (!settled) {
            delete entry.storyState;
            console.log(`↩️ ${npcId}: no settled rest; the reopen starts fresh`);
            return 'cleared';
        }
        if (settled.rest !== null && settled.rest === clickRestId) {
            entry.storyState = settled.s;
            this._applyDelta(settled.d);
            console.log(`↩️ ${npcId}: reverted to the rest the click was made from`);
            return 'reverted';
        }
        console.log(`↩️ ${npcId}: settled snapshot is from an older rest; not reverted`);
        return 'kept';
    }

    /**
     * The seeded-restore details for the minigame, once: { k, c, x } from the
     * server's entry, set by the first restore of a seeded position (restoreNPCState
     * returned true). Null otherwise. Reading it clears it.
     * @param {string} npcId
     * @returns {{k?: string, c?: string, x: boolean, w: boolean}|null}
     */
    consumeSeededRestore(npcId) {
        const entry = this.conversationStates.get(npcId);
        const info = entry?.seededRestore || null;
        if (entry) delete entry.seededRestore;
        return info;
    }

    /**
     * Per-NPC settled story states for the server (state-sync.js npcStoryStates):
     * { npcId: { s, h, k?, c?, x?, w?, d?, at } }. Only NPCs with a settled snapshot,
     * and only entries that pass the server's checks. `c` is read from
     * window.npcManager.npcs at export time (read-only), so a mapping that moved the
     * knot after the last settle still reaches the server. Over the count or total
     * cap the oldest `at` are left out (state-sync then deletes them on the server).
     * state-sync compares entries without `at`; the server orders evictions by it, and
     * every key counts towards the caps (storedJsonBytes, the server's measure).
     * @returns {Object}
     */
    exportNpcStoryStates() {
        const candidates = [];
        for (const [npcId, entry] of this.conversationStates) {
            const settled = entry?.settled;
            if (!settled || typeof settled.s !== 'string') continue;
            if (typeof npcId !== 'string' || !NPC_STORY_ID.test(npcId)) continue;
            if (typeof settled.h !== 'string' || !NPC_STORY_HASH.test(settled.h)) continue;
            const out = { s: settled.s, h: settled.h };
            if (typeof settled.k === 'string' && NPC_STORY_KNOT.test(settled.k)) out.k = settled.k;
            const liveKnot = this._liveCurrentKnot(npcId);
            const c = typeof liveKnot === 'string' ? liveKnot : settled.c;
            if (typeof c === 'string' && NPC_STORY_KNOT.test(c)) out.c = c;
            if (settled.x === true) out.x = true;
            if (settled.w === true) out.w = true;
            const d = this._exportableDelta(settled.d);
            if (d) out.d = d;
            out.at = Number.isFinite(settled.at) ? settled.at : 0;
            const weight = storedJsonBytes(out);
            if (weight > NPC_STORY_MAX_ENTRY_BYTES) {
                this._logStoryCap(npcId, `is ${weight} bytes, over the ${NPC_STORY_MAX_ENTRY_BYTES}-byte entry cap`);
                continue;
            }
            candidates.push({ npcId, out, weight });
        }
        // Newest first; keep within the count and total caps
        candidates.sort((a, b) => b.out.at - a.out.at);
        const result = {};
        let total = 0;
        let count = 0;
        for (const { npcId, out, weight } of candidates) {
            if (count >= NPC_STORY_MAX_ENTRIES || total + weight > NPC_STORY_MAX_TOTAL_BYTES) {
                this._logStoryCap(npcId, 'left out over the total story-state cap (oldest first)');
                continue;
            }
            result[npcId] = out;
            total += weight;
            count += 1;
        }
        return result;
    }

    /**
     * Seed the server's saved story positions (bootstrap savedNpcStoryStates; game.js
     * calls this after importNpcInkVariables). Entries are hostile input: each is
     * checked like the server checks it, and a bad entry is skipped whole. A good one
     * merges into the variables-only seed (keeping variables and seededFromSave), sets
     * settled and storyState, and marks settledFromServer, so the first restore is
     * validated and probed. In-session state wins, as importNpcInkVariables.
     * @param {Object} saved - { npcId: { s, h, k?, c?, x?, w?, d? } }
     * @returns {number} how many entries were seeded
     */
    importNpcStoryStates(saved) {
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return 0;
        let seeded = 0;
        for (const npcId of Object.keys(saved)) {
            if (!NPC_STORY_ID.test(npcId)) continue;
            const raw = saved[npcId];
            if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
            const { s, h } = raw;
            if (typeof s !== 'string' || utf8Bytes(s) > NPC_STORY_MAX_ENTRY_BYTES) continue;
            if (typeof h !== 'string' || !NPC_STORY_HASH.test(h)) continue;
            if (!isInkSave(s)) continue;
            const d = cleanDelta(raw.d);
            if (d === null) {
                console.warn(`⚠️ Saved story state for ${npcId} has a malformed d; skipped`);
                continue;
            }
            const existing = this.conversationStates.get(npcId);
            if (existing && existing.seededFromSave !== true) continue;
            const settled = {
                s, h,
                k: typeof raw.k === 'string' && NPC_STORY_KNOT.test(raw.k) ? raw.k : undefined,
                c: typeof raw.c === 'string' && NPC_STORY_KNOT.test(raw.c) ? raw.c : undefined,
                x: raw.x === true ? true : undefined,
                w: raw.x === true && raw.w === true ? true : undefined,
                at: typeof raw.at === 'number' && Number.isFinite(raw.at) && Math.abs(raw.at) <= Number.MAX_SAFE_INTEGER ? raw.at : 0,
                rest: null
            };
            if (Object.keys(d).length > 0) settled.d = d;
            const entry = existing || { timestamp: 0, seededFromSave: true };
            entry.hasEnded = false;
            entry.settled = settled;
            entry.storyState = s;
            entry.settledFromServer = true;
            this.conversationStates.set(npcId, entry);
            // What the server holds already: no sync needed until the next new rest
            this._storySyncRequested.set(npcId, s);
            seeded += 1;
        }
        console.log(`🗂️ Seeded saved story positions for ${seeded} NPC(s)`);
        return seeded;
    }

    /** Why a seeded position cannot be loaded into `story`, or null if it can (probe included). */
    _seededStateFault(state, story) {
        const s = state.storyState;
        if (typeof s !== 'string' || !isInkSave(s)) return 'not an ink save';
        const h = state.settled?.h;
        if (typeof h !== 'string' || !story.__beHash || h !== story.__beHash) return 'story hash differs';
        const source = story.__beSource;
        const StoryClass = story.constructor;
        if (typeof source !== 'string' || typeof StoryClass !== 'function') return 'no story source to probe';
        try {
            const probe = new StoryClass(source);
            probe.allowExternalFunctionFallbacks = true;
            probe.state.LoadJson(s);
        } catch (e) {
            return `probe failed: ${e?.message}`;
        }
        return null;
    }

    /** Forget a seeded position that cannot be used: the NPC falls back to its variables. */
    _dropSeededPosition(state) {
        delete state.storyState;
        delete state.settled;
        delete state.seededRestore;
        state.settledFromServer = false;
    }

    /** npc.currentKnot from the NPC manager, read-only; undefined when unknown. */
    _liveCurrentKnot(npcId) {
        try {
            const npcs = window.npcManager?.npcs;
            const npc = typeof npcs?.get === 'function' ? npcs.get(npcId) : undefined;
            return npc?.currentKnot;
        } catch (e) {
            return undefined;
        }
    }

    _logStoryCap(npcId, why) {
        if (this._storyCapLogged.has(npcId)) return;
        this._storyCapLogged.add(npcId);
        console.warn(`⚠️ Story state for ${npcId} not sent: ${why}`);
    }

    /**
     * A global `d` may name: declared in the scenario's globalVariables (the server
     * knows nothing else; a bare global_ prefix is not enough) and not read-only.
     */
    _isDeltaGlobal(name) {
        if (!isDeltaName(name)) return false;
        if (this.isReadOnlyGlobal(name)) return false;
        if (this.declaredGlobalNames) return this.declaredGlobalNames.has(name);
        const scenarioGlobals = window.gameScenario?.globalVariables;
        return !!scenarioGlobals && typeof scenarioGlobals === 'object' &&
            Object.prototype.hasOwnProperty.call(scenarioGlobals, name);
    }

    /** `d` as the server accepts it (a plain object), or null when empty. */
    _exportableDelta(d) {
        if (!d || typeof d !== 'object') return null;
        const out = {};
        let n = 0;
        for (const name of Object.keys(d)) {
            if (n >= NPC_STORY_MAX_DELTA_NAMES) break;
            if (!this._isDeltaGlobal(name)) continue;
            const pair = d[name];
            if (!Array.isArray(pair) || pair.length !== 2 || !isDeltaScalar(pair[0]) || !isDeltaScalar(pair[1])) continue;
            out[name] = [pair[0], pair[1]];
            n += 1;
        }
        return n > 0 ? out : null;
    }

    /**
     * Apply a click delta: for each [before, after], take the click's change back.
     * Numbers revert by difference (current - (after - before)), so a change another
     * writer made between the click and this reopen is kept and the replayed click
     * counts once. Other values are written back only while gameState still holds
     * `after`; one that has moved since is left alone. No
     * global_variable_changed event (it would drive mappings, timers and objectives
     * with the old value); the replayed click emits normally. Written into gameState,
     * and into every cached story with its observer held off, then a sync is asked
     * for. Inline rather than global-writer.js's writeGlobal so this module keeps no
     * imports; the effect is writeGlobal with deferEmit and the events dropped.
     * @returns {number} how many names were written
     */
    _applyDelta(d) {
        const globals = window.gameState?.globalVariables;
        if (!d || typeof d !== 'object' || !globals) return 0;
        let written = 0;
        for (const name of Object.keys(d)) {
            if (!this._isDeltaGlobal(name)) continue;
            const pair = d[name];
            if (!Array.isArray(pair) || pair.length !== 2 || !isDeltaScalar(pair[0]) || !isDeltaScalar(pair[1])) continue;
            const [before, after] = pair;
            if (!Object.prototype.hasOwnProperty.call(globals, name)) continue;
            const current = globals[name];
            let value;
            if (current === after) {
                value = before;
            } else if (typeof before === 'number' && typeof after === 'number' && typeof current === 'number') {
                value = current - (after - before);
                if (!Number.isFinite(value)) continue;
            } else {
                continue;
            }
            if (value === current) continue;
            globals[name] = value;
            this.broadcastGlobalVariableChange(name, value, null);
            written += 1;
        }
        if (written) {
            console.log(`↩️ Undid ${written} global change(s) from a click before the reload`);
            try { window.stateSync?.requestSoon?.(); } catch (e) { /* the periodic sync sends it */ }
        }
        return written;
    }

    /**
     * Record a shared-global change in the NPC's click delta (PLAN section 2 (a)).
     * Called by the observer before gameState is written, while a settled snapshot
     * exists: [first before, latest after]; a name back at its first value is dropped.
     * Only the person chat's own story counts (story.__beSettles, set by the
     * minigame): a bark, phone chat or mail story keyed on the same NPC id is not
     * replayed by the reopen, so reverting its change would lose it.
     * @param {Object} [story] - the story whose observer saw the change
     */
    _recordDelta(npcId, name, oldValue, newValue, story) {
        if (story?.__beSettles !== true) return;
        const settled = this.conversationStates.get(npcId)?.settled;
        if (!settled) return;
        if (!this._isDeltaGlobal(name)) return;
        if (!isDeltaScalar(newValue)) return;
        if (!settled.d) settled.d = Object.create(null);
        const d = settled.d;
        if (Object.hasOwn(d, name)) {
            d[name][1] = newValue;
        } else {
            if (!isDeltaScalar(oldValue)) return;
            if (Object.keys(d).length >= NPC_STORY_MAX_DELTA_NAMES) {
                console.warn(`⚠️ ${npcId}: click delta full; ${name} not recorded`);
                return;
            }
            d[name] = [oldValue, newValue];
        }
        if (d[name][0] === newValue) delete d[name];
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

                // The click delta `d`: the old value is read here, before the write below
                this._recordDelta(npcId, variableName, window.gameState.globalVariables[variableName], unwrappedValue, story);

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
