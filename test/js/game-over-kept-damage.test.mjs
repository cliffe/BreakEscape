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
  assert.equal(keptDamageLineFor(new Map([['d', beh({ keepDamageOnRespawn: true })]]), sys({ d: hurt })), '', 'no text and no name: no line');
  assert.equal(keptDamageLineFor(new Map([['guard_x', beh({})]]), sys({ guard_x: hurt }), () => 'guard_x'), '', 'name is only the id (no displayName): no line');
  assert.equal(keptDamageLineFor(new Map([['guard_x', beh({})]]), sys({ guard_x: hurt }), () => '  guard_x '), '', 'padded id: no line');
  assert.equal(keptDamageLineFor(flagged(), sys({ d: { ...hurt, currentHP: 300 } })), '', 'full HP');
  assert.equal(keptDamageLineFor(flagged(), sys({ d: { ...hurt, currentHP: 55, maxHP: 85, startHP: 55 } })), '', 'at start HP');
  assert.equal(keptDamageLineFor(flagged(), sys({ d: { ...hurt, isKO: true } })), '', 'KO');
  assert.equal(keptDamageLineFor(flagged(), sys({ d: { ...hurt, isHostile: false } })), '', 'calm');
  assert.equal(keptDamageLineFor(undefined, sys({})), '');
  assert.equal(keptDamageLineFor(new Map([['d', { config: {} }]]), sys({ d: hurt })), '', 'a behaviour with no hostile config is skipped, not a throw');
});

test('no keptDamageLine: a plain fallback names the hurt foe; an authored line overrides it (BE0, 21 Dec)', () => {
  const names = { d: 'Derek Lawson', e: 'Erin' };
  const nameOf = (id) => names[id];
  assert.equal(keptDamageLineFor(new Map([['d', beh({})]]), sys({ d: hurt }), nameOf), 'Derek Lawson is still hurt.');
  assert.equal(keptDamageLineFor(new Map([['d', beh({ keptDamageLine: 'He is limping.' })]]), sys({ d: hurt }), nameOf), 'He is limping.', 'authored line wins');
  assert.equal(keptDamageLineFor(new Map([['d', beh({ keptDamageLine: '   ' })]]), sys({ d: hurt }), nameOf), 'Derek Lawson is still hurt.', 'blank authored line falls back');
  assert.equal(keptDamageLineFor(new Map([['d', beh({ keepDamageOnRespawn: false })]]), sys({ d: hurt }), nameOf), '', 'opted out: no fallback');
  assert.equal(keptDamageLineFor(new Map([['d', beh({})]]), sys({ d: { ...hurt, currentHP: 300 } }), nameOf), '', 'full HP: no fallback');
  assert.equal(keptDamageLineFor(new Map([['d', beh({})]]), sys({ d: { ...hurt, isHostile: false } }), nameOf), '', 'calm: no fallback');
  assert.equal(keptDamageLineFor(new Map([['x', beh({})]]), sys({ x: hurt }), nameOf), '', 'no display name: no fallback');
  assert.equal(keptDamageLineFor(new Map([['d', beh({})], ['e', beh({ keptDamageLine: 'Erin line.' })]]), sys({ d: hurt, e: hurt }), nameOf), 'Derek Lawson is still hurt.', 'first qualifying NPC in order, fallback or authored');
});

test('the card resolves the fallback name from the NPC manager displayName', () => {
  assert.match(srcText, /keptDamageLineFor\(window\.npcBehaviorManager\?\.behaviors, window\.npcHostileSystem, \(id\) => window\.npcManager\?\.getNPC\?\.\(id\)\?\.displayName\)/);
});

test('the first qualifying NPC in scenario order gives the one line', () => {
  const m = new Map([
    ['a', beh({ keepDamageOnRespawn: true, keptDamageLine: 'First.' })],
    ['b', beh({ keepDamageOnRespawn: true, keptDamageLine: 'Second.' })]
  ]);
  assert.equal(keptDamageLineFor(m, sys({ a: hurt, b: hurt })), 'First.');
  assert.equal(keptDamageLineFor(m, sys({ a: { ...hurt, currentHP: 300 }, b: hurt })), 'Second.', 'a non-qualifying first NPC is skipped');
});

test('the card writes the line with textContent, and the engine carries no scenario-style kept-damage words', () => {
  assert.match(srcText, /this\.keptLine\.textContent = line/);
  assert.ok(!/innerHTML/.test(srcText.slice(srcText.indexOf('keptDamageLineFor'))));
  assert.ok(!/wounded/i.test(srcText), 'the words come from the scenario');
});

test('the kept-damage line sits directly under "Knocked out by …", above the buttons (BE0, 21 Dec live proof)', () => {
  const at = (s) => srcText.indexOf(s);
  const msg = at('this.overlay.appendChild(message);');
  const kept = at('this.overlay.appendChild(kept);');
  const btns = at('this.overlay.appendChild(buttonsContainer);');
  assert.ok(msg > -1 && kept > -1 && btns > -1, 'all three are appended to the overlay');
  assert.ok(msg < kept && kept < btns, 'order: message, kept line, buttons');
  const between = srcText.slice(msg, kept);
  assert.ok(!/this\.overlay\.appendChild\(/.test(between.slice('this.overlay.appendChild(message);'.length)), 'nothing else between the message and the kept line');
});
