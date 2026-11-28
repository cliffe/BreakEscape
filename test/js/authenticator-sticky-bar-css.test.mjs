// The Authenticator's only close control (.se-overlay-close) sits in .auth-bar, inside the scrolling
// .auth-root. After the approval the scene scrolls the banner into view, which used to carry the bar
// (and the X) out of sight. The bar must stay pinned, with a solid fill, and the banner must stop
// below it. CSS-only check; the live proof lives in tools/playtest/ca0_proofs/ca03-full-openbook-proof.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css/authenticator-minigame.css'), 'utf8');
const rule = (sel) => {
    const m = css.match(new RegExp(`(?:^|\\n)${sel.replace(/\./g, '\\.')}\\s*\\{([^}]*)\\}`));
    assert.ok(m, `rule ${sel} exists`);
    return m[1];
};

test('root scrolls, bar is sticky with a solid background and no radius', () => {
    assert.match(rule('.auth-root'), /overflow-y:\s*auto/);
    assert.match(rule(".auth-root"), /calc\(100vh - 140px\)/);
    const bar = rule('.auth-bar');
    assert.match(bar, /position:\s*sticky/);
    assert.match(bar, /top:\s*-12px/);
    assert.match(bar, /background-color:\s*#[0-9a-f]{6}\b/i);
    assert.doesNotMatch(bar, /border-radius:\s*[1-9]/);
});

test('the scene scrolls the panel, not the frame (no Element.scrollIntoView)', () => {
    const js = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/minigames/authenticator/authenticator-minigame.js'), 'utf8');
    assert.doesNotMatch(js, /\.scrollIntoView\??\./);
    assert.match(js, /_scrollBannerIntoView\(\)/);
});
