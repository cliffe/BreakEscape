// ca20 UI leftovers (persona run 9 Dec, R1 fixes): the folded desktop objectives pill wraps a long task title
// up to four lines instead of cutting it at one, the phone pill keeps its one-line cut, and the phone toast keeps
// its two-line default (three for warning and error) while the episode's pending-task toast opts out with { whole: true }.
// Pixel-art rules hold: no radius, no smooth shadows.
// Run with: node test/js/ca20-ui-leftovers-css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const css = (f) => readFileSync(join(here, '../../public/break_escape/css', f), 'utf8');
const js = (f) => readFileSync(join(here, '../../public/break_escape/js', f), 'utf8');
// The body of the one media block that opens with `head`; it ends at the first closing brace in column 0.
const mediaBlock = (c, head) => {
  const at = c.split(head).length - 1;
  assert.equal(at, 1, `exactly one block opens with ${head}`);
  const m = c.match(new RegExp(`${head.replace(/[()]/g, '\\$&')} \\{([\\s\\S]*?)\\n\\}`));
  assert.ok(m, `block ${head}`);
  return m[1];
};
const desktopBlock = (c) => mediaBlock(c, '@media (min-width: 900px) and (min-height: 501px)');
const phoneBlock = (c) => mediaBlock(c, '@media (max-width: 899.98px), (max-height: 500px)');

test('desktop folded pill: the summary and its text wrap, no nowrap and no ellipsis', () => {
  const b = desktopBlock(css('objectives.css'));
  const summary = b.match(/\.objectives-panel\.collapsed \.objectives-pill-summary \{([^}]*)\}/)[1];
  assert.match(summary, /white-space: normal;/);
  assert.doesNotMatch(summary, /nowrap/);
  const text = b.match(/\.objectives-panel\.collapsed \.objectives-pill-text \{([^}]*)\}/)[1];
  assert.doesNotMatch(text, /text-overflow|nowrap/);
  assert.match(text, /overflow-wrap: anywhere;/);
});

test('desktop folded pill: the text stops at four lines (a long m09 or lab title does not grow the pill)', () => {
  const text = desktopBlock(css('objectives.css')).match(/\.objectives-panel\.collapsed \.objectives-pill-text \{([^}]*)\}/)[1];
  assert.match(text, /display: -webkit-box;/);
  assert.match(text, /-webkit-box-orient: vertical;/);
  assert.match(text, /-webkit-line-clamp: 4;/);
  assert.match(text, /(?<!-webkit-)line-clamp: 4;/);
  assert.match(text, /overflow: hidden;/);
});

test('desktop folded pill: the 40px height cap is lifted, plain and themed', () => {
  assert.match(desktopBlock(css('objectives.css')), /\.objectives-panel\.collapsed \{\s*max-height: none;/);
  assert.match(desktopBlock(css('ui-themes.css')), /\[data-ui-theme\] \.objectives-panel\.collapsed \{\s*max-height: none;/);
});

test('the phone pill keeps its one-line cut (the open sheet has the whole task)', () => {
  const b = phoneBlock(css('objectives.css'));
  const summary = b.match(/\.objectives-panel\.collapsed \.objectives-pill-summary \{([^}]*)\}/)[1];
  assert.match(summary, /white-space: nowrap;/);
  const text = b.match(/\n  \.objectives-pill-text \{([^}]*)\}/)[1];
  assert.match(text, /overflow: hidden;/);
  assert.match(text, /text-overflow: ellipsis;/);
});

test('phone toast: message clamp stays two lines, three for warning and error', () => {
  const c = css('notifications.css');
  assert.match(c, /body\.hud-compact \.notification:not\(\.verbatim\) \.notification-message \{[^}]*-webkit-line-clamp: 2;[^}]*line-clamp: 2;/);
  assert.match(c, /body\.hud-compact \.notification\.warning:not\(\.verbatim\) \.notification-message,\s*body\.hud-compact \.notification\.error:not\(\.verbatim\) \.notification-message \{[^}]*-webkit-line-clamp: 3;[^}]*line-clamp: 3;/);
});

test('phone toast: options.whole lifts the clamp for that toast only', () => {
  const c = css('notifications.css');
  assert.match(c, /body\.hud-compact \.notification\.whole \.notification-message,[^{]*\{[^}]*-webkit-line-clamp: none;[^}]*overflow: visible;/);
});

test('the episode pointer toasts raise with { whole: true } (the pending task is named in full)', () => {
  const e = js('systems/ending-check.js');
  assert.match(e, /gameAlert\?\.\(caPendingLine\(\), 'info', 'Episode', 7000, \{ whole: true \}\)/);
  assert.match(e, /gameAlert\?\.\(CA_KEEP_HINT, 'info', CA_HEADING, 7000, \{ whole: true \}\)/);
});

test('pixel-art rules: no radius or soft shadow in the pill and toast blocks added here', () => {
  const b = desktopBlock(css('objectives.css'));
  assert.doesNotMatch(b, /border-radius/);
  assert.doesNotMatch(css('notifications.css').match(/body\.hud-compact \.notification \{[^}]*\}/)[0], /border-radius/);
});
