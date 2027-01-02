// A fight's warnings (the "!" and the guard's shield) draw over the speaker's own bubble, the room's light and the
// damage numbers, and under the combat flash. In the lodge a guest's first line hid the red shield for 6 s.
// Run with: node test/js/fight-mark-depth.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

globalThis.window = globalThis;
['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
const { fightMarkDepth, overlayDepth } = await import(engineModuleUrl('utils/constants.js'));
const { bubbleDepth } = await import(engineModuleUrl('systems/npc-world-bubbles.js'));
const { NPCGuardLook, SHIELD } = await import(engineModuleUrl('systems/npc-guard-look.js'));
const { AttackTelegraphSystem } = await import(engineModuleUrl('systems/attack-telegraph.js', {
  stubs: { 'utils/pixel-text.js': `export const pixelText = (s, x, y, t, o) => { globalThis.__bang = o.depth; return { setScale() {}, destroy() {} }; };
    export const placePixelText = () => {}; export const setPixelColour = () => {};` }
}));

for (const lit of [true, false]) {
  test(`lighting ${lit ? 'on' : 'off'}: both warnings are over bubbles and damage numbers, under the flash`, () => {
    globalThis.lightingSystem = lit ? {} : null;
    const d = fightMarkDepth();
    assert.ok(d > bubbleDepth(), 'over the speech bubble');
    assert.ok(d > overlayDepth(1000), 'over the damage numbers');
    assert.ok(d < overlayDepth(10000), 'under the combat flash');

    let shield = null;
    const g = { fillStyle() {}, fillRect() {}, setDepth(v) { shield = v; } };
    NPCGuardLook.prototype.drawMap.call({ scene: { add: { graphics: () => g } } }, SHIELD, {});
    assert.equal(shield, d, 'the shield');

    const circle = { setStrokeStyle() {}, setDepth() {}, destroy() {} };
    const scene = { add: { circle: () => circle }, tweens: { add: () => ({ stop() {}, remove() {} }) }, time: { now: 0, delayedCall: () => ({ remove() {} }) }, events: { on() {}, off() {}, once() {} } };
    new AttackTelegraphSystem(scene).show('a', { active: true, x: 0, y: 0, displayHeight: 80 }, 500);
    assert.equal(globalThis.__bang, d, 'the "!"');
  });
}
