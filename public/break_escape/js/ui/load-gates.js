/**
 * What a page load puts up before the game. A mission that has already concluded reloads straight to its
 * credits (main.js replays them at game_loaded), so none of the opening screens belong on it: the
 * "Resume session?" overlay (games/show.html.erb), the title screen (main.js) and the Mission Brief popup
 * would otherwise sit under the credits canvas, with a Resume button nobody can click.
 * missionConcludedAt is the same config field the credits restore reads. Unfinished missions are unchanged.
 */
export function isConcludedLoad(config) {
    return !!(config && config.missionConcludedAt);
}

/** The "Resume session?" overlay: only for a game with progress that is not concluded and was not opened with skip_resume. */
export function shouldShowResumeOverlay(config, skipResume = false) {
    if (skipResume || !config || !config.hasProgress) return false;
    return !isConcludedLoad(config);
}

/** The title screen card. */
export function shouldShowTitleScreen(config) {
    return !isConcludedLoad(config);
}

if (typeof window !== 'undefined') {
    window.BreakEscapeLoadGates = { isConcludedLoad, shouldShowResumeOverlay, shouldShowTitleScreen };
}
