// On a phone held sideways the ringing card is one slim row at the top: it can stay up until
// answered, so it must cover little, and Answer and Decline need a 44px tap size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css/phone-ring.css'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
const at = css.indexOf('@media (max-height: 500px) and (min-width: 600px)');
const block = css.slice(at, css.indexOf('\n}', at));
const rules = [...block.slice(block.indexOf('{') + 1).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]]);
const bodyOf = (end) => (rules.find(([sel]) => sel.endsWith(end)) || [])[1] || '';

test('the short-screen block is there', () => {
    assert.ok(at >= 0);
    assert.ok(rules.length > 0);
});

test('Answer and Decline sit side by side at 44px or more', () => {
    assert.match(bodyOf('.incoming-call-buttons'), /flex-direction:\s*row/);
    const height = Number(bodyOf(' button').match(/min-height:\s*(\d+)px/)?.[1]);
    assert.ok(height >= 44, `min-height ${height}`);
});

test('every short-screen rule leaves the hold and waiting pills alone', () => {
    for (const [sel] of rules) assert.ok(sel.includes('.incoming-call:not(.incoming-call-hold)'), sel);
});

test('the card keeps its spot at the bottom while a tutorial step is up', () => {
    for (const [sel, body] of rules) if (/\btop:/.test(body)) assert.ok(sel.includes(':not(.under-tutorial)'), sel);
});

test('a phone held upright also gets 44px buttons, and its pills are left alone', () => {
    const from = css.indexOf('@media (max-width: 599.98px)');
    assert.ok(from >= 0);
    const upright = css.slice(css.indexOf('{', from) + 1, css.indexOf('\n}', from));
    const found = [...upright.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]]);
    for (const [sel] of found) assert.ok(sel.includes('.incoming-call:not(.incoming-call-hold)'), sel);
    const height = Number(found.find(([sel]) => sel.endsWith(' button'))?.[1].match(/min-height:\s*(\d+)px/)?.[1]);
    assert.ok(height >= 44, `min-height ${height}`);
});

test('sideways, a waiting call under the tutorial prompt drops to one slim row at the foot', () => {
    const from = css.indexOf('@media (max-height: 500px) and (orientation: landscape)');
    assert.ok(from >= 0);
    const found = [...css.slice(css.indexOf('{', from) + 1, css.indexOf('\n}', from)).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .map(m => [m[1].trim(), m[2]]);
    // Only the waiting pill, and only while the prompt is up
    for (const [sel] of found) assert.ok(sel.startsWith('body:has(.tutorial-prompt-overlay)') && sel.includes('.incoming-call-waiting'), sel);
    assert.match(found.find(([sel]) => sel.includes('#phone-ring-layer:has('))?.[1] || '', /top:\s*auto;\s*bottom:\s*4px/);
});
