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

// Follow-ups A2: the same overlap in ca05, ca08 and ca19. Darren's spawn, his needs home (the cell he walks back to
// after a resume) and any walk target the kit sends him to must all sit at least 1.5 tiles from every PC in the room.
const PCS = {
  ca05_signin_pages: ['kit_ca05_pc'],
  ca08_after_the_click: ['kit_ca08_screen'],
  ca10_downloads_and_fake_checks: ['kit_ca10_pc'],
  ca19_malware_and_updates: ['kit_ca19_running', 'kit_ca19_isolated'],
};
for (const [name, pcIds] of Object.entries(PCS)) {
  test(`item 3 (${name}): Darren spawns, returns and walks clear of his PC so a tap on the PC does not open his chat`, () => {
    const sc = name === 'ca10_downloads_and_fake_checks' ? ca10.scenario : renderScenario(name).scenario;
    const { npcs, objects } = npcsAndObjects(sc);
    const darren = npcs.find((n) => n.id === 'kit_darren_price');
    const pcs = pcIds.map((id) => objects.find((o) => o.id === id));
    assert.ok(darren && pcs.every(Boolean), `${name}: Darren and the PCs exist`);
    const far = (pt, what) => {
      for (const pc of pcs) {
        const d = Math.hypot(pc.position.x - pt.x, pc.position.y - pt.y);
        assert.ok(d >= 1.5, `${name}: ${what} (${pt.x},${pt.y}) is ${d.toFixed(2)} tiles from ${pc.id}`);
      }
    };
    far(darren.position, 'spawn');
    // The return cell: a coordinate home as written, or (PC id home) the engine's fallback cell, useFrom tiles from the PC
    if (typeof darren.needsHome === 'string') {
      const own = objects.find((o) => o.id === darren.needsHome);
      const uf = own.affordance.useFrom;
      far({ x: own.position.x + uf.dx, y: own.position.y + uf.dy }, 'needsHome return cell');
    } else {
      far(darren.needsHome, 'needsHome');
    }
    for (const m of darren.eventMappings || []) if (m.patrolOverride?.targetTile) far(m.patrolOverride.targetTile, `walk target (${m._kitKey})`);
    assert.ok(darren.position.y < Math.min(...pcs.map((p) => p.position.y)), 'Darren stays behind the desk, facing the player');
    // Follow-ups A (live A2): ca19's Niamh spawned on kit_ca19_isolated and a real tap on kit_ca19_running opened her chat
    if (name === 'ca19_malware_and_updates') {
      const niamh = npcs.find((n) => n.id === 'kit_niamh_doherty');
      assert.ok(niamh, 'ca19: Niamh exists');
      far(niamh.position, 'Niamh spawn');
      far(niamh.needsHome, 'Niamh needsHome');
      for (const m of niamh.eventMappings || []) if (m.patrolOverride?.targetTile) far(m.patrolOverride.targetTile, `Niamh walk target (${m._kitKey})`);
      assert.ok(niamh.position.y < Math.min(...pcs.map((p) => p.position.y)), 'Niamh stays behind the desks');
    }
  });
}

