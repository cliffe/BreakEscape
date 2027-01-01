/**
 * Mythos at a person: reads their feed, then works on an email to them.
 * mythos-run.js loads this on demand, after the player has agreed the price.
 */

/**
 * @param {object} run
 * @param {object} run.settings   the mission's assistant settings (assistantSettings)
 * @param {string} run.npcId      the character that was tapped
 * @param {string} run.person     their id in social.people
 * @param {string} run.name       the name shown to the player
 * @param {string|null} run.targetId  their phishTargets id, or null when they have no mail
 * @param {object|null} run.feed  the sprite to open the feed from (a carried laptop app or a reached workstation)
 * @param {object|null} run.mail  the sprite to open the mail program from
 * @returns {Promise<{ posts: number, drafts: number, spent: number, ended: string }>}
 */
export async function runOnPerson(run) { // eslint-disable-line no-unused-vars
    return { posts: 0, drafts: 0, spent: 0, ended: 'not-built' };
}
