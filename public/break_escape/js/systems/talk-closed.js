/**
 * Talk closed by a scene (T5 tide events, C2): while something is loose in the building nobody will talk.
 * Opt-in by a scenario block, so every other scenario is unchanged:
 *
 *   "talkClosed": {
 *     "whenGlobal": "tide_deep_in",          // closed while this global is true...
 *     "untilGlobal": "tide_deep_clear",      // ...and this one is not (optional)
 *     "line": "Not now. That thing is in the building.",
 *     "phoneMembers": ["ded_l_ann", "..."]   // phone threads with these contacts refuse too (optional)
 *   }
 *
 * It reads globals only, so it holds across a reload. A talk already open finishes; calls and other contacts stay open.
 * Callers: interactions.js (the tap gate), interaction-reach.js npcTalkBlocked (the talk icon) and the phone-chat
 * thread open (phone-chat-minigame.js openConversation, through window.talkClosed).
 */

function W() { return typeof window !== 'undefined' ? window : {}; }

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** The scenario's talkClosed block when it is usable, else null. Pure. */
export function talkClosedConfig(scenario) {
    const cfg = scenario?.talkClosed;
    if (!isObj(cfg) || typeof cfg.whenGlobal !== 'string' || !cfg.whenGlobal) return null;
    return cfg;
}

/**
 * True while the scene closes talk: `whenGlobal` is true and `untilGlobal` (when named) is not.
 * @param {object} [scenario] the bootstrap scenario (window.gameScenario)
 * @param {object} [globals]  the live globals (window.gameState.globalVariables)
 */
export function talkClosedByScene(scenario = W().gameScenario, globals = W().gameState?.globalVariables) {
    const cfg = talkClosedConfig(scenario);
    if (!cfg || !isObj(globals)) return false;
    if (globals[cfg.whenGlobal] !== true) return false;
    return !(typeof cfg.untilGlobal === 'string' && cfg.untilGlobal && globals[cfg.untilGlobal] === true);
}

/** The refusal line, or '' when the scenario gives none. Pure. */
export function talkClosedLine(scenario = W().gameScenario) {
    const line = talkClosedConfig(scenario)?.line;
    return typeof line === 'string' ? line.trim() : '';
}

/** True when a phone thread with this contact is refused now: talk is closed and the contact is a listed member. */
export function phoneTalkClosed(npcId, scenario = W().gameScenario, globals = W().gameState?.globalVariables) {
    const list = talkClosedConfig(scenario)?.phoneMembers;
    if (!Array.isArray(list) || !npcId || !list.includes(npcId)) return false;
    return talkClosedByScene(scenario, globals);
}

export const REFUSAL_GAP_MS = 3000;
const lastRefusal = new Map(); // npcId -> time

/**
 * The tap gate's refusal: when talk is closed, the person says the scenario's line as a bark (at most once per
 * REFUSAL_GAP_MS each) and the talk does not open. Returns true when it took the tap.
 */
export function refuseTalkIfClosed(npcId, now = Date.now()) {
    if (!talkClosedByScene()) return false;
    const w = W();
    const npc = npcId ? w.npcManager?.getNPC?.(npcId) : null;
    const line = talkClosedLine();
    const last = lastRefusal.get(npcId);
    if (!line || (last !== undefined && now - last < REFUSAL_GAP_MS)) return true;
    lastRefusal.set(npcId, now);
    const bark = w.barkSystem || w.npcManager?.barkSystem;
    if (npc && bark?.showBark) {
        bark.showBark({
            npcId: npc.id,
            npcName: npc.displayName,
            message: line,
            avatar: npc.avatar,
            useTTS: npc.npcType === 'person' && !!npc.voice,
            openPhone: false
        });
    } else {
        (w.gameAlert || w.showNotification)?.(line, 'info', '', 3000);
    }
    return true;
}

/** Tests only. */
export function _resetTalkClosed() { lastRefusal.clear(); }

// The phone thread reads it through window (minigames/phone-chat/phone-chat-minigame.js), so that file gains no import
if (typeof window !== 'undefined') window.talkClosed = { talkClosedByScene, phoneTalkClosed, talkClosedLine };
