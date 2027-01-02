/**
 * THE ASSISTANT'S STEP UP TO ADMIN
 * ================================
 *
 * On a machine the player is signed in to as an ordinary user, and only for a mistake they have
 * already found and tested there (a confirmed one in the row's `localFindings`), the assistant can
 * attack it. Until then every word, price and refusal is the same as on a machine with no mistake, so
 * a cast never says one is there. Nothing else on a held machine: no scan, check, test or other
 * finding. It reads the findings and never what the machine itself reads.
 */

import { rowFindings, isFixed, workedOn, maskKinds, findingNeeds, findingClassWord } from './ops-model.js';
import { hailMaryRuns } from './hail-mary.js';

/** A found settings file has no Test or Run: every other local finding is put to a card. */
export const cardFindings = (row) => (Array.isArray(row?.localFindings) ? row.localFindings : []).filter(f => f && !Array.isArray(f.lines));

/**
 * The local findings the assistant may work on: a session held as an ordinary user (not admin, not
 * locked), and a finding the player has tested and confirmed, not used or fixed. Empty everywhere else.
 */
export function stepUpFindings(row, { view = null, workedBy = null } = {}) {
    const s = row?.session;
    if (!s || s.access === 'admin' || s.locked === true || row.responding === false) return [];
    return cardFindings(row).filter(f => f.status === 'confirmed' && f.used !== true
        && !isFixed(f) && !workedOn(view, f, workedBy));
}

/** The machine as the step up sees it: those findings alone, kinds hidden as the screen hides them; null with none. */
function stepUpSeen(view, row, { workedBy = null, kindShown = null } = {}) {
    const findings = stepUpFindings(row, { view, workedBy });
    if (!findings.length) return null;
    const seen = maskKinds({ ...view, hosts: [{ ...row, findings }], networks: [] }, kindShown);
    return { view: seen, row: seen.hosts[0] };
}

/**
 * Whether the screen already shows that a card is for another kind of vulnerability, by the server's
 * own rule (another class, or another family). False while the kind is hidden: only a run finds out.
 */
export function wrongKindShown(view, finding, id, kindShown = null) {
    if (!finding?.class || !findingClassWord(view, finding, kindShown) || finding.fits?.includes?.(id)) return false;
    const card = view?.techniques?.[id];
    const cls = card?.worksOn?.class;
    if (typeof cls === 'string' && cls !== finding.class) return true;
    const family = finding.family?.id;
    return typeof family === 'string' && Array.isArray(card?.families) && !card.families.some(f => f?.id === family);
}

/**
 * The attacks a step up would try, in order: `[{ findingId, attackId }]`, as a run elsewhere chooses
 * them, less any the screen already shows to be for another kind: nobody pays for a run known to fail.
 */
export function stepUpRuns(view, row, opts = {}) {
    const seen = stepUpSeen(view, row, opts);
    if (!seen) return [];
    const found = new Map(seen.row.findings.map(f => [f.id, f]));
    return hailMaryRuns(seen.view, seen.row, opts).filter(r => !wrongKindShown(seen.view, found.get(r.findingId), r.attackId, opts.kindShown));
}

/**
 * Whether a mistake the player has tested here is there to step up with, but no attack held would be
 * tried on it (none held, or none that counts by the usual rules). A find still waiting on a need is
 * left out: there the missing thing is not an attack. The cast then says so, and spends nothing.
 */
export function stepUpNoAttack(view, row, opts = {}) {
    const findings = stepUpFindings(row, { view, workedBy: opts.workedBy });
    return findings.length > 0 && findings.every(f => findingNeeds(f).every(n => n.met === true)) && !stepUpRuns(view, row, opts).length;
}

/**
 * Whether a cast here should say what the assistant needs from the player: a PC held as an ordinary user,
 * where machines can be looked round (`localLook`), with no tested finding to work on. Never reads the
 * untested ones, so a PC with a mistake answers as a clean one does.
 */
export function stepUpNeedsTest(view, row, { workedBy = null } = {}) {
    const s = row?.session;
    if (view?.localLook !== true || row?.kind !== 'pc' || !s || s.access === 'admin' || s.locked === true || row.responding === false) return false;
    return !stepUpFindings(row, { view, workedBy }).length;
}

/** whatLeft's answer on a held machine with a step up on offer, else null. */
export function stepUpLeft(settings, view, row, opts = {}) {
    if (!settings) return null;
    const runs = stepUpRuns(view, row, opts);
    if (!runs.length) return null;
    return { state: 'stepup', unknown: null, open: new Set(runs.map(r => r.findingId)).size, runs: runs.length };
}
