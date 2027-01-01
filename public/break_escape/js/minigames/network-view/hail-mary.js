/**
 * HAIL MARY
 * =========
 *
 * "Try every attack that matches this machine": the order of the runs and when to stop. Pure: no
 * DOM, no clock, no request. The scene (network-view-minigame.js) sends each run through the same
 * method as the Run button.
 */

import { rowFindings, canTryOn, workedOn, isTechniqueSession, findTechnique, findingNeeds, isWrongPick, findingClassWord } from './ops-model.js';
import { orderedAttacks } from './attack-order.js';

/** Whether a weak spot is still to be won: not false or fixed, nothing missing that it needs, and not already worked (a lost session may be won again). */
export function stillOpen(view, row, finding, workedBy = null) {
    if (!canTryOn(view, row, finding) || findingNeeds(finding).some(n => n.met !== true)) return false;
    const worked = workedOn(view, finding, workedBy);
    return !worked || (worked.grant === 'session' && !isTechniqueSession(row.session));
}

/** Every attack listed for a weak spot, those of its shown kind first. */
export function everyAttack(view, row, finding, kindShown = null) {
    const { shown, more } = orderedAttacks(view, row, finding, { limit: Infinity, kindShown });
    return [...shown, ...more];
}

/**
 * Whether the screen already shows that a card is for another kind of vulnerability, as the server
 * would answer: another class, or another family. False while the kind is hidden: a run would find out.
 */
export function wrongKindShown(view, finding, id, kindShown = null) {
    if (!finding?.class || !findingClassWord(view, finding, kindShown) || finding.fits?.includes?.(id)) return false;
    const card = view?.techniques?.[id];
    const cls = card?.worksOn?.class;
    if (typeof cls === 'string' && cls !== finding.class) return true;
    const family = finding.family?.id;
    return typeof family === 'string' && Array.isArray(card?.families) && !card.families.some(f => f?.id === family);
}

/** Whether every matching attack held has been tried on a finding and did not fit (`failed`: finding id to card ids). */
export function allHeldTried(view, row, finding, failed, kindShown = null) {
    const tried = failed?.get(finding.id);
    if (!tried) return false;
    const ids = everyAttack(view, row, finding, kindShown).filter(id => findTechnique(view, id)?.itemId);
    return ids.length > 0 && ids.every(id => tried.has(id));
}

/**
 * The runs for a machine, in order: `[{ findingId, attackId }]`. The best attack of every open weak
 * spot first, then every second best, and so on. A card with no item cannot be run and is left out,
 * and so is one shown to be for another kind.
 */
export function hailMaryRuns(view, row, { workedBy = null, kindShown = null } = {}) {
    const lists = rowFindings(row)
        .filter(f => stillOpen(view, row, f, workedBy))
        .map(f => ({
            findingId: f.id,
            ids: everyAttack(view, row, f, kindShown).filter(id => findTechnique(view, id)?.itemId && !wrongKindShown(view, f, id, kindShown))
        }));
    const out = [];
    for (let i = 0; lists.some(l => i < l.ids.length); i++) {
        for (const l of lists) if (i < l.ids.length) out.push({ findingId: l.findingId, attackId: l.ids[i] });
    }
    return out;
}

/** Whether an answer gained something: a session, a sign-in or a record. Each ends a run as a win. */
export const gained = (answer) => !!answer && answer.success !== false
    && (answer.grant === 'session' || answer.grant === 'credential' || answer.grant === 'record');

/** Refusals about one finding only: the run leaves it out and tries the others. */
export const LEAVE_OUT = new Set(['need_unmet', 'no_grant']);

/**
 * Why to stop after a run, or null to go on. `out` is what the Run resolved with (`{ sent, answer,
 * turnedAway? }`), `stopped` whether the player stopped it, `last` whether no run is left.
 *   'won'     a session, sign-in or record was gained
 *   'stopped' the player stopped it
 *   'failed'  nothing went out, or no reply came
 *   'refused' any other refusal. A wrong attack, an unmet need or a finding with nothing to use goes on
 *             (the scene leaves the last two findings out)
 *   'end'     the list ran out
 */
export function stopReason(out, { stopped = false, last = false } = {}) {
    if (gained(out?.answer)) return 'won';
    if (stopped) return 'stopped';
    if (!out?.sent || out.turnedAway || !out.answer) return 'failed';
    if (out.answer.success === false && !isWrongPick(out.answer) && !LEAVE_OUT.has(out.answer.reason)) return 'refused';
    return last ? 'end' : null;
}
