import { displayDashes } from '../utils/display-dashes.js';
import { authorHtml } from '../utils/author-html.js';
import { writeGlobal } from './global-writer.js';
import { resolveObjectField } from '../utils/conditional-text.js';
import { grantFact, readyToastText, readyToastTitle } from './social-intel.js';

/**
 * Record a Social-Engineering/physical capture through the capture client
 * (window.submitSECapture, set by capture-client.js): it mirrors the entry, queues a
 * server-owned `captures` sync part and runs the sync, first-capture-wins. No import is
 * added: apply-actions.js is copied by several node test harnesses that stub only its
 * known imports, and the harnesses that assert captures stub window.submitSECapture.
 *
 * `input` names the target and the AUTHORED fiction (credential address/secret, or a
 * foothold host/note) — never anything the player typed. The physical pentest lab
 * builds this input by merging an NPC's own `usePayload` (the per-NPC credential that
 * rides on `npc_used`) over a static template, so the object that was "used" never
 * holds the secret; see NPC_NEEDS_SYSTEM.md §13. Kept exported and on window; callers
 * that await it still work (it now returns the boolean straight away).
 */
export function recordSECapture(input) {
    if (typeof window === 'undefined' || typeof window.submitSECapture !== 'function') {
        console.error('[applyActions] add_capture: window.submitSECapture missing; not recorded');
        return false;
    }
    return window.submitSECapture(input) === true;
}

if (typeof window !== 'undefined') window.recordSECapture = recordSECapture;

/**
 * Tell the server an item has left the inventory (POST /inventory, action_type remove).
 * `usedOn` names the object the item was used on (its scenario id): the server then records
 * a plant when that object takes the item (engine plan section 6, capture proofs). Awaits the
 * answer and retries once on a network error or a 5xx; a refusal is logged and not retried.
 * Resolves true when the server accepted the removal.
 * `withBody: true` (a gated remove, the caller waits): resolves true on success, the refusal body
 * (a plain object) on a 4xx refusal that has one, and false after the retried network failure, a
 * 5xx or a refusal with no body. The caller reads only `error` from a body, never `message`.
 */
export async function sendInventoryRemove(id, { usedOn = null, gameId = null, withBody = false } = {}) {
    const gid = gameId || (typeof window !== 'undefined' ? window.breakEscapeConfig?.gameId : null);
    if (!id || !gid) return false;
    const body = { action_type: 'remove', item: { id } };
    if (typeof usedOn === 'string' && usedOn) body.used_on = usedOn;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const resp = await fetch(`/break_escape/games/${gid}/inventory`, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.content || ''
                },
                body: JSON.stringify(body)
            });
            if (resp?.ok !== false) {
                // EH1: a removal can change server-written globals (heldItemGlobals)
                if (window.deductionRuntime) {
                    const clientTs = window.stateSync?.nextClientTs?.();
                    try { window.stateSync?.applyServerWrites?.(await resp.json(), clientTs); } catch (e) { /* no body */ }
                }
                return true;
            }
            if (resp.status >= 500 && attempt === 1) continue;
            console.warn('[applyActions] the server refused an inventory remove:', id, resp.status);
            if (withBody && resp.status < 500) {
                try {
                    const refusal = await resp.json();
                    if (refusal && typeof refusal === 'object' && !Array.isArray(refusal)) return refusal;
                } catch (e) { /* no body: a plain failure */ }
            }
            return false;
        } catch (err) {
            if (attempt === 1) continue;
            console.error('[applyActions] inventory remove sync failed:', id, err);
            return false;
        }
    }
    return false;
}
if (typeof window !== 'undefined') window.sendInventoryRemove = sendInventoryRemove;

// Gated removes (privilege plan P478-541): a remove of an item the object's USB policy refuses is
// sent first and waited for, because the server may refuse it (a lapsed override). Both sets hold
// scenario ids from the send until every kind of answer. No state is synced.
export const plantsInFlight = new Set();   // object ids with a gated remove awaiting its answer
export const itemsInFlight = new Set();    // item ids with a gated remove awaiting its answer

// Personal quests: members whose walk-out waits for their reveal chat to close, and how long a replayed reveal
// waits for that chat to open before the member leaves anyway.
const questLeaveHold = new Set();
/** How many reveal chats are held right now (the rite waits for them to finish). */
export function questLeaveHoldSize() { return questLeaveHold.size; }
if (typeof window !== 'undefined') window.questLeaveHoldSize = questLeaveHoldSize;

// open_rite triggers an action may name (PQ S7a). Anything missing or unknown means `tide`. `auto` picks the first that
// holds from public globals, in the server's order (deduction_accusation.rb deduction_finale_trigger). Twin of
// deduction-strings.js RITE_AUTO_ORDER and riteTideFull (the casebook's call reads those); kept here so harnesses need
// no extra file. test/fixtures/doom/rite_tide_cases.json runs the same cases through both twins and the server.
const RITE_TRIGGERS = new Set(['tide', 'all_revealed', 'seal', 'last_bell', 'wrong_ko', 'auto']);
const RITE_AUTO_ORDER = [['pq_all_revealed', 'all_revealed'], ['doom_threshold_rite', 'tide'], ['pq_seal', 'seal'], ['pq_last_bell', 'last_bell'], ['pq_wrong_ko_finale', 'wrong_ko']];
const riteOn = (v) => v === true || v === 'true';
/** The server's deduction_tide_full?: the threat at its max (`doomMax`, the public doom view's max) or the rite's mark crossed. */
export function riteTideFull(globals, doomMax) {
    const g = globals && typeof globals === 'object' ? globals : {};
    if (riteOn(g.doom_threshold_rite)) return true;
    const max = Number(doomMax);
    const level = Number(g.doom_level);
    return doomMax !== null && doomMax !== undefined && g.doom_level !== null && g.doom_level !== undefined && g.doom_level !== ''
        && Number.isFinite(max) && Number.isFinite(level) && level >= max;
}
/** The trigger an open_rite action opens with, or null when `auto` finds nothing standing. */
export function resolveRiteTrigger(raw, globals, doomMax) {
    const t = typeof raw === 'string' && RITE_TRIGGERS.has(raw) ? raw : 'tide';
    if (t !== 'auto') return t;
    const g = globals && typeof globals === 'object' ? globals : {};
    const hit = RITE_AUTO_ORDER.find(([name, trigger]) => (trigger === 'tide' ? riteTideFull(g, doomMax) : riteOn(g[name])));
    return hit ? hit[1] : null;
}
// A lose_ally toast for a member whose reveal chat is still up waits here and shows when the hold is released
const questHeldToast = new Map();
const QUEST_REVEAL_WAIT_MS = 4000;
const QUEST_REVEAL_POLL_MS = 400;
// A reveal that cannot open (a knocked-out member, a mapping with no chat) is given up after this many 4 s fallbacks
const QUEST_REVEAL_MAX_FALLBACKS = 3;
const QUEST_REVEAL_SETTLE_MS = 250;
const REMOVE_FAILED_LINE = 'That did not go through. Try again.';

/**
 * Send one gated remove and wait. Resolves true when the server took the item; the caller then
 * removes it from the tray and carries on. On anything else it shows the line (the server's
 * `error` only, never `message`), emits usb_refused:<objectId> for that refusal, and resolves
 * false: the item stays. Both in-flight sets are filled for the send and emptied on every answer.
 * Shared with the plant in interactions.js.
 */
export async function sendGatedRemove(itemId, objectId, { gameId = null } = {}) {
    plantsInFlight.add(objectId);
    itemsInFlight.add(itemId);
    let answer = false;
    try {
        answer = await sendInventoryRemove(itemId, { usedOn: objectId, gameId, withBody: true });
    } catch (err) {
        answer = false;
    } finally {
        plantsInFlight.delete(objectId);
        itemsInFlight.delete(itemId);
    }
    if (answer === true) return true;
    const line = answer && typeof answer.error === 'string' && answer.error.trim() ? answer.error : REMOVE_FAILED_LINE;
    window.gameAlert?.(line, 'warning', '', 4000);
    if (answer && answer.reason === 'usb_refused') {
        window.eventDispatcher?.emit(`usb_refused:${objectId}`, { objectId, itemId, usbClass: null });
    }
    return false;
}

function heldMatches(wanted) {
    return (window.inventory?.items || []).filter(it => {
        const d = it?.scenarioData || {};
        if (d.id && itemsInFlight.has(d.id)) return false;
        return wanted.includes(d.type) || wanted.includes(d.id) || wanted.includes(d.name);
    });
}

/**
 * Card revocation (the left-card consequence, NPC_NEEDS_SYSTEM.md §3.3b).
 *
 * When the owner of a left-behind access card returns and finds it gone, the
 * card is cancelled: neither the physical keycard nor any saved clone of the
 * same `card_id` opens doors any more. The cancelled ids live in the global
 * `revoked_card_ids` (an array, persisted and synced like any other global), so
 * the state survives a reload. The RFID unlock path reads it through
 * `window.isCardRevoked` (unlock-system.js `evaluateRfidCredential` and the
 * cloner's tap/emulate paths), with no static import either way.
 */
export function isCardRevoked(cardId) {
    if (cardId == null) return false;
    const list = (typeof window !== 'undefined' && window.gameState?.globalVariables?.revoked_card_ids) || [];
    return Array.isArray(list) && list.includes(cardId);
}
if (typeof window !== 'undefined') window.isCardRevoked = isCardRevoked;

// The server withholds the entry of a fact the player has not earned (R1-S1) and sends it as the
// fact is earned. Merge each into the live social.intelFacts before the grant, as a feed fact is,
// so grantFact finds its label. An id already listed is left as it is.
function mergeEarnedFactEntries(map) {
    if (!map || typeof map !== 'object' || Array.isArray(map)) return;
    const sc = window.gameScenario;
    if (!sc || typeof sc !== 'object') return;
    for (const [id, entry] of Object.entries(map)) {
        if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        if (!sc.social || typeof sc.social !== 'object') sc.social = {};
        if (!sc.social.intelFacts || typeof sc.social.intelFacts !== 'object') sc.social.intelFacts = {};
        if (!Object.prototype.hasOwnProperty.call(sc.social.intelFacts, id)) sc.social.intelFacts[id] = entry;
    }
}

// The route form of a deduction cell grant (plan 4.1, 5.5): the caller's options go to the runtime
// unread, with the route number; the runtime owns the options-to-claim table. With no runtime (which
// a scenario without a case never reaches) it logs once and does nothing.
let warnedNoDeductionRuntime = false;
// Test-only: lets a test start from "not yet warned" whatever ran before it
export function resetDeductionRouteWarning() { warnedNoDeductionRuntime = false; }
function claimDeductionRoute(options, route, type) {
    const rt = typeof window !== 'undefined' ? window.deductionRuntime : null;
    // A tap waiting to read the claimed text (interactions.js readAfterClaim) is told how the claim ended
    const settled = options?.onClaimSettled;
    if (!rt || typeof rt.claimRoute !== 'function') {
        settled?.(null);
        if (!warnedNoDeductionRuntime) {
            warnedNoDeductionRuntime = true;
            console.warn(`[applyActions] ${type}: route ${route} needs the deduction runtime; not claimed`);
        }
        return;
    }
    if (!settled) { runtimeCall(() => rt.claimRoute(options, route), type); return; }
    runtimeCall(() => new Promise(resolve => resolve(rt.claimRoute(options, route)))
        .then(settled, e => { settled(null); throw e; }), type);
}

