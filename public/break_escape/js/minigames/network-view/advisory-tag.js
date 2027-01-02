/**
 * ADVISORY TAG
 * ============
 * The advisory number and the finding's own words as the simple view and Mythos show them: the same
 * ones the Console prints (cli-gen/defaults.js), with the same saved per-game record. `view` and
 * `finding` are always the masked ones (ops-model.js maskKinds), so a hidden kind shows nothing.
 */
import { hasAdvisory, findingCli, findingText } from './cli-gen/defaults.js';
import { addressBook } from './terminal-addresses.js';

const advisoryOf = (view) => { try { return addressBook(view).advisory ?? null; } catch (e) { return null; } };

/** The finding's shown advisory id, or '' when it has none. */
export function advisoryTag(view, finding) {
    try {
        if (!hasAdvisory(finding)) return '';
        return findingCli(finding, null, advisoryOf(view)).advisories[0] || '';
    } catch (e) { return ''; }
}

/** A finding's own words (summary, reason it is false) as the screen shows them. */
export function shownWords(view, finding, words) {
    return findingText(finding, words, advisoryOf(view));
}
