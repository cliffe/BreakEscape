// Esc must never open the pause menu over an overlay dialog. GameMenu._somethingElseOpen asks
// modal-stack.js (the single list of open gameDisplay / gameConfirm / rite / interaction-menu
// overlays) instead of guessing from what sits at the screen centre, which a dialog that does not
// cover the centre (the codex lectern's page) slipped past.
// Run with: bin/test-js test/js/game-menu-escape-modals.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'game-menu-escape-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));

copy('utils/desktop-app.js');
put('music/music-controller.js', 'export default { getState() { return {}; } };\n');
put('ui/info-label.js', 'export function setHudLabel() {}\nexport function clearHudLabel() {}\n');
put('systems/player-combat.js', 'export function attacksDisabled() { return false; }\n');
put('ui/display-settings.js',
    'export const UI_THEMES = [], SIZE_STEPS = [], HEALTH_STYLES = [], ATMOSPHERE_LEVELS = [], TEXT_ADVANCE_MODES = [], ROOM_LIGHTING_MODES = [], SHADOW_STYLES = [], DEFAULTS = {};\n' +
    'export function hasGameSettings() { return false; }\nexport function resetGameSettings() {}\n' +
    'export function textAdvanceMode() { return \'auto\'; }\n' +
    'export function roomLightingMode() { return "full"; }\n' +
    'export function shadowStyleMode() { return "gradient"; }\n' +
    'export function getDisplaySettings() { return {}; }\nexport function updateDisplaySettings() {}\nexport function missionTheme() { return null; }\n');
copy('ui/game-menu.js');
copy('ui/technique-hints-setting.js');
copy('ui/modal-stack.js');

// modal-stack adds its keydown listener to document and exposes openModalCount on window
const docListeners = [];
globalThis.document = {
    addEventListener: (t, fn) => { if (t === 'keydown') docListeners.push(fn); },
    removeEventListener: (t, fn) => { const i = docListeners.indexOf(fn); if (i !== -1) docListeners.splice(i, 1); },
};
globalThis.window = {};
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { registerModal, openModalCount } = await imp('ui/modal-stack.js');
const { GameMenu } = await imp('ui/game-menu.js');

// A screen where nothing covers the centre and no minigame, prefs panel or input is active:
// the only thing that can say "something is open" is the modal list.
function quietScreen() {
    globalThis.window = {
        MinigameFramework: { currentMinigame: null },
        openModalCount,
        game: { canvas: { getBoundingClientRect: () => ({ width: 100 }) } },
        innerWidth: 1280, innerHeight: 720,
    };
    globalThis.innerWidth = 1280;
    globalThis.innerHeight = 720;
    const canvas = globalThis.window.game.canvas;
    globalThis.document = {
        ...globalThis.document,
        getElementById: () => null,
        activeElement: { tagName: 'BODY' },
        elementsFromPoint: () => [canvas],
    };
}
const ask = () => GameMenu.prototype._somethingElseOpen.call({});

test('nothing open: Esc may open the pause menu', () => {
    quietScreen();
    assert.equal(ask(), false);
});

test('a registered overlay (the codex lectern gameDisplay) blocks the pause menu even when it does not cover the centre', () => {
    quietScreen();
    const un = registerModal(() => {});
    assert.equal(openModalCount(), 1);
    assert.equal(ask(), true);
    un();
    assert.equal(ask(), false);
});

test('two stacked overlays: still blocked until the last one closes', () => {
    quietScreen();
    const a = registerModal(() => {});
    const b = registerModal(() => {});
    assert.equal(ask(), true);
    b();
    assert.equal(ask(), true);
    a();
    assert.equal(ask(), false);
});

test('a host page without openModalCount keeps the old checks (no throw, not blocked)', () => {
    quietScreen();
    delete globalThis.window.openModalCount;
    assert.equal(ask(), false);
});

test('the other checks still apply: an open minigame blocks', () => {
    quietScreen();
    globalThis.window.MinigameFramework = { currentMinigame: {} };
    assert.equal(ask(), true);
});
