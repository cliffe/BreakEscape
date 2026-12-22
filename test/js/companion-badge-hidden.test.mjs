// The unread badge sits in the Guide button, not the panel. A class rule that
// sets `display` beats the browser's own [hidden] rule, so it needs its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/companion.css', import.meta.url), 'utf8');

test('an empty unread badge is not drawn', () => {
  const rule = css.match(/^\.be-companion-badge\[hidden\]\s*\{([^}]*)\}/m);
  assert.ok(rule, 'companion.css has a rule for .be-companion-badge[hidden]');
  assert.match(rule[1], /display:\s*none/);
});
