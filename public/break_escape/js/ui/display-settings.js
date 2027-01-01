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
// shadowStyle: how drop shadows are painted (systems/atmosphere/shadows.js): 'gradient' fades smoothly, 'checkered'
// is the older dithered look, kept for comparison. It reaches the engine as window.beShadowStyle and applies at once.
export const SHADOW_STYLES = [
    { value: 'gradient', label: 'Gradient' },
    { value: 'checkered', label: 'Checkered' },
];
export const DEFAULTS = { theme: null, hudStep: 0, zoomStep: 0, healthStyle: 'hearts', storyMode: false, atmosphereLevel: 'full', atmosphereOff: [], textAdvance: 'auto', roomLighting: 'full', passwordHints: false, shadowStyle: 'gradient', torch: null };

/** The dialogue advance mode for a stored value: anything but a known mode is 'auto'. */
export function textAdvanceMode(value = settings.textAdvance) {
    return TEXT_ADVANCE_MODES.some(m => m.value === value) ? value : DEFAULTS.textAdvance;
}

/** The room lighting mode for a stored value: anything but a known mode is 'full'. */
export function roomLightingMode(value = settings.roomLighting) {
    return ROOM_LIGHTING_MODES.some(m => m.value === value) ? value : DEFAULTS.roomLighting;
}

// torch: the player's phone torch (systems/lighting.js stampTorch). null until the player first switches it,
// meaning the original behaviour: on by itself in a room whose lights are off, off in a dim room with its lights
// on. true or false once they choose, in every dark room after that. Published as window.bePlayerTorch.
// The choice belongs to the game being played (be_torch: { gameId: on }, the newest TORCH_GAMES_KEPT), never the
// browser-wide settings.
export function torchSetting(value = gameTorch) {
    return value === true || value === false ? value : null;
}

