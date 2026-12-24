// ca12 results: a genuine visitor let in with a check and one let in without get different lines.
//   genuineCopy.trustedCheckedLead + trustedUncheckedLead (both, or neither is used)
//   deskMode.items.<id>.letInChecks: that item's "let in" reply includes a check
// Run with: node test/js/ca12-checked-words.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js/minigames');
const { genuineFeedback, genuineFeedbackText } = await import(join(js, 'inbox-triage/triage-scoring.js'));
const { deskModeOf } = await import(join(js, 'episode-runner/episode-model.js'));
const json = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

const set = json('planning_notes/phishing_and_social_engineering/awareness/e12/defend.json').triageSets[0];
const copy = set.genuineCopy;
const CLIENT = 'e12_call_expected_client';
const COLLEAGUE = 'e12_call_forgot_badge';

function words(verdicts, { checkedLetIns = [CLIENT], strings = copy } = {}) {
  const answers = Object.entries(verdicts).map(([id, verdict]) => ({ id, verdict }));
  const fb = genuineFeedback({ messages: set.messages, answers, scoring: set.scoring, checkedLetIns,
    titleOf: (m) => m.id, actionPast: () => 'let in' });
  return genuineFeedbackText(fb, { detail: true, strings, checkedFirst: true }).trusted;
}

test('let in with a check: the checked line, never the unchecked one', () => {
  assert.equal(words({ [CLIENT]: 'trust' }), `${copy.trustedCheckedLead} You let in this real one: ‘${CLIENT}’.`);
});

test('let in without checking: the unchecked line, with no praise', () => {
  const t = words({ [COLLEAGUE]: 'trust' });
  assert.equal(t, `${copy.trustedUncheckedLead} You let in this real one: ‘${COLLEAGUE}’.`);
  assert.doesNotMatch(t, /right call|just as right|well done/i);
});

test('one of each: both lines, unchecked last, each naming its own visitor', () => {
  assert.equal(words({ [CLIENT]: 'trust', [COLLEAGUE]: 'trust' }),
    `${copy.trustedCheckedLead} You let in this real one: ‘${CLIENT}’. `
    + `${copy.trustedUncheckedLead} You let in this real one: ‘${COLLEAGUE}’.`);
});

test('a ring-back sentence comes before the unchecked line', () => {
  const t = words({ [CLIENT]: 'verify', [COLLEAGUE]: 'trust' });
  assert.match(t, /^You checked this real one first/);
  assert.ok(t.endsWith(`${copy.trustedUncheckedLead} You let in this real one: ‘${COLLEAGUE}’.`));
});

test('no mark (a card round): "Let them in" is unchecked for both', () => {
  const t = words({ [CLIENT]: 'trust', [COLLEAGUE]: 'trust' }, { checkedLetIns: null });
  assert.equal(t, `${copy.trustedUncheckedLead} You let in the real ones: ‘${CLIENT}’ and ‘${COLLEAGUE}’.`);
});

test('no new fields, or only one of them: the text is as before', () => {
  const { trustedCheckedLead, trustedUncheckedLead, ...old } = copy;
  const both = { [CLIENT]: 'trust', [COLLEAGUE]: 'trust' };
  const before = `${old.trustedLead} You let in the real ones: ‘${CLIENT}’ and ‘${COLLEAGUE}’.`;
  assert.equal(words(both, { strings: old }), before);
  assert.equal(words(both, { strings: { ...old, trustedCheckedLead } }), before);
  assert.equal(words(both, { strings: { ...old, trustedUncheckedLead } }), before);
  assert.match(words(both, { strings: {}, checkedLetIns: null }), /^Right call\. /);
});

test('the mark changes no grouping or count', () => {
  const answers = [{ id: CLIENT, verdict: 'trust' }, { id: COLLEAGUE, verdict: 'trust' }];
  const run = (checkedLetIns) => genuineFeedback({ messages: set.messages, answers, scoring: set.scoring, checkedLetIns });
  const marked = run([CLIENT]);
  marked.trusted.forEach((t) => delete t.letInChecked);
  assert.deepEqual(marked, run(null));
});

test('deskModeOf keeps letInChecks only when true', () => {
  const item = { verdict: 'a', flags: 'b', done: 'c' };
  const sc = json('scenarios/ca12_visitor_tailgater_defend/scenario.json.erb');
  const episode = sc.social.awarenessEpisode;
  const items = deskModeOf(episode).items;
  assert.deepEqual(Object.keys(items).filter((id) => items[id].letInChecks), [CLIENT]);
  const other = structuredClone(episode);
  other.defend.deskMode.items = { x: { ...item, letInChecks: 'yes' } };
  assert.deepEqual(deskModeOf(other).items.x, item);
});

test('the shipped ca12 shells carry both lines, and the desk shells mark only the client', () => {
  for (const f of ['ca12_visitor_tailgater_defend', 'ca12_visitor_tailgater', 'test_ca12_fallback']) {
    const sc = json(`scenarios/${f}/scenario.json.erb`);
    const found = [];
    const marked = [];
    const walk = (o) => {
      if (!o || typeof o !== 'object') return;
      if (o.genuineCopy) found.push(o.genuineCopy);
      if (o.deskMode) marked.push(...Object.keys(o.deskMode.items).filter((id) => o.deskMode.items[id].letInChecks));
      Object.values(o).forEach(walk);
    };
    walk(sc);
    assert.ok(found.length >= 1, f);
    for (const c of found) {
      assert.equal(c.trustedCheckedLead, copy.trustedCheckedLead, f);
      assert.equal(c.trustedUncheckedLead, copy.trustedUncheckedLead, f);
    }
    assert.deepEqual(marked, f === 'test_ca12_fallback' ? [] : [CLIENT], f);
  }
});

test('the screen box has one wording without a mention, and it claims no missed chance', () => {
  const social = json('scenarios/ca12_visitor_tailgater/scenario.json.erb');
  const find = (o, key) => (o && typeof o === 'object')
    ? (o[key] !== undefined ? o[key] : Object.values(o).map(v => find(v, key)).find(v => v !== undefined))
    : undefined;
  const boxes = find(social, 'conceptPanel').filter(b => b.heading === 'Thandiwe\'s screen');
  const shown = (g) => boxes.filter(b => new Function('globalVars', `return (${b.condition});`)(g));
  const out = { kit_ca12_out: true, kit_ca12_sat: true };

  for (const choice of ['', 'silent', 'snoop', undefined]) {
    const hit = shown({ ...out, kit_ca12_screen_choice: choice });
    assert.equal(hit.length, 1);
    assert.doesNotMatch(hit[0].text, /when she came back|would have|\bYou\b/);
    assert.match(hit[0].text, /screen left open/);
  }
  const told = shown({ ...out, kit_ca12_screen_choice: 'mention' });
  assert.equal(told.length, 1);
  assert.match(told[0].text, /^You told Thandiwe/);

  const waiting = find(social, 'stepAwayWaiting');
  assert.match(waiting, /more to see in the studio/);
  assert.match(waiting, /I'm done out there/);
});
