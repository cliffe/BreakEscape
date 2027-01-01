// A phone held upright lets a notification grow to five lines (four on a shorter screen). Static rule
// check only. Run with: node test/js/notifications-phone-lines-css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/notifications.css', import.meta.url), 'utf8');

for (const [height, lines] of [[660, 4], [760, 5]]) {
    test(`portrait, ${height}px high or more: up to ${lines} lines, short cards untouched`, () => {
        const at = css.indexOf(`@media (orientation: portrait) and (min-height: ${height}px)`);
        assert.ok(at >= 0);
        const block = css.slice(at, css.indexOf('\n}', at));
        // :not() chain outranks the two-line rule and the three-line warning/error rule
        assert.ok(block.includes('body.hud-compact .notification:not(.verbatim):not(.whole):not(.brief):not(.placed-over-panel) .notification-message {'));
        assert.ok(block.includes(`-webkit-line-clamp: ${lines};`));
        assert.doesNotMatch(block.slice(block.indexOf('{') + 1), /font|padding|height:/);
    });
}
