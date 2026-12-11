// A boss phase's tint (SpriteEffectsSystem.setPhaseTint) is worn at rest, survives clearAttackTint and hit flashes;
// a sprite with no phase tint is cleared exactly as before.
// Run with: bin/test-js test/js/sprite-effects-resting-tint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

if (!process.env.GUARD_DEBUG) ['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
const { SpriteEffectsSystem } = await import(engineModuleUrl('systems/sprite-effects.js'));

function rig() {
  const tweens = [];
  const scene = { tweens: { add: (t) => { const tw = { ...t, remove() { tw.dead = true; } }; tweens.push(tw); return tw; } } };
  const fx = new SpriteEffectsSystem(scene);
  const sprite = { active: true, isTinted: false, tintTopLeft: 0xffffff,
    setTint(c) { this.isTinted = true; this.tintTopLeft = c; }, clearTint() { this.isTinted = false; this.tintTopLeft = 0xffffff; } };
  return { fx, sprite, tweens, endFlash: () => tweens.shift().onComplete() };
}
const worn = (s) => (s.isTinted ? s.tintTopLeft : null);

test('clearAttackTint on an untinted sprite clears it as before', () => {
  const { fx, sprite } = rig();
  sprite.setTint(0xff0000);
  fx.clearAttackTint(sprite);
  assert.equal(worn(sprite), null);
});

test('a phase tint is worn, and clearAttackTint puts it back', () => {
  const { fx, sprite } = rig();
  fx.setPhaseTint(sprite, 0xaa3322);
  assert.equal(worn(sprite), 0xaa3322);
  sprite.setTint(0x3366ff);               // the ring's attack tint
  fx.clearAttackTint(sprite);
  assert.equal(worn(sprite), 0xaa3322, 'the enrage tint survives a swing');
});

test('a hit flash ends on the phase tint, also when the tint changes mid-flash', () => {
  const { fx, sprite, endFlash } = rig();
  fx.setPhaseTint(sprite, 0xaa3322);
  fx.flashTint(sprite, 0xffffff, 120);
  assert.equal(worn(sprite), 0xffffff);
  endFlash();
  assert.equal(worn(sprite), 0xaa3322, 'back to the phase tint, not cleared');
  fx.flashTint(sprite, 0xffffff, 120);
  fx.setPhaseTint(sprite, 0xff0000);     // a crossing during the flash
  endFlash();
  assert.equal(worn(sprite), 0xff0000, 'the flash puts back the new tint');
});

test('setPhaseTint(null) takes the tint off, and touches a sprite that never had one not at all', () => {
  const { fx, sprite } = rig();
  sprite.setTint(0x123456);               // some other tint, not the phase's
  fx.setPhaseTint(sprite, null);
  assert.equal(worn(sprite), 0x123456);
  fx.setPhaseTint(sprite, 0xaa3322);
  fx.setPhaseTint(sprite, null);
  assert.equal(worn(sprite), null);
  fx.clearAttackTint(sprite);
  assert.equal(worn(sprite), null, 'and it stays off');
});
