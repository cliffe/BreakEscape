// A console's title keeps a short hyphenated name whole: a phone split "Wi-Fi" at its hyphen.
// Plain node cannot lay out, so this reads the markup and the rule.
// Run with: node test/js/console-title-words.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../../public/break_escape/${p}`, import.meta.url), 'utf8');
const src = read('js/minigames/framework/base-minigame.js');
const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const start = src.indexOf('// A title of the form');
const body = src.slice(start, src.indexOf('// Opens the text of a chat scene'));
const titleHtml = new Function('escapeHtml', `${body}\nreturn consoleTitleHtml;`)(escapeHtml);
const word = (w) => `<span class="console-title-word">${w}</span>`;

test('hyphenated words are each kept whole', () => {
    assert.equal(titleHtml('Wi-Fi: Office Wi-Fi'), `${word('Wi-Fi:')} Office ${word('Wi-Fi')}`);
});

test('the organisation split and escaping are as before', () => {
    assert.equal(titleHtml('ACME // E-mail <x>'), `<span class="console-title-org">ACME // </span>${word('E-mail')} &lt;x&gt;`);
});

test('a long hyphenated name may still break, so it is not cut off', () => {
    assert.equal(titleHtml('finance-reporting-server-02'), 'finance-reporting-server-02');
});

test('the rule', () => {
    assert.match(read('css/minigames-framework.css'), /\.console-title-word\s*\{\s*white-space: nowrap;/);
});
