/**
 * Glass panes of window sprites, for the windowRain effect (window-rain.js). Keyed by texture name; each pane is
 * [x, y, w, h] in the sprite's own pixels, glass only (no glazing bar, frame or sill). Add a window by adding a
 * line here. One entry per line: scripts/validate_atmosphere.rb reads the keys of this table from this file.
 */
export const WINDOW_PANES = {
    eh_lodge_sash_window: { w: 40, h: 40, panes: [[5, 5, 14, 14], [21, 5, 14, 14], [5, 21, 14, 13], [21, 21, 14, 13]] },
};
