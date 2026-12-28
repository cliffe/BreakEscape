// The icon board's validator rules (icon board plan 2.3, packet B2): DL1 accepting the new nudge values, boardView
// and countTip; DL45 (icon ids, files and `short`; duplicate icons on clues and slots; rules the board cannot draw;
// markedAtLeast with showMarked false; not-has on a two-clue exactlyOne slot; clues with no icon, slots with no icon; afterTip with countTip false); DL21 an
// error under icons. Built on the clean fixture test/js/fixtures/social_deduction/good/ (as validator-social-deduction
// does), copied into a temp repo_root that gets an icon folder of empty placeholder files.
// Run with: bin/test-js test/js/validator-social-deduction-icons.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = 'test/js/fixtures/social_deduction';
const ICON_DIR = 'public/break_escape/assets/icons/deduction';
const load = (name) => JSON.parse(readFileSync(join(root, FIX, name, 'scenario.json'), 'utf8'));
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

const ICONS = ['door', 'door-open', 'phone', 'phone-off', 'fist', 'fist-open', 'slot-where', 'slot-device', 'slot-want',
  'suspect-guilty', 'magnifier'];

// cases: [{ json, fixture, icons: false | [names] }] -> issue lists, in one Ruby process
function lintAll(cases) {
  const temps = cases.map((c) => {
    const tmp = mkdtempSync(join(tmpdir(), 'ded-icons-'));
    const dir = join(tmp, FIX, c.fixture || 'good');
    mkdirSync(dirname(dir), { recursive: true });
    cpSync(join(root, FIX, c.fixture || 'good'), dir, { recursive: true });
    if (c.icons !== false) {
      mkdirSync(join(tmp, ICON_DIR), { recursive: true });
      for (const n of c.icons || ICONS) writeFileSync(join(tmp, ICON_DIR, `${n}.png`), '');
    }
    return [tmp, dir];
  });
  try {
    const input = cases.map((c, i) => ({ json: c.json, root: temps[i][0], dir: temps[i][1] }));
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      out = JSON.parse($stdin.read).map { |c| ValidateSocial.check(c['json'], repo_root: c['root'], valid_item_types: nil, scenario_dir: c['dir']) }
      puts JSON.generate(out)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(input), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  } finally {
    temps.forEach(([tmp]) => rmSync(tmp, { recursive: true, force: true }));
  }
}

const ded = (j) => j.social.deduction;
// The clean fixture dressed for the icon board: every clue and slot has its own icon.
const dressed = (f = () => {}) => {
  const j = load('good');
  const d = ded(j);
  d.boardView = 'icons';
  const clueIcons = { access_out_of_role: 'door', access_in_role: 'door-open', personal_device: 'phone',
    no_personal_device: 'phone/none', grievance: 'fist', no_grievance: 'fist/none' };
  for (const [id, icon] of Object.entries(clueIcons)) d.clues[id].icon = icon;
  const slotIcons = { access: 'slot-where', device: 'slot-device', grievance: 'slot-want' };
  for (const s of d.slots) s.icon = slotIcons[s.id];
  f(j, d);
  return j;
};
const errs = (issues, n) => issues.filter((s) => s.startsWith('❌') && s.includes(`DL${n}: `));
const warns = (issues, n) => issues.filter((s) => s.startsWith('⚠️') && s.includes(`DL${n}: `));
const has = (list, sub) => assert.ok(list.some((s) => s.includes(sub)), `'${sub}' missing in:\n${list.join('\n')}`);

test('the dressed fixture raises no issue of any kind', { skip }, () => {
  const [issues] = lintAll([{ json: dressed() }]);
  assert.deepEqual(issues, []);
});

