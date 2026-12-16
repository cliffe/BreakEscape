// The "What is this?" concept card is a disclosure, not an action (ca10 persona R1215, item c):
// it must not wear the framed .minigame-button skin, and its CSS gives it a triangle marker and a
// text-link look with no frame and no radius. concept-card.js has no imports, so it loads directly.
// Run with: node --test test/js/concept-card-disclosure.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const css = join(here, '../../public/break_escape/css');
const { createConceptCard } = await import(pathToFileURL(join(js, 'minigames/osint-browser/concept-card.js')));
const doc = new JSDOM('<!doctype html><body></body>').window.document;

test('the card button is a plain disclosure button without the framed skin class', () => {
    const c = createConceptCard({ id: 'c1', title: 'T', text: 'Body.' }, { doc });
    assert.ok(c.button.classList.contains('cc-button'));
    assert.ok(!c.button.classList.contains('minigame-button'), 'no .minigame-button frame');
    assert.equal(c.button.textContent, 'What is this?');
    assert.equal(c.button.getAttribute('aria-expanded'), 'false');
    assert.equal(c.panel.hidden, true);
    c.button.click();
    assert.equal(c.button.getAttribute('aria-expanded'), 'true');
    assert.equal(c.panel.hidden, false);
    assert.equal(c.button.textContent, 'What is this?', 'label text unchanged (the marker is CSS)');
});

test('CSS: .cc-button is a text link with a triangle marker, no frame, no radius', () => {
    const src = readFileSync(join(css, 'osint-browser-minigame.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = src.match(/(?:^|\})\s*\.cc-button\s*\{([^}]*)\}/);
    assert.ok(rule, 'a standalone .cc-button rule');
    assert.match(rule[1], /border:\s*0/);
    assert.match(rule[1], /border-radius:\s*0/);
    assert.match(rule[1], /background:\s*none/);
    assert.match(rule[1], /text-decoration:\s*underline/);
    assert.match(src, /\.cc-button::before\s*\{[^}]*\\25B8/i, 'closed marker');
    assert.match(src, /\.cc-button\[aria-expanded="true"\]::before\s*\{[^}]*\\25BE/i, 'open marker');
    const lpb = readFileSync(join(css, 'landing-page-builder-minigame.css'), 'utf8');
    assert.ok(!/\.lpb-root \.cc-button|\.lpb-closing-card \.cc-button/.test(lpb), 'no frame overrides left in the builder CSS');
});

test('the padlock tick-box chip reads as something noticed, not as a statement of a rule', async () => {
    const { CHANNEL_TELLS } = await import(pathToFileURL(join(js, 'systems/phish-rules.js')));
    const t = CHANNEL_TELLS.padlock_myth;
    assert.match(t, /^A padlock on the page/);
    assert.match(t, /not a safe site/);
    assert.ok(t.length < 100, 'short');
});
