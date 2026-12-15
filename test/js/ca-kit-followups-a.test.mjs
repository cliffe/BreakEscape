// CA kit follow-ups, batch A (1215): Darren's question is printed once, Say nothing gets its own PC text,
// Darren and his PC no longer share a tap target, Julian's lines carry no gendered pronoun for the visitor,
// ca12_after is said once, and the ca04 gate globals reach Thandiwe's story.
// Run with: node --test test/js/ca-kit-followups-a.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario } from './helpers/mapping-sim.mjs';
import { requiresItemHint } from '../../public/break_escape/js/systems/requires-item-hint.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

const loadStory = (rel) => new Story(readFileSync(join(root, rel), 'utf8').replace(/^﻿/, ''));
const darrenStory = () => loadStory('scenarios/_office_kit/ink/darren_price_ambient.json');
const julianStory = () => loadStory('scenarios/_office_kit/ink/julian_sallow_ambient.json');
function run(story, knot, vars = {}) {
  for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
  if (knot) story.ChoosePathString(knot);
  const lines = [];
  while (story.canContinue) lines.push(story.Continue().trim());
  return lines.filter(Boolean);
}
const npcsAndObjects = (scenario) => {
  const rooms = Object.values(scenario.rooms);
  return { npcs: rooms.flatMap((r) => r.npcs || []), objects: rooms.flatMap((r) => r.objects || []) };
};

const ca10 = renderScenario('ca10_downloads_and_fake_checks');
assert.ok(ca10.scenario, ca10.error);

test('item 1: the question is printed once in the chat and the bark does not repeat it', () => {
  const question = /It says press Windows and R/;
  for (const knot of ['ca10_visit', 'ca10_check']) {
    const lines = run(darrenStory(), knot, { kit_ca10_out: true, kit_key_caught: true, kit_ep: 'ca10' });
    assert.equal(lines.filter((l) => question.test(l)).length, 1, `${knot} prints the question once, got ${JSON.stringify(lines)}`);
  }
  // The bark that opens the visit (key caught) must not be the ink line, or the chat shows it twice.
  const { npcs } = npcsAndObjects(ca10.scenario);
  const darren = npcs.find((n) => n.id === 'kit_darren_price');
  const inkLines = run(darrenStory(), 'ca10_visit', { kit_ca10_out: true, kit_key_caught: true, kit_ep: 'ca10' }).map((l) => l.replace(/^Darren Price:\s*/, ''));
  const barks = (darren.eventMappings || []).filter((m) => m.targetKnot === 'ca10_visit' && m.bark).map((m) => m.bark);
  assert.ok(barks.length >= 1, 'the visit bark exists');
  for (const b of barks) assert.ok(!inkLines.includes(b), `bark "${b}" repeats a line the chat prints`);
});

test('item 1: a second entry to the question (reopen) still prints it once', () => {
  const story = darrenStory();
  const first = run(story, 'ca10_visit', { kit_ca10_out: true, kit_key_caught: true, kit_ep: 'ca10' });
  assert.equal(first.length, 1);
  const second = run(story, 'ca10_check');
  assert.equal(second.length, 1);
});

test('item 2: Say nothing and Go on give different PC text after the paste', () => {
  const pc = npcsAndObjects(ca10.scenario).objects.find((o) => o.id === 'kit_ca10_pc');
  const goOn = requiresItemHint(pc, { kit_ca10_out: true, kit_ca10_check_choice: 'paste', kit_ca10_moved: true });
  const silent = requiresItemHint(pc, { kit_ca10_out: true, kit_ca10_check_choice: 'silent', kit_ca10_moved: true });
  assert.notEqual(goOn, silent);
  assert.match(goOn, /Whatever that line did, it did quietly/);
  assert.match(silent, /Nobody told him not to, so he did as the page asked/);
});