test('DL1: nudge accepts afterTip and afterFull; boardView and countTip are checked', { skip }, () => {
  const r = lintAll([
    { json: dressed((j, d) => { d.nudge = 'afterTip'; }) },
    { json: dressed((j, d) => { d.nudge = 'afterFull'; }) },
    { json: dressed((j, d) => { d.nudge = 'later'; }) },
    { json: dressed((j, d) => { d.boardView = 'pictures'; }) },
    { json: dressed((j, d) => { d.countTip = 'yes'; }) },
    { json: dressed((j, d) => { d.countTip = false; d.nudge = false; }) },
  ]);
  assert.deepEqual(errs(r[0], 1), []);
  assert.deepEqual(errs(r[1], 1), []);
  has(errs(r[2], 1), "'nudge' must be true, false, \"summary\", \"afterTip\" or \"afterFull\"");
  has(errs(r[3], 1), "'boardView' must be \"icons\" or \"text\"");
  has(errs(r[4], 1), "'countTip' must be true or false");
  assert.deepEqual(errs(r[5], 1), []);
});

test('DL45: icon ids, files and short are checked wherever authored (also under the text view)', { skip }, () => {
  const text = (f) => dressed((j, d) => { d.boardView = 'text'; f(j, d); });
  const r = lintAll([
    { json: text((j, d) => { d.clues.grievance.icon = 'Fist'; }) },
    { json: text((j, d) => { d.clues.grievance.icon = 'no-such-icon'; }) },
    { json: text((j, d) => { d.slots[0].icon = 'slot-where/none'; }) },
    { json: text((j, d) => { d.clues.grievance.short = 'a caption well over sixteen'; }) },
    { json: text((j, d) => { d.clues.grievance.short = '<b>hi</b>'; }) },
    { json: text((j, d) => { d.slots[1].short = ''; }) },
    { json: text((j, d) => { d.clues.grievance.short = 'Grievance'; d.slots[0].short = 'Where'; d.profiles[0].icon = 'suspect-guilty'; }) },
    { json: text((j, d) => { d.clues.grievance.icon = 'no-such-icon'; }), icons: false },
    { json: text((j, d) => { d.profiles[0].icon = 'fist/none'; }) },
  ]);
  has(errs(r[0], 45), "clue 'grievance' icon \"Fist\" must be a file name");
  has(errs(r[1], 45), "clue 'grievance' icon 'no-such-icon' is not a file in");
  has(errs(r[2], 45), "slot 'access' icon 'slot-where/none': /none is for authored negative clues only");
  has(errs(r[3], 45), "clue 'grievance' short 'a caption well over sixteen' is 27 characters; the most is 16");
  has(errs(r[4], 45), "short '<b>hi</b>' must be plain text");
  has(errs(r[5], 45), "slot 'device' short must be a non-empty plain-text string");
  assert.deepEqual(errs(r[6], 45), [], 'a short of exactly plain words is clean');
  assert.deepEqual(errs(r[7], 45), [], 'no icon folder yet (art not landed): names are not checked against files');
  has(errs(r[8], 45), "profile 'insider' icon 'fist/none': /none is for authored negative clues only");
});

test('DL45: one icon on two clues or two slots is an error under icons; /none is its own icon', { skip }, () => {
  const r = lintAll([
    { json: dressed((j, d) => { d.clues.no_grievance.icon = 'fist'; }) },
    { json: dressed((j, d) => { d.slots[2].icon = 'slot-where'; }) },
    { json: dressed((j, d) => { d.clues.no_grievance.icon = 'fist/none'; d.clues.grievance.icon = 'fist'; }) },
    { json: dressed((j, d) => { d.boardView = 'text'; d.clues.no_grievance.icon = 'fist'; }) },
    { json: dressed((j, d) => { d.slots[2].icon = 'fist'; }) },
  ]);
  has(errs(r[0], 45), "clues 'grievance' and 'no_grievance' share the icon 'fist'");
  has(errs(r[1], 45), "slots 'access' and 'grievance' share the icon 'slot-where'");
  assert.deepEqual(errs(r[2], 45), []);
  assert.deepEqual(errs(r[3], 45), [], 'the text view does not error on a shared icon');
  assert.deepEqual(errs(r[4], 45), [], 'a slot and a clue may share a file (they are different lists)');
});

