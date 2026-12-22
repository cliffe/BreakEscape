// Story mode display setting: a default, window.beStoryMode follows it, the KO card link uses textContent and
// turns it on, and the menu row exists. Run with: bin/test-js test/js/display-settings-story-mode.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
globalThis.window = { location: { search: '' }, dispatchEvent: () => {} };
globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o?.detail; } };
globalThis.document = { documentElement: { dataset: {} } };
const ds = await import('data:text/javascript;base64,' + Buffer.from(read('ui/display-settings.js')).toString('base64'));

test('storyMode has a default of false and window.beStoryMode follows it', () => {
  assert.equal(ds.DEFAULTS.storyMode, false);
  assert.equal(window.beStoryMode, false);
  ds.updateDisplaySettings({ storyMode: true });
  assert.equal(window.beStoryMode, true);
  assert.equal(ds.getDisplaySettings().storyMode, true);
  assert.equal(JSON.parse(store.be_display_settings).storyMode, true);
  ds.updateDisplaySettings({ storyMode: false });
  assert.equal(window.beStoryMode, false);
});

test('window.beSetStoryMode turns it on for the KO card link', () => {
  window.beSetStoryMode(true);
  assert.equal(window.beStoryMode, true);
  window.beSetStoryMode(false);
  assert.equal(window.beStoryMode, false);
});

test('the KO card link is set with textContent, never innerHTML; the menu has the row and resets it', () => {
  const over = read('ui/game-over-screen.js');
  assert.match(over, /storyLink\.textContent = STORY_LINK_TEXT/);
  assert.doesNotMatch(over.slice(over.indexOf('const storyLink'), over.indexOf('this.overlay.appendChild(storyLink)')), /innerHTML/);
  const menu = read('ui/game-menu.js');
  assert.match(menu, /data-setting="storyMode"/);
  assert.match(menu, /updateDisplaySettings\(\{ \.\.\.DEFAULTS, atmosphereOff: \[\] \}\)/);   // Reset takes every value, storyMode included, from DEFAULTS
});
