// The rogue AP's portal preview: laid out to show whole. Layout itself needs a browser; this
// holds the rules that do it. Run: node test/js/rogue-wifi-preview.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/rogue-ap.css', import.meta.url), 'utf8');
assert.match(css, /@media \(min-width: 700px\) \{\s*\.rogue-ap \.rogue-ap-pane:has\(> \.rogue-ap-preview\) \{\s*display: grid/);
assert.match(css, /\.rogue-ap-pane > \.rogue-ap-preview \{ grid-area: 1 \/ 2 \/ 4 \/ 3/);
assert.match(css, /\(max-width: 559px\) and \(min-height: 700px\) \{\s*\.rogue-ap\.device-frame \{ height: min\(calc\(100dvh - 32px\), 812px\)/);
assert.match(css, /\.rogue-ap-preview \.lpb-preview \{ min-height: 0/);
console.log('rogue-wifi-preview: all tests passed');
