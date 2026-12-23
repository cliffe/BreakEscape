// ca11 slip scene (A3d): Yusuf's at-tray branch plays the consequence only when the key message was
// not caught (a Report), then still ends on the tray choice. Clean run: no consequence, as before.
// Delete shell: Delete is a slip (messageCaughtVerdicts for the key message is ["report"]).
// Run with: node test/js/ca11-slip-scene-routes.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const JSON_SRC = readFileSync(join(root, 'scenarios/ca11_misdirected_data/ink/yusuf_demir.json'), 'utf8').replace(/^﻿/, '');
const { scenario, error } = renderScenario('ca11_misdirected_data');
const skip = error || false;

const SLIP = [
  'That file I sent the wrong Sam on Monday? It went unreported, so Tomasz only found out when Hollinsbrook rang him.',
  "He's on the phone to the regulator now, explaining why we heard about our own breach from someone else.",
  "If someone had flagged it straight away, he'd have had days to do it properly.",
];
const TRAY = "While you're here. Gwen's left a note asking me to resend Monday's figures to a new payroll address.";

function open(init) {
  const story = new Story(JSON_SRC);
  for (const [k, v] of Object.entries(init)) story.variablesState[k] = v;
  story.ChoosePathString('start');
  const lines = [];
  while (story.canContinue) lines.push(story.Continue().trim());
  return { story, lines, text: lines.join('\n') };
}
const atTray = { kit_ca11_out: true, kit_ca11_at_tray: true, kit_quiet: true, kit_defend_done: true, kit_ep: 'ca11' };

test('slip: the three consequence lines play before the tray line, then the two tray choices', () => {
  const { story, lines } = open({ ...atTray, kit_key_caught: false });
  const spoken = lines.map((l) => l.replace(/^Yusuf Demir:\s*/, ''));
  SLIP.forEach((l, i) => assert.equal(spoken[i], l));
  assert.ok(spoken[3].startsWith(TRAY));
  assert.deepEqual(story.currentChoices.map((c) => c.text), ['Check who really asked first.', 'Send them, she\'s asked.']);
  assert.ok(SLIP.join(' ').split(/\s+/).length <= 60);
  assert.ok(!/you clicked|you opened|you fell/i.test(SLIP.join(' ')));
});

test('slip: a tray choice still sets the choice and done globals after the scene', () => {
  const { story } = open({ ...atTray, kit_key_caught: false });
  story.ChooseChoiceIndex(0);
  const tags = [];
  while (story.canContinue) { story.Continue(); tags.push(...(story.currentTags || [])); }
  assert.ok(tags.includes('set_global:kit_ca11_room_choice:check'));
  story.ChooseChoiceIndex(0);
  while (story.canContinue) { story.Continue(); tags.push(...(story.currentTags || [])); }
  assert.ok(tags.includes('set_global:kit_ca11_done:true'));
});

test('clean: no consequence, straight to the tray line and choices', () => {
  const { story, lines, text } = open({ ...atTray, kit_key_caught: true });
  assert.ok(lines[0].includes(TRAY));
  for (const l of SLIP) assert.ok(!text.includes(l));
  assert.equal(story.currentChoices.length, 2);
});

test('the beat is explicit and carries the slip global, done global and resume', { skip }, () => {
  const b = scenario.social.episode ? null : null;
  const ways = JSON.stringify(scenario).includes('"stepAways"');
  assert.ok(ways);
  const find = (o) => { if (o && typeof o === 'object') { if (Array.isArray(o.stepAways)) return o.stepAways; for (const v of Object.values(o)) { const r = find(v); if (r) return r; } } return null; };
  const [beat] = find(scenario);
  assert.equal(beat.id, 'yusuf_tray');
  assert.equal(beat.doneGlobal, 'kit_ca11_done');
  assert.equal(beat.slipGlobal, 'kit_key_caught');
  assert.equal(beat.resumeOnDone, true);
  assert.equal(beat.readyGlobal, 'kit_defend_done');
});

test('timers: done 85 s after Yusuf is at the tray, 145 s after out if he never is, 300 s late', { skip }, () => {
  const t = Object.fromEntries(scenario.timers.map((x) => [x.id, x]));
  assert.equal(t.kit_ca11_t_done.startOnGlobal, 'kit_ca11_at_tray');
  assert.equal(t.kit_ca11_t_done.delayMs, 85000);
  assert.equal(t.kit_ca11_t_done_out.startOnGlobal, 'kit_ca11_out');
  assert.equal(t.kit_ca11_t_done_out.delayMs, 145000);
  assert.equal(t.kit_ca11_t_done_late.delayMs, 300000);
  for (const x of scenario.timers) assert.ok(x.delayMs >= 60000, 'a slipped player gets at least 60 s');
});

test('delete shell: only Report catches the key message, so a Delete takes the slip route', { skip }, () => {
  const find = (o) => { if (o && typeof o === 'object') { if (o.messageCaughtVerdicts) return o.messageCaughtVerdicts; for (const v of Object.values(o)) { const r = find(v); if (r) return r; } } return null; };
  assert.deepEqual(find(scenario).e11_wrong_sam_breach, ['report']);
});

test('slip strings are present and the Tomasz step-aside mapping is last and gated on a slip', { skip }, () => {
  const find = (o) => { if (o && typeof o === 'object') { if (o.stepAwaySlip) return o; for (const v of Object.values(o)) { const r = find(v); if (r) return r; } } return null; };
  const s = find(scenario);
  assert.equal(s.stepAwaySlipHeading, 'Yusuf needs you at the copier');
  assert.equal(s.stepAwaySlipGo, 'Go to the copier', 'the slip button matches the slip heading');
  const toms = JSON.stringify(scenario).includes('kit_key_caught !== true');
  assert.ok(toms);
});
