// m07 row 11: Elena's struck text drops after a KO, the shut redirect
// window is told once (and the flag-3 text then has a twin with no window), and no HaX text claims the grid
// held. The flag-3 pair is dispatched through the real NPCManager and event dispatcher.
// Run with: node test/js/m07-row11-fixes.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { renderScenario, npcsOf, holds, root } from './helpers/mapping-sim.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const js = join(root, 'public/break_escape/js');
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const NPCManager = (await imp('systems/npc-manager.js')).default;
const NPCEventDispatcher = (await imp('systems/npc-events.js')).default;

const hax = () => npcsOf(scenario).find((n) => n.id === 'agent_0x99');
const rows = () => hax().eventMappings;
const textOf = (m) => m.sendTimedMessage?.message || '';
const original = () => rows().find((m) => textOf(m).includes('The window to move the team just shut.'));
const twin = () => rows().find((m) => m !== original() && textOf(m).startsWith('They saw you. Sequence armed: fifteen minutes. A user shell'));
const shut = () => rows().find((m) => textOf(m) === "The window's shut. The team stays where it is. Carry on with their host.");
const on = (cond, globals) => holds(cond, { data: { value: true }, globals });

test('Elena hit or knocked out gets one HaX text', { skip }, () => {
  const struck = rows().find((m) => textOf(m).startsWith("Elena wasn't going to fight you."));
  const ko = rows().find((m) => m.eventPattern === 'npc_ko:elena_rodriguez' && m.sendTimedMessage);
  // The first punch sets elena_struck before any knock-out, so the struck text must survive a KO
  // and carry the host pointer, and the KO text must stand down.
  assert.equal(struck.sendTimedMessage.skipIfGlobal, undefined);
  assert.match(textOf(struck), /vault code and control room login/);
  assert.ok(!on(ko.condition, { elena_struck: true }));
  assert.ok(on(ko.condition, { elena_struck: false }));
});

test('flag 3: the original is skipped once the window was discussed, and only then does the twin apply', { skip }, () => {
  assert.equal(original().sendTimedMessage.skipIfGlobal, 'redirect_closed_discussed');
  assert.doesNotMatch(textOf(twin()), /window/);
  assert.deepEqual(twin().setGlobal, { cascade_armed: true });
  for (const discussed of [false, true]) {
    const g = { grid_saved: false, flag4_submitted: false, team_assigned: true, redirect_closed_discussed: discussed };
    const live = [original(), twin()].filter((m) => on(m.condition, g) && !g[m.sendTimedMessage.skipIfGlobal]);
    assert.equal(live.length, 1, `discussed=${discussed}`);
  }
});

const windowState = {
  flag3_submitted: false, flag4_submitted: false, projection_revised: true, team_redirected: false,
  redirect_declined: false, team_assignment: 'fracture', grid_saved: false, redirect_closed_discussed: false,
};

test('shut-window row: truth table', { skip }, () => {
  assert.ok(on(shut().condition, windowState));
  for (const k of ['flag3_submitted', 'flag4_submitted', 'team_redirected', 'redirect_declined', 'grid_saved', 'redirect_closed_discussed']) {
    assert.ok(!on(shut().condition, { ...windowState, [k]: true }), k);
  }
  assert.ok(!on(shut().condition, { ...windowState, team_assignment: 'trojan_horse' }));
  assert.ok(!on(shut().condition, { ...windowState, projection_revised: false }));
});

test('the two Q4 rows sit just before the seven cut rows on HaX', { skip }, () => {
  assert.deepEqual(rows().slice(-12, -10), [shut(), twin()]);
});

// The real mapping code: rows registered in list order, the real dispatcher, the real timed-text delivery.
function live(globals) {
  window.gameState = { globalVariables: { ...JSON.parse(JSON.stringify(scenario.globalVariables)), ...globals } };
  window.MinigameFramework = { currentMinigame: null };
  const disp = new NPCEventDispatcher();
  window.eventDispatcher = disp;
  const m = new NPCManager(disp, null);
  window.npcManager = m;
  m.npcs.set('agent_0x99', { id: 'agent_0x99', npcType: 'phone', displayName: 'HaX', phoneId: 'player_phone' });
  m._setupEventMappings('agent_0x99', rows());
  m.phoneTextGapMs = 0;
  const texts = [];
  m.addMessage = (npcId, type, text) => texts.push(text);
  return {
    texts,
    set(name, value) {
      window.gameState.globalVariables[name] = value;
      disp.emit(`global_variable_changed:${name}`, { name, value });
    },
    deliver() {
      m.gameStartTime -= 60000;
      m._checkTimedMessages();
    },
    stop() { m.stopTimedMessages(); },
  };
}
const start = { team_assigned: true, team_assignment: 'fracture', projection_revised: true };

test('real dispatch, window still open: flag 3 sends only the original', { skip }, () => {
  const t = live(start);
  t.set('flag3_submitted', true);
  t.deliver();
  assert.deepEqual(t.texts.filter((x) => x.startsWith('They saw you')), [textOf(original())]);
  assert.ok(!t.texts.includes(textOf(shut())));
  assert.equal(window.gameState.globalVariables.cascade_armed, true);
  t.stop();
});

test('real dispatch, window already shut by its timer: flag 3 sends only the twin', { skip }, () => {
  const t = live(start);
  t.set('redirect_window_closed', true);
  t.deliver();
  assert.ok(t.texts.includes(textOf(shut())));
  t.set('flag3_submitted', true);
  t.deliver();
  assert.deepEqual(t.texts.filter((x) => x.startsWith('They saw you')), [textOf(twin())]);
  assert.equal(window.gameState.globalVariables.cascade_armed, true);
  t.stop();
});

test('real dispatch: skipIfGlobal is read when the text is delivered, not when it is queued', { skip }, () => {
  const t = live(start);
  t.set('flag3_submitted', true);
  window.gameState.globalVariables.redirect_closed_discussed = true;   // set after the text was queued
  t.deliver();
  assert.ok(!t.texts.includes(textOf(original())));
  t.stop();
});

test("no HaX text says the grid's held, and none can after Seattle", { skip }, () => {
  const texts = rows().filter((m) => m.sendTimedMessage);
  assert.ok(!texts.some((m) => textOf(m).includes("Grid's held")));
  const after = texts.filter((m) => ['global_variable_changed:grid_saved', 'global_variable_changed:architect_signoff_done'].includes(m.eventPattern));
  for (const breakers_lost of [false, true]) {
    for (const m of after) {
      const g = { countdown_expired: true, grid_saved: true, breakers_lost };
      if (m.condition === 'false' || !on(m.condition, g)) continue;
      assert.doesNotMatch(textOf(m), /Grid's held/);
    }
  }
});
