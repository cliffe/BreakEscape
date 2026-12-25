// Opening the claims system counts the section on screen as read, and a finished review still shows as finished after a
// reload; the forensic platform's list blocks take their size from the panel. Run with: node test/js/console-review-and-list.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const pub = join(root, 'public/break_escape');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const base = dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } init() {} start() {} }');

// The real condition evaluator, with its one relative import inlined (a data: module cannot resolve it)
const globalCondition = dataUrl(readFileSync(join(pub, 'js/utils/global-condition.js'), 'utf8')
    .split(`'./parse-literal.js'`).join(`'${dataUrl(readFileSync(join(pub, 'js/utils/parse-literal.js'), 'utf8'))}'`));
const src = readFileSync(join(pub, 'js/minigames/claims-management-system/claims-management-system-minigame.js'), 'utf8')
    .split(`'../framework/base-minigame.js'`).join(`'${base}'`)
    .split(`'../../utils/display-dashes.js'`).join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split(`'../../utils/global-condition.js'`).join(`'${globalCondition}'`);
const Claims = Object.values(await import(dataUrl(src))).find(v => typeof v === 'function' && v.consoleWindow);

function open(sections, stateWrites = {}) {
    const m = new Claims({}, { id: 'cms', sections, stateWrites });
    m.gameContainer = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
    m.start();
    return m;
}
const SECTIONS = [{ id: 'one', label: 'One' }, { id: 'two', label: 'Two' }];

const stateNow = () => JSON.stringify(window.gameState);

test('opening the screen counts the first section as read, and only that one', () => {
    const calls = [];
    globalThis.window = {
        gameState: { globalVariables: {} },
        npcConversationStateManager: { broadcastGlobalVariableChange: (...a) => calls.push(a) }
    };
    const m = open(SECTIONS, { one: 'seen_one', two: 'seen_two' });
    assert.deepEqual(window.gameState.globalVariables, { seen_one: true });
    assert.equal(calls.length, 1);
    assert.match(m.gameContainer.innerHTML, /Review Progress: 1\/2 sections/);
    open(SECTIONS, { one: 'seen_one', two: 'seen_two' });
    assert.equal(calls.length, 1, 'opening it again saves nothing new');
});

test('the other section is written on its tap, and the review finishes there', () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    const m = open(SECTIONS, { one: 'seen_one', two: 'seen_two' });
    const g = window.gameState.globalVariables;
    assert.equal(g.cms_reviewed, undefined);
    m.setActiveSection('two');
    assert.deepEqual(g, { seen_one: true, seen_two: true, cms_reviewed: true });
    assert.match(m.gameContainer.innerHTML, /Review Progress: 2\/2 sections/);
});

test('a finished review shows as finished after a reload, and showing it saves nothing', () => {
    globalThis.window = { gameState: { globalVariables: { seen_one: true, cms_reviewed: true } } };
    const m = open(SECTIONS, { one: 'seen_one' });
    assert.match(m.gameContainer.innerHTML, /Review Progress: 2\/2 sections/);
    assert.doesNotMatch(m.gameContainer.innerHTML, /PENDING/);
    assert.deepEqual(window.gameState.globalVariables, { seen_one: true, cms_reviewed: true });
    assert.deepEqual([...m.viewedSections], ['one']);
    const before = stateNow();
    m.render();
    assert.equal(stateNow(), before);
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
