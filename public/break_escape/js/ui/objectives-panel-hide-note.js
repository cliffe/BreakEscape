// An ending overlay (credits, mission over, success screen) that opens before the objectives panel exists, as
// on a reload of a finished mission, leaves window.__objectivesPanelHideWanted. core/game.js calls this right
// after it builds the panel, so the panel starts hidden. The overlay clears the note when it closes.
export function applyPanelHideNote(panel, win = window) {
    if (panel && win && win.__objectivesPanelHideWanted) {
        panel.hide();
        return true;
    }
    return false;
}
