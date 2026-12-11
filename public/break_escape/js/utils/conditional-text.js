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

function parseLiteral(token) {
    const t = String(token ?? '').trim();
    if (t === 'true') return true;
    if (t === 'false') return false;
    if (t === 'null') return null;

    const num = Number(t);
    if (!Number.isNaN(num) && t !== '') return num;

    const strMatch = t.match(/^['"](.*)['"]$/);
    if (strMatch) return strMatch[1];
    return t;
}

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

/**
 * What a route object's minigame shows on opening (MCI J, finding A): the object's resolved observations, so the preview
 * ("may show ...") before the object is held and the held line after. The terminal types that open straight into a
 * minigame (ops log, mail terminal, OSINT workstation) never reach the examine toast, so the starter passes this in as
 * `routeInfo`. The server marks a route object with `routeObject: true` (routeFacts itself never ships). Empty for any
 * other object, so other missions' minigames are unchanged.
 */
export function routeInfoText(data) {
    if (!data || data.routeObject !== true) return '';
    return String(resolveObjectField(data, 'observations', '') || '');
}

export function resolveObjectField(data, fieldName, fallbackValue = null, globalVars = null) {
    const vars = globalVars || window.gameState?.globalVariables || {};
    // The held line is a default: an object that has its own observationVariants keeps them (the author chose the wording)
    if (fieldName === 'observations' && routeObjectHeld(data) && !(Array.isArray(data.observationVariants) && data.observationVariants.length)) {
        return (typeof window !== 'undefined' && window.deductionStrings?.routeHeld) || ROUTE_HELD_TEXT;
    }
    const baseValue = data?.[fieldName] ?? fallbackValue;
    const variantsFieldName = fieldName === 'observations' ? 'observationVariants' : `${fieldName}Variants`;
    return resolveConditionalText(baseValue, data?.[variantsFieldName], vars);
}