test('item 6: Julian uses the fixed visitors\' own pronouns (Salma she, the hi-vis man he) and "them" for two or more', () => {
  const story = julianStory();
  run(story, 'ca12_let_in');
  const choice = story.currentChoices.find((c) => /waved her through/.test(c.text));
  assert.ok(choice, 'the reply says "waved her through"');
  story.ChooseChoiceIndex(choice.index);
  assert.match(run(story).join(' '), /before she's past the desk/);
  // Hi-vis visitor in too: he is a man, so "he"; others may be in too, so "them".
  const visit = run(julianStory(), 'ca12_visit', { kit_ca12_hivis_caught: false }).join('\n');
  assert.match(visit, /The man in the hi-vis vest got in as well\. He was no fire inspector\./);
  assert.match(visit, /Facilities are walking them (?:both )?out\./);
  // Hi-vis caught: only Salma is walked out.
  const caught = run(julianStory(), 'ca12_visit', { kit_ca12_hivis_caught: true }).join('\n');
  assert.match(caught, /Facilities are walking her out\./);
  assert.ok(!/hi-vis/.test(caught));
});

test('item 7: ca12_after says its line once, then only the bye stub', () => {
  const story = julianStory();
  const first = run(story, 'ca12_after');
  assert.deepEqual(first, ['Julian Sallow: Facilities have her. Thanks for coming over.']);
  assert.equal(story.currentChoices.length, 1);
  const second = run(story, 'ca12_after');
  assert.deepEqual(second, ['Julian Sallow: All sorted here. Thanks again.']);
  assert.equal(story.currentChoices.length, 1, 'the bye stub is still offered');
});

// Julian fix (15 Dec, live a5): friction 1 and 2.
test('Julian fix 1: a repeat talk after ca12_after shows a short sign-off, never an empty bubble with a lone button', () => {
  const story = julianStory();
  run(story, 'ca12_after');
  const repeat = run(story, 'ca12_after');
  assert.equal(repeat.length, 1, 'one line of text on a repeat talk');
  const text = repeat[0].replace(/^Julian Sallow:\s*/, '');
  assert.ok(text.length > 0 && text.length < 70, `sign-off is non-empty and under 70 characters: "${text}"`);
  // Via the real entry: start routes a click here once the visit has been heard.
  const viaStart = julianStory();
  const lines = run(viaStart, 'start', { kit_ca12_slip_there: true, kit_ca12_slip_talked: true, kit_ca12_after_said: true });
  assert.deepEqual(lines, ['Julian Sallow: All sorted here. Thanks again.']);
});

test('Julian fix 2: the once-only thanks is marked heard when shown, so an X-close before the bye choice does not replay it', () => {
  const story = julianStory();
  story.ChoosePathString('ca12_after');
  story.Continue(); // the thanks line is on screen; the player has not pressed See you later
  assert.equal(story.variablesState.kit_ca12_after_said, true, 'flag is set as the line is shown');
  // The flag is a synced scenario global, so it is saved at once. A fresh story that loads it says only the sign-off.
  const reopened = run(julianStory(), 'ca12_after', { kit_ca12_after_said: true });
  assert.deepEqual(reopened, ['Julian Sallow: All sorted here. Thanks again.']);
  const { scenario, error } = renderScenario('ca12_visitor_tailgater');
  assert.ok(scenario, error);
  assert.equal(scenario.globalVariables.kit_ca12_after_said, false, 'the shell declares the synced global');
});

// Friction 3: after the visitor leaves, Thandiwe takes the sofa (seat about px 235,275, from the ca12 sofa proof,
// a3e2). Julian's spare-desk spot (7.4,7.8) is under a tile from her, so a tap on him opened Interact with.
test('Julian fix 3: once the visitor is gone Julian walks to a post at least 1.5 tiles from the sofa seat', () => {
  const SOFA_SEAT = { x: 235 / 32, y: 275 / 32 };
  const dist = (p) => Math.hypot(p.x - SOFA_SEAT.x, p.y - SOFA_SEAT.y);
  const { scenario, error } = renderScenario('ca12_visitor_tailgater');
  assert.ok(scenario, error);
  const julian = npcsAndObjects(scenario).npcs.find((n) => n.id === 'kit_julian_sallow');
  const maps = julian.eventMappings || [];
  const spare = maps.find((m) => m.eventPattern === 'global_variable_changed:kit_ca12_slip_there' && m.patrolOverride);
  assert.ok(spare && dist(spare.patrolOverride.targetTile) < 1.5, 'the spare-desk spot is the near one (the reason for the move)');
  const away = maps.find((m) => m.eventPattern === 'global_variable_changed:kit_ca12_slip_gone' && m.patrolOverride);
  assert.ok(away, 'the walk-away mapping exists');
  const t = away.patrolOverride.targetTile;
  // A walk stops up to 1 tile short of its target, so allow for that on the line from the spare desk.
  assert.ok(dist(t) >= 1.5 + 1, `post (${t.x},${t.y}) is ${dist(t).toFixed(2)} tiles from the sofa seat`);
  assert.ok(maps.indexOf(away) === maps.length - 1, 'appended last: the server keys eventMappings by index');
  // And clear of Thandiwe's own desk cell.
  const thandiwe = npcsAndObjects(scenario).npcs.find((n) => n.id === 'kit_thandiwe_moyo');
  assert.ok(Math.hypot(t.x - thandiwe.position.x, t.y - thandiwe.position.y) >= 1.5);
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

// Julian fix (15 Dec, live a7 a4): closing with X at the choices re-enters the knot that owns them. That knot
// used to be `bye`, which prints nothing, so the engine re-showed the thanks line as a recap and it read as a repeat.
test('Julian fix 4: the first pass prints the thanks only; a reopen at the choices re-enters a knot that prints the sign-off', () => {
  const story = julianStory();
  const first = run(story, 'ca12_after');
  assert.deepEqual(first, ['Julian Sallow: Facilities have her. Thanks for coming over.']);
  assert.equal(story.currentChoices.length, 1);
  assert.equal(story.currentChoices[0].text, 'See you later.');
  // The engine's reopen: re-enter the knot that owns the choices (choiceOwnerKnot)
  const first0 = story.currentChoices[0];
  const owner = (first0.sourcePath || first0._sourcePath.toString()).split('.')[0];
  assert.equal(owner, 'ca12_bye');
  const reopened = run(story, owner, { kit_ca12_after_said: true });
  assert.deepEqual(reopened, ['Julian Sallow: All sorted here. Thanks again.']);
  assert.equal(story.currentChoices.length, 1);
  // The bye choice still ends the chat
  story.ChooseChoiceIndex(0);
  const tags = [];
  while (story.canContinue) { story.Continue(); tags.push(...story.currentTags); }
  assert.ok(tags.includes('exit_conversation'), 'See you later still exits');
});