test('DL45: a clue with no icon is an error under icons (the case would fall back to text); a slot with none warns; the text view neither', { skip }, () => {
  const r = lintAll([
    { json: dressed((j, d) => { delete d.clues.grievance.icon; delete d.slots[0].icon; }) },
    { json: dressed((j, d) => { d.boardView = 'text'; delete d.clues.grievance.icon; }) },
  ]);
  has(errs(r[0], 45), "clue 'grievance' has no icon");
  has(errs(r[0], 45), 'fall back to the text view');
  has(warns(r[0], 45), "slot 'access' has no icon");
  assert.deepEqual(errs(r[1], 45), []);
  assert.deepEqual(warns(r[1], 45), []);
});

test('DL45: nudge afterTip with countTip false warns (the ready chip could never appear)', { skip }, () => {
  const r = lintAll([
    { json: dressed((j, d) => { d.nudge = 'afterTip'; d.countTip = false; }) },
    { json: dressed((j, d) => { d.nudge = 'afterTip'; d.countTip = true; }) },
    { json: dressed((j, d) => { d.nudge = 'afterTip'; }) },
    { json: dressed((j, d) => { d.nudge = 'afterFull'; d.countTip = false; }) },
  ]);
  has(warns(r[0], 45), 'the ready chip never appears');
  for (const i of [1, 2, 3]) assert.deepEqual(warns(r[i], 45), [], `case ${i}`);
});

test('DL45: a rule outside the key grammar is an error under icons only', { skip }, () => {
  const rule = (x) => (j, d) => { d.profiles[0].rule = x; };
  const H = (c) => ({ has: c });
  const r = lintAll([
    { json: dressed(rule({ all: [H('access_out_of_role'), { any: [H('personal_device'), { all: [H('grievance'), { not: H('no_grievance') }] }] }] })) },
    { json: dressed(rule({ any: [H('personal_device'), { all: [H('grievance'), { not: H('no_grievance') }] }] })) },
    { json: dressed(rule({ not: { all: [H('grievance'), H('personal_device')] } })) },
    { json: dressed(rule({ all: [H('access_out_of_role'), { any: [H('personal_device'), { any: [H('grievance'), H('no_grievance')] }] }] })) },
    { json: dressed(rule({ all: [H('access_out_of_role'), { all: [H('personal_device'), { any: [H('grievance')] }] }] })) },
    { json: dressed(rule({ any: [H('personal_device'), { any: [H('grievance')] }] })) },
    { json: dressed((j, d) => { d.boardView = 'text'; d.profiles[0].rule = { not: { all: [H('grievance'), H('personal_device')] } }; }) },
    { json: dressed(rule({ all: [{ markedAtLeast: 1 }, H('grievance')] })) },
  ]);
  for (const i of [0, 1, 7]) assert.deepEqual(errs(r[i], 45), [], `rule ${i}: ${r[i].join('\n')}`);
  for (const i of [2, 3, 4, 5]) has(errs(r[i], 45), "profile 'insider' rule is outside what the icon board can draw");
  assert.deepEqual(errs(r[6], 45), [], 'the text view draws any rule');
});

test('DL45: atLeast and not atLeast are lines the icon board draws', { skip }, () => {
  const rule = (x) => (j, d) => { d.profiles[0].rule = x; };
  const H = (c) => ({ has: c });
  const AL = { atLeast: { n: 2, of: ['grievance', 'personal_device', 'access_out_of_role'] } };
  const r = lintAll([
    { json: dressed(rule(AL)) },
    { json: dressed(rule({ all: [H('grievance'), AL] })) },
    { json: dressed(rule({ any: [H('grievance'), { all: [AL, H('personal_device')] }] })) },
    { json: dressed(rule({ all: [H('grievance'), { not: AL }] })) },
    { json: dressed(rule({ atLeast: { n: 0, of: ['grievance'] } })) },
  ]);
  for (const i of [0, 1, 2, 3]) assert.deepEqual(errs(r[i], 45), [], `rule ${i}: ${r[i].join('\n')}`);
  assert.ok(r[4].some((s) => s.startsWith('❌')), 'a malformed atLeast is still refused');
});

