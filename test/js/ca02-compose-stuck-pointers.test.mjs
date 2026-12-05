// ca02 F2: the two research blanks in the recruiter pretext templates carry a "Stuck?" pointer that
// names the page to look at, never the value. The scenario and its e2/attack.json fragment agree.
// Run with: node --test test/js/ca02-compose-stuck-pointers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const sc = JSON.parse(readFileSync(join(root, 'scenarios/ca02_cv_lures/scenario.json.erb'), 'utf8'));
const frag = JSON.parse(readFileSync(join(root, 'planning_notes/phishing_and_social_engineering/awareness/e2/attack.json'), 'utf8'));
const scTpl = sc.social.templates;
const frTpl = frag.templates;

test('pretext templates with evidence blanks give each blank a source pointer', () => {
  for (const id of ['pretext_application', 'pretext_second_step']) {
    const t = scTpl[id];
    assert.ok(t, id);
    const v = t.slots.find((s) => s.id === 'vacancy');
    const h = t.slots.find((s) => s.id === 'hiring_manager');
    assert.match(v.stuck, /Careers page/);
    assert.match(h.stuck, /Our people/);
  }
});

test('pointers name a page, not the vacancy or manager themselves', () => {
  const research = JSON.stringify(sc.social).toLowerCase();
  for (const s of scTpl.pretext_application.slots) {
    assert.doesNotMatch(s.stuck, /reference \d|supervisor|manager is/i);
  }
  assert.ok(research.includes('our people') && research.includes('careers'));
});

test('the e2/attack.json fragment matches the scenario for pretext_application', () => {
  assert.deepEqual(frTpl.pretext_application.slots.map((s) => s.stuck), scTpl.pretext_application.slots.map((s) => s.stuck));
});