// A deduction runtime request: not waited for, and neither a throw nor a rejection stops the list
function runtimeCall(fn, type) {
    try {
        Promise.resolve(fn()).catch(e => console.warn(`[applyActions] ${type} failed:`, e));
    } catch (e) {
        console.warn(`[applyActions] ${type} failed:`, e);
    }
}

/**
 * Shared action executor for scenario-defined action descriptors.
 *
 * The same descriptor format is used by flag-station `flagRewards`,
 * object `triggerOnInteract`, and any other source that needs to produce
 * side-effects in the game world without duplicating the dispatch logic.
 *
 * Supported action types:
 *   set_global     { key, value, syncSoon? } — patches gameState.globalVariables and fires
 *                                      global_variable_changed:<key>; a changed value asks for a
 *                                      soon sync; syncSoon: true does so for a same-value re-set too
 *   grant_fact     { fact }          — grants an intel fact once (note, readiness) and
 *                                      toasts "Noted: <fact label>" (00 S15)
 *   emit_event     { event_name, callOut? } — fires a raw eventDispatcher event ({ source }, plus
 *                                      searchTapped: true when options.searchTapped is true; a
 *                                      call_out:<npcId> event also carries callOut's keys)
 *   complete_task  { taskId }        — marks an objective task complete
 *   unlock_object  { objectId }      — unlocks a world object (+ optional server persist)
 *   unlock_door    { room_id }       — adds room_id to gameState.unlockedRooms
 *   give_item      { item }          — adds an item sprite to the player inventory
 *   remove_item    { item }          — removes a named item (type/id/name, or an
 *                                      array of them) from inventory + the server copy
 *   add_capture    { capture }       — records a credential/foothold into se_captures
 *   set_costume    { costume }       — swaps the player sprite to scenario.disguises[costume]
 *   clear_costume  {}                — restores the chosen avatar
 *   wear           { itemId }:       puts a held wearable item on (wearables.js)
 *   take_off       { itemId? }:      takes the worn item off
 *   remove_world_item { item, roomId?, roomIds? } — takes the learner's dropped object back
 *   start_patrol / resume_patrol { npc, speed? } — an NPC's authored patrol starts or resumes
 *   hint           { message, title?, display? }: shows an informational alert to the player, for a time set by its length;
 *                    display "panel" opens the examine panel instead (a repeat click adds "already in your case file")
 *   lighting_dip   { level?, ms? }   — one slow brownout dip of the room lights
 *   play_sound     { sound, volume?, times?, gapMs?, inRooms? } — plays a preloaded sound (systems/sound-manager.js)
 *                    through window.soundManager; cosmetic, nothing saved or synced
 *   screen_shake   { strength?, durationMs?, inRooms? } — a short camera shake (window.screenEffects.shake);
 *                    cosmetic, nothing saved or synced; none under prefers-reduced-motion
 *   glimpse        { room, texture, frame?, edgeY, ... } — a dark shape sinks at a water line (window.glimpse,
 *                    systems/glimpse.js); nothing saved or synced, except its optional seenGlobal /
 *                    missedGlobal pair
 *   Deduction board (plan 5.4; the runtime, window.deductionRuntime, does the work):
 *   verdict        { suspect, value?, kind? }  verdict_close {}
 *   open_rite      { trigger? }  — opens the rite screen (personal quests). trigger: tide (default) | all_revealed | seal | last_bell | wrong_ko | auto; only the `rite` doom threshold of a quests case may hold a tide one, the others sit in a `quests` case's eventMappings (DB22)
 *   grant_facts    { facts, place?, route?, entries? } — one "Case file" toast for the batch
 *   deduction_tamper { facts, text?, emptyText? }  fail_mission { reason }
 *   reveal_hostiles { npcs }        lose_ally { npc, global?, leave?, text? }
 *   influence      { npc, delta | set, reason?, once?, window?, cap?, oneStage? } — a change to a social
 *                  character's influence (systems/social-influence.js applyAction)
 *
 * Any action may carry a `condition` on the globals, in the syntax of timers and text
 * variants plus `||` ("!globalVars.a && globalVars.b === true"). It is read when the
 * action is reached, so an earlier action in the list can change the answer; an action
 * whose condition does not hold is skipped. With it one click can say one thing per
 * state (lab_physical_pentest's ledger shelves). The evaluation is strict
 * (utils/global-condition.js evaluateActionCondition, the grammar the validator
 * checks): a condition that is not a string, is empty or is not in the grammar does
 * not hold, so a typing slip skips the action and never runs it by mistake. The same
 * goes where the evaluator is not loaded. Only an absent key means "always". The
 * client alone reads it: the server applies flag rewards and declared give_item grants
 * whatever the condition says, so the validator refuses it on a flag reward.
 *
 * @param {Array}  actions            Array of action descriptor objects.
 * @param {Object} [opts]
 * @param {string} [opts.source]      Label attached to emitted events (e.g. 'flag_reward',
 *                                    'object_interact'). Defaults to 'scenario'.
 * @param {*}      [opts.gameId]      Game ID passed to ApiClient for server-side persists.
 */
// POST /log_row (PLAN_V). A 4xx is the server refusing the ids (the validator should have caught it): one
// warning, no retry. A network error or a 5xx is retried once after LOG_ROW_RETRY_MS, then warned. Only
// `stored: true` tells an open reader to refetch.
const LOG_ROW_RETRY_MS = 1500;
function postLogRow(logSource, row, retried = false) {
    const api = window.ApiClient || window.APIClient;
    if (!api || typeof api.logRow !== 'function') {
        console.warn('[applyActions] log_row: no ApiClient');
        return;
    }
    const fail = (err) => {
        const status = err && err.status;
        if (typeof status === 'number' && status >= 400 && status < 500) {
            console.warn(`[applyActions] log_row ${logSource}:${row} refused (${status})`);
        } else if (!retried) {
            const timer = setTimeout(() => postLogRow(logSource, row, true), LOG_ROW_RETRY_MS);
            timer?.unref?.();
        } else {
            console.warn(`[applyActions] log_row ${logSource}:${row} failed:`, err);
        }
    };
    let sent;
    try { sent = api.logRow(logSource, row); } catch (err) { fail(err); return; }
    Promise.resolve(sent).then((answer) => {
        if (answer && answer.stored === true) window.eventDispatcher?.emit?.('ops_log_rows_changed', {});
    }, fail);
}

// The scenario data of a world object or a held item by id (open_wifi_panel, lock_screen).
function findObjectData(id) {
    for (const item of window.inventory?.items || []) {
        if (item?.scenarioData?.id === id) return item.scenarioData;
    }
    for (const room of Object.values(window.rooms || {})) {
        for (const sprite of Object.values(room?.objects || {})) {
            if (sprite?.scenarioData?.id === id) return sprite.scenarioData;
        }
    }
    return null;
}

// A `hint` with "display": "panel" opens the examine panel instead of a toast (BF-E1 E1-a).
function hasPanelHint(actions) {
    return actions.some(a => a && a.type === 'hint' && a.display === 'panel' && a.message);
}

// True when the list grants at least one fact and every fact it grants is already held (its
// se_intel_ global is true). Conditions are not read: a list is one object's clue set.
// In a deduction case the server ships a cell grant in the route form (a numeric `route`, no fact
// ids): such a grant counts as held when the runtime's routeHeld says its claim settled and its
// cells are held. A list with a route the runtime cannot vouch for is not held.
function factsAlreadyHeld(actions, options = {}) {
    const globals = (typeof window !== 'undefined' && window.gameState?.globalVariables) || {};
    const ids = [];
    const routes = [];
    for (const a of actions) {
        if (!a) continue;
        if (a.type === 'grant_fact' && typeof a.fact === 'string' && a.fact) ids.push(a.fact);
        else if (a.type === 'grant_facts' && Array.isArray(a.facts)) ids.push(...a.facts.filter(f => typeof f === 'string' && f));
        if ((a.type === 'grant_fact' || a.type === 'grant_facts') && typeof a.route === 'number') routes.push(a.route);
    }
    if (ids.length === 0 && routes.length === 0) return false;
    const rt = typeof window !== 'undefined' ? window.deductionRuntime : null;
    if (routes.some(n => !(rt && typeof rt.routeHeld === 'function' && rt.routeHeld(options, n)))) return false;
    return ids.every(id => globals[id.startsWith('se_intel_') ? id : `se_intel_${id}`] === true);
}

/** The clue icon for a "Noted" toast under the icon view: { icon } or {} (the runtime knows the case). */
function clueToastOptions(factId) {
    try {
        const icon = window.deductionRuntime?.clueIcon?.(factId);
        return icon ? { icon } : {};
    } catch (e) { return {}; }
}
const playSoundWarned = new Set();
const playSoundChains = new Map(); // key -> { cancel() }
let playSoundManagerSeen;
let playSoundResetHooked = false;

function warnPlaySoundOnce(key, msg) {
    if (playSoundWarned.has(key)) return;
    playSoundWarned.add(key);
    console.warn(`[applyActions] play_sound: ${msg}`);
}

function cancelPlaySoundChain(key) {
    const chain = playSoundChains.get(key);
    if (!chain) return;
    playSoundChains.delete(key);
    try { chain.cancel(); } catch (e) { /* timer already gone with the scene */ }
}

function resetPlaySoundSession() {
    playSoundWarned.clear();
    for (const key of [...playSoundChains.keys()]) cancelPlaySoundChain(key);
}

function ensurePlaySoundResetHook() {
    if (playSoundResetHooked) return;
    const d = typeof window !== 'undefined' ? window.eventDispatcher : null;
    if (!d || typeof d.on !== 'function') return;
    // emit() walks the live listener array, so a hook added while game_loaded is being
    // emitted runs in that same emit and would cancel the chain that is starting now.
    // Ignore calls in the turn the hook was added.
    let armed = false;
    d.on('game_loaded', () => { if (armed) resetPlaySoundSession(); });
    Promise.resolve().then(() => { armed = true; });
    playSoundResetHooked = true;
}

function playSoundInRooms(action) {
    return !Array.isArray(action.inRooms) || action.inRooms.includes(window.currentPlayerRoom);
}

// Scene clock when SoundManager has one (dies with the scene); setTimeout otherwise.
function schedulePlaySound(delayMs, fn) {
    const clock = window.soundManager?.scene?.time;
    if (clock && typeof clock.delayedCall === 'function') {
        const ev = clock.delayedCall(delayMs, fn);
        return () => { if (ev && typeof ev.remove === 'function') ev.remove(false); };
    }
    const id = setTimeout(fn, delayMs);
    return () => clearTimeout(id);
}

