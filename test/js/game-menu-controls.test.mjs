// The pause menu's Controls tab: a touch screen lists the touch controls first, then keyboard
// and mouse; without touch the keyboard and mouse list stands alone, as before.
// Run with: node test/js/game-menu-controls.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'game-menu-controls-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));

copy('utils/desktop-app.js');
put('music/music-controller.js', 'export default { getState() { return {}; } };\n');
put('ui/info-label.js', 'export function setHudLabel() {}\nexport function clearHudLabel() {}\n');
put('systems/player-combat.js', 'export function attacksDisabled() { return !!globalThis.__noAttacks; }\n');
put('ui/display-settings.js',
    'export const UI_THEMES = [], SIZE_STEPS = [], HEALTH_STYLES = [], ATMOSPHERE_LEVELS = [], TEXT_ADVANCE_MODES = [], ROOM_LIGHTING_MODES = [], SHADOW_STYLES = [], DEFAULTS = {};\n' +
    'export function hasGameSettings() { return false; }\nexport function resetGameSettings() {}\n' +
    'export function textAdvanceMode() { return "auto"; }\n' +
    'export function roomLightingMode() { return "full"; }\n' +
    'export function shadowStyleMode() { return "gradient"; }\n' +
    'export function getDisplaySettings() { return {}; }\nexport function updateDisplaySettings() {}\nexport function missionTheme() { return null; }\n');
copy('ui/game-menu.js');
copy('ui/technique-hints-setting.js');

globalThis.window = {};
const { GameMenu } = await import(pathToFileURL(join(dir, 'ui/game-menu.js')));

// queries: the media queries that match on this device
function render({ queries = [], noAttacks = false, objectives = [{}] } = {}) {
    globalThis.__noAttacks = noAttacks;
    globalThis.window = {
        matchMedia: (q) => ({ matches: queries.includes(q) }),
        gameScenario: { objectives },
    };
    const page = { innerHTML: '' };
    GameMenu.prototype._renderControls.call({ overlay: { querySelector: () => page } });
    return page.innerHTML;
}
const phone = ['(pointer: coarse)', '(any-pointer: coarse)'];
const keys = (html) => [...html.matchAll(/<kbd>(.*?)<\/kbd>/g)].map(m => m[1]);

test('a touch device shows Touch first, then Keyboard and mouse', () => {
    const html = render({ queries: phone });
    const touchAt = html.indexOf('<h4>Touch</h4>');
    const keyboardAt = html.indexOf('<h4>Keyboard and mouse</h4>');
    assert.ok(touchAt >= 0 && keyboardAt > touchAt);
    assert.ok(html.indexOf('Tap the floor') < keyboardAt);
    assert.ok(html.indexOf('W A S D') > keyboardAt);
    for (const k of ['Tap Punch', 'Hold Block']) assert.ok(keys(html).includes(k), k);
});

test('a laptop with a touch screen shows both', () => {
    const html = render({ queries: ['(any-pointer: coarse)'] });
    assert.ok(html.includes('<h4>Touch</h4>') && html.includes('W A S D'));
});

test('without touch the list is the keyboard and mouse one, with no headings', () => {
    const html = render();
    assert.ok(!html.includes('<h4>') && !html.includes('Tap'));
    assert.deepEqual(keys(html), ['W A S D / arrows', 'Shift', 'Space', 'E or click', 'F or right-click', 'Hold Q', 'Esc']);
});

test('attacks disabled: no combat rows in either list', () => {
    const html = render({ queries: phone, noAttacks: true });
    assert.ok(!/Punch|Block/.test(html));
    assert.ok(html.includes('Tap the floor'));
});

test('no objectives: no objectives row', () => {
    assert.ok(!render({ queries: phone, objectives: [] }).includes('objectives'));
});

test('touch labels are short', () => {
    const html = render({ queries: phone });
    const touch = html.slice(html.indexOf('<h4>Touch</h4>'), html.indexOf('<h4>Keyboard'));
    for (const m of touch.matchAll(/<(kbd|dd)>(.*?)<\/\1>/g)) assert.ok(m[2].split(' ').length <= 6, m[2]);
});
