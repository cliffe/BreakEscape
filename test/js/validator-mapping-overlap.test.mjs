// scripts/validate_scenario.rb, the eventMappings overlap check: which onceOnly handlers can pass
// at the same time as another handler on the same event. A numeric comparison in a condition used
// to stop the check, without a word, for every mapping after it. Inline fixtures only.
// Run with: node test/js/validator-mapping-overlap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env, LANG: 'C.UTF-8' };
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
if (skip) console.error(`validator-mapping-overlap: skipped, ${skip}`);

const validate = (npcs, extra = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'overlap-'));
  try {
    const file = join(dir, 'scenario.json.erb');
    writeFileSync(file, JSON.stringify({
      scenario_brief: 'x', startRoom: 'lab', globalVariables: {}, ...extra,
      rooms: { lab: { type: 'room_office', connections: {}, objects: [], npcs } }
    }));
    const r = rubySync([join(root, 'scripts/validate_scenario.rb'), file, '--no-graph'], { encoding: 'utf8', env });
    return `${r.stdout}\n${r.stderr}`;
  } finally { rmSync(dir, { recursive: true, force: true }); }
};
const npc = (id, ...conditions) => ({
  id, displayName: id, npcType: 'phone',
  eventMappings: conditions.map((condition) => ({ eventPattern: 'global_variable_changed:x', onceOnly: true, condition }))
});
const overlaps = (out, id) => new RegExp(`NPC '${id}' [^\\n]*at index [\\d, ]+can pass at the same time`).test(out.replace(/\n\s*/g, ' '));

test('numeric and text comparisons are tried, and do not stop the check', { skip }, () => {
  const cases = {
    // [conditions, do they overlap?]
    ge_and_ge: [['value >= 3', 'value >= 5'], true],
    le_and_ge: [['value <= 2', 'value >= 3'], false],
    lt_and_ge: [['value < 3', 'value >= 3'], false],
    le_and_ge_meet: [['value <= 3', 'value >= 3'], true],
    gt_and_equal: [['globalVars.n > 3', 'globalVars.n === 4'], true],
    gt_and_lower: [['globalVars.n > 3', 'globalVars.n === 2'], false],
    same_text: [["globalVars.s === 'on'", "globalVars.s === 'on'"], true],
    other_text: [["globalVars.s === 'on'", "globalVars.s === 'off'"], false],
    true_counts_as_one: [['value >= 1', 'value === true'], true],
    // After all of those: this one was lost when an earlier comparison raised
    plain: [['value === true', 'globalVars.a'], true],
    plain_apart: [['value === true', 'value === false'], false]
  };
  const out = validate(Object.entries(cases).map(([id, [conditions]]) => npc(id, ...conditions)));
  assert.doesNotMatch(out, /overlap check stopped early/);
  for (const [id, [conditions, expected]] of Object.entries(cases)) {
    assert.equal(overlaps(out, id), expected, `${id}: ${conditions.join(' / ')}`);
  }
});

test('mutuallyExclusiveGlobals still keeps handlers apart beside a numeric term', { skip }, () => {
  const pair = npc('pair', 'globalVars.a && globalVars.n >= 2', 'globalVars.b && globalVars.n >= 2');
  assert.equal(overlaps(validate([pair]), 'pair'), true);
  assert.equal(overlaps(validate([pair], { mutuallyExclusiveGlobals: [['a', 'b']] }), 'pair'), false);
});
