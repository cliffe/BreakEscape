// E6 (a): phone toasts must not take taps meant for the world. The toast body is
// pointer-events none; only its X, its Open control and Clear all take pointers. The test bridge's
// blocking-UI check ignores the bark containers. The stack cap stays (3 visible, 4 shared).
// Run with: node --test test/js/e6-toast-pointer-events.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const css = readFileSync(join(root, 'css/npc-barks.css'), 'utf8');
const barksJs = readFileSync(join(root, 'js/systems/npc-barks.js'), 'utf8');
const stateJs = readFileSync(join(root, 'js/systems/test-bridge/state.js'), 'utf8');

const rule = (selector) => {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = css.match(new RegExp(`(?:^|\\n)${esc}\\s*\\{([^}]*)\\}`));
  return m ? m[1] : null;
};

test('the phone toast body takes no pointer events', () => {
  const body = rule('.npc-bark--phone');
  assert.ok(body, 'rule exists');
  assert.match(body, /pointer-events:\s*none/);
  assert.doesNotMatch(body, /pointer-events:\s*auto/);
});

test('the X, the Open control and Clear all still take pointers', () => {
  assert.match(rule('.npc-bark-dismiss'), /pointer-events:\s*auto/);
  assert.match(rule('.npc-bark-open'), /pointer-events:\s*auto/);
  assert.match(rule('.npc-bark-clear-all'), /pointer-events:\s*auto/);
});

test('the Open control is pixel art: 2px border, GNF, no radius', () => {
  const r = rule('.npc-bark-open');
  assert.match(r, /border:\s*2px solid/);
  assert.match(r, /GNF/);
  assert.doesNotMatch(r, /border-radius/);
});

test('the toast builds an Open control that opens the thread, and hover pauses from the controls', () => {
  assert.match(barksJs, /className = 'npc-bark-open'/);
  assert.match(barksJs, /openBtn\.addEventListener\('click'/);
  assert.match(barksJs, /openBtn\.addEventListener\('mouseenter'/);
});

test('the dismiss button is declared before its listeners use it (live proof caught a missing declaration)', () => {
  const decl = barksJs.indexOf("const dismissBtn = document.createElement('button')");
  const use = barksJs.indexOf('dismissBtn.addEventListener');
  assert.ok(decl > 0 && use > decl);
  const odecl = barksJs.indexOf("const openBtn = document.createElement('button')");
  assert.ok(odecl > 0 && barksJs.indexOf('openBtn.addEventListener') > odecl);
});

test('detectBlockingUi ignores bark toast containers', () => {
  assert.match(stateJs, /npc-bark-container/);
  assert.match(stateJs, /npc-speech-container/);
  const fn = stateJs.slice(stateJs.indexOf('export function detectBlockingUi'));
  assert.match(fn, /isBarkToastEl/);
});

test('the stack cap stays at 3 visible texts, 4 across both lanes', async () => {
  const lifetime = await import(pathToFileURL(join(root, 'js/systems/bark-lifetime.js')).href);
  assert.equal(lifetime.MAX_VISIBLE_BARKS, 3);
  assert.equal(lifetime.barkMaxVisible(0), 3);
  assert.equal(lifetime.barkMaxVisible(3), 1);
  // five stacked texts: the oldest two are closed early, the newest three stay
  const barks = Array.from({ length: 5 }, () => ({ height: 40 }));
  assert.equal(lifetime.barksToTrim(barks, Infinity, { maxVisible: 3 }), 2);
});
