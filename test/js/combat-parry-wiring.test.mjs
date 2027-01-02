// Slice 4: the telegraph holds to the landing and steps to white at the window; press sources reach startBlock; the
// Punch and Block rings do not overlap on phones; the strain pips use textContent-free pixel CSS.
// Run with: bin/test-js test/js/combat-parry-wiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const colours = [];
const stubs = {
  'utils/pixel-text.js': `export const pixelText = () => ({ destroy() {}, id: 1 });
    export const placePixelText = () => {};
    export const setPixelColour = (o, c) => globalThis.__colours.push(c);`,
  'utils/constants.js': 'export const overheadLift = () => 0; export const fightMarkDepth = () => 900;'
};
globalThis.__colours = colours;
const { AttackTelegraphSystem, CUE_COLOUR, PULSE_COLOURS } = await import(engineModuleUrl('systems/attack-telegraph.js', { stubs }));

function scene() {
  const timers = [];
  return { add: { circle: () => ({ setStrokeStyle() {}, setDepth() {}, setPosition() {}, destroy() {} }) }, tweens: { add() {} },
    time: { delayedCall: (ms, fn) => { const t = { ms, fn, remove() { t.dead = true; } }; timers.push(t); return t; } }, timers };
}

test('a number duration keeps today meaning: it hides after that many ms and steps only through the pulse colours', () => {
  const sc = scene(); const sys = new AttackTelegraphSystem(sc);
  sys.show('n', { x: 1, y: 1, active: true }, 500);
  assert.equal(sc.timers[0].ms, 500);
  colours.length = 0; sys.update();
  assert.ok(PULSE_COLOURS.includes(colours.at(-1)));
});

test('holdUntilLanding keeps the mark until hide, and turns it white when the time left is within the parry window', () => {
  const sc = scene(); const sys = new AttackTelegraphSystem(sc);
  let left = 900;
  window.npcCombat = { timeToLanding: () => left };
  window.playerCombat = { cueWindowMs: () => 350 };
  sys.show('n', { x: 1, y: 1, active: true }, { holdUntilLanding: true });
  assert.ok(sc.timers[0].ms >= 2000, 'only a long safety timer, not the wind-up length');
  colours.length = 0; sys.update();
  assert.ok(PULSE_COLOURS.includes(colours.at(-1)));
  assert.equal(sys.isCue('n'), false);
  left = 351; sys.update(); assert.equal(sys.isCue('n'), false);
  left = 350; sys.update(); assert.equal(colours.at(-1), CUE_COLOUR);
  assert.equal(sys.isCue('n'), true, 'the cue opens exactly when the window does');
  left = 9999; sys.update(); assert.equal(colours.at(-1), CUE_COLOUR, 'stays white: a hit-stop does not flick it back');
  window.playerCombat = { cueWindowMs: () => 450 }; // touch: the window (and the cue) is longer
  sys.hide('n'); sys.show('n', { x: 1, y: 1, active: true }, { holdUntilLanding: true });
  left = 450; sys.update(); assert.equal(sys.isCue('n'), true);
  sys.hide('n'); assert.equal(sys.isActive('n'), false);
});

test('the key, touch and mouse sources reach startBlock, and Q auto-repeat is ignored', () => {
  assert.match(read('js/core/player.js'), /!event\.repeat && window\.playerCombat\) window\.playerCombat\.startBlock\('key'\)/);
  const hud = read('js/ui/hud.js');
  assert.match(hud, /e\.type === 'touchstart' \? 'touch' : 'mouse'/);
  assert.match(hud, /startBlock\(source\)/);
});

test('at 360 px the bezel rings of Punch and Block (11 px out each side) do not overlap', () => {
  const css = read('css/hud.css');
  const m = css.match(/@media \(max-width: 480px\) \{\s*#combat-buttons \{\s*gap: (\d+)px/);
  assert.ok(m, 'the phone gap rule exists');
  const ring = Number(css.match(/0 0 0 11px var\(--bezel-dark\)/) ? 11 : 99);
  assert.ok(Number(m[1]) > ring * 2, `gap ${m[1]} px must exceed two ring widths (${ring * 2} px)`);
});

test('the strain strip is built from spans (no innerHTML), hidden at 0, pixel-bordered with no radius', () => {
  const hud = read('js/ui/hud.js');
  const part = hud.slice(hud.indexOf('Guard strain (slice 4)'), hud.indexOf('Guard strain (slice 4)') + 900);
  assert.doesNotMatch(part, /innerHTML/);
  assert.match(part, /style\.display = 'none'/);
  const css = read('css/hud.css');
  const block = css.slice(css.indexOf('#hud-strain {'), css.indexOf('#hud-strain {') + 400);
  assert.match(block, /border: 2px solid/);
  assert.doesNotMatch(block, /radius/);
});
