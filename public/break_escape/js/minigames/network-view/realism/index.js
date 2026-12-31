/**
 * The console's display text for each attack (technique id). Attack and family names are not
 * here: they come from config/break_escape/attack_names.json through what the server sends.
 */
import FAILURES from './failures.js';
import defaultLogins from './default-logins.js';
import missingUpdates from './missing-updates.js';
import sharedAccounts from './shared-accounts.js';
import leftoverAccounts from './leftover-accounts.js';
import readInClear from './read-in-clear.js';
import forumModule from './forum-module.js';
import fakePage from './fake-page.js';
import urgency from './urgency.js';
import coverStory from './cover-story.js';
import borrowedAuthority from './borrowed-authority.js';

export { fill, slug, FALLBACKS } from './fill.js';

/** The extra option of a module run through a session already held (a step up). */
export const SESSION_OPTION = Object.freeze({ name: 'SESSION', value: '{session}', required: 'yes', description: 'Session to run in' });

const ENTRIES = new Map([
    defaultLogins, missingUpdates, sharedAccounts, leftoverAccounts, readInClear, forumModule, fakePage, urgency, coverStory, borrowedAuthority
].map(entry => [entry.id, Object.freeze({ ...entry, failures: Object.freeze({ ...FAILURES, ...entry.failures }) })]));

/** The entry for a technique id, or null for an id with no text. */
export function realismFor(techniqueId) {
    return ENTRIES.get(techniqueId) || null;
}

export function realismIds() {
    return [...ENTRIES.keys()];
}