test('item 3: Darren stands clear of his PC so a tap on the PC does not open his chat', () => {
  const { npcs, objects } = npcsAndObjects(ca10.scenario);
  const darren = npcs.find((n) => n.id === 'kit_darren_price');
  const pc = objects.find((o) => o.id === 'kit_ca10_pc');
  assert.equal(darren.needsHome, 'kit_ca10_pc');
  const dy = pc.position.y - darren.position.y;
  const dx = Math.abs(pc.position.x - darren.position.x);
  assert.ok(dy >= 1.5 || dx >= 1.5, `Darren (${darren.position.x},${darren.position.y}) is too close to the PC (${pc.position.x},${pc.position.y})`);
  assert.ok(darren.position.y < pc.position.y, 'Darren stays behind the desk, facing the player');
});

test('item 6: Julian names no gendered pronoun for the unnamed visitors', () => {
  const gendered = /\b(she|her|he|his|him|man)\b/i;
  const letIn = run(julianStory(), 'ca12_let_in', { ca12d_v1_verdict: 'trust' });
  assert.ok(!letIn.some((l) => gendered.test(l.replace(/^Julian Sallow:\s*/, '')) && /waved|past the desk/.test(l)));
  const story = julianStory();
  run(story, 'ca12_let_in');
  const choice = story.currentChoices.find((c) => /waved them through/.test(c.text));
  assert.ok(choice, 'the reply says "waved them through"');
  story.ChooseChoiceIndex(choice.index);
  const reply = run(story).join(' ');
  assert.match(reply, /before they're past the desk/);
  // Visit with the hi-vis visitor in: no "he", and the exit line says "them".
  const visit = run(julianStory(), 'ca12_visit', { kit_ca12_hivis_caught: false }).join('\n');
  assert.match(visit, /The visitor in the hi-vis vest got in as well\. That was no fire inspector\./);
  assert.match(visit, /Facilities are walking them out\./);
  assert.ok(!/\bhe\b|\bher\b/i.test(visit.split('\n').slice(2).join('\n')), `no gendered pronoun after Salma's lines: ${visit}`);
  // Hi-vis caught: only Salma is walked out, and she is named.
  const caught = run(julianStory(), 'ca12_visit', { kit_ca12_hivis_caught: true }).join('\n');
  assert.match(caught, /Facilities are walking Salma out\./);
  assert.ok(!/hi-vis/.test(caught));
});

test('item 7: ca12_after says its line once, then only the bye stub', () => {
  const story = julianStory();
  const first = run(story, 'ca12_after');
  assert.deepEqual(first, ['Julian Sallow: Facilities have her. Thanks for coming over.']);
  assert.equal(story.currentChoices.length, 1);
  const second = run(story, 'ca12_after');
  assert.deepEqual(second, []);
  assert.equal(story.currentChoices.length, 1, 'the bye stub is still offered');
});

test('item 9: the ca04 gate globals reach Thandiwe: both VARs exist in her story and in the shell', () => {
  const story = loadStory('scenarios/ca04_exec_whaling/ink/thandiwe_moyo.json');
  assert.equal(story.variablesState.kit_ca04_out, false);
  assert.equal(story.variablesState.kit_ca04_done, false);
  const { scenario, error } = renderScenario('ca04_exec_whaling');
  assert.ok(scenario, error);
  assert.equal(scenario.globalVariables.kit_ca04_out, false);
  assert.equal(scenario.globalVariables.kit_ca04_done, false);
  // Mid-scene (out, not done): the pointer line. Once done: the recap.
  const mid = run(loadStory('scenarios/ca04_exec_whaling/ink/thandiwe_moyo.json'), 'start', { kit_defend_done: true, kit_ca04_out: true, kit_ca04_done: false });
  assert.match(mid.join(' '), /Julian's waiting for you at his desk\./);
  const after = run(loadStory('scenarios/ca04_exec_whaling/ink/thandiwe_moyo.json'), 'start', { kit_defend_done: true, kit_ca04_out: true, kit_ca04_done: true });
  assert.match(after.join(' '), /Check the address it came from, not just whose name is on it\./);
});
