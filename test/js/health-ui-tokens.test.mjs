// The assistant's token bar under the health display (health-ui.js setTokens): only where it is set,
// there without hearts in a mission with no fighting, and a blink on refusal unless motion is reduced.
// Run with: node test/js/health-ui-tokens.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'health-tokens-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['ui/health-ui.js', 'config/combat-config.js', 'events/combat-events.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body><div id="player-hud-buttons"></div></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.warn = () => {};
const { HealthUI } = await import(pathToFileURL(join(dir, 'ui/health-ui.js')));

const fresh = (scenario = {}, reduced = false) => {
    document.getElementById('player-hud-buttons').innerHTML = '';
    window.gameScenario = scenario;
    window.matchMedia = (q) => ({ matches: reduced && q.includes('reduce') });
    return new HealthUI();
};
const meter = (left, start = 3200) => ({ name: 'Mythos', left, start, perJob: 1400 });

test('no assistant: no bar, and the hearts hide as before where there is no fighting', () => {
    const ui = fresh({ disableAttacks: true });
    assert.equal(ui.container.querySelector('.mythos-bar'), null);
    assert.equal(ui.container.style.display, 'none');
    assert.equal(ui.container.className, '');
});

test('the bar sits under the health display, as a labelled meter with a hover line', () => {
    const ui = fresh();
    ui.setTokens(meter(3200));
    const bar = ui.container.lastElementChild;
    assert.equal(bar.className, 'mythos-bar');
    assert.equal(bar.getAttribute('role'), 'meter');
    assert.equal(bar.getAttribute('aria-label'), 'Mythos tokens: 3200 left');
    assert.equal(bar.title, '3,200 Mythos tokens, about 2 machines');
    assert.equal(bar.querySelector('.mythos-bar-label').textContent, 'Mythos');
});

test('length follows the starting count and grows only with more; a segment is 1400', () => {
    const ui = fresh();
    const widths = () => [ui.tokenTrack.style.width, ui.tokenFill.style.width];
    ui.setTokens(meter(3200));
    assert.deepEqual(widths(), ['69px', '69px']);
    assert.ok(Math.abs(parseFloat(ui.tokenTrack.style.getPropertyValue('--mythos-segment')) - 30) < 0.5);
    ui.setTokens(meter(1800));
    assert.deepEqual(widths(), ['69px', '39px']);
    ui.setTokens(meter(6000, 1800));
    assert.deepEqual(widths(), ['129px', '129px']);
    ui.setTokens(meter(20000));
    assert.equal(ui.tokenTrack.style.width, '154px');
});

test('with no fighting the bar shows without hearts; a hit brings them back', () => {
    const ui = fresh({ disableAttacks: true });
    ui.setTokens(meter(3200));
    assert.equal(ui.container.style.display, 'flex');
    assert.ok(ui.container.classList.contains('health-off'));
    ui.updateHP(50, 100);
    assert.ok(!ui.container.classList.contains('health-off'));
});

test('a refusal blinks the bar, except under reduced motion', () => {
    const ui = fresh();
    ui.setTokens(meter(100));
    ui.blinkTokens();
    assert.ok(ui.tokenBar.classList.contains('mythos-bar-refused'));
    ui.destroy();
    const still = fresh({}, true);
    still.setTokens(meter(100));
    still.blinkTokens();
    assert.ok(!still.tokenBar.classList.contains('mythos-bar-refused'));
});
