// Settings, Display page: the atmosphere rows and notes, run against a small fake DOM and the real registry.
// One row per effect the scenario configures (no row for a stub effect, none before a scenario loads), a checkbox
// change writes atmosphereOff, rows dim when the level makes them do nothing, and the "Lowered automatically" note
// carries a "Turn back up" button and redraws live without rebuilding the rows.
// Run with: node test/js/atmosphere-menu.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'atmosphere-menu-'));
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
    'export function textAdvanceMode() { return "auto"; }\n' +
    'export function roomLightingMode() { return "full"; }\n' +
    'export function shadowStyleMode() { return "gradient"; }\n' +
    'export function getDisplaySettings() { return globalThis.__ds; }\n' +
    'export function updateDisplaySettings(c) { globalThis.__ds = { ...globalThis.__ds, ...c }; globalThis.__dsCalls.push(c); }\n' +
    'export function missionTheme() { return null; }\n');
copy('ui/game-menu.js');
copy('ui/technique-hints-setting.js');
copy('ui/modal-stack.js');

class El {
    constructor(tag) { this.tag = tag; this.className = ''; this.dataset = {}; this.children = []; this.listeners = {}; this._text = ''; this.checked = false; }
    get textContent() { return this._text; }
    set textContent(v) { this._text = v; if (v === '') this.children = []; }
    appendChild(c) { this.children.push(c); return c; }
    append(...cs) { cs.forEach(c => this.appendChild(c)); }
    addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
    fire(t) { (this.listeners[t] || []).forEach(f => f()); }
}
const textOf = (el) => el._text + el.children.map(textOf).join('');
globalThis.document = { createElement: (t) => new El(t), addEventListener() {}, removeEventListener() {} };
globalThis.window = new EventTarget();
globalThis.__ds = { atmosphereOff: [] };
globalThis.__dsCalls = [];

const { GameMenu } = await import(pathToFileURL(join(dir, 'ui/game-menu.js')).href);
const { createRegistry } = await import(pathToFileURL(join(js, 'systems/atmosphere/registry.js')).href);

const scenario = { atmosphere: { dust: true, vignette: true, lightning: true } };
function setup({ sc = scenario } = {}) {
    const reg = createRegistry({ deps: { getScenario: () => sc, dispatcher: () => null, reducedMotion: () => false } });
    reg.registerEffect('dust', { build: () => ({}) });                // costly
    reg.registerEffect('vignette', { build: () => ({}) });            // cheap by the key table
    reg.registerEffect('lightning', {});                              // a stub: no build, no row
    window.atmosphere = reg;
    window.gameScenario = sc;
    globalThis.__ds = { atmosphereOff: [] };
    globalThis.__dsCalls = [];
    const host = new El('div');
    const page = { querySelector: (sel) => (sel === '.game-menu-atmosphere-rows' ? host : null) };
    const menu = Object.create(GameMenu.prototype);
    menu._renderAtmosphereRows(page, globalThis.__ds);
    return { reg, host, menu, page };
}
const rowsOf = (host) => host.children.filter(c => c.tag === 'label');

test('one row per configured effect with a build function; a stub effect gets none; nothing before a scenario loads', () => {
    const { host, menu, page, reg } = setup();
    assert.deepEqual(rowsOf(host).map(r => r.children[1].dataset.effect), ['dust', 'vignette']);
    window.gameScenario = undefined;
    menu._renderAtmosphereRows(page, globalThis.__ds);
    assert.deepEqual(rowsOf(host), [], 'no scenario yet: no rows (and no test marker)');
    assert.equal(reg.listEffects(null).length, 0);
});

test('a checkbox change writes the effect id into atmosphereOff, and ticking it again removes it', () => {
    const { host } = setup();
    const box = rowsOf(host)[0].children[1];
    box.checked = false; box.fire('change');
    assert.deepEqual(globalThis.__dsCalls.at(-1), { atmosphereOff: ['dust'] });
    box.checked = true; box.fire('change');
    assert.deepEqual(globalThis.__dsCalls.at(-1), { atmosphereOff: [] });
});