// play_sound (see the case in applyActions). Never throws; values are clamped.
function playSoundAction(action) {
    ensurePlaySoundResetHook();
    const clamp = (v, lo, hi, dflt) => {
        const n = typeof v === 'number' ? v : Number(v);
        return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
    };
    const key = action.sound;
    const sm0 = window.soundManager;
    if (sm0 !== playSoundManagerSeen) {
        resetPlaySoundSession();
        playSoundManagerSeen = sm0;
    }
    if (typeof key !== 'string' || !key) { warnPlaySoundOnce('(none)', 'no sound key'); return; }
    if (!sm0 || typeof sm0.play !== 'function') { warnPlaySoundOnce('(manager)', 'no sound manager'); return; }
    const obj = sm0.sounds && sm0.sounds[key];
    if (!obj) { warnPlaySoundOnce(key, `unknown sound '${key}'`); return; }
    if (!playSoundInRooms(action)) return;
    const volume = clamp(action.volume, 0, 1, 0.8);
    const times = Math.round(clamp(action.times, 1, 5, 1));
    const gapMs = clamp(action.gapMs, 0, 5000, 300);
    const lengthMs = (Number(obj.duration) > 0 ? Number(obj.duration) : 0) * 1000;
    cancelPlaySoundChain(key);
    const chain = { cancel() {} };
    playSoundChains.set(key, chain);
    let played = 0;
    const next = () => {
        if (playSoundChains.get(key) !== chain) return;
        if (!playSoundInRooms(action)) { playSoundChains.delete(key); return; }
        const sm = window.soundManager;
        if (!sm || typeof sm.play !== 'function') { playSoundChains.delete(key); return; }
        try { sm.play(key, { volume }); } catch (e) {
            console.warn('[applyActions] play_sound failed:', e);
            playSoundChains.delete(key);
            return;
        }
        played++;
        if (played < times) chain.cancel = schedulePlaySound(lengthMs + gapMs, next);
        else playSoundChains.delete(key);
    };
    next();
}

// screen_shake (see the case in applyActions): a short camera shake through window.screenEffects.shake
// (systems/screen-effects.js), the one combat uses. Phaser's camera shake moves only the rendered
// view by an offset it zeroes at the end; the camera's scroll and follow are not touched, so the
// view is exactly where it was afterwards. A shake started while another runs is ignored by Phaser,
// so this waits for the running one to end instead of stacking on it.
// strength is screenEffects' unit (combat: 3 for an NPC hit, 6 for a player hit; about 0.6 px per
// unit on the 640 px view). Values are clamped at run time; the validator warns outside the range.
export const SCREEN_SHAKE = Object.freeze({
    strength: Object.freeze({ min: 1, max: 8, dflt: 4 }),
    durationMs: Object.freeze({ min: 100, max: 1500, dflt: 500 }),
    pollMs: 200,        // how often a held shake checks whether it can play
    settleMs: 500,      // after an overlay closes, the wait before a held shake plays
    maxWaitMs: 20000,   // a shake held longer than this by an overlay is dropped
    loadGraceMs: 3000   // shakes asked for before game_loaded or this soon after it are dropped (reload)
});
const shakeWarned = new Set();
let shakePending = null;   // one held shake at a time: { strength, durationMs, inRooms, requestedAt, readyAt, waited, timer, env }

function warnShakeOnce(key, msg) {
    if (shakeWarned.has(key)) return;
    shakeWarned.add(key);
    console.warn(`[applyActions] screen_shake: ${msg}`);
}

