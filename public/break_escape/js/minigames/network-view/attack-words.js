/**
 * ATTACK WORDS (hack redesign, tmp/handover/release-0401/ATTACKS.md sections 1 and 7, DESIGN.md section 4)
 * ======================================================================================================
 *
 * The player-facing words for findings and attacks that both views share. Pure data: imports nothing,
 * touches no DOM. Ids never change; only the words do.
 *
 * - A finding is a state of a machine ("Factory password still set"): CLASS_WORDS.
 * - An attack is what the player does to one. Attack names, summaries and defence lines come from the
 *   server (config/break_escape/attack_names.json); this file holds only the "Defence:" label.
 * - TRY_NEXT: what a refusal tells the player to try. Each line points at a step (read, test, look
 *   elsewhere), never at the attack that would work.
 */

/** The finding word of each class id. A class not in the table is shown as sent. */
export const CLASS_WORDS = Object.freeze({
    default_creds: 'Factory password still set',
    unpatched: 'Outdated: known flaw',
    misconfig: 'Unsafe setting',
    weak_auth: 'Weak passwords allowed',
    cleartext: 'Sign-ins sent unencrypted'
});

/** The label before an attack's defence line, in the notebook and the console's `info`. */
export const DEFENCE_LABEL = 'Defence:';

/**
 * What to try after a refusal, by its `reason` code. '' where the refusal line already says it.
 * None names an attack, a class or a family the player has not been told.
 */
export const TRY_NEXT = Object.freeze({
    not_found: 'Check the name and try again.',
    not_responding: 'Find out why it is switched off.',
    not_confirmed: 'Confirm it first.',
    false_positive: 'Try another finding.',
    no_grant: 'Try another finding.',
    fixed: 'Look for another way in.',
    wrong_class: 'Read the finding again, then pick another attack.',
    wrong_family: 'Pick an attack made for this mistake.',
    wrong_product: 'Pick an attack made for this product.',
    wrong_version: 'Pick an attack made for this version, or another finding.',
    need_unmet: 'Get that first, then try again.',
    no_answer: ''
});

/**
 * The lead of a refusal that says an attack didn't fit a finding (wrong_class, wrong_family,
 * wrong_product, wrong_version). Those reach only a confirmed finding: the server checks the finding
 * first, so the player is told the finding itself is sound before being told why the attack is not.
 */
export const REAL_FINDING_TEXT = 'This finding is real.';

/** In place of a try-next line once every matching attack held has been tried on a finding. */
export const NONE_FIT_TEXT = 'None of the attacks you hold fits this one. Another machine, or another way in, may work.';

/** The try-next line for a refusal code, or '' for a code with none. */
export function tryNextText(reason) {
    return typeof reason === 'string' && Object.prototype.hasOwnProperty.call(TRY_NEXT, reason) ? TRY_NEXT[reason] : '';
}

/** What to do after an attack worked, by the answer's `grant`. Not drawn yet: for the views' next slice. */
export const SUCCESS_NEXT = Object.freeze({
    session: 'Open the session to look around.',
    credential: 'Use it where that account signs in.',
    record: ''
});

/** Above the whole held list, where none of it is a usual fit for the service (ATTACKS.md s4). */
export const NO_ATTACK_FITS_TEXT = 'None of these is a usual fit for this service. You can still try one.';

/** Both views' line for a player with no attack cards. */
export const NO_ATTACKS_TEXT = 'You have no attacks yet.';