test('rows dim when the level makes them do nothing, with the reason in a note', () => {
    const { host, reg, menu } = setup();
    assert.ok(rowsOf(host).every(r => !r.className.includes('is-dimmed')));
    reg.setLevel('reduced');
    menu._syncAtmosphereRows();
    assert.deepEqual(rowsOf(host).map(r => r.className.includes('is-dimmed')), [true, false], 'costly dimmed, cheap live');
    assert.match(textOf(host.children[0]), /Reduced: only the light effects run/);
    reg.setLevel('off');
    menu._syncAtmosphereRows();
    assert.ok(rowsOf(host).every(r => r.className.includes('is-dimmed')));
    assert.match(textOf(host.children[0]), /^Off: effects are switched off above/);
});

test('the lowered-automatically note names the level, has a Turn back up button, and redraws without rebuilding rows', () => {
    const { host, reg, menu } = setup();
    const before = rowsOf(host);
    const sc = reg.stats();
    assert.equal(sc.autoLevel, 'full');
    assert.doesNotMatch(textOf(host), /automatically/);
    Object.defineProperty(reg, 'autoLevel', { get: () => 'off', configurable: true });   // as if the governor had dropped it
    let lifted = 0;
    reg.clearAutoCap = () => { lifted++; };
    menu._syncAtmosphereRows();
    assert.match(textOf(host), /Lowered to Off automatically to keep the game smooth/);
    const button = host.children[0].children[0].children.find(c => c.tag === 'button');
    assert.equal(button.textContent, 'Turn back up');
    button.fire('click');
    assert.equal(lifted, 1);
    assert.deepEqual(rowsOf(host), before, 'the same label elements: focus is not lost');
    Object.defineProperty(reg, 'autoLevel', { get: () => 'reduced', configurable: true });
    menu._syncAtmosphereRows();
    assert.match(textOf(host), /Lowered to Reduced automatically/);
});

test('Reset lifts the governor cap as well as restoring the defaults', () => {
    const src = readFileSync(join(js, 'ui/game-menu.js'), 'utf8');
    const reset = src.slice(src.indexOf("'.game-menu-reset'"), src.indexOf('_renderAtmosphereRows(page, s) {'));
    assert.match(reset, /updateDisplaySettings\(\{ \.\.\.DEFAULTS, atmosphereOff: \[\] \}\)/);
    assert.match(reset, /window\.atmosphere\?\.clearAutoCap\?\.\(\)/);
});

test('the Shadows select is disabled while no drop shadows are drawn', () => {
    const { reg, menu, page } = setup({ sc: { atmosphere: { dropShadows: true, dust: true } } });
    reg.registerEffect('dropShadows', { build: () => ({}) });
    const select = {};
    const withSelect = { querySelector: (sel) => (sel.includes('shadowStyle') ? select : page.querySelector(sel)) };
    const sync = (level, off = []) => { reg.setLevel(level); globalThis.__ds = { atmosphereOff: off }; menu._renderAtmosphereRows(withSelect, globalThis.__ds); return select.disabled; };
    assert.equal(sync('full'), false);
    assert.equal(sync('reduced'), false, 'drop shadows are cheap: they run at Reduced');
    assert.equal(sync('off'), true);
    assert.equal(sync('full', ['dropShadows']), true);
    window.gameScenario = scenario;   // a mission with no dropShadows
    assert.equal(sync('full'), true);
});

test('conversation background effects get a switch in the same style, once each', () => {
    const { host, menu, page } = setup();
    window.chatBackgroundFx = { switches: () => [{ id: 'dust', label: 'Dust motes', cheap: false }, { id: 'flicker', label: 'Lamp flicker', cheap: false }] };
    menu._renderAtmosphereRows(page, { atmosphereOff: ['flicker'] });
    assert.deepEqual(rowsOf(host).map(r => r.children[1].dataset.effect), ['dust', 'vignette', 'flicker']);
    const row = rowsOf(host).at(-1);
    assert.equal(row.className, rowsOf(host)[0].className);
    assert.equal(textOf(row), 'Lamp flicker');
    assert.equal(row.children[1].checked, false);
    globalThis.__ds = { atmosphereOff: ['flicker'] };
    row.children[1].checked = true; row.children[1].fire('change');
    assert.deepEqual(globalThis.__dsCalls.at(-1), { atmosphereOff: [] });
    delete window.chatBackgroundFx;
});