/** The shadow finish for a stored value: anything but a known one is 'gradient'. */
export function shadowStyleMode(value = settings.shadowStyle) {
    return SHADOW_STYLES.some(m => m.value === value) ? value : DEFAULTS.shadowStyle;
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
delete settings.torch;

const TORCH_KEY = 'be_torch';
const TORCH_GAMES_KEPT = 20;

function torchStore() {
    try {
        const s = JSON.parse(localStorage.getItem(TORCH_KEY) || '[]');
        return Array.isArray(s) ? s : [];
    } catch (e) { return []; }
}

function torchGameId() {
    return String((typeof window !== 'undefined' ? window.breakEscapeConfig?.gameId : null) ?? 'local');
}

let gameTorch = typeof window !== 'undefined' ? torchStore().find(e => e?.[0] === torchGameId())?.[1] : null;

/** Keep this game's choice (null forgets it), newest last; older games drop off the front. */
function saveTorch(value) {
    gameTorch = value === true || value === false ? value : null;
    try {
        const id = torchGameId();
        const list = torchStore().filter(e => e?.[0] !== id);
        if (gameTorch !== null) list.push([id, gameTorch]);
        localStorage.setItem(TORCH_KEY, JSON.stringify(list.slice(-TORCH_GAMES_KEPT)));
    } catch (e) { /* the change still applies this session */ }
}

// EH start screens: a game with a difficulty (breakEscapeConfig.difficulty, from the server) starts
// from it for these three switches and keeps the player's Menu changes for THIS game only, under
// be_game_settings:<gameId>. The browser-wide settings above are never written for them, so other
// missions are unchanged. hintLayers: the optional hints
// (window.beHintLayers): "Stuck?" disclosures, the dusting and warranty Hint buttons, mail "Hint:" lines.
export const DIFFICULTY_SETTINGS = {
    easy: { storyMode: true, passwordHints: true, hintLayers: true },
    normal: { storyMode: false, passwordHints: true, hintLayers: true },
    tough: { storyMode: false, passwordHints: false, hintLayers: false },
};
const GAME_KEYS = ['storyMode', 'passwordHints', 'hintLayers'];

/** This game's difficulty word, or null (every game without start screens). */
export function gameDifficulty(w = (typeof window !== 'undefined' ? window : undefined)) {
    const d = w?.breakEscapeConfig?.difficulty;
    return typeof d === 'string' && Object.prototype.hasOwnProperty.call(DIFFICULTY_SETTINGS, d) ? d : null;
}

function gameStoreKey(w) {
    const id = w?.breakEscapeConfig?.gameId;
    return `be_game_settings:${id == null ? 'local' : id}`;
}

/** The per-game switches: the difficulty's defaults and this game's own Menu changes; null without a difficulty. */
export function readGameSettings(w = (typeof window !== 'undefined' ? window : undefined)) {
    const d = gameDifficulty(w);
    if (!d) return null;
    const out = { ...DIFFICULTY_SETTINGS[d] };
    try {
        const saved = JSON.parse(w.localStorage.getItem(gameStoreKey(w)) || '{}');
        // Changes made under another difficulty (it can change until play starts) no longer apply
        if (saved?.difficulty === d) for (const k of GAME_KEYS) if (typeof saved[k] === 'boolean') out[k] = saved[k];
    } catch (e) { /* blocked or broken storage: the difficulty alone */ }
    return out;
}

let gameSettings = typeof window !== 'undefined' ? readGameSettings(window) : null;

function effective() {
    const s = gameSettings ? { ...settings, ...gameSettings } : { ...settings };
    s.torch = torchSetting();
    return s;
}

function publish() {
    const s = effective();
    window.beStoryMode = s.storyMode === true;
    window.bePasswordHints = s.passwordHints === true;
    window.beHintLayers = gameSettings ? gameSettings.hintLayers !== false : true;
    window.beRoomLighting = roomLightingMode();
    window.beShadowStyle = shadowStyleMode();
    window.bePlayerTorch = torchSetting();
}

if (typeof window !== 'undefined') publish();

export function getDisplaySettings() {
    return effective();
}

/** Back to the difficulty's own switches for this game (the Menu's Reset). */
export function resetGameSettings() {
    if (!gameSettings) return;
    try { localStorage.removeItem(gameStoreKey(window)); } catch (e) { /* nothing stored */ }
    gameSettings = readGameSettings(window);
}

/** True when this game has a difficulty, so the Menu shows its per-game hint switch. */
export function hasGameSettings() {
    return !!gameSettings;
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
    let browserWide = changes;
    if ('torch' in changes) {
        saveTorch(changes.torch);
        browserWide = { ...changes };
        delete browserWide.torch;
    }
    if (gameSettings) {
        // This game's switches stay with this game; the rest are the browser's as before
        browserWide = { ...browserWide };
        const mine = {};
        for (const k of GAME_KEYS) {
            if (k in browserWide) { mine[k] = browserWide[k] === true; delete browserWide[k]; }
        }
        if (Object.keys(mine).length) {
            gameSettings = { ...gameSettings, ...mine };
            try {
                const key = gameStoreKey(window);
                const difficulty = gameDifficulty(window);
                let saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
                if (saved.difficulty !== difficulty) saved = {};
                localStorage.setItem(key, JSON.stringify({ ...saved, ...mine, difficulty }));
            } catch (e) { /* the change still applies this session */ }
        }
    }
    if (Object.keys(browserWide).length) {
        settings = { ...settings, ...browserWide };
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch (e) {
            // Private windows and blocked storage: the change still applies this session
        }
    }
    publish();
    applyTheme();
    window.dispatchEvent(new CustomEvent('be:display-settings-changed', { detail: getDisplaySettings() }));
}

// The KO card (ui/game-over-screen.js) turns Story mode on through this, without importing this module.
if (typeof window !== 'undefined') window.beSetStoryMode = (on) => updateDisplaySettings({ storyMode: on === true });
// The torch switch (ui/torch-button.js) through this too: true on, false off, remembered for this game.
if (typeof window !== 'undefined') window.beSetPlayerTorch = (on) => updateDisplaySettings({ torch: on === true });
