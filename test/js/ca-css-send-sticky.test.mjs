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

test('reply board action buttons are sticky and use no radius', () => {
    const er = strip('episode-runner.css');
    const m = /\.rb-body > \.rb-send,[^{]*\{([^}]*)\}/.exec(er);
    assert.ok(m, 'sticky rule exists');
    for (const cls of ['rb-send', 'rb-submit', 'rb-see', 'rb-next', 'rb-finish']) assert.ok(new RegExp(`\\.rb-body > \\.${cls}\\b`).test(er), cls);
    assert.match(m[1], /position: sticky/);
    assert.match(m[1], /bottom: -12px/);
    assert.doesNotMatch(m[1], /radius/);
});
