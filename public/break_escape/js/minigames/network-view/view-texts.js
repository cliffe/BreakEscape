// The network view's fixed texts (Ops S6 unit 02), shared by every skin. Names and values are
// the ones the scene has always exported. This module imports nothing and touches no DOM.

export const REMOTE_OFF_TEXT = 'Remote sign-in off';
export const NOT_RESPONDING_TEXT = 'Powered down';
export const NO_ROUTE_TEXT = 'No route';
export const DOWN_TAG = '(down)';
export const POWERED_DOWN_TAG = '(powered down)';
export const sessionKeptText = (name) => `Session kept: ${name}`;
// The own block's heading on every view: the subtitle (or a Wi-Fi title) already names the network
export const OWN_HEADING = 'Reachable';
// Shown when the view was fetched before the latest globals reached the server
export const STALE_TEXT = 'Still updating, so this may be out of date.';
// An implant whose own PC is off: the link is listed and reaches nothing
export const linkOffText = (host) => `This link is not responding: ${host || 'its PC'} is off.`;
// Two different reasons for a padlock badge: a held session that was locked, and a share that needs
// an account the player has not signed in with
export const HOST_LOCKED_LABEL = 'Locked';
export const SHARE_LOCKED_LABEL = 'Needs account';

/** The padlock badge's label for a row: a locked session ('host') or a share needing an account. */
export function lockBadgeLabel(kind) {
    return kind === 'share' ? SHARE_LOCKED_LABEL : HOST_LOCKED_LABEL;
}

// A planted box's view opened at its jack: Unplug in the header takes the box back out
export const UNPLUG_TEXT = 'Unplug';
export const UNPLUGGING_TEXT = 'Unplugging...';
// Ops controls: the label of a control while its request is out
export const SWEEP_TEXT = 'Sweep';
export const SWEEPING_TEXT = 'Sweeping...';
export const SCAN_TEXT = 'Scan';
export const SCANNING_TEXT = 'Scanning...';
export const CHECK_TEXT = 'Check';
export const CHECKING_TEXT = 'Checking...';
export const CONFIRM_TEXT = 'Confirm';
export const CONFIRMING_TEXT = 'Confirming...';
export const NO_FINDINGS_TEXT = 'Nothing was found on that service.';
export const TECHNIQUES_HEADING = 'Techniques';
export const USE_TEXT = 'Use';
export const USING_TEXT = 'Using...';
export const PICK_HINT_TEXT = 'Pick a finding, then a card.';
export const CREDENTIAL_GRANT_TEXT = 'That gave you a saved sign-in. At the sign-in screen, pick the account, then Connect or type the password.';
export const RECORD_GRANT_TEXT = 'That worked on this machine.';
export const sessionGrantText = (host, who) => `You now hold a session on ${host || 'that host'}${who ? ` as ${who}` : ''}.`;
// In the finding, where the machine's row offers its Open button: the names are the row's own
export const signedInText = (host, who, button) => `You're now signed in to ${host}${who ? ` as ${who}` : ''}. Press ${button} (${who || 'session'}) on its row.`;
// In the finding a technique has just worked on (the Terminal keeps RECORD_GRANT_TEXT)
export const WORKED_TAG_TEXT = 'WORKED';
export const RECORD_GAINED_TEXT = "You're into this machine's settings.";
export const PRINT_CARDS_TEXT = 'You can print blank cards at it.';

/**
 * The plural of a blank item's own name, for running text, or null when the scenario leaves it a
 * "blank card". "Blank flyer" -> "blank flyers"; "QR code scam" -> "QR code scams".
 */
export function ownBlankPlural(name) {
    const own = typeof name === 'string' ? name.trim() : '';
    if (!own || /^blank cards?$/i.test(own)) return null;
    // A sentence-case first word goes lower; initials (QR) stay
    const text = /^[A-Z][a-z]/.test(own) ? own[0].toLowerCase() + own.slice(1) : own;
    if (/[^aeiou]y$/i.test(text)) return `${text.slice(0, -1)}ies`;
    if (/[^s]s$/i.test(text)) return text;   // already plural
    if (/ss$/i.test(text)) return `${text}es`;
    return /(x|z|ch|sh)$/i.test(text) ? `${text}es` : `${text}s`;
}

/** PRINT_CARDS_TEXT in the blank item's own name. */
export function printCardsText(name) {
    const own = ownBlankPlural(name);
    return own ? `You can print ${own} at it.` : PRINT_CARDS_TEXT;
}
export const workedText = (name) => (name ? `${name} worked.` : 'That worked.');
export const pickedText = (alias, name) => `Finding ${alias} with ${name}`;
export const COMPROMISED_TEXT = 'Compromised';
export const NEEDS_HEADING = 'Needs';
export const SWEEP_HINT_TEXT = 'Nothing is listed here yet. Sweep to see what answers.';
export const SHARE_LOCKED_TEXT = "Needs an account with access. It opens from that account's desktop.";

// Terminal skin (Ops S6 unit 06): shared texts both skins may use
export const SCAN_BAR_TEXT = 'Scanning';
export const REQUEST_FAILED_TEXT = 'No reply came back. Nothing finished.';
export const SKIN_LABELS = Object.freeze({ gui: 'Panels', cli: 'Console' });

export const TRY_TECHNIQUE_TEXT = 'Try a technique';
export const HINT_BUTTON_TEXT = 'Need a hint?';
export const HINT_MARK_TEXT = '\u2713 Fits';
export const HINT_NONE_TEXT = 'None of the techniques you hold fits this one.';
export const FITS_THIS_TEXT = 'Fits this';
export const HINT_MISSING_TEXT = 'There\u2019s a technique for this that you don\u2019t have yet.';

/** A finding the knack settled, naming the card when the server did. */
export function glanceText(name) {
    return name ? `Checked by your knack: ${name}` : 'Checked by your knack.';
}

/**
 * The line a check leaves on its service tile, or '' when the findings it has just listed are the
 * answer. `again` is a repeat on the same service; `before` is what the last one found.
 */
export function checkedText(found, again = false, before = null) {
    if (!found) return again ? `Checked again. ${NO_FINDINGS_TEXT}` : NO_FINDINGS_TEXT;
    return again && found === before ? 'Checked again: nothing new.' : '';
}

/** A look, check or attack refused with 404: the server holds no session there. */
export const NO_SESSION_TEXT = 'You are no longer signed in there.';