function shakeReducedMotion() {
    try { return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch (e) { return false; }
}

// Why a shake cannot play now (null when it can): anything over the canvas, a paused scene, or a
// shake already running. Read the same way as the phone ringer's isPaused (phone-ringer-dom.js).
function shakeBlockedBy(effects) {
    if (window.MinigameFramework?.currentMinigame) return 'minigame';   // conversations are minigames too
    if (window.breakEscapeSessionOverlayShowing) return 'session';
    const doc = typeof document !== 'undefined' ? document : null;
    if (doc?.hidden) return 'hidden';
    if (doc?.querySelector?.('.game-menu-overlay.visible')) return 'menu';
    if (doc?.querySelector?.('.game-confirm-overlay')) return 'dialog';
    if (doc?.querySelector?.('.tutorial-prompt-overlay, .tutorial-overlay')) return 'tutorial';
    // CyberChef and lab-sheet popups: the check in utils/overlay-open.js, inline (no import: test harnesses)
    for (const id of ['laptop-popup', 'lab-popup']) {
        const display = doc?.getElementById?.(id)?.style?.display;
        if (display && display !== 'none') return 'popup';
    }
    for (const el of doc?.querySelectorAll?.('[data-blocks-ring]') || []) {
        const shown = typeof el.getClientRects === 'function' ? el.getClientRects().length > 0 : true;
        if (el.isConnected && shown) return 'screen';   // title card, Mission Brief, KO, end and credits screens
    }
    if (effects?.scene?.scene?.isPaused?.()) return 'paused';
    if (effects?.camera?.shakeEffect?.isRunning) return 'shaking';
    return null;
}

function defaultShakeEnv() {
    return {
        now: () => Date.now(),
        setTimeout: (fn, ms) => setTimeout(fn, ms),
        clearTimeout: (id) => clearTimeout(id),
        room: () => window.currentPlayerRoom,
        loadedAt: () => window.gameLoadedAt,
        reducedMotion: shakeReducedMotion,
        effects: () => window.screenEffects,
        blockedBy: () => shakeBlockedBy(window.screenEffects)
    };
}

function shakeInRooms(inRooms, env) {
    return !inRooms || inRooms.includes(env.room());
}

/** Drops any held shake (tests, and nothing else needs it: a reload starts a fresh module). */
export function resetScreenShake() {
    if (shakePending?.timer != null) {
        try { shakePending.env.clearTimeout(shakePending.timer); } catch (e) { /* already gone */ }
    }
    shakePending = null;
    shakeWarned.clear();
}

function tickScreenShake() {
    const p = shakePending;
    if (!p) return;
    p.timer = null;
    const env = p.env;
    const now = env.now();
    // Asked for in a world that has since been reloaded (in-page restart): never play it in the new one.
    if (p.requestedAt < env.loadedAt()) { shakePending = null; return; }
    const blocker = env.blockedBy();
    if (blocker) {
        if (now - p.requestedAt > SCREEN_SHAKE.maxWaitMs) {
            shakePending = null;
            console.log(`[applyActions] screen_shake dropped: held over ${SCREEN_SHAKE.maxWaitMs} ms (${blocker})`);
            return;
        }
        if (blocker !== 'shaking') p.waited = true;
        p.readyAt = null;
        p.timer = env.setTimeout(tickScreenShake, SCREEN_SHAKE.pollMs);
        return;
    }
    if (p.waited && p.readyAt == null) p.readyAt = now + SCREEN_SHAKE.settleMs;
    if (p.readyAt != null && now < p.readyAt) {
        p.timer = env.setTimeout(tickScreenShake, Math.min(SCREEN_SHAKE.pollMs, p.readyAt - now));
        return;
    }
    shakePending = null;
    if (env.reducedMotion()) return;
    if (!shakeInRooms(p.inRooms, env)) return;
    const fx = env.effects();
    if (!fx || typeof fx.shake !== 'function') { warnShakeOnce('(effects)', 'no screen effects'); return; }
    try { fx.shake(p.strength, p.durationMs); } catch (e) { console.warn('[applyActions] screen_shake failed:', e); }
}

/**
 * screen_shake. Returns what happened, for tests: 'started' (played now), 'held' (waiting for an
 * overlay or a running shake), 'merged' (folded into the held one), or why nothing will play:
 * 'reduced', 'loading', 'elsewhere', 'bad'. Never throws.
 */
export function screenShakeAction(action, env = defaultShakeEnv()) {
    const clamp = (k, spec) => {
        const v = action[k];
        if (v === undefined || v === null) return spec.dflt;
        const n = typeof v === 'number' ? v : Number.NaN;
        if (!Number.isFinite(n)) { warnShakeOnce(`nan:${k}`, `'${k}' is not a number; using ${spec.dflt}`); return spec.dflt; }
        if (n < spec.min || n > spec.max) warnShakeOnce(`range:${k}`, `'${k}' ${n} is outside ${spec.min} to ${spec.max}; clamped`);
        return Math.min(spec.max, Math.max(spec.min, n));
    };
    let inRooms = null;
    if (action.inRooms !== undefined && action.inRooms !== null) {
        if (!Array.isArray(action.inRooms)) { warnShakeOnce('inRooms', "'inRooms' must be an array of room ids; not shaking"); return 'bad'; }
        inRooms = action.inRooms.slice();
    }
    const strength = clamp('strength', SCREEN_SHAKE.strength);
    const durationMs = Math.round(clamp('durationMs', SCREEN_SHAKE.durationMs));
    if (env.reducedMotion()) return 'reduced';
    const loadedAt = env.loadedAt();
    const now = env.now();
    if (typeof loadedAt !== 'number' || now - loadedAt < SCREEN_SHAKE.loadGraceMs) return 'loading';
    if (!shakeInRooms(inRooms, env)) return 'elsewhere';
    if (shakePending) {
        // Two disasters at once shake once, at the larger of each value (both already capped).
        const p = shakePending;
        p.strength = Math.max(p.strength, strength);
        p.durationMs = Math.max(p.durationMs, durationMs);
        p.inRooms = p.inRooms && inRooms ? [...new Set([...p.inRooms, ...inRooms])] : null;
        p.requestedAt = now;
        return 'merged';
    }
    shakePending = { strength, durationMs, inRooms, requestedAt: now, readyAt: null, waited: false, timer: null, env };
    tickScreenShake();
    return shakePending ? 'held' : 'started';
}

/** True when the clue popup (ui/clue-popup.js, a case that opts in with `cluePopup: true`) shows this clue, so no "Noted" toast does. */
function popupCovers(factId) {
    try { return window.deductionRuntime?.cluePopupCovers?.(factId) === true; } catch (e) { return false; }
}
const CLUE_ALREADY_HELD = 'Noted: already in your case file.';
// The same words as conditional-text.js ROUTE_HELD_TEXT (not imported: test stubs of that module carry no such export)
const ROUTE_HELD_FALLBACK = "Nothing here you don't already have.";

// objectId: the scenario id of the object whose interaction runs these actions (its
// triggerOnInteract, directly or through a confirm_action); remove_item sends it as used_on.
// objectData: that object's scenario data, so a remove_item can tell whether its USB policy gates the
// remove (apply-actions reads window.pcPolicy and window.pcSessions; no import is added).
// The options object itself is kept whole for the deduction route form (grant_fact or grant_facts
// with a numeric `route`), which hands it unread to window.deductionRuntime.claimRoute.
// The catch cue (an influence action with reason "caught"): one short warning line, so it
// does not sit long over the lockpick feedback box.
export const CATCH_CUE_TITLE = 'Seen';
export const CATCH_CUE_MS = 6000;   // the fallback when window.hintToastMs (utils/locked-hint.js) is missing
// An NPC who had a cue this recently gets no second cue unless it carries a cost (one sitting, two catch triggers).
export const CATCH_CUE_REPEAT_MS = 10000;
const lastCatchCueAt = new Map();

/**
 * "Ravi Menon saw you picking a lock. Influence -20." The cost is worded as the influence
 * bar words a change (its "Influence" label, a signed number) and the stage crossed as the
 * bar's legend names it ("Wary"). outcome is socialInfluence.applyAction's return: no cost
 * unless it applied and the value fell.
 */
export function catchCueLine(name, doing, outcome) {
    const what = typeof doing === 'string' && doing.trim() ? ` ${doing.trim()}` : '';
    let line = `${name} saw you${what}.`;
    const r = outcome?.applied === true ? outcome.result : null;
    if (r && typeof r.delta === 'number' && r.delta < 0) {
        const crossed = Array.isArray(r.crossed) ? r.crossed : [];
        const stage = crossed.length ? String(crossed[crossed.length - 1]).replace(/[_-]+/g, ' ') : '';
        line += ` Influence ${r.delta}${stage ? `, now ${stage[0].toUpperCase()}${stage.slice(1)}` : ''}.`;
    }
    return line;
}

export function applyActions(actions, options = {}) {
    const { source = 'scenario', gameId = null, objectId = null, objectData = null, npcId = null, deferLeave = null, reconcile = false } = options || {};
    // The addToInventory promises started for give_item actions, in order, so a caller
    // (the timer dispatcher) can retry a give lost to the network. Each carries the action
    // it ran as `.action`: a give skipped by its condition starts no promise, so the list
    // does not line up with the list's give_item entries by position. Other callers ignore it.
    const gives = [];
    if (!Array.isArray(actions) || actions.length === 0) return gives;

    let stopped = false;   // a gated remove took over the rest of the list
    // Hint panel line (BF-E1 E1-a): read before any action in the list runs, so a grant earlier in
    // the list cannot make its own facts look already held. Only for a list with a panel hint.
    const clueHeld = hasPanelHint(actions) ? factsAlreadyHeld(actions, options) : false;
    for (const [index, action] of actions.entries()) {
        if (stopped) break;
        if (action && action.condition !== undefined) {
            const holds = window.evaluateActionCondition;
            if (typeof holds !== 'function' || holds(action.condition, window.gameState?.globalVariables || {}) !== true) continue;
        }
        // The entry of a fact this action earns rides on it (a grant_fact's `entry`, a give_item's `facts`)
        if (action && action.type === 'grant_fact' && action.entry && typeof action.fact === 'string') mergeEarnedFactEntries({ [action.fact.replace(/^se_intel_/, '')]: action.entry });
        else if (action && action.type === 'give_item') mergeEarnedFactEntries(action.facts);
        switch (action.type) {

            case 'set_global':
                if (action.key !== undefined && window.gameState?.globalVariables) {
                    // The shared writer (00 S3). emitAlways: set_global emits on every
                    // call, same value or not, as it always has (some mappings re-set a
                    // value to re-fire). The only new behaviour is the broadcast to
                    // cached stories that declare the name; the open chat's story is
                    // left as before (openChat: false).
                    writeGlobal(action.key, action.value, { emitAlways: true, openChat: false, reconcile });
                    console.log(`[applyActions] set_global ${action.key} =`, action.value);
                    // syncSoon (opt-in) is now redundant for a changed value (writeGlobal asks for a soon sync);
                    // kept for a same-value re-set, so the server still holds it before the next step reads it.
                    if (action.syncSoon === true) {
                        try { window.stateSync?.requestSoon?.(); } catch (e) { /* the periodic sync saves it */ }
                    }
                }
                break;

            case 'grant_fact':
                // The route form (a deduction case's withheld cell, plan 4.1): no fact id, a
                // numeric `route`; the runtime maps the caller's options to the claim.
                if (!action.fact && typeof action.route === 'number') {
                    claimDeductionRoute(options, action.route, 'grant_fact');
                } else if (action.fact) {
                    // Flip-only (social-intel.js): a repeat grant does nothing, so the
                    // toast shows once, beside the note the grant adds. objectId rides
                    // along so a deduction cell claim knows its route (plan 5.5); npcId too, for an
                    // ink #grant_fact (chat helpers pass { source: 'ink', npcId }).
                    const granted = grantFact(action.fact, { source, objectId, npcId, ...(action.heard === true ? { heard: true } : {}) });
                    if (granted.granted && options?.batch) {
                        options.batch.add(granted); // a claimed cell inside a grant_facts batch (R2-1)
                    } else if (granted.granted) {
                        if (!popupCovers(granted.id)) {
                        // Title "Noted", body the fact label: the toast reads "Noted: <label>"
                        // once, not doubled (P1-T T5).
                        window.gameAlert?.(granted.label, 'info', 'Noted', 4000, clueToastOptions(granted.id));
                        }
                        // If this fact just made a target ready, point the player at the
                        // place to act on it (P1-T T8): the target's channel, or the
                        // scenario's intelBoard.readyToast.
                        const newlyReady = granted.readiness?.newlyReady || [];
                        if (newlyReady.length) {
                            window.gameAlert?.(readyToastText(newlyReady),
                                'success', readyToastTitle(), 6000, { hint: true });
                        }
                    }
                }
                break;

            case 'emit_event':
                if (action.event_name && window.eventDispatcher) {
                    // searchTapped: the effects of a body search the player tapped (deduction-runtime doSettle), so
                    // a mapping can speak only then (never on a leave, a reload or another accusation). Off otherwise.
                    // callOut: call_out:<npcId> only, its { to, staySeconds, urgent }. Any other key an
                    // action carries stays off the event, as before
                    const co = String(action.event_name).startsWith('call_out:') ? action.callOut : null;
                    const extra = co && typeof co === 'object' && !Array.isArray(co) ? co : {};
                    window.eventDispatcher.emit(action.event_name, { ...extra, source, ...(options?.searchTapped === true ? { searchTapped: true } : {}) });
                }
                break;

            case 'complete_task':
                if (action.taskId) {
                    if (window.objectivesManager) {
                        window.objectivesManager.completeTask(action.taskId);
                        console.log('[applyActions] Completed task:', action.taskId);
                    } else {
                        console.warn('[applyActions] objectivesManager not available');
                    }
                }
                break;

            case 'unlock_object':
                if (action.objectId) {
                    window.eventDispatcher?.emit('object_remotely_unlocked', {
                        objectId: action.objectId,
                        source
                    });
                    const apiClient = window.ApiClient || window.APIClient;
                    // A deduction server effect: the server has already unlocked the object
                    // (plan 5.14), so there is nothing to persist. flag_reward keeps its POST.
                    if (apiClient && gameId && source !== 'deduction_server') {
                        apiClient.unlock('object', action.objectId, null, source).catch(err =>
                            console.warn('[applyActions] Failed to persist object unlock:', err)
                        );
                    }
                }
                break;

            case 'unlock_door':
                if (action.room_id) {
                    if (window.gameState?.unlockedRooms && !window.gameState.unlockedRooms.includes(action.room_id)) {
                        window.gameState.unlockedRooms.push(action.room_id);
                    }
                    // A flag reward has already unlocked the room on the server: open the
                    // door sprites to it now, as NPCGameBridge.unlockDoor does, or the door
                    // asks for its lock until the next reload (F18). Other sources are
                    // client-only, and the server would refuse the room, so they don't. A
                    // deduction server effect is the same case: the server ran unlock_room! (5.14).
                    if (source === 'flag_reward' || source === 'deduction_server') {
                        Object.values(window.rooms || {}).forEach(room => (room?.doorSprites || []).forEach(door => {
                            if (door?.doorProperties?.connectedRoom === action.room_id) door.doorProperties.locked = false;
                        }));
                        if (window.gameScenario?.rooms?.[action.room_id]) window.gameScenario.rooms[action.room_id].locked = false;
                        if (window.rooms?.[action.room_id]) window.rooms[action.room_id].locked = false;
                        // The server has really opened the room: a speculative load refused
                        // earlier may ask again. A client-only source leaves the room shut on the
                        // server, so its refusal stays until the TTL.
                        (window.ApiClient || window.APIClient)?.clearRoomRefusal?.(action.room_id);
                    }
                    // connectedRoom is the room unlocked, as in unlock-system.js's door_unlocked:
                    // objectives-manager and eventMapping conditions (data.connectedRoom) read it
                    window.eventDispatcher?.emit('door_unlocked', { roomId: action.room_id, connectedRoom: action.room_id, source, method: 'action' });
                }
                break;

            case 'hint':
                if (action.message) {
                    if (action.display === 'panel' && typeof window.gameDisplay === 'function') {
                        // The examine layout (interactions.js gameDisplayParts): title, the object's
                        // observations in <em>, the message, and a line when the clues were already held.
                        const obsRaw = objectData ? resolveObjectField(objectData, 'observations') : '';
                        const obs = typeof obsRaw === 'string' ? obsRaw : '';
                        const msg = String(action.message);
                        const held = clueHeld
                            ? (window.deductionStrings?.clueAlreadyHeld || CLUE_ALREADY_HELD) : '';
                        // The held examine line and the "already held" footer say the same thing: show one of them (MCI J, m1)
                        const heldLines = [window.deductionStrings?.routeHeld, ROUTE_HELD_FALLBACK];
                        const body = (obs && obs !== msg && !(held && heldLines.includes(obs)) ? `<em>${authorHtml(obs)}</em>\n\n` : '') + authorHtml(msg) +
                            (held ? `\n\n${authorHtml(held)}` : '');
                        window.gameDisplay(body, authorHtml(action.title || objectData?.name || 'Intelligence Received'), { html: true });
                        break;
                    }
                    // A hint is a sentence or two to read, so it lasts by length like the
                    // refusal hints (utils/locked-hint.js hintToastMs: 300 ms a word, 6 to
                    // 12 s). It used to last 5 s whatever its length, and a 21 word pointer
                    // was gone before it could be read (lab_physical_pentest playtest N11).
                    // Where the rule is not loaded the toast keeps its default duration.
                    const hintMs = window.hintToastMs?.(action.message);
                    // action.tone: 'warning' or 'error' for a cost the player must notice (sis01: a failed
                    // restore); anything else is the usual 'info'
                    const hintTone = (action.tone === 'warning' || action.tone === 'error') ? action.tone : 'info';
                    // That cost is read whole: a phone cuts a warning or error at three lines, which lost
                    // "about five days longer" (sis01 at 390x844)
                    const cost = hintTone !== 'info' ? { whole: true } : {};
                    // openCapture: a button that opens the capture log at that entry. No button
                    // while no log is held (the message's words still say where to look).
                    const captureId = action.openCapture;
                    if (captureId && window.captureLog?.canShow?.()) {
                        cost.action = { label: 'Open capture log', onPress: () => window.captureLog.show(captureId) };
                    }
                    // title "": a flavour line with no heading. Missing title: the default.
                    const hintTitle = action.title === '' ? '' : (action.title || 'Intelligence Received');
                    // A hint on an object the player just clicked (triggerOnInteract) answers that
                    // click, so it skips the waiting line behind aim and task toasts. Hints from
                    // events and timers keep their place in it, unless the action says
                    // `immediate: true` (a "Seen" cue that must not wait behind a call's toasts).
                    // A panel that is open still holds it until the close.
                    if (source === 'object_interact' || action.immediate === true) window.gameAlert?.(action.message, hintTone, hintTitle,
                        Number.isFinite(hintMs) ? hintMs : 5000, { immediate: true, hint: true, ...cost });
                    else if (Number.isFinite(hintMs)) window.gameAlert?.(action.message, hintTone, hintTitle, hintMs, { hint: true, ...cost });
                    else window.gameAlert?.(action.message, hintTone, hintTitle, undefined, { hint: true, ...cost });
                    console.log('[applyActions] hint:', action.message);
                }
                break;

            case 'give_item':
                if (action.item && window.addToInventory) {
                    const itemSprite = {
                        name: action.item.type,
                        objectId: `action_item_${action.item.name}_${Date.now()}`,
                        scenarioData: action.item,
                        texture: { key: (typeof action.item.sprite === 'string' && action.item.sprite) || action.item.type },
                        keyPins: action.item.keyPins,
                        opens_lock: window.lockRef(action.item) || action.item.keyId,
                        setVisible: function() { return this; }
                    };
                    console.log('[applyActions] give_item:', action.item.name);
                    const give = Promise.resolve(window.addToInventory(itemSprite));
                    // Say it once the slot exists: the station window's reward line goes with the window
                    give.then(res => window.announcePickup?.(itemSprite, res)).catch(() => {});
                    give.action = action;
                    gives.push(give);
                }
                break;

            // Remove a named item from the player inventory (and the server copy): the
            // counterpart to give_item. `item` names the kit by type, id or name, or an
            // array of any of those (first held match wins). Its intended use is inside a
            // confirm_action's onConfirm, so a required-but-not-consumed item (an object
            // with interactions.js `requiresItem` and NO `consumesItem`) is only taken once
            // the player COMMITS to the dialog — cancelling keeps the kit (the engine consumes
            // a `consumesItem` item when the confirm merely OPENS). No-op if the item isn't held.
            // action: { type: 'remove_item', item: '<type|id|name>' | [ ... ] }
            case 'remove_item': {
                const wanted = Array.isArray(action.item) ? action.item : [action.item];
                if (objectId && plantsInFlight.has(objectId)) {
                    console.log('[applyActions] remove_item: a remove for this object is in flight, ignored:', objectId);
                    // Nothing after it runs either: the answer to the first request decides the list
                    stopped = true;
                    break;
                }
                // byId (a spoil or mend using up its needsItem): never a type or name match
                const matches = heldMatches(wanted).filter(it => !action.byId || wanted.includes(it.scenarioData?.id));
                // Pick the match the object's policy accepts (as the plant does), else the first.
                const admin = objectData ? window.pcSessions?.plantAdmin?.(objectData) === true : false;
                const picked = objectData && window.pcPolicy?.plantRefusal
                    ? window.pcPolicy.plantRefusal(matches, objectData, window.gameScenario, { admin }).item
                    : null;
                const held = picked || matches[0];
                if (!held) {
                    console.log('[applyActions] remove_item: not held, no-op:', action.item);
                    break;
                }
                const id = held?.scenarioData?.id;
                if (objectId && id && objectData && window.pcPolicy?.gatedRemove?.(held, objectData, window.gameScenario) === true) {
                    // Gated: send, wait, and run the rest of the list only on success.
                    const rest = actions.slice(index + 1);
                    stopped = true;
                    sendGatedRemove(id, objectId, { gameId }).then(ok => {
                        if (!ok) return;
                        try { window.removeFromInventory?.(held); } catch (err) { console.warn('[applyActions] remove_item failed:', err); }
                        console.log('[applyActions] remove_item:', id);
                        applyActions(rest, options);
                    }).catch(err => console.warn('[applyActions] gated remove follow-up failed:', err));
                    break;
                }
                try {
                    window.removeFromInventory?.(held);
                    // From an object (its triggerOnInteract, or a confirm_action there) the
                    // request names that object, so the server can record the plant.
                    if (id) sendInventoryRemove(id, { usedOn: objectId, gameId });
                    console.log('[applyActions] remove_item:', id || action.item);
                } catch (err) {
                    console.warn('[applyActions] remove_item failed:', err);
                }
                break;
            }

            // Cancel an access card: the physical keycard and any saved clone of this
            // `card_id` stop opening RFID doors (left-card consequence, §3.3b). Intended
            // for an object's `onOwnerNoticesMissing` list, fired by left-card-consequence.js
            // when npc_left_item_gone:<owner> says the card was taken.
            // action: { type: 'revoke_card', card_id: '<id>' | ['<id>', ...] }
            case 'revoke_card': {
                const ids = Array.isArray(action.card_id) ? action.card_id
                          : (action.card_id != null ? [action.card_id] : []);
                if (ids.length && window.gameState?.globalVariables) {
                    const cur = window.gameState.globalVariables.revoked_card_ids;
                    const next = Array.isArray(cur) ? cur.slice() : [];
                    let changed = false;
                    for (const id of ids) {
                        if (id != null && !next.includes(id)) { next.push(id); changed = true; }
                    }
                    if (changed) {
                        writeGlobal('revoked_card_ids', next, { emitAlways: true, openChat: false });
                        if (typeof window !== 'undefined') window.stateSync?.sync?.();
                    }
                    ids.forEach(id => window.eventDispatcher?.emit?.('card_revoked', { cardId: id, source }));
                    console.log('[applyActions] revoke_card:', ids.join(', '));
                }
                break;
            }

            case 'add_capture':
                // Static-descriptor capture (timers, triggerOnInteract). An NPC-used capture that
                // reads the per-NPC usePayload goes through window.recordSECapture from npc-manager.
                if (action.capture && typeof action.capture === 'object') {
                    recordSECapture(action.capture);
                }
                break;

            // Costume swap (costume-actions.js, lazy so test harnesses need no extra file).
            // action: { type: 'set_costume', costume: '<id>' }  or  { type: 'clear_costume' }
            // The id is looked up in the scenario-level `disguises` map; the choice persists
            // in the global pp_disguise and is re-applied on load.
            case 'set_costume': {
                const id = action.costume ?? action.id ?? action.value;
                if (typeof id === 'string' && id) {
                    import('./costume-actions.js').then(m => m.setCostume(id)).catch(e =>
                        console.warn('[applyActions] set_costume failed:', e));
                }
                break;
            }

            // Wearable items (wearables.js, reached through window): put a held wearable on, or
            // take the worn one off. No confirm (the action is the author's choice); unseenOnly
            // still applies. A wear right after a give_item in the same list waits for the give.
            // action: { type: 'wear', itemId }  or  { type: 'take_off', itemId? }
            case 'wear': {
                const pending = gives.slice();
                Promise.all(pending).then(() => window.wearables?.putOn?.(action.itemId, { waitMs: 3000 }))
                    .catch(e => console.warn('[applyActions] wear failed:', e));
                break;
            }

            case 'take_off':
                Promise.resolve(window.wearables?.takeOff?.(action.itemId || null))
                    .catch(e => console.warn('[applyActions] take_off failed:', e));
                break;

            // Take back what the learner dropped (E4): the player_drop object `item` (its own
            // id, the dropped item's id) is removed from the rooms it could lie in. `roomId` /
            // `roomIds` name them; with neither, every room the scenario declares. Per room: a
            // loaded room's sprite is destroyed, then the server's room state is told (a stick
            // in a room that is not loaded is only in saved state, so the removal always goes).
            // A loaded room without the sprite is skipped (nothing to take back). A room that is
            // not loaded cannot be checked, so it costs one POST: the server answers `success:
            // false`, or 403 for a room the learner has not unlocked (games_controller); either is
            // ignored (a console warning from RoomStateSync, no toast). A no-op when the object was
            // picked up, consumed or never dropped. An item an NPC carries is out of
            // `room.objects` (npc-needs.js), so it is not taken. A drop still being saved
            // (`sprite._dropSync`: texture loading, add_object in flight) is waited for first,
            // else the sprite would go back to the tray or the removal reach the server before
            // the add (E4 R1 M3). In a list, put remove_world_item before remove_item.
            // action: { type: 'remove_world_item', item: '<id>', roomId?, roomIds? }
            case 'remove_world_item': {
                const wantedId = typeof action.item === 'string' ? action.item : null;
                if (!wantedId) { console.warn('[applyActions] remove_world_item: no item id'); break; }
                const named = Array.isArray(action.roomIds) ? action.roomIds
                    : (typeof action.roomId === 'string' && action.roomId ? [action.roomId] : null);
                const roomIds = [...new Set(named || Object.keys(window.gameScenario?.rooms || {}))];
                for (const rid of roomIds) {
                    const objs = window.rooms?.[rid]?.objects;
                    const sp = objs?.[wantedId];
                    // A room that is loaded here and holds no such sprite has nothing to take back:
                    // the item was never dropped there, or was picked up (the pickup already told the
                    // server). Posting a remove for it was a 422 "not found" (ca16: the printout list
                    // named open_plan and training_room, and only one held it). An unloaded room cannot
                    // be told apart, so it still goes to the server.
                    if (window.rooms?.[rid] && !sp) continue;
                    const takeBack = () => {
                        const cur = window.rooms?.[rid]?.objects;
                        const here = cur?.[wantedId];
                        if (here) {
                            try { here.proximityGhost?.destroy?.(); } catch (e) { /* already gone */ }
                            try { here.destroy?.(); } catch (e) { /* already gone */ }
                            delete cur[wantedId];
                        }
                        try { Promise.resolve(window.RoomStateSync?.removeItemFromRoom?.(rid, wantedId)).catch(() => {}); }
                        catch (e) { /* offline */ }
                    };
                    if (sp && typeof sp._dropSync?.then === 'function') {
                        Promise.resolve(sp._dropSync).catch(() => {}).then(takeBack);
                    } else {
                        takeBack();
                    }
                }
                console.log('[applyActions] remove_world_item:', wantedId, roomIds);
                break;
            }

            // Start or restart an NPC's authored patrol (npc-behavior.js restartAuthoredPatrol):
            // start_patrol sets off a patrol authored with `patrol.startDeferred: true` (or any
            // authored patrol); resume_patrol hands an NPC back its patrol after a patrolOverride
            // or goToAndStay left it standing (a no-op while it is still on its patrol; false
            // while a deferred patrol has not started). start_patrol is also a no-op while that
            // patrol is already running. Neither is saved: after a reload a patrol started by
            // start_patrol is off again, and one restarted by resume_patrol is back on its authored
            // patrol (or off, if deferred). For a start that must survive a reload, author
            // `patrol.startWhen` instead and make it false once the NPC should stand.
            // Both refuse an NPC that is mid walk-in/walk-out, and both tell the needs and
            // seating systems the NPC was moved (as goToAndStay does).
            // action: { type: 'start_patrol' | 'resume_patrol', npc: '<npcId>', speed? }
            case 'start_patrol':
            case 'resume_patrol': {
                const bm = window.npcBehaviorManager;
                const fn = action.type === 'start_patrol' ? bm?.startPatrol : bm?.resumePatrol;
                if (typeof action.npc !== 'string' || !action.npc) { console.warn(`[applyActions] ${action.type}: no npc`); break; }
                if (typeof fn !== 'function') { console.warn(`[applyActions] ${action.type}: no behaviour manager`); break; }
                fn.call(bm, action.npc, { speed: action.speed });
                break;
            }

            case 'clear_costume':
                import('./costume-actions.js').then(m => m.clearCostume()).catch(e =>
                    console.warn('[applyActions] clear_costume failed:', e));
                break;

            // Tint all sprites of a given texture key in a room — used for environmental hazard cues
            // (e.g. battery racks glowing red during H₂ advisory phase).
            // action: { type, roomId, textureKey, color (hex int, default 0xFF4422), pulse (bool, default true) }
            // Kept per room (systems/object-tints.js): a room made later gets it too.
            case 'tint_objects': {
                const tinted = window.objectTints?.tint?.(action) ?? 0;
                console.log(`[applyActions] tint_objects: tinted ${tinted} '${action.textureKey}' sprite(s) in room '${action.roomId}'`);
                break;
            }

            // Brownout: one slow dip of every room's lights (systems/lighting.js dip()).
            // action: { type: 'lighting_dip', level (0.2-1, default 0.5), ms (default 1600) }
            // Does nothing without lighting, under prefers-reduced-motion or with Atmosphere effects Off.
            case 'lighting_dip': {
                window.lightingSystem?.dip?.({ level: action.level, ms: action.ms });
                break;
            }

            // Play a sound SoundManager can play (an alarm klaxon, a siren) through the sound manager, so the
            // master and SFX volume and mute apply. Cosmetic: no state, nothing synced, nothing replayed on reload.
            // action: { type: 'play_sound', sound, volume (0-1, default 0.8), times (1-5, default 1),
            //           gapMs (0-5000, default 300, the wait after each play ends), inRooms? (room ids) }
            // Unknown key, no sound manager or the player outside inRooms: nothing plays, one warning per key.
            // Repeats re-check inRooms; a new play of the same key cancels the chain already running.
            case 'play_sound': {
                try {
                    playSoundAction(action);
                } catch (e) {
                    console.warn('[applyActions] play_sound failed:', e);
                }
                break;
            }

            // A short camera shake for a disaster in the room (a battery bank venting, an alarm), through
            // window.screenEffects.shake, the one combat uses. Cosmetic: no state, nothing synced.
            // action: { type: 'screen_shake', strength (1-8, default 4), durationMs (100-1500, default 500),
            //           inRooms? (room ids) }
            // None under prefers-reduced-motion. Held while a minigame, conversation, menu, dialog or
            // full-screen card is open or another shake runs, then played 500 ms after it clears (dropped
            // after 20 s). Asked for before game_loaded or within 3 s of it (a reload's replays): dropped.
            // Two held at once play once, at the larger strength and duration. Bad values warn and clamp.
            case 'screen_shake': {
                try {
                    screenShakeAction(action);
                } catch (e) {
                    console.warn('[applyActions] screen_shake failed:', e);
                }
                break;
            }

            // A shape the player may have seen: the top of an atlas frame, tinted dark, sinks at a water line and a
            // ring opens (systems/glimpse.js, installed by core/game.js as window.glimpse; no import here, so the
            // apply-actions test harnesses need nothing new). No state or sync beyond the pair below. It waits for covers
            // to close and the spot to be on screen (15 s at most); the player leaving `room` ends it.
            // seenGlobal / missedGlobal (optional pair): glimpse.js sets exactly one true when it ends. With no glimpse
            // player installed, or if it throws, nothing can be seen, so missedGlobal is set here (never neither).
            case 'glimpse': {
                let played = false;
                try {
                    if (typeof window.glimpse?.play === 'function') { window.glimpse.play(action); played = true; }
                } catch (e) {
                    console.warn('[applyActions] glimpse failed:', e);
                }
                const seenG = action.seenGlobal, missedG = action.missedGlobal;
                if (!played && typeof seenG === 'string' && typeof missedG === 'string' && seenG && missedG && seenG !== missedG) {
                    const g = window.gameState?.globalVariables;
                    if (g && g[seenG] !== true && g[missedG] !== true) writeGlobal(missedG, true);
                }
                break;
            }

            // Show confirmation dialog, then execute nested actions if confirmed
            // action: { type: 'confirm_action', text, onConfirm: [...actions],
            //           confirmLabel?, cancelLabel?, closeX? }
            // The labels name the two choices (UX slice 15, R4e: a switch says "Switch off" and
            // "Leave it"); a missing or empty label keeps gameConfirm's Confirm or Cancel.
            // closeX: true gives the dialog a corner X and one named button (confirmLabel); the X
            // is the "leave it" answer, so cancelLabel is not drawn.
            case 'confirm_action': {
                if (!window.gameConfirm) {
                    console.warn('[applyActions] gameConfirm not available');
                    break;
                }
                const { text, onConfirm } = action;
                // The same confirm is already open: drop this copy, so the same switch pressed
                // twice never stacks two dialogs and runs onConfirm twice (UX slice 16 R1 M1).
                // A different confirm (a timer's) still opens (R2 m3).
                if (window.gameConfirmOpen?.(text)) {
                    console.warn('[applyActions] confirm_action dropped: the same confirm is already open', text);
                    break;
                }
                const label = (v, fallback) => (typeof v === 'string' && v.trim() ? v : fallback);
                const confirmArgs = [text, label(action.confirmLabel, 'Confirm'), label(action.cancelLabel, 'Cancel')];
                if (action.closeX === true) confirmArgs.push({ closeX: true });
                window.gameConfirm(...confirmArgs).then(confirmed => {
                    if (!confirmed || !Array.isArray(onConfirm)) return;
                    // affordance.busyBlocksFitting: somebody may have sat down while the dialog was open
                    const fit = options.fitting || (objectData ? { objectId, data: objectData } : null);
                    const busy = fit && window.npcNeedsSystem?.refuseFitting?.(fit.objectId, fit.data);
                    if (busy) { window.gameAlert?.(busy, 'info', '', 5000, { whole: true }); return; }
                    applyActions(onConfirm, options);
                });
                break;
            }

            // Show a full-screen scenario end overlay — used for failure states (e.g. thermal runaway evacuation).
            // Disables player movement. Not dismissible; player must click through to missions.
            // action: { type, outcome ('failure'|'success'|'neutral'), title, body (author text, utils/author-html.js), buttonText }
            case 'show_end_screen': {
                showEndScreen(action);
                const { title = 'SCENARIO ENDED', outcome = 'neutral' } = action;
                console.log(`[applyActions] show_end_screen: '${title}' (${outcome})`);
                break;
            }

            // A device in a PC grants a foothold (slice 9.3b sub-slice I). Either shape runs
            // through here: a dropped-device action fired by an NPC beat (needsDropped), or a
            // BadUSB the player plugs into a PC they hold a session on (needsSession). The
            // server reads the shape's preconditions from its own records; this only asks it
            // to try. networkLinks.implant retries once (a timer is saved fired, 5.5).
            case 'grant_foothold': {
                const pc = action.pc;
                const shape = action.needsSession ? 'session' : 'dropped';
                const links = window.networkLinks;
                if (pc && links?.implant) {
                    Promise.resolve(links.implant(pc, shape, action.path || null))
                        .catch(e => console.warn('[applyActions] grant_foothold failed:', e));
                } else {
                    console.warn('[applyActions] grant_foothold: no networkLinks or pc', action);
                }
                break;
            }

            // ---- Deduction board actions (plan 5.4). The runtime owns the server requests; these
            // cases only hand over. `at` and `cost` keys belong to the deduction runtime and are
            // ignored here. With no runtime installed the runtime calls are no-ops.

            // action: { type: 'verdict', suspect, value? ('guilty' | 'clear'), kind? }
            case 'verdict': {
                if (typeof action.suspect !== 'string' || !action.suspect) { console.warn('[applyActions] verdict: no suspect'); break; }
                const value = action.value === 'clear' ? 'clear' : 'guilty';
                const kind = (typeof action.kind === 'string' && action.kind) ? action.kind : (value === 'clear' ? 'trust' : 'act');
                // A server request; not waited for (the runtime's queue covers a failure)
                runtimeCall(() => window.deductionRuntime?.recordVerdict?.(action.suspect, value, kind, { source }), 'verdict');
                break;
            }

            // action: { type: 'verdict_close' }; author it inside a confirm_action (DL12)
            case 'verdict_close':
                runtimeCall(() => window.deductionRuntime?.close?.({ source }), 'verdict_close');
                break;

            // action: { type: 'open_rite' } on the `rite` doom threshold of a quests case (DB22). The rite screen
            // reads its own data from the server; `trigger` 'tide' means no X (the tide stands).
            case 'open_rite': {
                const riteTrigger = resolveRiteTrigger(action.trigger, window.gameState?.globalVariables, window.gameScenario?.doom?.max);
                if (riteTrigger) runtimeCall(() => window.deductionRuntime?.openRite?.({ trigger: riteTrigger, source, ...(action.ask !== undefined && { ask: action.ask }) }), 'open_rite');
                break;
            }

            // Several clues from one record: each through grantFact with no toast of its own,
            // then one "Case file" toast counting the new ones. `entries` (a server effect) is
            // merged first; a numeric `route` claims the withheld cells through the runtime.
            // action: { type: 'grant_facts', facts: [...], place?, route?, entries? }
            case 'grant_facts': {
                if (action.entries) {
                    const bare = {};
                    for (const [id, entry] of Object.entries(action.entries || {})) bare[String(id).replace(/^se_intel_/, '')] = entry;
                    mergeEarnedFactEntries(bare);
                }
                // One batch for the whole action. A withheld cell or a route is claimed from the server
                // and resolves later; the runtime counts it in `open`, grants its answer into the batch
                // with no toast of its own, and calls flush() as it settles. The one toast shows when
                // the sync grants are counted (closed) and no claim is still open (R2-1).
                const place = (typeof action.place === 'string' && action.place.trim()) ? action.place : null;
                const batch = {
                    open: 0, count: 0, ready: [], closed: false, shown: false, limit: false,
                    flush() {
                        if (!this.closed || (this.open > 0 && !this.limit) || this.shown) return;
                        this.shown = true;
                        if (this.count > 0) {
                            const clues = this.count === 1 ? '1 clue' : `${this.count} clues`;
                            window.gameAlert?.(place ? `Noted: ${clues} from ${place.replace(/^The /, 'the ')}` : `Noted: ${clues}`, 'info', 'Case file', 4000);
                        }
                        if (this.ready.length) window.gameAlert?.(readyToastText(this.ready), 'success', readyToastTitle(), 6000, { hint: true });
                    },
                    add(granted) {
                        if (this.shown) { // a claim that settled after the flush limit: its own toast
                            if (granted?.label && !popupCovers(granted.id)) window.gameAlert?.(granted.label, 'info', 'Noted', 4000, clueToastOptions(granted.id));
                            const late = granted?.readiness?.newlyReady || [];
                            if (late.length) window.gameAlert?.(readyToastText(late), 'success', readyToastTitle(), 6000, { hint: true });
                            return;
                        }
                        if (!popupCovers(granted?.id)) this.count++;
                        for (const t of granted?.readiness?.newlyReady || []) if (!this.ready.includes(t)) this.ready.push(t);
                    },
                };
                if (typeof action.route === 'number') claimDeductionRoute({ ...options, batch }, action.route, 'grant_facts');
                const ids = Array.isArray(action.facts) ? action.facts : [];
                for (const fact of ids) {
                    if (typeof fact !== 'string' || !fact) continue;
                    const granted = grantFact(fact, { source, objectId, npcId, batch });
                    if (granted.granted) batch.add(granted);
                }
                batch.closed = true;
                batch.flush();
                // A claim that never answers must not hold the toast for ever (PM-2).
                if (!batch.shown) setTimeout(() => { batch.limit = true; batch.flush(); }, 6000);
                break;
            }

            // action: { type: 'deduction_tamper', facts: [...], text?, emptyText? }
            case 'deduction_tamper': {
                const facts = Array.isArray(action.facts) ? action.facts : [];
                runtimeCall(() => window.deductionRuntime?.tamper?.(facts, { text: action.text, emptyText: action.emptyText, source }), 'deduction_tamper');
                break;
            }

            // Outside a deduction list: write mission_failed as the reason. Inside one the server
            // runs it and this case is never reached. No overlay: the ending carries the loss.
            // action: { type: 'fail_mission', reason }
            case 'fail_mission':
                if (typeof action.reason === 'string' && action.reason) {
                    writeGlobal('mission_failed', action.reason, { openChat: false });
                } else {
                    console.warn('[applyActions] fail_mission: no reason');
                }
                break;

            // Reveal hidden foes placed with initiallyHidden and hostile.startHostile: the engine
            // turns each hostile on its first reveal, loaded room or not. setNPCVisible asks for no
            // save, so one save is requested for the list (W0 F1).
            // action: { type: 'reveal_hostiles', npcs: [...] }
            case 'reveal_hostiles': {
                const bm = window.npcBehaviorManager;
                const npcs = (Array.isArray(action.npcs) ? action.npcs : []).filter(id => typeof id === 'string' && id);
                if (!npcs.length) { console.warn('[applyActions] reveal_hostiles: no npcs'); break; }
                if (typeof bm?.setNPCVisible !== 'function') { console.warn('[applyActions] reveal_hostiles: no behaviour manager'); break; }
                for (const id of npcs) {
                    bm.setNPCVisible(id, true);
                    window.eventDispatcher?.emit?.('npc_became_hostile', { npcId: id });
                }
                try { window.stateSync?.requestSoon?.(); } catch (e) { /* the periodic sync saves it */ }
                break;
            }

            // A relative or absolute change to a social character's influence (mistakes-cost plan 9):
            // the service does the work, with the catch window and cap read from stored globals.
            // action: { type: 'influence', npc, delta | set, reason?, once?, window?, cap?, oneStage? }
            case 'influence': {
                const svc = window.socialInfluence;
                if (!svc || typeof svc.applyAction !== 'function') { console.warn('[applyActions] influence: no social influence service'); break; }
                if (typeof action.npc !== 'string' || !action.npc) { console.warn('[applyActions] influence: no npc'); break; }
                let outcome = null;
                try { outcome = svc.applyAction(action, { source }); } catch (e) { console.warn('[applyActions] influence failed:', e); }
                // A catch (reason "caught") always says who saw the player and, from the
                // action's `doing`, what they were doing. The cost is the change actually
                // applied: none when the catch window or cap skipped it or the value sat at
                // its floor. Toast only; the "-N" over the NPC is ui/npc-influence-pips.js.
                if (action.reason === 'caught' && outcome) {
                    const cfg = svc.getCharacterConfig?.(action.npc);
                    let name = window.npcManager?.getNPC?.(action.npc)?.displayName || cfg?.displayName;
                    // The service falls back to the id when a character has no displayName: never show that
                    if (!name || name === action.npc || name === cfg?.id) name = 'Someone';
                    const line = catchCueLine(name, action.doing, outcome);
                    const now = Date.now();
                    const costed = outcome.applied === true && outcome.result?.delta < 0;
                    if (costed || !(now - (lastCatchCueAt.get(action.npc) ?? -Infinity) < CATCH_CUE_REPEAT_MS)) {
                        lastCatchCueAt.set(action.npc, now);
                        window.catchCueAt = now; // lockpick-catch.js: this catch has its notice
                        window.gameAlert?.(line, 'warning', CATCH_CUE_TITLE, window.hintToastMs?.(line) || CATCH_CUE_MS, { immediate: true, hint: true });
                    }
                }
                break;
            }

            // An ally walks away for good: the gate global (if any) is set, the NPC leaves (a walk
            // out when it is registered, else a recorded hide that applies when it registers).
            // action: { type: 'lose_ally', npc, global?, leave? (default true), text? }
            case 'lose_ally': {
                if (typeof action.npc !== 'string' || !action.npc) { console.warn('[applyActions] lose_ally: no npc'); break; }
                if (typeof action.global === 'string' && action.global) {
                    writeGlobal(action.global, true, { emitAlways: true, openChat: false });
                }
                // deferLeave(npc) true: the caller (a fight verdict, d17) keeps the walk-out for when the fight ends
                if (action.leave !== false && !questLeaveHold.has(action.npc) && !(typeof deferLeave === 'function' && deferLeave(action.npc))) {
                    const bm = window.npcBehaviorManager;
                    const registered = !!window.npcManager?.getNPC?.(action.npc);
                    if (registered && typeof bm?.walkNPCOut === 'function') bm.walkNPCOut(action.npc, {});
                    else if (typeof bm?.setNPCVisible === 'function') bm.setNPCVisible(action.npc, false);
                    else console.warn('[applyActions] lose_ally: no behaviour manager');
                }
                if (typeof action.text === 'string' && action.text) {
                    // The reveal chat is still to be read: the toast would land before her lines, so it waits for the close
                    if (questLeaveHold.has(action.npc)) questHeldToast.set(action.npc, action.text);
                    else window.gameAlert?.(action.text, 'info', '', 5000);
                }
                break;
            }

            // Personal quests (S4): the server sends this only to the guilty hand-in, ahead of its lose_ally. The
            // member's walk-out is held until the reveal chat closes, so she never leaves mid-speech. With the chat
            // already open the ink is on its reveal lines; otherwise (a reload with the effect still pending) emit
            // quest_reveal:<npc>, which the NPC's eventMappings point at its reveal chat (conversationMode person-chat).
            // The chat waits its turn: while the Resume session card is up, the mission brief is pending or another
            // minigame (the title screen's Continue card) is open, nothing is emitted, since opening a minigame ends
            // the one running. A reload therefore always shows the replay once those are dealt with.
            // The reveal counts as seen only when the player ends the chat (X / Esc) or it reaches its last line.
            // One exception: the chat that ran the #quest tag, closed by the player before any line after the tagged
            // one was shown (its _questTagLine against _lineSeq), has not given the speech, so it opens again. A chat
            // that attempt() opened starts on the speech, so closing that one always counts.
            // The server tags the action with `quest`; the release on seen sets pq_<quest>_seen (synced) and walks
            // the member out. A chat ended because another minigame took over, or by a hit or a knockout, is not seen:
            // the hold stays and the reveal opens again when that minigame closes (or on the next reload).
            // If no chat opens within QUEST_REVEAL_WAIT_MS of the emit (and nothing blocks it) the walk-out runs
            // anyway, so nothing hangs; that fallback does not set seen, so a reload shows the reveal, up to
            // QUEST_REVEAL_MAX_FALLBACKS times for one member (counted in pq_<quest>_reveal_tries), then it counts as seen.
            // action: { type: 'quest_reveal', npc, quest }
            case 'quest_reveal': {
                if (typeof action.npc !== 'string' || !action.npc) { console.warn('[applyActions] quest_reveal: no npc'); break; }
                const npcId = action.npc;
                const chatOpen = () => window.MinigameFramework?.currentMinigame?.npcId === npcId;
                const otherOpen = () => {
                    const m = window.MinigameFramework?.currentMinigame;
                    return !!m && !m._ending && m.npcId !== npcId;
                };
                const blocked = () => window.breakEscapeSessionOverlayShowing === true
                    || window.missionBriefPending === true || window.riteScreenOpen === true || otherOpen()
                    // Talk is closed by a scene (talk-closed.js, e.g. something loose in the building): the chat waits until it opens
                    || window.talkClosed?.talkClosedByScene?.() === true
                    // The member is hidden or gone (walked out and not back yet, e.g. fled from something loose in the
                    // building): the chat waits until they are back. No record (room not loaded) does not hold it.
                    || memberAway();
                function memberAway() {
                    const nm = window.npcManager;
                    const npc = nm?.getNPC?.(npcId);
                    if (nm?.isHiddenByMapping?.(npcId) === true || npc?.isVisible === false) return true;
                    const sprite = npc?._sprite || npc?.sprite;
                    return !!sprite && (sprite.visible === false || ('scene' in sprite && !sprite.scene));
                }
                // The chat the #quest tag ran in, if still up; null once it has ended
                let taggedChat = chatOpen() ? window.MinigameFramework.currentMinigame : null;
                // One watcher per member: a second dispatch while the hold is set would leave two sets of listeners
                if (questLeaveHold.has(npcId)) break;
                questLeaveHold.add(npcId);
                let timer = null;
                const schedule = (ms) => {
                    if (timer) clearTimeout(timer);
                    timer = setTimeout(attempt, ms);
                    timer?.unref?.();
                };
                const stop = () => {
                    if (timer) clearTimeout(timer);
                    timer = null;
                    window.eventDispatcher?.off?.('minigame_ended', onEnded);
                    window.removeEventListener?.('break-escape:session-overlay-closed', onOverlayClosed);
                };
                // markSeen false: the 4 s fallback, where no chat was seen to open. The member still leaves, but a
                // reload replays the reveal, since only a closed or finished chat counts as read.
                const release = (markSeen = true) => {
                    if (!questLeaveHold.delete(npcId)) return;
                    stop();
                    const heldToast = questHeldToast.get(npcId);
                    questHeldToast.delete(npcId);
                    if (heldToast) window.gameAlert?.(heldToast, 'info', '', 5000);
                    const seenKey = markSeen && typeof action.quest === 'string' && action.quest ? `pq_${action.quest}_seen` : null;
                    if (seenKey && window.gameState?.globalVariables && window.gameState.globalVariables[seenKey] !== true) {
                        writeGlobal(seenKey, true, { emitAlways: true, openChat: false });
                    }
                    const bm = window.npcBehaviorManager;
                    if (window.npcManager?.getNPC?.(npcId) && typeof bm?.walkNPCOut === 'function') bm.walkNPCOut(npcId, {});
                    else if (typeof bm?.setNPCVisible === 'function') bm.setNPCVisible(npcId, false);
                };
                // Open the reveal chat when nothing else is up; otherwise look again shortly
                function attempt() {
                    timer = null;
                    if (!questLeaveHold.has(npcId) || chatOpen()) return;
                    if (blocked()) { schedule(QUEST_REVEAL_POLL_MS); return; }
                    // An onceOnly reveal mapping counts its first fire even when the chat was cut short, so clear the
                    // count here or every re-emit would be a no-op
                    const fired = window.npcManager?.triggeredEvents;
                    if (fired && typeof fired.keys === 'function') {
                        for (const key of [...fired.keys()]) if (key.startsWith(`${npcId}:quest_reveal`)) fired.delete(key);
                    }
                    taggedChat = null; // from here any chat for the member opens on the speech
                    window.eventDispatcher?.emit?.(`quest_reveal:${npcId}`, { npc: npcId });
                    window.eventDispatcher?.emit?.('quest_reveal', { npc: npcId });
                    timer = setTimeout(() => {
                        timer = null;
                        if (!questLeaveHold.has(npcId) || chatOpen()) return;
                        if (blocked()) { attempt(); return; }
                        // Count the fallback in the game's own globals (a small integer per member, never grown past the
                        // cap); the third one counts the reveal as seen, so a reveal that can never open stops replaying
                        const gv = window.gameState?.globalVariables;
                        const triesKey = typeof action.quest === 'string' && action.quest ? `pq_${action.quest}_reveal_tries` : null;
                        const tries = triesKey && gv ? (Number(gv[triesKey]) || 0) + 1 : 0;
                        if (triesKey && gv && tries < QUEST_REVEAL_MAX_FALLBACKS) writeGlobal(triesKey, tries, { emitAlways: false, openChat: false });
                        release(tries >= QUEST_REVEAL_MAX_FALLBACKS);
                    }, QUEST_REVEAL_WAIT_MS);
                    timer?.unref?.();
                }
                function onEnded(detail) {
                    if (!questLeaveHold.has(npcId) || chatOpen()) return;
                    if (detail && detail.npcId === npcId) {
                        // Our chat ended: the player's own close or the last line is seen; anything else
                        // (another minigame displacing it, a hit, a knockout) leaves the reveal pending
                        const own = detail.closedByPlayer === true || detail.conversationEnded === true
                            || (detail.success === true && detail.displaced !== true);
                        const chat = taggedChat;
                        taggedChat = null;
                        const cutShort = detail.closedByPlayer === true && detail.conversationEnded !== true
                            && chat?._questTagLine != null && chat._lineSeq <= chat._questTagLine
                            && !chat._conversationOverAt;
                        if (own && !cutShort) { release(); return; }
                    }
                    schedule(QUEST_REVEAL_SETTLE_MS);
                }
                function onOverlayClosed() { schedule(QUEST_REVEAL_SETTLE_MS); }
                window.eventDispatcher?.on?.('minigame_ended', onEnded);
                window.addEventListener?.('break-escape:session-overlay-closed', onOverlayClosed);
                if (!chatOpen()) attempt();
                break;
            }

            case 'doom_add':
                // A client-run rise: the doom bar counts it, queues `POST doom/add` and the bar moves when the
                // answer lands (doom contract section 3). Inert, with a warning, in a scenario without `doom`.
                if (window.doomBar && typeof window.doomBar.addSource === 'function') window.doomBar.addSource(action.source);
                else console.warn(`[applyActions] doom_add ${action.source}: this scenario has no doom bar`);
                break;

            case 'log_row':
                // An authored ops-log row (PLAN_V): the server holds the row, the action names it. Not awaited.
                // An open reader refetches on the event; no toast, so the row is not given away.
                if (typeof action.logSource === 'string' && action.logSource && typeof action.row === 'string' && action.row) {
                    postLogRow(action.logSource, action.row);
                } else {
                    console.warn('[applyActions] log_row needs a logSource and a row', action);
                }
                break;

            // The player's own laptop (ca20 E1/E2). `objectId` rides on the authored action itself
            // (the action menu passes no object). open_wifi_panel opens that object's wifiPanel,
            // sets <id>_panel_opened and clears <id>_screen_locked; lock_screen sets it and emits.
            case 'open_wifi_panel':
            case 'lock_screen': {
                const id = action.objectId ?? objectId;
                const data = id ? findObjectData(id) : null;
                if (!data) {
                    console.warn(`[applyActions] ${action.type}: no object`, id);
                    break;
                }
                const gv = window.gameState?.globalVariables;
                const set = (k, v) => { if (gv) writeGlobal(k, v); };
                if (action.type === 'lock_screen') {
                    set(`${id}_screen_locked`, true);
                    window.eventDispatcher?.emit?.(`workstation_player_locked:${id}`, { objectId: id });
                    break;
                }
                if (gv?.[`${id}_screen_locked`] === true) set(`${id}_screen_locked`, false);
                set(`${id}_panel_opened`, true);
                window.wifiPanel?.open?.(data.wifiPanel || {}, { objectId: id });
                break;
            }

            default:
                console.warn('[applyActions] Unknown action type:', action.type, action);
        }
    }
    return gives;
}

// A host shell link the end screen may navigate to, as the parsed href, or null: http or
// https on the game's own origin with no user name or password (the server sends relative
// paths). The same rule as safeShellUrl in utils/desktop-app.js; kept inline because tests
// load this file on its own with only its known imports stubbed.
export function safeShellUrl(raw, base = window.location?.href) {
    if (typeof raw !== 'string' || !base) return null;
    const text = raw.trim();
    if (!text) return null;
    try {
        const parsed = new URL(text, base);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
        if (parsed.username || parsed.password) return null;
        return parsed.origin === new URL(base).origin ? parsed.href : null;
    } catch (e) {
        return null;
    }
}

/**
 * Show the full-screen scenario end overlay.
 *
 * In Hacktivity mode (game opened in a new tab from the event page), the
 * button closes the game tab and returns focus to the opener tab.
 * In standalone mode the button navigates to /break_escape/missions.
 *
 * Exposed as window.showEndScreen so objectives-manager.js can trigger it
 * when the server confirms missionConcluded:true without a duplicate overlay
 * being created if triggerOnInteract already called it.
 *
 * @param {Object} opts
 * @param {string} [opts.title]      Heading text. Defaults to 'MISSION COMPLETE'.
 * @param {string} [opts.body]       Body text: plain text plus entities and bare
 *                                   <strong> <em> <b> <i> <br> (utils/author-html.js).
 * @param {string} [opts.buttonText] Button label. Defaults to 'Return to Missions'.
 * @param {string} [opts.outcome]    'success' | 'failure' | 'neutral'.
 */
export function showEndScreen(opts = {}) {
    // Prevent duplicate overlays (e.g. triggerOnInteract + handleMissionConcluded both fire)
    if (document.getElementById('scenario-end-screen')) return;

    const {
        title = 'MISSION COMPLETE',
        body = '',
        outcome = 'neutral'
    } = opts;
    // A host game shell sends the player to its own page (the debrief), so it names the button.
    const cfg = window.breakEscapeConfig;
    const shellReturn = safeShellUrl(cfg?.shellReturnUrl);
    const shellUrl = shellReturn || safeShellUrl(cfg?.shellMenuUrl);
    const buttonText = (shellReturn && cfg.shellReturnLabel) || opts.buttonText || 'Return to Missions';

    if (window.player) window.player.disableMovement = true;

    const overlay = document.createElement('div');
    overlay.id = 'scenario-end-screen';
    overlay.setAttribute('data-blocks-ring', '');   // no call rings over the end screen
    overlay.style.cssText = [
        'position:fixed', 'top:0', 'left:0', 'width:100%', 'height:100%',
        'background:rgba(0,0,0,0.93)',
        'display:flex', 'justify-content:center', 'align-items:center',
        'z-index:10000', 'flex-direction:column', 'gap:20px',
        'font-family:"Press Start 2P",monospace'
    ].join(';');

    const titleEl = document.createElement('h1');
    titleEl.textContent = displayDashes(title);
    titleEl.style.cssText = [
        `color:${outcome === 'failure' ? '#ff2222' : '#22ff88'}`,
        'font-size:26px', 'font-weight:normal', 'margin:0',
        'text-align:center', 'max-width:820px', 'line-height:1.6',
        'text-shadow:0 0 24px rgba(255,34,34,0.55)'
    ].join(';');

    const bodyEl = document.createElement('p');
    // Author text through the allow-list: entities and bare <strong> <em> <b> <i> <br>
    // survive, every other tag and attribute shows as text
    bodyEl.innerHTML = authorHtml(body);
    bodyEl.style.cssText = [
        'color:#cccccc', 'font-size:20px', 'font-family:"VT323",monospace',
        'margin:0', 'text-align:center', 'max-width:680px', 'line-height:1.7'
    ].join(';');

    const btn = document.createElement('button');
    btn.textContent = buttonText;
    btn.style.cssText = [
        'padding:12px 32px', 'font-size:14px', 'font-family:"Press Start 2P",monospace',
        'background:#333', 'color:#dddddd',
        'border:2px solid #666',
        'cursor:pointer', 'margin-top:12px'
    ].join(';');
    btn.onmouseover = () => { btn.style.background = '#555'; btn.style.borderColor = '#aaa'; };
    btn.onmouseout  = () => { btn.style.background = '#333'; btn.style.borderColor = '#666'; };
    btn.onclick = () => {
        // A host game shell opened the game in its own tab and names where to go back to.
        if (shellUrl) {
            window.location.href = shellUrl;
            return;
        }
        // The Hacktivity desktop app is one window: closing it would quit the app. Go to the
        // host's root, which sends the app to its game's event page. (The same test as
        // utils/desktop-app.js; kept inline because tests load this file on its own.)
        // The Play app is one window too: its tab carries the marker client-platform.js stores.
        let appHome = /HacktivityApp\//.test(window.navigator?.userAgent || '') ? '/' : null;
        if (!appHome) {
            try {
                const m = JSON.parse(window.sessionStorage?.getItem('hacktivity.platform') || 'null');
                if (m && m.appWindow === 'play-app') appHome = m.gameKey ? '/app/' + encodeURIComponent(m.gameKey) : '/';
            } catch (e) { /* storage blocked: treat as a browser */ }
        }
        if (appHome) {
            window.location.href = appHome;
            return;
        }
        // Always close the game tab. In Hacktivity mode, also restore focus to the opener.
        // In standalone mode window.close() works when the tab was opened via a link.
        if (window.breakEscapeConfig?.hacktivityMode) {
            window.opener?.focus();
        }
        window.close();
    };

    overlay.appendChild(titleEl);
    if (body) overlay.appendChild(bodyEl);
    overlay.appendChild(btn);
    document.body.appendChild(overlay);
    // A topic-clue case adds its list above the button (ui/case-outcome.js)
    try { window.caseOutcome?.mount(overlay, btn)?.catch?.(() => {}); } catch (e) { /* the screen stands without it */ }
}

// Expose for objectives-manager.js (module boundary)
window.showEndScreen = showEndScreen;

// Expose applyActions so dynamically-loaded helpers (action-menu.js,
// left-card-consequence.js) run scenario action lists without a static import.
if (typeof window !== 'undefined') window.applyActions = applyActions;
