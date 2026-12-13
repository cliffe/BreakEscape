// The kiosk's Build step completes only when the landing page is attached (built), not on any
// normal close of the builder. Run with: node --test test/js/ca-build-gate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/episode-runner/episode-runner-minigame.js'), 'utf8');

// _pageBuilt is pure over (episode, globals, result): lift it out of the class source.
const m = src.match(/_pageBuilt\(result\) \{[\s\S]*?\n    \}\n/);
assert.ok(m, '_pageBuilt exists in the runner');
const pageBuilt = new Function(`return function ${m[0]}`)();
const ctx = (globals) => ({ episode: { attack: { landingPageId: 'sso_login' } }, globals });

test('an unattached close (null result, no record) does not count as built', () => {
    assert.equal(pageBuilt.call(ctx({}), null), false);
    assert.equal(pageBuilt.call(ctx({ se_landing_pages: { sso_login: { built: false } } }), null), false);
    assert.equal(pageBuilt.call(ctx({ se_landing_pages: {} }), { saved: false }), false);
});

test('an attach (saved result) or a built stored record counts as built', () => {
    assert.equal(pageBuilt.call(ctx({}), { saved: true }), true);
    assert.equal(pageBuilt.call(ctx({ se_landing_pages: { sso_login: { built: true } } }), null), true,
        'reopen then close with the page already attached keeps Build complete');
});

test('the build stage onComplete is gated on _pageBuilt', () => {
    assert.match(src, /isNormal\(success, result\) && this\._pageBuilt\(result\)\) this\._completeWhileAway\('build'\)/);
});
