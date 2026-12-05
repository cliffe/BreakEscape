// The phone-frame Send bar offset matches the composer padding, and the reply board's action
// buttons are sticky. Run with: node test/js/ca-css-send-sticky.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css');
const strip = (f) => readFileSync(join(css, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('mail composer Send bar offset follows the composer vertical padding', () => {
    const mail = strip('mail-client-minigame.css');
    // Every composer rule that sets padding sets the matching custom property, and the bar's offset is its negative.
    const rules = [...mail.matchAll(/\.mail-composer \{([^}]*)\}/g)].map((m) => m[1]).filter((b) => /--mail-composer-pad-y/.test(b));
    assert.equal(rules.length, 2, 'base and short-window composer rules');
    for (const b of rules) {
        const v = /--mail-composer-pad-y: (\d+)px/.exec(b);
        assert.ok(v, 'custom property set to px');
        if (/padding: var\(/.test(b)) assert.match(b, /padding: var\(--mail-composer-pad-y\) 16px/);
        else assert.match(b, new RegExp(`padding: ${v[1]}px \\d+px`), 'padding-y equals the property');
    }
    const offsets = [...mail.matchAll(/\.mail-compose-send-bar \{[^}]*?position: sticky;\s*bottom: ([^;]+);/g)].map((m) => m[1].trim());
    assert.equal(offsets.length, 3, 'base, narrow and phone-frame rules');
    for (const o of offsets) assert.equal(o, 'calc(var(--mail-composer-pad-y, 16px) * -1)');
    assert.doesNotMatch(mail, /bottom: -8px/);
});

test('mail compose foot offsets use the padding variable', () => {
    const mail = strip('mail-client-minigame.css');
    const foots = [...mail.matchAll(/\.mail-compose-foot \{([^}]*)\}/g)].map((m) => m[1]).filter((b) => /bottom:/.test(b));
    assert.equal(foots.length, 2, 'base and short-window foot rules');
    for (const b of foots) {
        assert.match(b, /bottom: calc\(var\(--mail-composer-pad-y, 16px\) \* -1\)/);
        assert.match(b, /margin: auto -\d+px calc\(var\(--mail-composer-pad-y, 16px\) \* -1\)/);
    }
    assert.doesNotMatch(mail, /bottom: -1[06]px/);
});

test('reply board action bar is a full-width sticky bar, scroll-padded, with dvh sizing', () => {
    const er = strip('episode-runner.css');
    const m = /\.rb-body > \.rb-actions \{([^}]*)\}/.exec(er);
    assert.ok(m, 'sticky bar rule exists');
    assert.match(m[1], /position: sticky/);
    assert.match(m[1], /bottom: -12px/);
    assert.match(m[1], /margin: 12px -12px -12px/, 'spans the body width');
    assert.match(m[1], /border-top: 2px solid/);
    assert.match(m[1], /background-color: var\(--ui-surface-opaque/, 'opaque underlay: the raised surface is 96% alpha, rows must not show through');
    assert.doesNotMatch(m[1], /radius|shadow/);
    assert.doesNotMatch(er, /\.rb-body > \.rb-(send|submit|see|next|finish)\b/, 'buttons are no longer sticky themselves');
    const root = /\n\.rb-root \{([^}]*)\}/.exec(er)[1];
    assert.match(root, /scroll-padding-bottom: \d+px/);
    assert.match(root, /max-height: min\(calc\(100vh - 140px\), 760px\)/, 'vh fallback');
    assert.match(er, /@supports \(height: 100dvh\) \{\s*\.rb-root \{ max-height: min\(calc\(100dvh - 140px\), 760px\); \}/);
    assert.match(er, /\.rb-actions > \.rb-hint/);
});

test('reply board resets the global data-slot line-height from dusting.css', () => {
    const er = strip('episode-runner.css');
    assert.match(er, /\.rb-root \[data-slot\] \{ line-height: inherit; \}/);
    assert.match(er, /\.rb-log \{ display: block; \}/);
    assert.match(er, /\.rb-log \{ margin: 0 0 12px;/);
});
