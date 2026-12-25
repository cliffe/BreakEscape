// The player's "Room lighting" setting (menu, Display): normaliser, steady applied live to a running lighting system,
// off at the next load, ?lighting=on, the listener's removal and the menu row. Run: node test/js/lighting-player-setting.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lighting-setting-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
['systems/lighting.js', 'systems/npc-sprite-style.js', 'systems/room-hearing.js', 'systems/workstation-state.js', 'systems/npc-los.js',
    'utils/constants.js', 'utils/conditional-text.js', 'utils/parse-literal.js', 'utils/desktop-app.js',
    'ui/display-settings.js', 'ui/game-menu.js', 'ui/technique-hints-setting.js', 'ui/modal-stack.js'].forEach(copy);
put('music/music-controller.js', 'export default { getState() { return {}; } };\n');
put('ui/info-label.js', 'export function setHudLabel() {}\nexport function clearHudLabel() {}\n');
put('systems/player-combat.js', 'export function attacksDisabled() { return false; }\n');

const store = {};
let osReduced = false;
let storageFull = false;
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { if (storageFull) throw new Error('QuotaExceededError'); store[k] = String(v); },
    removeItem: (k) => { delete store[k]; } };
globalThis.Phaser = { AUTO: 0, WEBGL: 2, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 },
    Textures: { FilterMode: { LINEAR: 1, NEAREST: 0 } },
    Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class {} } };
const win = globalThis.window = new EventTarget();
let listeners = 0;
const add = win.addEventListener.bind(win), remove = win.removeEventListener.bind(win);
win.addEventListener = (t, f) => { if (t === 'be:display-settings-changed') listeners++; add(t, f); };
win.removeEventListener = (t, f) => { if (t === 'be:display-settings-changed') listeners--; remove(t, f); };
Object.assign(win, { location: { search: '' }, localStorage: globalThis.localStorage, gameState: { globalVariables: {} }, rooms: {},
    matchMedia: () => ({ matches: osReduced }) });
globalThis.document = { documentElement: { dataset: {} }, createElement: () => ({}), addEventListener() {}, removeEventListener() {} };

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const ds = await load('ui/display-settings.js');
const { initLighting, LightingSystem, resolveFlicker } = await load('systems/lighting.js');
const { GameMenu } = await load('ui/game-menu.js');

// Any property is a function returning the same stand-in, so textures and images need no detail.
const any = () => { const p = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : p), apply: () => p }); return p; };
const scene = { sys: { game: { renderer: { type: 2 } } }, textures: { exists: () => true, remove() {} },
    cameras: { main: { width: 640, height: 480 } }, add: any(), scale: any() };
const scenario = { lighting: { enabled: true } };
const set = (roomLighting) => ds.updateDisplaySettings({ roomLighting });
function reset() {
    window.lightingSystem?.destroy?.();
    window.lightingSystem = null;
    window.location.search = '';
    delete store.breakEscapeLighting;
    osReduced = false;
    set('full');
}

test('normaliser and default: Full, and anything unknown is Full', () => {
    assert.equal(ds.DEFAULTS.roomLighting, 'full');
    assert.equal(window.beRoomLighting, 'full');
    for (const m of ['full', 'steady', 'off']) assert.equal(ds.roomLightingMode(m), m);
    for (const bad of [undefined, null, '', 'dim', 3, {}]) assert.equal(ds.roomLightingMode(bad), 'full');
    reset();
    assert.equal(initLighting(scene, scenario).reducedMotion, false);
});

test('steady flips the running system at once and back', () => {
    reset();
    const sys = initLighting(scene, scenario);
    sys.activeDip = { level: 0.5, ms: 1000, start: 0 };
    set('steady');
    assert.equal(sys.reducedMotion, true);
    assert.equal(sys.activeDip, null, 'a brownout under way ends');
    assert.equal(sys.dip(), false);
    set('full');
    assert.equal(sys.reducedMotion, false);
    assert.equal(sys.dip(), true);
});

test('a tube caught mid-dip comes back lit under steady, and flickers again under Full', () => {
    reset();
    const sys = initLighting(scene, scenario);
    const panel = { faulty: true, strikeAt: null, level: 1, flickerPlan: resolveFlicker(true) };
    const state = { on: true, panels: [panel] };
    let t = 0;
    const untilDip = () => { for (const end = t + 30000; t < end && panel.level === 1; t += 10) sys.updatePanels(state, t); return panel.level < 1; };
    assert.ok(untilDip());
    set('steady');
    sys.updatePanels(state, t);
    assert.equal(panel.level, 1);
    assert.equal(untilDip(), false, 'no more dips');
    assert.equal(panel.level, 1);
    set('full');
    assert.ok(untilDip(), 'dips resume');
    // A switched-off tube stays off.
    state.on = false; panel.level = 0; set('steady'); sys.updatePanels(state, t);
    assert.equal(panel.level, 0);
});

