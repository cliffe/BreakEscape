// The "Password hints" display setting: off by default, window.bePasswordHints follows it, saved in
// the browser, and the Display page has its row. Run with: node test/js/password-hints-setting.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const store = { be_display_settings: JSON.stringify({ passwordHints: true }) };
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
const events = [];
globalThis.window = { location: { search: '' }, dispatchEvent: (e) => events.push(e) };
globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o?.detail; } };
globalThis.document = { documentElement: { dataset: {} } };
const ds = await import('data:text/javascript;base64,' + Buffer.from(read('ui/display-settings.js')).toString('base64'));

test('a saved choice reaches window.bePasswordHints on load', () => {
  assert.equal(window.bePasswordHints, true);
});

test('off by default; a change is saved, announced and followed', () => {
  assert.equal(ds.DEFAULTS.passwordHints, false);
  ds.updateDisplaySettings({ ...ds.DEFAULTS });
  assert.equal(window.bePasswordHints, false);
  ds.updateDisplaySettings({ passwordHints: true });
  assert.equal(window.bePasswordHints, true);
  assert.equal(JSON.parse(store.be_display_settings).passwordHints, true);
  assert.equal(events.at(-1).type, 'be:display-settings-changed');
  assert.equal(events.at(-1).detail.passwordHints, true);
});

test('the Display page has the row under Story mode, binds it and explains it', () => {
  const menu = read('ui/game-menu.js');
  assert.match(menu, /<span>Password hints: show when a captured password fits<\/span>\s*<input type="checkbox" data-setting="passwordHints" \$\{s\.passwordHints \? 'checked' : ''\}>/);
  assert.ok(menu.indexOf('data-setting="passwordHints"') > menu.indexOf('data-setting="storyMode"'));
  assert.match(menu, /querySelectorAll\('input\[data-setting\]'\)[\s\S]{0,200}\[box\.dataset\.setting\]: box\.checked/);
  assert.match(menu, /Password hints marks the Captured passwords button AVAILABLE when one of them opens the lock in front of you\./);
});
