// The automatic pixel scale (device pixels per game pixel) for main.js applyPixelPerfectScale.
// A pure function so tests call the real arithmetic.
//
// It is the whole number closest to fitting a 640x480 view. Fitting (the smaller ratio) rather
// than covering keeps wide screens from zooming in on width alone: a 2560x1080 window ran at 4x
// and showed only 270 game pixels of height.
//
// Where touch is the main input it is never below round(dpr), so one game pixel never covers less than about one CSS pixel.
// Without that floor a 390x844 phone at DPR 2 fitted 780 device px to 640 and got 1x: half a
// CSS pixel per game pixel, a 160 px room and fiddly taps (phone sweep F1). The floor only
// lifts views smaller than about 640x480 CSS px at DPR 1.5, 480x360 at DPR 2 and 533x400 at
// DPR 3; DPR 1 and 1.25 never change. Mouse screens are left out, so a laptop window at 150%
// browser zoom keeps the view it had. The player's Game zoom steps still apply on top of it.

export const BASE_WIDTH = 640;
export const BASE_HEIGHT = 480;

export function autoPixelScale({ deviceWidth, deviceHeight, dpr = 1, touch = false }) {
    const fit = Math.round(Math.min(deviceWidth / BASE_WIDTH, deviceHeight / BASE_HEIGHT));
    return Math.max(1, touch ? Math.round(dpr || 1) : 1, fit);
}
