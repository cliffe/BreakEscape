/**
 * Resolve runtime text variants from scenario global variables.
 *
 * Supports the same condition syntax used by scenario timers:
 * - globalVars.some_flag
 * - !globalVars.some_flag
 * - globalVars.some_value === 'x'
 * - globalVars.some_value !== 'x'
 * - globalVars.some_number > 3
 * - compound with &&
 */

import { parseLiteral } from './parse-literal.js';

function evaluateSingleCondition(expr, globalVars) {
    const trimmed = expr.trim();

    if (trimmed.startsWith('!')) {
        const varName = trimmed.replace('!globalVars.', '').trim();
        return !globalVars[varName];
    }

    if (trimmed.includes('===') || trimmed.includes('!==')) {
        const op = trimmed.includes('===') ? '===' : '!==';
        const parts = trimmed.split(op);
        if (parts.length !== 2) return false;

        const left = parts[0].trim();
        const right = parts[1].trim();
        const varName = left.replace('globalVars.', '').trim();
        const varValue = globalVars[varName];
        const rightValue = parseLiteral(right);
        return op === '===' ? varValue === rightValue : varValue !== rightValue;
    }

    const compMatch = trimmed.match(/globalVars\.(\w+)\s*(>=|<=|>|<)\s*(.+)/);
    if (compMatch) {
        const varName = compMatch[1];
        const op = compMatch[2];
        const rightValue = parseLiteral(compMatch[3]);
        const varValue = globalVars[varName];

        switch (op) {
            case '>=': return varValue >= rightValue;
            case '<=': return varValue <= rightValue;
            case '>': return varValue > rightValue;
            case '<': return varValue < rightValue;
            default: return false;
        }
    }

    const varMatch = trimmed.match(/globalVars\.(\w+)/);
    if (varMatch) {
        return !!globalVars[varMatch[1]];
    }

    return false;
}

export function evaluateGlobalCondition(condition, globalVars = {}) {
    if (!condition || typeof condition !== 'string') return false;

    if (condition.includes('&&')) {
        return condition.split('&&').every(part => evaluateSingleCondition(part, globalVars));
    }

    return evaluateSingleCondition(condition, globalVars);
}

export function resolveConditionalText(baseValue, variants, globalVars = {}) {
    if (!Array.isArray(variants) || variants.length === 0) {
        return baseValue;
    }

    for (const variant of variants) {
        if (!variant || typeof variant !== 'object') continue;
        if (typeof variant.value !== 'string') continue;

        if (!variant.condition) {
            return variant.value;
        }

        try {
            if (evaluateGlobalCondition(variant.condition, globalVars)) {
                return variant.value;
            }
        } catch (error) {
            console.warn('Failed to evaluate conditional text variant:', variant.condition, error);
        }
    }

    return baseValue;
}

/** The fallback for what a route object's examine line becomes once it is held (MCI slice J, item e). The mission can override it: deduction strings key `routeHeld`. */
export const ROUTE_HELD_TEXT = "Nothing here you don't already have.";

/**
 * True when the server says every intel fact a route object offers is held (MCI J, M1). The client never sees which
 * facts an object offers: the server strips `routeFacts` and sends `routeHeld: true` on the object in the bootstrap or
 * room payload, and lists the ids that became held in a claim answer (the deduction runtime keeps them in the in-memory
 * set `window.routeHeldIds`; nothing is stored or synced). `routeHeld: false` on a copy (an item in the tray) switches it
 * off. An object that keeps its own text (`routeKeepsText`) is never flagged by the server.
 */
export function routeObjectHeld(data) {
    if (!data || data.routeHeld === false) return false;
    if (data.routeHeld === true) return true;
    const ids = typeof window !== 'undefined' ? window.routeHeldIds : null;
    return !!(ids && typeof ids.has === 'function' && typeof data.id === 'string' && ids.has(data.id));
}

/** The line a route object shows once a tamper destroyed the last cell it could still give (MCI J2). A mission can override it: deduction strings key `routeFaded`. */
export const ROUTE_FADED_TEXT = 'The trace here has been destroyed.';

/**
 * True when the server says the object's remaining cells were all destroyed by a tamper (`routeFaded: true` in the
 * bootstrap or room payload; a sync answer lists the ids it just destroyed, kept in window.routeFadedIds). Held wins
 * over faded, and `routeFaded: false` on a copy (an item in the tray) switches it off.
 */
export function routeObjectFaded(data) {
    // `routeHeld: false` marks the tray copy (examineTextFor), which never shows a route line either
    if (!data || data.routeFaded === false || data.routeHeld === false || routeObjectHeld(data)) return false;
    if (data.routeFaded === true) return true;
    const ids = typeof window !== 'undefined' ? window.routeFadedIds : null;
    return !!(ids && typeof ids.has === 'function' && typeof data.id === 'string' && ids.has(data.id));
}

