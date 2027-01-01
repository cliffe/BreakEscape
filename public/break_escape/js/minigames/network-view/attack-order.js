/**
 * ATTACK ORDER (slice D1F)
 * ========================
 *
 * The order the console lists held attacks against one finding, and how many it shows before
 * "more". Pure; no DOM.
 *
 *   orderedAttacks(view, row, finding, { limit = 3 } = {}) -> { shown: [ids], more: [ids] }
 *
 * Candidates are attackFit's attacksFor (the usual fits for the service, or every held attack where
 * none is a usual fit), less attacks on people, which make no console module. They are ordered from
 * what the page shows and the held cards only, never a finding's class or a stored answer:
 *   0. the card names the scanned product and a version list holding the scanned version;
 *   1. the card names the scanned product (no version list);
 *   2. the card's class suits the kind of service (attack-fit's `relevant`);
 *   3. the rest (only where no attack is a usual fit).
 * Ties keep held order.
 *
 * Where the finding's row shows its kind (findingClassWord) and a candidate's card is of that kind,
 * `shown` holds only the cards of that kind and those in `fits`, and every other candidate is in `more`.
 * Nothing is dropped: a caller that runs or lists everything takes `shown` then `more`. Where the kind
 * is hidden (`kindShown` is the window's set of opened findings) the order above stands alone.
 *
 * `shown` is the first `limit`. An id in the finding's `fits` is always in `shown`: it takes the last
 * place if it would be cut, and keeps its place in the order. The server sends `fits` only where the
 * hint setting allows it, so nothing else here refers to it. `more` is every other candidate, in the
 * same order; no id is in both.
 */

import { attacksFor, relevant, ofKind, NEVER_ON_MACHINES } from './attack-fit.js';
import { realismFor } from './realism/index.js';
import { findingClassWord } from './ops-model.js';

const rawCard = (view, id) => {
    const t = view?.techniques?.[id];
    return t && typeof t === 'object' ? t : null;
};
const rawService = (row, finding) => (Array.isArray(row?.services)
    ? row.services.find(s => s && typeof s === 'object' && typeof s.name === 'string' && s.name === finding?.service) : null) || null;

/** Whether a held attack is one on people, so no console module (the console's own exclusion). */
export function onPeople(view, id) {
    const entry = realismFor(id);
    if (entry) return entry.console !== true;
    return NEVER_ON_MACHINES.includes(id) || rawCard(view, id)?.worksOn?.class === 'talk';
}

/** The order tier of a held card against a scanned service (0 is the closest match). */
export function fitTier(id, card, service, row = null) {
    const works = card?.worksOn && typeof card.worksOn === 'object' ? card.worksOn : null;
    const product = typeof service?.product === 'string' && service.product ? service.product : null;
    if (works && product && works.product === product) {
        const hasVersions = Object.prototype.hasOwnProperty.call(works, 'versions');
        if (hasVersions && Array.isArray(works.versions) && works.versions.includes(service?.version)) return 0;
        if (!hasVersions) return 1;
    }
    return relevant(id, card, service, row) ? 2 : 3;
}

/** The finding's class, only where its row draws it and a listed candidate is of it; else null. */
export function kindMatched(view, row, finding, kindShown = null) {
    if (!finding?.class || !findingClassWord(view, finding, kindShown)) return null;
    return attacksFor(view, row, finding).some(id => !onPeople(view, id) && ofKind(view, id, finding.class))
        ? finding.class : null;
}

export function orderedAttacks(view, row, finding, { limit = 3, kindShown = null } = {}) {
    const service = rawService(row, finding);
    const candidates = attacksFor(view, row, finding).filter(id => !onPeople(view, id));
    const ordered = candidates
        .map((id, i) => ({ id, i, tier: fitTier(id, rawCard(view, id), service, row) }))
        .sort((a, b) => a.tier - b.tier || a.i - b.i)
        .map(x => x.id);
    const cls = kindMatched(view, row, finding, kindShown);
    const max = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : ordered.length;
    const fits = Array.isArray(finding?.fits) ? ordered.filter(id => finding.fits.includes(id)) : [];
    let room = Math.max(0, max - fits.length);
    const keep = new Set(fits);
    for (const id of ordered) {
        if (room <= 0) break;
        if (cls && !ofKind(view, id, cls)) continue;
        if (!keep.has(id)) { keep.add(id); room -= 1; }
    }
    return { shown: ordered.filter(id => keep.has(id)), more: ordered.filter(id => !keep.has(id)) };
}
