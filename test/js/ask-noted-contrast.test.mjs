/**
 * Live 5: "Noted as hearsay" on the phone is readable (4.5:1 or better) in every phone skin.
 * Reads the colours from phone-chat-minigame.css. Run: node test/js/ask-noted-contrast.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/phone-chat-minigame.css', import.meta.url), 'utf8');
const rule = (selector) => {
    const at = css.indexOf(`\n${selector} {`);
    assert.ok(at >= 0, `rule ${selector}`);
    return css.slice(at, css.indexOf('}', at));
};
const value = (selector, prop) => {
    const m = new RegExp(`[{;\\s]${prop}:\\s*([^;}]+)`).exec(rule(selector));
    assert.ok(m, `${prop} in ${selector}`);
    const v = m[1].trim();
    const ref = /^var\((--[a-z-]+)\)$/.exec(v);
    return ref ? value('.phone-social-theme', ref[1]) : v;
};
const lum = (hex) => {
    const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

const SKINS = [
    ['default', '.messages-container .ask-noted-text', '.phone-screen', 'background'],
    ['social', '.phone-social-theme .messages-container .ask-noted-text', '.phone-social-theme', '--dm-wall'],
    ['terminal', '.phone-terminal-theme .messages-container .ask-noted-text', '.phone-terminal-theme .messages-container', 'background']
];
for (const [skin, text, ground, prop] of SKINS) {
    test(`${skin} skin: the hearsay line is at least 4.5:1`, () => {
        const r = ratio(value(text, 'color'), value(ground, prop));
        assert.ok(r >= 4.5, `${skin}: ${r.toFixed(2)}`);
    });
}
