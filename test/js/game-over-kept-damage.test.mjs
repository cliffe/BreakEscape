// Combat slice 7 (B1): the KO card's kept-damage line comes from the scenario (hostile.keptDamageLine),
// shows only for a hostile keepDamageOnRespawn NPC below its starting HP, and is set with textContent.
// Run with: node --test test/js/game-over-kept-damage.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const srcText = readFileSync(join(js, 'ui/game-over-screen.js'), 'utf8');
const src = srcText
  .split("'../events/combat-events.js'").join(`'${dataUrl('export const CombatEvents = {};')}'`)
  .split("'../utils/desktop-app.js'").join(`'${dataUrl('export const isAppWindow = () => false; export const appHomeUrl = () => ""; export const safeShellUrl = () => null;')}'`)
  .split("'../systems/player-health.js'").join(`'${dataUrl('export const markRespawn = () => {};')}'`)
  .split("'../core/respawn-checkpoint.js'").join(`'${dataUrl('export const respawnCheckpointFor = () => null;')}'`);
const { keptDamageLineFor } = await import(dataUrl(src));

const beh = (hostile) => ({ config: { hostileBase: hostile } });
const sys = (states) => ({ getState: (id) => states[id] });
const hurt = { isHostile: true, isKO: false, currentHP: 100, maxHP: 300 };

test('the line shows for a flagged hostile below its starting HP, from the scenario text', () => {
  const m = new Map([['d', beh({ keepDamageOnRespawn: true, keptDamageLine: 'Still wounded.' })]]);
  assert.equal(keptDamageLineFor(m, sys({ d: hurt })), 'Still wounded.');
});

test('no line without the key, without text, at full HP, at its start HP, when KO-ed or calm', () => {
  const flagged = (extra) => new Map([['d', beh({ keepDamageOnRespawn: true, keptDamageLine: 'x', ...extra })]]);
  assert.equal(keptDamageLineFor(new Map([['d', beh({ keptDamageLine: 'x' })]]), sys({ d: hurt })), 'x', 'no key: damage is kept by default');
  assert.equal(keptDamageLineFor(new Map([['d', beh({ keepDamageOnRespawn: false, keptDamageLine: 'x' })]]), sys({ d: hurt })), '', 'opted out');
  assert.equal(keptDamageLineFor(new Map([['d', beh({ keepDamageOnRespawn: true })]]), sys({ d: hurt })), '', 'no text');
  assert.equal(keptDamageLineFor(flagged(), sys({ d: { ...hurt, currentHP: 300 } })), '', 'full HP');
  assert.equal(keptDamageLineFor(flagged(), sys({ d: { ...hurt, currentHP: 55, maxHP: 85, startHP: 55 } })), '', 'at start HP');
  assert.equal(keptDamageLineFor(flagged(), sys({ d: { ...hurt, isKO: true } })), '', 'KO');
  assert.equal(keptDamageLineFor(flagged(), sys({ d: { ...hurt, isHostile: false } })), '', 'calm');
  assert.equal(keptDamageLineFor(undefined, sys({})), '');
  assert.equal(keptDamageLineFor(new Map([['d', { config: {} }]]), sys({ d: hurt })), '', 'a behaviour with no hostile config is skipped, not a throw');
});

test('the first qualifying NPC in scenario order gives the one line', () => {
  const m = new Map([
    ['a', beh({ keepDamageOnRespawn: true, keptDamageLine: 'First.' })],
    ['b', beh({ keepDamageOnRespawn: true, keptDamageLine: 'Second.' })]
  ]);
  assert.equal(keptDamageLineFor(m, sys({ a: hurt, b: hurt })), 'First.');
  assert.equal(keptDamageLineFor(m, sys({ a: { ...hurt, currentHP: 300 }, b: hurt })), 'Second.', 'a non-qualifying first NPC is skipped');
});

test('the card writes the line with textContent, and the engine carries no kept-damage words', () => {
  assert.match(srcText, /this\.keptLine\.textContent = line/);
  assert.ok(!/innerHTML/.test(srcText.slice(srcText.indexOf('keptDamageLineFor'))));
  assert.ok(!/wounded/i.test(srcText), 'the words come from the scenario');
});
