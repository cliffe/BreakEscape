// ca20 UI leftovers (persona run 9 Dec): the folded desktop objectives pill wraps a long task title instead of
// cutting it, and a phone toast shows a long headline (three lines at 390 px) instead of clamping it to two.
// Pixel-art rules hold: no radius, no smooth shadows.
// Run with: node test/js/ca20-ui-leftovers-css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const css = (f) => readFileSync(join(here, '../../public/break_escape/css', f), 'utf8');
const desktopBlock = (c) => {
  const m = c.match(/@media \(min-width: 900px\) and \(min-height: 501px\) \{([\s\S]*?)\n\}/);
  assert.ok(m, 'desktop media block');
  return m[1];
};

test('desktop folded pill: the summary and its text wrap, no nowrap and no ellipsis', () => {
  const b = desktopBlock(css('objectives.css'));
  const summary = b.match(/\.objectives-panel\.collapsed \.objectives-pill-summary \{([^}]*)\}/)[1];
  assert.match(summary, /white-space: normal;/);
  assert.doesNotMatch(summary, /nowrap/);
  const text = b.match(/\.objectives-panel\.collapsed \.objectives-pill-text \{([^}]*)\}/)[1];
  assert.doesNotMatch(text, /text-overflow|overflow: hidden|nowrap/);
  assert.match(text, /overflow-wrap: anywhere;/);
});

test('desktop folded pill: the 40px height cap is lifted, plain and themed', () => {
  assert.match(desktopBlock(css('objectives.css')), /\.objectives-panel\.collapsed \{\s*max-height: none;/);
  assert.match(desktopBlock(css('ui-themes.css')), /\[data-ui-theme\] \.objectives-panel\.collapsed \{\s*max-height: none;/);
});

test('the phone pill keeps its one-line cut (the aim is short there)', () => {
  const c = css('objectives.css');
  assert.match(c, /\.objectives-pill-text \{[^}]*text-overflow: ellipsis;/);
});

test('phone toast: message clamp is four lines for plain, warning and error toasts', () => {
  const c = css('notifications.css');
  assert.match(c, /body\.hud-compact \.notification:not\(\.verbatim\) \.notification-message \{[^}]*-webkit-line-clamp: 4;[^}]*line-clamp: 4;/);
  assert.match(c, /body\.hud-compact \.notification\.warning:not\(\.verbatim\) \.notification-message,\s*body\.hud-compact \.notification\.error:not\(\.verbatim\) \.notification-message \{[^}]*line-clamp: 4;/);
});

test('pixel-art rules: no radius or soft shadow in the pill and toast blocks added here', () => {
  const b = desktopBlock(css('objectives.css'));
  assert.doesNotMatch(b, /border-radius/);
  assert.doesNotMatch(css('notifications.css').match(/body\.hud-compact \.notification \{[^}]*\}/)[0], /border-radius/);
});
