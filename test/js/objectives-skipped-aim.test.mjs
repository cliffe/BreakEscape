// An aim closed by skipTask (every shown task skipped, none done) reads as skipped in the
// Objectives panel: dash icon, aim-skipped class, no completion tick. A genuinely completed aim
// (or one with any task done) keeps the tick. jsdom, real module.
// Run with: node --test test/js/objectives-skipped-aim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true, writable: true });
Object.defineProperty(window, 'innerHeight', { value: 720, configurable: true, writable: true });
const { ObjectivesPanel } = await import(pathToFileURL(join(root, 'js/ui/objectives-panel.js')).href);

const t = (taskId, status) => ({ taskId, title: `Task ${taskId}`, status });
const aims = [
  { aimId: 'skipped', title: 'Skipped aim', status: 'completed', tasks: [t('s1', 'skipped'), t('s2', 'skipped'), t('s3', 'locked')] },
  { aimId: 'mixed', title: 'Mixed aim', status: 'completed', tasks: [t('m1', 'completed'), t('m2', 'skipped')] },
  { aimId: 'done', title: 'Done aim', status: 'completed', tasks: [t('d1', 'completed'), t('d2', 'completed')] },
  { aimId: 'open', title: 'Open aim', status: 'active', tasks: [t('o1', 'skipped'), t('o2', 'active')] },
  { aimId: 'openlocked', title: 'Open aim with a locked task', status: 'active', tasks: [t('l1', 'skipped'), t('l2', 'locked')] },
  { aimId: 'empty', title: 'Empty aim', status: 'completed', tasks: [] },
];

test('aimClosedBySkip: only a completed aim whose shown tasks are all skipped', () => {
  const by = Object.fromEntries(aims.map((a) => [a.aimId, ObjectivesPanel.aimClosedBySkip(a)]));
  assert.deepEqual(by, { skipped: true, mixed: false, done: false, open: false, openlocked: false, empty: false });
  assert.equal(ObjectivesPanel.aimClosedBySkip(null), false);
});

test('the rendered row: dash and aim-skipped for a skip-closed aim, tick for a done one', () => {
  document.body.innerHTML = '';
  window.getTutorialManager = undefined;
  const p = new ObjectivesPanel({ addListener() {}, removeListener() {}, getActiveAims: () => aims });
  const row = (id) => p.container.querySelector(`[data-aim-id="${id}"]`);
  const icon = (id) => row(id).querySelector('.aim-icon').textContent;
  assert.equal(icon('skipped'), '–');
  assert.ok(row('skipped').classList.contains('aim-skipped'));
  assert.ok(!row('skipped').classList.contains('aim-completed'), 'no completion styling');
  assert.equal(icon('mixed'), '✓');
  assert.ok(row('mixed').classList.contains('aim-completed'));
  assert.equal(icon('done'), '✓');
  assert.equal(icon('open'), '◆');
  assert.equal(icon('openlocked'), '◆', 'an active aim is never skip-closed, whatever its shown tasks');
  assert.equal(icon('empty'), '✓');
  p.destroy();
});

test('css: the skipped aim is grey and struck, with no radius or smooth font', () => {
  const css = readFileSync(join(root, 'css/objectives.css'), 'utf8');
  const block = css.match(/\.aim-skipped \.aim-header \{[^}]*\}/)?.[0] || '';
  assert.match(block, /color: #888/);
  assert.match(css, /\.aim-skipped \.aim-title \{\s*text-decoration: line-through/);
  assert.doesNotMatch(block, /radius/);
});

test('css: the themed skipped aim uses the dim text token, like skipped task rows', () => {
  const css = readFileSync(join(root, 'css/ui-themes.css'), 'utf8');
  const rule = css.match(/\[data-ui-theme\] \.aim-skipped \.aim-header \{[^}]*\}/)?.[0] || '';
  assert.match(rule, /color: var\(--ui-text-dim\)/);
  const base = readFileSync(join(root, 'css/objectives.css'), 'utf8').match(/\.aim-skipped \.aim-header \{[^}]*\}/)?.[0] || '';
  assert.doesNotMatch(base, /opacity/);
});
