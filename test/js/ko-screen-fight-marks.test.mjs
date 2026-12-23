// Under the KNOCKED OUT screen the enemy health bars showed through the backdrop, behind its text. The screen
// now hides the fight marks each frame, after the systems that draw them have run (core/game.js update).
// Run with: node test/js/ko-screen-fight-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const src = read('ui/game-over-screen.js')
  .split("'../events/combat-events.js'").join(`'${dataUrl('export const CombatEvents = {};')}'`)
  .split("'../utils/desktop-app.js'").join(`'${dataUrl('export const isAppWindow = () => false; export const appHomeUrl = () => ""; export const safeShellUrl = () => null;')}'`)
  .split("'../systems/player-health.js'").join(`'${dataUrl('export const markRespawn = () => {};')}'`)
  .split("'../core/respawn-checkpoint.js'").join(`'${dataUrl('export const respawnCheckpointFor = () => null;')}'`);
const { GameOverScreen } = await import(dataUrl(src));

const mark = () => ({ visible: true, setVisible(v) { this.visible = v; return this; } });

function world() {
  const m = { bar: mark(), pip: mark(), catchText: mark(), bang: mark(), ring: mark(), number: mark(), edge: mark(), fill: mark() };
  const hint = { style: {} };
  const win = {
    npcHealthBars: { healthBars: new Map([['relay', { graphics: m.bar }]]) },
    npcInfluencePips: { pips: new Map([['a', { graphics: m.pip }]]), marks: new Map([['a', { text: m.catchText }], ['b', { text: null }]]) },
    attackTelegraph: { activeTelegraphs: new Map([['relay', { indicator: m.bang, dangerCircle: m.ring }]]) },
    damageNumbers: { active: [{ text: m.number }] },
    npcAreaAttacks: { deps: { view: { tells: new Map([['x', { edge: m.edge, fill: m.fill }]]) } } },
    document: { getElementById: (id) => (id === 'combat-hint' ? hint : null) }
  };
  return { m, hint, win };
}

const screen = (isShowing) => Object.assign(Object.create(GameOverScreen.prototype), { isShowing });

test('every fight mark is hidden while the KO screen is up', () => {
  const { m, hint, win } = world();
  screen(true).hideFightMarks(win);
  for (const [name, o] of Object.entries(m)) assert.equal(o.visible, false, name);
  assert.equal(hint.style.visibility, 'hidden');
});

test('nothing is touched in play, and a world with none of the systems is fine', () => {
  const { m, hint, win } = world();
  screen(false).hideFightMarks(win);
  for (const [name, o] of Object.entries(m)) assert.equal(o.visible, true, name);
  assert.equal(hint.style.visibility, undefined);
  screen(true).hideFightMarks({});
});

test('the game loop calls it after the systems that redraw the marks', () => {
  const game = read('core/game.js');
  const call = game.indexOf('window.gameOverScreen?.hideFightMarks();');
  assert.ok(call > 0);
  for (const update of ['damageNumbers', 'attackTelegraph', 'npcHealthBars', 'npcInfluencePips']) {
    const at = game.indexOf(`window.${update}.update();`);
    assert.ok(at > 0 && at < call, update);
  }
});
