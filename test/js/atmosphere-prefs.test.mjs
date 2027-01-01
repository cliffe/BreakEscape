// Atmosphere player settings: flat keys with defaults, a localStorage round trip, the change event, the menu rows,
// the pixel-art CSS rule (2px borders, no radius), and the key list in keys.js matching the schema.
// Run with: node test/js/atmosphere-prefs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const read = (p) => readFileSync(p, 'utf8');
const store = {};
const events = [];
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
globalThis.window = { location: { search: '' }, dispatchEvent: (e) => events.push(e) };
globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o?.detail; } };
globalThis.document = { documentElement: { dataset: {} } };
const ds = await import('data:text/javascript;base64,' + Buffer.from(read(join(js, 'ui/display-settings.js'))).toString('base64'));

test('defaults: level full, nothing switched off, existing defaults unchanged', () => {
    assert.equal(ds.DEFAULTS.atmosphereLevel, 'full');
    assert.deepEqual(ds.DEFAULTS.atmosphereOff, []);
    assert.deepEqual({ ...ds.DEFAULTS, atmosphereLevel: 0, atmosphereOff: 0 },
        { theme: null, hudStep: 0, zoomStep: 0, healthStyle: 'hearts', storyMode: false, atmosphereLevel: 0, atmosphereOff: 0, textAdvance: 'auto', roomLighting: 'full', passwordHints: false, shadowStyle: 'gradient', torch: null });
    assert.deepEqual(ds.ATMOSPHERE_LEVELS.map(l => l.value), ['full', 'reduced', 'off']);
});

test('level and the off list round trip through localStorage and raise the change event', () => {
    ds.updateDisplaySettings({ atmosphereLevel: 'reduced', atmosphereOff: ['dust', 'rain'] });
    const saved = JSON.parse(store.be_display_settings);
    assert.equal(saved.atmosphereLevel, 'reduced');
    assert.deepEqual(saved.atmosphereOff, ['dust', 'rain']);
    assert.equal(ds.getDisplaySettings().atmosphereLevel, 'reduced');
    assert.ok(events.some(e => e.type === 'be:display-settings-changed'));
    ds.updateDisplaySettings({ storyMode: true });
    assert.equal(ds.getDisplaySettings().atmosphereLevel, 'reduced', 'other settings leave it alone');
});

test('the menu: a Reduced/Off select with a string handler, one row per listed effect, text via textContent, reset from DEFAULTS', () => {
    const menu = read(join(js, 'ui/game-menu.js'));
    assert.match(menu, /data-setting="atmosphereLevel"/);
    assert.match(menu, /key === 'healthStyle' \|\| key === 'atmosphereLevel' \|\| key === 'textAdvance'\) \? sel\.value/);
    assert.match(menu, /listEffects\?\.\(window\.gameScenario \?\? null\)/);   // null before a scenario loads: no rows (atmosphere-menu.test.mjs runs the rows)
    const start = menu.indexOf('_renderAtmosphereRows(page, s) {');
    const rows = menu.slice(start, menu.indexOf('_renderControls() {'));
    assert.match(rows, /span\.textContent = row\.label/);
    assert.match(rows, /note\.textContent = /);
    assert.doesNotMatch(rows, /innerHTML/);
    assert.match(menu, /updateDisplaySettings\(\{ \.\.\.DEFAULTS, atmosphereOff: \[\] \}\)/);
});

test('pixel-art CSS: the settings controls have 2px borders and no radius', () => {
    const css = read(join(root, 'public/break_escape/css/game-menu.css'));
    assert.doesNotMatch(css, /border-radius:\s*[1-9]/);
    const select = css.slice(css.indexOf('.game-menu-field select {'));
    assert.match(select.slice(0, select.indexOf('}')), /border:\s*2px solid[^;]*;\s*[^}]*border-radius:\s*0/);
    const box = css.slice(css.indexOf('.game-menu-field input[type="checkbox"] {'));
    const body = box.slice(0, box.indexOf('}'));
    assert.match(body, /border:\s*2px solid/);
    assert.match(body, /border-radius:\s*0/);
    assert.match(body, /appearance:\s*none/);
});

test('keys.js lists exactly the effect keys the schema knows', () => {
    const keys = [...read(join(js, 'systems/atmosphere/keys.js')).matchAll(/\{ id: '(\w+)'/g)].map(m => m[1]).sort();
    const schema = JSON.parse(read(join(root, 'scripts/scenario-schema.json')));
    assert.deepEqual(keys, Object.keys(schema.definitions.atmosphere.properties).sort());
});

test('shadow style: gradient by default, checkered on request, published as window.beShadowStyle at once', () => {
    assert.deepEqual(ds.SHADOW_STYLES.map(m => m.value), ['gradient', 'checkered']);
    assert.equal(ds.shadowStyleMode(undefined), 'gradient');
    assert.equal(ds.shadowStyleMode('dither'), 'gradient');
    ds.updateDisplaySettings({ shadowStyle: 'checkered' });
    assert.equal(globalThis.window.beShadowStyle, 'checkered');
    assert.equal(JSON.parse(store.be_display_settings).shadowStyle, 'checkered');
    ds.updateDisplaySettings({ shadowStyle: 'gradient' });
    assert.equal(globalThis.window.beShadowStyle, 'gradient');
});

test('torch: not chosen (null) by default, kept per game in be_torch (old games tidied), published as window.bePlayerTorch', async () => {
    assert.equal(ds.torchSetting(undefined), null);
    assert.equal(ds.torchSetting('on'), null);
    assert.equal(globalThis.window.bePlayerTorch, null);
    let loads = 0;   // a data: URL is cached by its text, so each load needs its own
    const load = (gameId) => {
        globalThis.window.breakEscapeConfig = { gameId };
        return import('data:text/javascript;base64,' + Buffer.from(read(join(js, 'ui/display-settings.js')) + `\n// ${gameId} ${loads++}`).toString('base64'));
    };
    const a = await load('A');
    a.updateDisplaySettings({ torch: false });
    assert.equal(globalThis.window.bePlayerTorch, false);
    assert.equal(events.at(-1).type, 'be:display-settings-changed');
    assert.equal(JSON.parse(store.be_display_settings || '{}').torch, undefined, 'never browser-wide');
    await load('B');
    assert.equal(globalThis.window.bePlayerTorch, null, 'another game has no choice yet');
    const again = await load('A');
    assert.equal(globalThis.window.bePlayerTorch, false, 'kept across a reload');
    again.updateDisplaySettings({ ...again.DEFAULTS });
    assert.equal(globalThis.window.bePlayerTorch, null, 'the menu Reset forgets it');
    for (let i = 0; i < 25; i++) (await load(`g${i}`)).updateDisplaySettings({ torch: true });
    assert.equal(JSON.parse(store.be_torch).length, 20);
    assert.equal(JSON.parse(store.be_torch).at(-1)[0], 'g24');
    delete globalThis.window.breakEscapeConfig;
});