test('DL45: markedAtLeast with showMarked false is an error under icons', { skip }, () => {
  const marked = (f) => dressed((j, d) => { d.profiles[0].rule = { all: [{ markedAtLeast: 1 }, { has: 'grievance' }] }; f(d); });
  const r = lintAll([
    { json: marked((d) => { d.showMarked = false; }) },
    { json: marked((d) => { d.showMarked = true; }) },
    { json: marked((d) => { delete d.showMarked; }) },
    { json: marked((d) => { d.showMarked = false; d.boardView = 'text'; }) },
    { json: dressed((j, d) => { d.showMarked = false; }) },
  ]);
  has(errs(r[0], 45), "profile 'insider' rule uses markedAtLeast but showMarked is false");
  for (const i of [1, 2, 3, 4]) assert.deepEqual(errs(r[i], 45), [], `case ${i}`);
});

test('showMarked "key": fine under icons with a marked clue; DL14 with no marked clue; DL45 outside the icon view', { skip }, () => {
  const sm = (k) => (m) => m.filter((s) => s.includes(`DL${k}: `) && s.includes('showMarked'));
  const r = lintAll([
    { json: dressed((j, d) => { d.showMarked = 'key'; d.clues.grievance.marked = true; }) },
    { json: dressed((j, d) => { d.showMarked = 'key'; }) },
    { json: (() => { const j = load('good'); ded(j).showMarked = 'key'; ded(j).clues.grievance.marked = true; return j; })() },
    { json: dressed((j, d) => { d.showMarked = 'key'; d.clues.grievance.marked = true; d.profiles[0].rule = { all: [{ markedAtLeast: 1 }, { has: 'grievance' }] }; }) },
  ]);
  assert.deepEqual([...sm(14)(r[0]), ...sm(45)(r[0])], [], r[0].join('\n'));
  has(errs(r[1], 14), "deduction 'showMarked' is \"key\" but no clue is marked: true");
  has(errs(r[2], 45), "deduction 'showMarked' is \"key\" but boardView is not \"icons\"");
  assert.deepEqual(sm(14)(r[2]), []);
  assert.deepEqual(errs(r[3], 45).filter((s) => /markedAtLeast|showMarked/.test(s)), [], 'the key star makes a markedAtLeast rule readable');
});

test('DL45: not has X on a two-clue exactlyOne slot warns; a oneOrMore slot and the text view do not', { skip }, () => {
  const not = (c) => (j, d) => { d.profiles[0].rule = { all: [{ has: 'access_out_of_role' }, { not: { has: c } }] }; };
  const r = lintAll([
    { json: dressed(not('no_grievance')) },
    { json: dressed((j, d) => { not('no_grievance')(j, d); d.slots[2].perSuspect = 'oneOrMore'; }) },
    { json: dressed((j, d) => { not('no_grievance')(j, d); d.boardView = 'text'; }) },
  ]);
  has(warns(r[0], 45), "profile 'insider' says not 'no_grievance', but slot 'grievance' is exactlyOne with one other clue ('grievance')");
  assert.deepEqual(warns(r[1], 45), []);
  assert.deepEqual(warns(r[2], 45), []);
});

test('DL21: the cell layout giving the guilty away is a warning in the text view and an error under icons', { skip }, () => {
  const lay = (view) => {
    const j = load('layout');
    if (view) ded(j).boardView = view;
    return j;
  };
  const [text, icons] = lintAll([{ fixture: 'layout', json: lay('text'), icons: false }, { fixture: 'layout', json: lay('icons') }]);
  has(warns(text, 21), "every guilty suspect has more 'device' cells than every innocent");
  assert.deepEqual(errs(text, 21), []);
  has(errs(icons, 21), "every guilty suspect has more 'device' cells than every innocent");
  assert.deepEqual(warns(icons, 21), []);
});
