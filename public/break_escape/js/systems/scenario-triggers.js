/**
 * Scenario triggers (deduction plan 5.2, S18): one top-level `triggers` array,
 * each entry an event -> actions rule. Opt-in: a scenario without a non-empty
 * `triggers` array installs nothing (4.10). Nothing runs at import time.
 *
 * Armed on `game_loaded`. A one-shot ignore map then drops the pickups the
 * engine itself emits after that event: the notepad add (every load with a game
 * id) and, only when the server sends no saved inventory, the start-items
 * fallback adds. Restored items arrive before `game_loaded` and need no entry.
 *
 * Imports only the strict condition evaluator and the shared global writer;
 * applyActions is passed in by the caller (window.applyActions).
 */
import { evaluateActionCondition } from '../utils/global-condition.js';
import { writeGlobal } from './global-writer.js';

export const FIRED_PREFIX = 'trig_fired:';

/** The boolean global that records a fired trigger. */
export const firedKey = (id) => `${FIRED_PREFIX}${id}`;

/** Pure: every key of `where` is === the same key of `data`. No `where` always matches. */
export function matchesWhere(where, data) {
    if (where === undefined || where === null) return true;
    if (typeof where !== 'object' || Array.isArray(where)) return false;
    const keys = Object.keys(where);
    if (keys.length === 0) return true;
    if (data === undefined || data === null || typeof data !== 'object') return false;
    return keys.every((k) => data[k] === where[k]);
}

const isNotes = (type) => /^notes\d*$/.test(type);
const refOf = (item) => item?.opens_lock ?? item?.key_id;

// A payload already taken off the ignore map is dropped by every later handler.
const droppedPayloads = new WeakSet();

/** The restore's own duplicate rule (isSameHeldItem, systems/inventory.js), without the import. */
function heldAlready(itemData, existing) {
    const itemId = itemData?.id || refOf(itemData);
    const existingId = existing?.scenarioData?.id || refOf(existing?.scenarioData);
    if (itemId && existingId) return itemId === existingId;
    const existingType = existing?.scenarioData?.type || existing?.name;
    return itemData?.type === existingType && itemData?.name === existing?.scenarioData?.name;
}

/** Build the one-shot ignore map when arming: { notepad: bool, starts: Map<'type|id', count> }. */
function buildIgnoreMap(win) {
    const map = { notepad: false, starts: new Map() };
    if (!win?.breakEscapeConfig?.gameId) return map; // no game id: every emit already ran in create()
    map.notepad = true;
    const scenario = win.gameScenario;
    if (!scenario || Array.isArray(scenario.playerInventory)) return map; // restored: before game_loaded
    if (!Array.isArray(scenario.startItemsInInventory)) return map;
    const held = Array.isArray(win.inventory?.items) ? win.inventory.items : [];
    for (const item of scenario.startItemsInInventory) {
        if (!item || typeof item !== 'object') continue;
        if (item.type === 'notepad' || isNotes(item.type)) continue;
        if (held.some((existing) => heldAlready(item, existing))) continue;
        const key = `${item.type}|${String(item.id || refOf(item))}`;
        map.starts.set(key, (map.starts.get(key) || 0) + 1);
    }
    return map;
}

/** True when this payload is an engine load pickup: takes its map entry and remembers the payload. */
function takeIgnored(map, data) {
    if (!data || typeof data !== 'object') return false;
    if (droppedPayloads.has(data)) return true;
    if (data.itemType === 'notepad' && map.notepad) {
        map.notepad = false;
        droppedPayloads.add(data);
        return true;
    }
    const key = `${data.itemType}|${String(data.itemId)}`;
    const left = map.starts.get(key);
    if (left > 0) {
        if (left === 1) map.starts.delete(key); else map.starts.set(key, left - 1);
        droppedPayloads.add(data);
        return true;
    }
    return false;
}

/**
 * @returns {{uninstall: function, getState: function}|null} null (before any
 *   listener, window write or global write) unless scenario.triggers is a non-empty array.
 */
export function installScenarioTriggers({ scenario, dispatcher, applyActions } = {}) {
    if (!scenario || !Array.isArray(scenario.triggers) || scenario.triggers.length === 0) return null;
    if (!dispatcher || typeof dispatcher.on !== 'function') return null;

    const win = (typeof window !== 'undefined') ? window : null;
    if (win?.scenarioTriggers?.uninstall) win.scenarioTriggers.uninstall();

    const subscriptions = [];   // { event, fn }
    const running = new Set();  // trigger ids whose actions are running
    let ignore = { notepad: false, starts: new Map() };
    let armed = false;
    let gone = false;

    const globals = () => win?.gameState?.globalVariables || {};

    function handle(trigger, data, eventName) {
        if (gone) return;
        const name = eventName || trigger.on;
        if (typeof name === 'string' && name.startsWith('item_picked_up:') && takeIgnored(ignore, data)) return;
        if (running.has(trigger.id)) return;
        const key = firedKey(trigger.id);
        const once = trigger.once !== false;
        if (once && globals()[key] === true) return;
        if (!matchesWhere(trigger.where, data)) return;
        if (trigger.condition !== undefined && trigger.condition !== null
            && !evaluateActionCondition(trigger.condition, globals())) return;

        writeGlobal(key, true, { openChat: false, deferEmit: true }); // returned events dropped on purpose
        const run = applyActions || win?.applyActions;
        if (typeof run !== 'function') return;
        running.add(trigger.id);
        let result;
        try {
            result = run(trigger.actions, { source: `trigger:${trigger.id}` });
        } catch (e) {
            running.delete(trigger.id);
            console.error(`[scenarioTriggers] ${trigger.id} failed:`, e);
            return;
        }
        if (result && typeof result.then === 'function') {
            result.then(() => running.delete(trigger.id), (e) => {
                running.delete(trigger.id);
                console.error(`[scenarioTriggers] ${trigger.id} failed:`, e);
            });
        } else {
            running.delete(trigger.id);
        }
    }

    function arm() {
        if (armed || gone) return;
        armed = true;
        ignore = buildIgnoreMap(win);
        for (const trigger of scenario.triggers) {
            if (!trigger || typeof trigger.id !== 'string' || !trigger.id
                || typeof trigger.on !== 'string' || !trigger.on || !Array.isArray(trigger.actions)) {
                console.warn('[scenarioTriggers] skipped a malformed trigger:', trigger?.id);
                continue;
            }
            const fn = (data, eventName) => handle(trigger, data, eventName);
            dispatcher.on(trigger.on, fn);
            subscriptions.push({ event: trigger.on, fn });
        }
    }

    const onLoaded = () => arm();
    dispatcher.on('game_loaded', onLoaded);
    subscriptions.push({ event: 'game_loaded', fn: onLoaded });

    const handleObj = {
        uninstall() {
            if (gone) return;
            gone = true;
            if (typeof dispatcher.off === 'function') {
                for (const { event, fn } of subscriptions) dispatcher.off(event, fn);
            }
            subscriptions.length = 0;
            if (win && win.scenarioTriggers === handleObj) delete win.scenarioTriggers;
        },
        getState() {
            return {
                armed,
                listeners: subscriptions.length,
                notepadIgnored: ignore.notepad,
                startIgnored: Object.fromEntries(ignore.starts)
            };
        }
    };
    if (win) win.scenarioTriggers = handleObj;
    return handleObj;
}

export default installScenarioTriggers;
