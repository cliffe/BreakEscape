/**
 * Hearsay deal stances (eh_lodge; HEARSAY_DEAL.md Session 4).
 *
 * A dealt hearsay card's stance (does the source NPC say "mark" or "clean"?) is an
 * ink-local VAR of that NPC's story, never a scenario global, so it never ships in
 * the bootstrap. GET /ink adds `hearsayStances` ({ varName: true for mark }) to a met
 * NPC's story and `hearsayPending: true` to a story fetched before the NPC was met
 * (a room shown before it is opened). This module:
 *   - writes the stances, plus `hearsay_dealt = true`, through the engine-variable
 *     writer hook, so they go in after every restore and sync, before the first line;
 *   - writes `hearsay_dealt = false` while pending, so the ink skips the claim line
 *     and its grant and the topic stays open;
 *   - re-fetches GET /ink once before the first line when the story is pending
 *     (ensureHearsayStances), bounded by a timeout so a slow or failed answer never
 *     holds the conversation.
 * The names are run-scoped (never exported or sent to the server). A story with
 * neither field gets nothing from the writer, so other missions are unchanged.
 *
 * @module hearsay-stances
 */

import npcConversationStateManager from './npc-conversation-state.js';
import { hearsayFieldsOf } from './ink/ink-engine.js';

export const HEARSAY_WRITER_ID = 'hearsay-stances';
export const HEARSAY_DEALT_VAR = 'hearsay_dealt';
export const HEARSAY_REFETCH_TIMEOUT_MS = 4000;

const VAR_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,99}$/;

// npcId -> { varName: bool }, learned this session from a met NPC's GET /ink answer
const known = new Map();

/** Only well-formed names with boolean values; null when nothing usable is left. */
function cleanStances(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const out = {};
    for (const [name, value] of Object.entries(raw)) {
        if (name === HEARSAY_DEALT_VAR || !VAR_NAME.test(name) || typeof value !== 'boolean') continue;
        out[name] = value;
    }
    return Object.keys(out).length > 0 ? out : null;
}

/** Remember an NPC's stances and keep their names out of every export. */
export function rememberHearsayStances(npcId, raw, manager = npcConversationStateManager) {
    const stances = cleanStances(raw);
    if (!npcId || !stances) return null;
    known.set(npcId, stances);
    manager?.addRunScopedNames?.(Object.keys(stances));
    return stances;
}

/** The stances known for an NPC, from this session's store or the loaded story. */
export function hearsayStancesFor(npcId, story) {
    if (npcId && known.has(npcId)) return known.get(npcId);
    const fromStory = cleanStances(story?.__beHearsay);
    if (fromStory && npcId) return rememberHearsayStances(npcId, fromStory);
    return fromStory;
}

/**
 * The engine-variable writer: { ...stances, hearsay_dealt: true } when known,
 * { hearsay_dealt: false } while pending, null for any other story.
 */
export function hearsayVariablesFor({ npcId, story } = {}) {
    const stances = hearsayStancesFor(npcId, story);
    if (stances) return { ...stances, [HEARSAY_DEALT_VAR]: true };
    if (story?.__beHearsayPending === true) return { [HEARSAY_DEALT_VAR]: false };
    return null;
}

/**
 * Before the first line: when the loaded story is pending and no stances are known
 * for this NPC, fetch GET /ink once more (the talk has now recorded the encounter)
 * and keep the stances it carries. Resolves within `timeoutMs` whatever happens;
 * on a slow, failed or still-pending answer the story stays pending (fallback).
 * @returns {Promise<boolean>} true when stances are known afterwards
 */
export async function ensureHearsayStances(npcId, story, {
    fetchImpl = (typeof fetch === 'function' ? fetch : null),
    gameId = (typeof window !== 'undefined' ? window.breakEscapeConfig?.gameId : undefined),
    timeoutMs = HEARSAY_REFETCH_TIMEOUT_MS
} = {}) {
    if (!npcId || !story) return false;
    if (hearsayStancesFor(npcId, story)) return true;
    if (story.__beHearsayPending !== true || !gameId || typeof fetchImpl !== 'function') return false;

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let timer = null;
    const timeout = new Promise(resolve => {
        timer = setTimeout(() => { controller?.abort?.(); resolve(null); }, timeoutMs);
    });
    const request = (async () => {
        try {
            const url = `/break_escape/games/${gameId}/ink?npc=${encodeURIComponent(npcId)}`;
            const resp = await fetchImpl(url, controller ? { signal: controller.signal } : undefined);
            if (!resp?.ok) return null;
            return hearsayFieldsOf(await resp.json());
        } catch (e) {
            return null;
        }
    })();
    try {
        const fields = await Promise.race([request, timeout]);
        const stances = rememberHearsayStances(npcId, fields?.stances);
        if (!stances) {
            console.warn(`⚠️ Hearsay stances for ${npcId} not available; its hearsay waits for a later talk`);
            return false;
        }
        story.__beHearsay = stances;
        story.__beHearsayPending = false;
        return true;
    } finally {
        clearTimeout(timer);
    }
}

/** Register the writer (idempotent: registering again replaces it). */
export function installHearsayStances(manager = npcConversationStateManager) {
    manager?.registerEngineVariableWriter?.(HEARSAY_WRITER_ID, hearsayVariablesFor);
}

/** Test helper: forget every stance learned this session. */
export function _resetHearsayStancesForTest() {
    known.clear();
}

installHearsayStances();
