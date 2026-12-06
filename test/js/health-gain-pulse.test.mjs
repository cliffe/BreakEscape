// m02 playtest 2 F18: using a consumable plays a short grow-then-shrink pulse on the health
// HUD so the player sees that food and drink add health, at full health too.
// Run with: bin/test-js test/js/health-gain-pulse.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'health-gain-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['ui/health-ui.js', 'config/combat-config.js', 'events/combat-events.js', 'systems/consumables.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.warn = () => {};
const { HealthUI } = await import(pathToFileURL(join(dir, 'ui/health-ui.js')));
const { useConsumable } = await import(pathToFileURL(join(dir, 'systems/consumables.js')));

const cls = 'health-gain';
const fresh = (scenario = {}, reduced = false) => {
    window.gameScenario = scenario;
    window.matchMedia = (q) => ({ matches: reduced && q.includes('reduce') });
    mock.timers.enable({ apis: ['setTimeout'] });
    return new HealthUI();
};
const done = () => mock.timers.reset();

test('the pulse plays at full health and the class is removed after the timeout', () => {
    const ui = fresh();
    ui.pulseGain();
    assert.ok(ui.container.classList.contains(cls));
    mock.timers.tick(HealthUI.GAIN_PULSE_MS - 1);
    assert.ok(ui.container.classList.contains(cls), 'still playing');
    mock.timers.tick(1);
    assert.ok(!ui.container.classList.contains(cls));
    done();
});

test('the pulse plays when hurt too, and does not disturb the low-health class', () => {
    const ui = fresh();
    ui.updateHP(20, 100);
    ui.pulseGain();
    assert.ok(ui.container.classList.contains(cls));
    assert.ok(ui.container.classList.contains('health-low'));
    mock.timers.tick(HealthUI.GAIN_PULSE_MS);
    assert.ok(!ui.container.classList.contains(cls));
    assert.ok(ui.container.classList.contains('health-low'));
    done();
});

test('a second pulse while one plays restarts it with a fresh timeout', () => {
    const ui = fresh();
    ui.pulseGain();
    mock.timers.tick(300);
    ui.pulseGain();
    mock.timers.tick(300); // 600 ms since the first, 300 since the second
    assert.ok(ui.container.classList.contains(cls), 'the first timeout must not cut the second pulse short');
    mock.timers.tick(100);
    assert.ok(!ui.container.classList.contains(cls));
    done();
});

test('reduced motion: no pulse, no class', () => {
    const ui = fresh({}, true);
    ui.pulseGain();
    assert.ok(!ui.container.classList.contains(cls));
    done();
});

test('no-combat HUD at full health stays hidden: no pulse, no class, no timer', () => {
    const ui = fresh({ disableAttacks: true });
    assert.equal(ui.container.style.display, 'none');
    ui.pulseGain();
    assert.equal(ui.container.style.display, 'none');
    assert.ok(!ui.container.classList.contains(cls));
    mock.timers.tick(HealthUI.GAIN_PULSE_MS);
    assert.equal(ui.container.style.display, 'none');
    done();
});

test('no-combat but hurt: the HUD is visible and does pulse', () => {
    const ui = fresh({ disableAttacks: true });
    ui.updateHP(40, 100);
    assert.notEqual(ui.container.style.display, 'none');
    ui.pulseGain();
    assert.ok(ui.container.classList.contains(cls));
    mock.timers.tick(HealthUI.GAIN_PULSE_MS);
    assert.ok(!ui.container.classList.contains(cls));
    assert.notEqual(ui.container.style.display, 'none');
    done();
});

test('destroy() clears a pending pulse timer', () => {
    const ui = fresh();
    ui.pulseGain();
    ui.destroy();
    assert.doesNotThrow(() => mock.timers.tick(HealthUI.GAIN_PULSE_MS));
    assert.ok(ui.container.classList.contains(cls), 'the cleared timer never ran, so the class stays');
    assert.equal(ui.gainTimer, null, 'the handle is dropped');
    done();
});

test('useConsumable pulses at full health and when hurt', () => {
    const calls = [];
    const healthUI = { pulseGain: () => calls.push('pulse') };
    const mk = (hp) => ({ getHP: () => hp, getMaxHP: () => 100, isKO: () => false, heal: () => true });
    const item = () => ({ scenarioData: { type: 'coffee', name: 'Coffee', takeable: true } });
    const deps = (hp) => ({ playerHealth: mk(hp), healthUI, notify() {}, playSound() {}, useUp() {}, noCombat: false });
    useConsumable(item(), deps(100));
    useConsumable(item(), deps(40));
    assert.deepEqual(calls, ['pulse', 'pulse']);
});
