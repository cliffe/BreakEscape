/**
 * Player display settings: UI theme override, HUD size, game zoom and how
 * player health is shown (hearts or a bar).
 *
 * Kept in localStorage, so they belong to this browser rather than the player
 * account. The mission's own theme (breakEscapeConfig.uiTheme, from its
 * mission.json) applies whenever the player hasn't picked one.
 *
 * Changing a setting dispatches 'be:display-settings-changed' on window; main.js
 * listens for it to re-run the pixel scaling.
 */

const STORAGE_KEY = 'be_display_settings';

export const UI_THEMES = [
    { id: 'general', label: 'General' },
    { id: 'spy', label: 'Spy' },
    { id: 'cyberpunk', label: 'Cyberpunk' },
    { id: 'crt', label: 'CRT terminal' },
    { id: 'eldritch', label: 'Eldritch runes' },
    { id: 'circuit', label: 'Circuit board' },
    { id: 'secops', label: 'Security ops' },
];

// Steps either side of the automatic choice, in whole pixel-scale units
export const SIZE_STEPS = [
    { value: -1, label: 'Smaller' },
    { value: 0, label: 'Auto' },
    { value: 1, label: 'Larger' },
    { value: 2, label: 'Largest' },
];

export const HEALTH_STYLES = [
    { value: 'hearts', label: 'Hearts' },
    { value: 'bar', label: 'Health bar' },
];

// storyMode: force the Story fight difficulty (lighter enemy damage) whatever the scenario sets. It reaches the
// engine as window.beStoryMode and applies at the next room load or respawn (npc-hostile.js refreshHostileStats).
// passwordHints: mark the Captured passwords button AVAILABLE when one of them opens the lock in front of the player.
// It reaches ui/captured-passwords.js as window.bePasswordHints.
// atmosphereLevel / atmosphereOff: the player's say over the scenario's atmosphere effects (systems/atmosphere/). Flat keys,
// because read() merges one level deep. The level is 'full', 'reduced' or 'off'; atmosphereOff lists effect ids switched off.
export const ATMOSPHERE_LEVELS = [
    { value: 'full', label: 'Full' },
    { value: 'reduced', label: 'Reduced' },
    { value: 'off', label: 'Off' },
];
// textAdvance: how a face-to-face conversation moves from one line to the next. 'auto' moves on when the voice
// ends or the reading time runs out; 'tap' holds each line until the player presses (person-chat-minigame.js).
export const TEXT_ADVANCE_MODES = [
    { value: 'auto', label: 'Auto' },
    { value: 'tap', label: 'Tap to continue' },
];
// roomLighting: 'steady' keeps the room lighting with no flicker or other movement in it; 'off' turns it off
// (systems/lighting.js). It reaches the engine as window.beRoomLighting, so lighting.js needs no import of this module.
export const ROOM_LIGHTING_MODES = [
    { value: 'full', label: 'Full' },
    { value: 'steady', label: 'Steady (no flicker)' },
    { value: 'off', label: 'Off' },
];
export const DEFAULTS = { theme: null, hudStep: 0, zoomStep: 0, healthStyle: 'hearts', storyMode: false, atmosphereLevel: 'full', atmosphereOff: [], textAdvance: 'auto', roomLighting: 'full', passwordHints: false };

/** The dialogue advance mode for a stored value: anything but a known mode is 'auto'. */
export function textAdvanceMode(value = settings.textAdvance) {
    return TEXT_ADVANCE_MODES.some(m => m.value === value) ? value : DEFAULTS.textAdvance;
}

/** The room lighting mode for a stored value: anything but a known mode is 'full'. */
export function roomLightingMode(value = settings.roomLighting) {
    return ROOM_LIGHTING_MODES.some(m => m.value === value) ? value : DEFAULTS.roomLighting;
}

function read() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
    } catch (e) {
        return { ...DEFAULTS };
    }
}

// Lighting used to be switched off by this key alone. It moves into the setting once, so the menu shows Off and
// Full brings the lighting back; it stays where it is when the setting can't be stored.
const OLD_LIGHTING_KEY = 'breakEscapeLighting';
function adoptOldLightingKey(current) {
    try {
        if (localStorage.getItem(OLD_LIGHTING_KEY) !== 'off') return current;
        const next = { ...current, roomLighting: 'off' };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        localStorage.removeItem(OLD_LIGHTING_KEY);
        return next;
    } catch (e) {
        return current;
    }
}

let settings = adoptOldLightingKey(read());
if (typeof window !== 'undefined') {
    window.beStoryMode = settings.storyMode === true;
    window.bePasswordHints = settings.passwordHints === true;
    window.beRoomLighting = roomLightingMode();
}

export function getDisplaySettings() {
    return { ...settings };
}

export function missionTheme() {
    return window.breakEscapeConfig?.uiTheme || 'general';
}

function isTheme(id) {
    return UI_THEMES.some(t => t.id === id);
}

export function effectiveTheme() {
    // A ?ui_theme= preview (already applied server-side) beats the player's pick
    const preview = new URLSearchParams(window.location.search).get('ui_theme');
    if (isTheme(preview)) return preview;
    const picked = settings.theme;
    return isTheme(picked) ? picked : missionTheme();
}

export function applyTheme() {
    const root = document.documentElement;
    root.dataset.uiTheme = effectiveTheme();
    root.dataset.healthStyle = HEALTH_STYLES.some(h => h.value === settings.healthStyle)
        ? settings.healthStyle : DEFAULTS.healthStyle;
}

export function updateDisplaySettings(changes) {
    settings = { ...settings, ...changes };
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {
        // Private windows and blocked storage: the change still applies this session
    }
    window.beStoryMode = settings.storyMode === true;
    window.bePasswordHints = settings.passwordHints === true;
    window.beRoomLighting = roomLightingMode();
    applyTheme();
    window.dispatchEvent(new CustomEvent('be:display-settings-changed', { detail: getDisplaySettings() }));
}

// The KO card (ui/game-over-screen.js) turns Story mode on through this, without importing this module.
if (typeof window !== 'undefined') window.beSetStoryMode = (on) => updateDisplaySettings({ storyMode: on === true });
