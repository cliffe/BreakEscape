/**
 * What a page load puts up before the game. A mission that has already concluded and whose conclusion
 * screen is the credits (bond_visualiser) reloads straight to those credits (main.js replays them at
 * game_loaded), so none of the opening screens belong on it: the "Resume session?" overlay
 * (games/show.html.erb), the title screen (main.js), the Mission Brief popup and the tutorial prompt would
 * otherwise sit under the credits canvas, with a Resume button nobody can click.
 *
 * One predicate decides it, willReplayCredits, and main.js's replay uses the same pieces
 * (concludedReplayAim), so the gates and the replay cannot drift. A concluded mission with any other
 * conclusion screen (success, end_screen, none) loads as it always did: dialog, title screen and brief.
 *
 * The scenario is not loaded when the inline overlay script and the title screen run, so the page config
 * carries `replaysCredits` (games/show.html.erb, computed from the same scenario data). Once a scenario
 * is in hand the predicate reads it directly.
 */

/** The mission-conclusion aim of a scenario, or null. */
function findConclusionAim(scenario) {
    const aims = scenario && scenario.objectives;
    if (!Array.isArray(aims)) return null;
    return aims.find(a => a && a.missionConclusion) || null;
}

/** Is this load of a concluded game? (Says nothing about what replays.) */
export function isConcludedLoad(config) {
    return !!(config && config.missionConcludedAt);
}

/**
 * The aim whose conclusion screen main.js replays on a concluded reload, or null when nothing replays
 * (not concluded, no scenario objectives, no conclusion aim). Any screen type is replayed through it.
 */
export function concludedReplayAim(config, scenario) {
    if (!isConcludedLoad(config)) return null;
    return findConclusionAim(scenario);
}

/**
 * Will this load replay the credits over the page? True only for a concluded game whose conclusion aim
 * has a bond_visualiser screen. With no scenario yet, the server's `replaysCredits` flag answers.
 */
export function willReplayCredits(config, scenario = null) {
    if (!isConcludedLoad(config)) return false;
    if (scenario && Array.isArray(scenario.objectives)) {
        const aim = concludedReplayAim(config, scenario);
        return !!(aim && aim.conclusionScreen && aim.conclusionScreen.type === 'bond_visualiser');
    }
    return config.replaysCredits === true;
}

/** The "Resume session?" overlay: only for a game with progress that is not about to replay credits and was not opened with skip_resume. */
export function shouldShowResumeOverlay(config, skipResume = false) {
    if (skipResume || !config || !config.hasProgress) return false;
    return !willReplayCredits(config);
}

/** The title screen card. */
export function shouldShowTitleScreen(config) {
    return !willReplayCredits(config);
}

/** The tutorial prompt: not over replayed credits. */
export function shouldShowTutorialPrompt(config, scenario = null) {
    return !willReplayCredits(config, scenario);
}

/** Id of the "Loading credits" cover that games/show.html.erb renders for a credits reload. */
export const CREDITS_COVER_ID = 'credits-loading-cover';

/**
 * Take the cover down (no-op when it is not there). main.js calls it once the credits have opened and on every
 * path where the replay does not happen; the view's own backstop (30 s timer, or a window error). Returns true if it removed one.
 */
export function removeCreditsLoadingCover(doc = typeof document !== 'undefined' ? document : null) {
    const el = doc && doc.getElementById(CREDITS_COVER_ID);
    if (!el) return false;
    el.remove();
    return true;
}

if (typeof window !== 'undefined') {
    window.BreakEscapeLoadGates = { isConcludedLoad, concludedReplayAim, willReplayCredits, shouldShowResumeOverlay, shouldShowTitleScreen, shouldShowTutorialPrompt, removeCreditsLoadingCover };
}