test('OS reduced motion wins over Full', () => {
    reset();
    osReduced = true;
    const sys = initLighting(scene, scenario);
    assert.equal(sys.reducedMotion, true);
    set('steady'); set('full');
    assert.equal(sys.reducedMotion, true);
});

test('off: no system at load; a running one goes steady until then', () => {
    reset();
    const sys = initLighting(scene, scenario);
    set('off');
    assert.equal(sys.reducedMotion, true);
    sys.destroy();
    assert.equal(initLighting(scene, scenario), null);
    assert.equal(window.lightingSystem, null);
});

test('?lighting=off and the localStorage switch still work; ?lighting=on beats a stored off', () => {
    reset();
    window.location.search = '?lighting=off';
    assert.equal(initLighting(scene, scenario), null);
    reset();
    store.breakEscapeLighting = 'off';
    assert.equal(initLighting(scene, scenario), null);
    for (const on of ['?lighting=on', '?lighting=1']) {
        window.location.search = on;
        set('off');
        const sys = initLighting(scene, scenario);
        assert.ok(sys, on);
        assert.equal(sys.reducedMotion, false);
        set('steady');
        assert.equal(sys.reducedMotion, true, 'steady still applies');
    }
});

test('an old breakEscapeLighting=off shows as Off in the menu setting, and Full brings the lighting back', async () => {
    reset();
    store.be_display_settings = JSON.stringify({ hudStep: 1, roomLighting: 'full' });
    store.breakEscapeLighting = 'off';
    const fresh = await import(pathToFileURL(join(dir, 'ui/display-settings.js')).href + '?old-key');
    assert.equal(fresh.getDisplaySettings().roomLighting, 'off');
    assert.equal(fresh.getDisplaySettings().hudStep, 1, 'other settings kept');
    assert.equal(store.breakEscapeLighting, undefined);
    assert.equal(initLighting(scene, scenario), null, 'still off, as the player had it');
    fresh.updateDisplaySettings({ roomLighting: 'full' });
    assert.ok(initLighting(scene, scenario), 'Full works again');

    store.breakEscapeLighting = 'off';
    storageFull = true;
    try { await import(pathToFileURL(join(dir, 'ui/display-settings.js')).href + '?no-room'); } finally { storageFull = false; }
    assert.equal(store.breakEscapeLighting, 'off', 'not dropped when the setting could not be saved');
    delete store.be_display_settings;
    reset();
});

test('destroy removes the settings listener', () => {
    reset();
    const before = listeners;
    const sys = initLighting(scene, scenario);
    assert.equal(listeners, before + 1);
    initLighting(scene, scenario);
    assert.equal(listeners, before + 1, 'a second init replaces the first listener');
    window.lightingSystem.destroy();
    assert.equal(listeners, before);
    set('steady');
    assert.equal(sys.reducedMotion, false);
});

test('the Display page renders the row above Atmosphere effects, saves it, and Reset returns it to Full', () => {
    reset();
    set('steady');
    const handlers = {};
    const select = { dataset: { setting: 'roomLighting' }, value: 'steady', addEventListener: (t, f) => { handlers.change = f; } };
    const resetButton = { addEventListener: (t, f) => { handlers.reset = f; } };
    const page = { innerHTML: '', querySelector: (s) => (s === '.game-menu-reset' ? resetButton : null),
        querySelectorAll: (s) => (s === 'select[data-setting]' ? [select] : []) };
    const menu = Object.create(GameMenu.prototype);
    menu.overlay = { querySelector: () => page };
    menu._renderDisplay();
    const html = page.innerHTML;
    assert.match(html, /<span>Room lighting<\/span>\s*<select data-setting="roomLighting">/);
    assert.match(html, /<option value="steady" selected[^>]*>Steady \(no flicker\)</);
    assert.ok(html.indexOf('Room lighting</span>') < html.indexOf('Atmosphere effects'));
    assert.match(html, /Room lighting Off shows every room fully lit; turning it off or back on applies when the game next loads\./);
    select.value = 'off';
    handlers.change();
    assert.equal(ds.getDisplaySettings().roomLighting, 'off');
    assert.equal(JSON.parse(store.be_display_settings).roomLighting, 'off');
    handlers.reset();
    assert.equal(ds.getDisplaySettings().roomLighting, 'full');
    assert.equal(window.beRoomLighting, 'full');
});
