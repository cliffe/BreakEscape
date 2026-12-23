// The claims system counts the section it opens on as viewed; the forensic platform's list blocks
// take their size from the panel. Run with: node test/js/console-first-tab-and-list.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const pub = join(root, 'public/break_escape');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const base = dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } init() {} start() {} }');

const src = readFileSync(join(pub, 'js/minigames/claims-management-system/claims-management-system-minigame.js'), 'utf8')
    .split(`'../framework/base-minigame.js'`).join(`'${base}'`)
    .split(`'../../utils/display-dashes.js'`).join(`'${dataUrl('export const displayDashes = (s) => s;')}'`);
const Claims = Object.values(await import(dataUrl(src))).find(v => typeof v === 'function' && v.consoleWindow);

function open(sections, stateWrites = {}) {
    const m = new Claims({}, { id: 'cms', sections, stateWrites });
    m.gameContainer = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
    m.start();
    return m;
}
const SECTIONS = [{ id: 'one', label: 'One' }, { id: 'two', label: 'Two' }];

test('the section on screen at opening counts as viewed, and its global is written', () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    const m = open(SECTIONS, { one: 'seen_one', two: 'seen_two' });
    assert.deepEqual([...m.viewedSections], ['one']);
    assert.match(m.gameContainer.innerHTML, /Review Progress: 1\/2 sections/);
    const g = window.gameState.globalVariables;
    assert.equal(g.seen_one, true);
    assert.equal(g.seen_two, undefined);
    assert.equal(g.cms_reviewed, undefined);
});

test('reading the other sections once each completes the review with no second click on the first', () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    const m = open(SECTIONS);
    m.setActiveSection('two');
    assert.match(m.gameContainer.innerHTML, /Review Progress: 2\/2 sections/);
    assert.equal(window.gameState.globalVariables.cms_reviewed, true);
});

test('a finished review still reads as finished after a reload, when a section has no global of its own', () => {
    globalThis.window = { gameState: { globalVariables: { seen_one: true, cms_reviewed: true } } };
    const m = open(SECTIONS, { one: 'seen_one' });
    assert.match(m.gameContainer.innerHTML, /Review Progress: 2\/2 sections/);
});

test('a claims system with no sections still opens and marks nothing', () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    const m = open([]);
    assert.equal(m.viewedSections.size, 0);
    assert.equal(window.gameState.globalVariables.cms_reviewed, undefined);
});

test('forensic platform list blocks have no inline size and inherit the panel text size', () => {
    const js = readFileSync(join(pub, 'js/minigames/forensic-data-platform/forensic-data-platform-minigame.js'), 'utf8');
    const css = readFileSync(join(pub, 'css/forensic-data-platform-minigame.css'), 'utf8');
    assert.match(js, /<ul class="fdp-list">/);
    assert.doesNotMatch(js, /<ul style=/);
    assert.match(css, /\.fdp-list \{[^}]*font-size: inherit;/);
});
