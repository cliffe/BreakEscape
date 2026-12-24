// An upright phone: a long LOCATION must not wrap a row to two lines; the table scrolls sideways instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/ops-log-minigame.css', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
const at = css.indexOf('@media (max-width: 600px) and (min-height: 501px) {');
const upright = css.slice(at, css.indexOf('@media', at + 1));

test('upright phones: cells do not wrap and the columns grow to fit', () => {
    assert.ok(at >= 0);
    assert.match(upright, /\.ol-table \{ table-layout: auto;[^}]*\}/);
    assert.match(upright, /\.ol-cell:not\(\.ol-message-cell\) \{ white-space: nowrap; \}/);
});

test('wider screens keep the fixed, wrapping table', () => {
    assert.match(css.slice(0, at), /\.ol-table \{[^}]*table-layout: fixed/);
    assert.match(css.slice(0, at), /\.ol-cell \{[^}]*white-space: normal/);
});