/** What a Cyber Aware kiosk says while the learner's results wait on it, whatever the episode's own text says. */
export const KIOSK_RESULTS_TEXT = "Your results are still on the kiosk. Read them, then press Finish.";

/**
 * True for the episode's kiosk while its results wait for Finish (window.episodeResultsWaiting, episode-starter.js:
 * saved state, so it holds after a reload). An episode's own text turns to "done" as soon as the last round is
 * marked, before Finish, so this state wins over observationVariants. A kiosk for another episode is left alone.
 */
export function kioskResultsWaiting(data) {
    if (data?.type !== 'kiosk' || typeof window === 'undefined' || window.episodeResultsWaiting?.() !== true) return false;
    const id = data.minigameData?.episodeId;
    return !id || id === window.gameScenario?.social?.awarenessEpisode?.id;
}

export function resolveObjectField(data, fieldName, fallbackValue = null, globalVars = null) {
    const vars = globalVars || window.gameState?.globalVariables || {};
    if (fieldName === 'observations' && kioskResultsWaiting(data)) return KIOSK_RESULTS_TEXT;
    // Same default rule as the held line: an object with its own observationVariants keeps them
    if (fieldName === 'observations' && routeObjectFaded(data) && !(Array.isArray(data.observationVariants) && data.observationVariants.length)) {
        return (typeof window !== 'undefined' && window.deductionStrings?.routeFaded) || ROUTE_FADED_TEXT;
    }
    // The held line is a default: an object that has its own observationVariants keeps them (the author chose the wording)
    if (fieldName === 'observations' && data?.clueText !== true && routeObjectHeld(data) && !(Array.isArray(data.observationVariants) && data.observationVariants.length)) {
        return (typeof window !== 'undefined' && window.deductionStrings?.routeHeld) || ROUTE_HELD_TEXT;
    }
    const baseValue = data?.[fieldName] ?? fallbackValue;
    const variantsFieldName = fieldName === 'observations' ? 'observationVariants' : `${fieldName}Variants`;
    return resolveConditionalText(baseValue, data?.[variantsFieldName], vars);
}

// Reachable from modules that must not import this file (systems/inventory.js restoreNoteFromSave)
if (typeof window !== 'undefined') window.resolveObjectField = resolveObjectField;

/**
 * A route object (the server marks it `routeObject: true`) shows its resolved observations, the "may show" preview, the
 * held line or the faded line, inside a minigame that would otherwise skip them. Any other object gives ''.
 */
export function routeInfoOf(data) {
    return data && data.routeObject === true ? String(resolveObjectField(data, 'observations', '') || '') : '';
}
/** The window event a sync answer raises when it lists newly held or faded route objects (state-sync.js); detail.ids names them. */
export const ROUTE_INFO_EVENT = 'break-escape:route-info';

/**
 * Calls onChange(line) with the route object's current line whenever a sync lists it as newly held or faded (MCI J3, J2 R1
 * m4). A callback that returns false ends the watch. Returns a function that ends it too. With a container, any route event
 * that arrives after the container left the page ends the watch first, whichever object it names (J3 R1 M2).
 */
export function watchRouteInfo(data, onChange, container = null) {
    if (!data || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return () => {};
    const off = () => window.removeEventListener(ROUTE_INFO_EVENT, handler);
    function handler(ev) {
        if (container && !container.isConnected) { off(); container.__routeInfoOff = null; return; }
        const ids = ev?.detail?.ids;
        if (Array.isArray(ids) && !ids.includes(data.id)) return;
        if (onChange(routeInfoOf(data)) === false) off();
    }
    window.addEventListener(ROUTE_INFO_EVENT, handler);
    return off;
}

/**
 * The `routeInfoBind` param of a minigame that shows a route line: the screen calls it once with its container, and the
 * `[data-route-info]` nodes inside follow the object's line from then on, with no reopen. Null for an ordinary object.
 */
export function routeInfoBinderOf(data) {
    if (!data || data.routeObject !== true) return null;
    return (container) => {
        if (!container) return;
        const paint = (line) => { container.querySelectorAll('[data-route-info]').forEach((n) => { n.textContent = line; }); };
        // Every call writes the current line (a screen that rebuilds its markup, "Use a different account", would
        // otherwise show the open-time line again); only the listener is added once (J3 R1 M1)
        const line = routeInfoOf(data);
        if (line) paint(line);
        if (container.__routeInfoOff) return;
        const stop = watchRouteInfo(data, (l) => {
            if (!container.isConnected) { container.__routeInfoOff = null; return false; }
            paint(l);
            return true;
        }, container);
        container.__routeInfoOff = () => { stop(); container.__routeInfoOff = null; };
    };
}
// For the sign-in starters in unlock-system.js, which carry no import of this module (many test harnesses load them as data: URLs)
if (typeof window !== 'undefined') { window.__routeInfoOf = routeInfoOf; window.__routeInfoBinderOf = routeInfoBinderOf; }
