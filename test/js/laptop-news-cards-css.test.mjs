// The laptop's "What's new" cards: no word is broken to fit a narrow column. Their layout is measured
// in a browser by laptop-news-cards-layout.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/container-minigame.css', import.meta.url), 'utf8');

test('card titles and lines break between words', () => {
  const rule = css.match(/\.laptop-card-name,\s*\.laptop-card-line\s*\{([^}]*)\}/)[1];
  assert.doesNotMatch(rule, /anywhere|break-all/);
  assert.match(rule, /overflow-wrap:\s*break-word/);   // still never over the edge
});
