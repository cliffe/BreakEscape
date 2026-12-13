// sis02 NIS initial notification draft (Slice 2): the exercise config in scenario.json.erb reads
// as a judgement task. Its feedback names no chip, every chip has its picked-global declared, and
// a solo player (no investigation) can finish while the overclaims hold Done back.
// Run with: node --test test/js/sis02-nis-draft.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { normaliseConfig, applyShowIf, initialPicks, assessReport, shownTone, conclusionHold, concernText } from '../../public/break_escape/js/minigames/concern-form/concern-form-model.js';

const here = dirname(fileURLToPath(import.meta.url));
const erb = readFileSync(join(here, '../../scenarios/sis02_energy/scenario.json.erb'), 'utf8').replace(/<%#[\s\S]*?%>/g, '');
// The file carries // comments, so lift the two blocks this test needs by brace matching.
function block(key) {
  const at = erb.indexOf(`"${key}"`);
  const start = erb.indexOf('{', at);
  let depth = 0, inStr = false;
  for (let i = start; i < erb.length; i++) {
    const ch = erb[i];
    if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return JSON.parse(erb.slice(start, i + 1).replace(/<%[\s\S]*?%>/g, ''));
  }
  throw new Error(`no block ${key}`);
}
const scn = { social: block('social'), globalVariables: block('globalVariables') };
const ex = scn.social.exercises.find((e) => e.id === 'nis_initial');
const globals = scn.globalVariables;
const open = (g = {}) => { const c = applyShowIf(normaliseConfig(ex.config), { ...globals, ...g }); return { c, picks: initialPicks(c) }; };
const ids = (arr) => arr.map((x) => x.id);

test('the exercise is wired to Marcus: concern-form, nis_report_ prefix', () => {
  assert.equal(ex.scene, 'concern-form');
  assert.equal(ex.setGlobalPrefix, 'nis_report_');
  assert.equal(globals.nis_report_done, false);
  assert.equal(globals.nis_briefed, false);
});

test('feedbackRequired is set by the scenario and names no chip', () => {
  const s = ex.config.strings.feedbackRequired;
  assert.ok(s && s.length > 0, 'feedbackRequired must be set, the engine default lists the missing chips');
  assert.ok(!s.includes('{missing}'));
  const { c } = open();
  const a = assessReport(c, []);
  assert.ok(a.missingRequired.length > 0);
  const shown = concernText('feedbackRequired', c, { missing: a.missingRequired.map((m) => m.label).join(', ') });
  for (const m of a.missingRequired) assert.ok(!shown.includes(m.label), `note names "${m.label}"`);
  const tone = concernText('feedbackFactsMissing', c);
  for (const m of a.missingRequired) assert.ok(!tone.includes(m.label));
});

test('every chip has its nis_report_picked_ global declared false', () => {
  const all = [...ex.config.factChips, ...ex.config.conclusionChips];
  assert.equal(all.length, 19);
  for (const ch of all) assert.equal(globals[`nis_report_picked_${ch.id}`], false, ch.id);
});

test('uninvestigated player: the claim and the ransomware verdict are prefilled; unknowns are required', () => {
  const { c, picks } = open();
  assert.deepEqual(new Set(picks), new Set(['what_jump_claim', 'aff_hall1', 'when_detected', 'verdict_ransomware']));
  const a = assessReport(c, picks);
  assert.deepEqual(new Set(ids(a.missingRequired)), new Set(['unk_entry', 'unk_safety', 'unk_data']));
  assert.ok(conclusionHold(c, a).length > 0);
});

test('minimal player finishes: claim out, verdict out, three unknowns in (5 facts against minFacts 4)', () => {
  const { c } = open();
  const picks = ['aff_hall1', 'when_detected', 'unk_entry', 'unk_safety', 'unk_data'];
  const a = assessReport(c, picks);
  assert.equal(a.missingRequired.length, 0);
  assert.equal(a.conclusions.length, 0);
  assert.equal(shownTone(a), 'facts');
});

test('investigated player: the claim chip is gone, the stale twins are optional, the true facts show', () => {
  const g = { jump_server_confirmed: true, sis_tamper_confirmed: true, historian_flatline_found: true };
  const { c, picks } = open(g);
  const shown = ids(c.factChips);
  assert.ok(!shown.includes('what_jump_claim') && !shown.includes('unk_entry') && !shown.includes('unk_safety'));
  assert.ok(shown.includes('what_jump') && shown.includes('unk_entry_stale') && shown.includes('what_historian'));
  assert.ok(picks.includes('what_historian'), 'the historian fact is prefilled once found');
  assert.ok(!picks.includes('what_jump'));
  assert.deepEqual(ids(assessReport(c, picks).missingRequired), ['unk_data']);
});

test('the verdict chips carry their own reasons and the contained verdict is not prefilled', () => {
  const { c } = open();
  assert.equal(c.requireNoConclusion, true);
  for (const k of c.conclusionChips) assert.ok(k.feedback && k.feedback.length > 20, k.id);
  assert.ok(!initialPicks(c).includes('verdict_contained'));
});

test('stale twins share a label with the true unknowns but never appear together', () => {
  for (const g of [{}, { jump_server_confirmed: true }, { sis_tamper_confirmed: true }]) {
    const { c } = open(g);
    const labels = c.factChips.map((x) => x.label);
    assert.equal(new Set(labels).size, labels.length, JSON.stringify(g));
  }
});

test('unknowns form their own "Not yet known" group, last, with no suffix and no "Facts" prefix', () => {
  const chips = ex.config.factChips;
  const unk = ['unk_entry', 'unk_entry_stale', 'unk_safety', 'unk_safety_stale', 'unk_data'];
  for (const id of unk) assert.equal(chips.find((x) => x.id === id).kind, 'unknown', id);
  assert.ok(ex.config.kinds.some((k) => k.id === 'unknown' && k.label === 'Not yet known'));
  for (const ch of chips) assert.ok(!/not yet known/i.test(ch.label), ch.id);
  const lastOther = Math.max(...chips.map((x, i) => (x.kind === 'unknown' ? -1 : i)));
  const firstUnk = Math.min(...chips.map((x, i) => (x.kind === 'unknown' ? i : Infinity)));
  assert.ok(firstUnk > lastOther, 'unknown chips come after every other chip');
  assert.ok(ex.config.strings.reportFacts && ex.config.strings.reportFacts !== 'Facts');
});
