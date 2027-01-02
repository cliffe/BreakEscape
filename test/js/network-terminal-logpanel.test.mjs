// The read-only log panel: the console's own log lines, live, as text.
// Run with: node test/js/network-terminal-logpanel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const tmp = mkdtempSync(join(tmpdir(), 'network-terminal-logpanel-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
const copyFolder = (rel) => {
    for (const name of readdirSync(join(js, rel))) {
        const sub = `${rel}/${name}`;
        if (statSync(join(js, sub)).isDirectory()) copyFolder(sub);
        else if (name.endsWith('.js')) { mkdirSync(dirname(join(tmp, sub)), { recursive: true }); writeFileSync(join(tmp, sub), readFileSync(join(js, sub), 'utf8')); }
    }
};
copyFolder('minigames/network-view');
// The terminal's desktop helpers (and what they import) sit outside the folder
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js', 'minigames/container/container-item-image.js', 'minigames/ops-cracker/ops-cracker-model.js']) {
    mkdirSync(dirname(join(tmp, f)), { recursive: true });
    writeFileSync(join(tmp, f), readFileSync(join(js, f), 'utf8'));
}
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const FMT = await load('terminal-format.js');
const { mountLogPanel } = await load('terminal-log-panel.js');

const host = () => { document.body.innerHTML = ''; const el = document.createElement('div'); document.body.appendChild(el); return el; };
const texts = (el) => [...el.querySelectorAll('.network-term-line-out')].map(e => e.textContent);
// The panel has no commands to pick, so its own words stand in for the console's opening line
const logTexts = (log) => log.lines.map(l => l.map(s => s.text).join('')).map(t => (t === FMT.OPENING_TEXT ? 'Commands show here as you work.' : t));

test('draws the lines already there and each new one, as text only', () => {
    const log = FMT.logFor('p1', { create: true });
    const el = host();
    const panel = mountLogPanel(el, 'p1');
    assert.deepEqual(texts(el), logTexts(log));
    FMT.appendLine(log, [{ text: '$ ', cls: 'prompt' }, { text: '<img src=x>' }]);
    assert.deepEqual(texts(el), logTexts(log));
    assert.equal(el.querySelector('img'), null);
    assert.equal(el.querySelector('.network-term-span.prompt').textContent, '$ ');
    assert.equal(el.querySelector('[role="log"]').getAttribute('aria-live'), 'polite');
    assert.equal(el.querySelector('input, button'), null);
    panel.destroy();
});

test('a log made after mounting is followed; dropped lines go; destroy stops it', () => {
    const el = host();
    const panel = mountLogPanel(el, 'p2');
    assert.deepEqual(texts(el), []);
    const log = FMT.logFor('p2', { create: true });
    for (let i = 0; i < FMT.LOG_CAP + 5; i++) FMT.appendLine(log, [{ text: `line ${i}` }]);
    assert.deepEqual(texts(el), logTexts(log));
    FMT.dropLog('p2');
    assert.deepEqual(texts(el), []);
    panel.destroy();
    FMT.logFor('p2', { create: true });
    assert.equal(el.children.length, 0);
});

test('a masked password stays masked: the panel writes span text and no data attributes', () => {
    const log = FMT.logFor('p3', { create: true });
    FMT.appendLine(log, [{ text: 'password ' }, { text: '********' }]);
    const el = host();
    const panel = mountLogPanel(el, 'p3');
    assert.match(texts(el).at(-1), /\*{8}$/);
    assert.equal(el.querySelector('[data-value], .network-term-secret'), null);
    panel.destroy();
});

test('a watcher that throws does not stop the log', () => {
    const log = FMT.logFor('p4', { create: true });
    const off = FMT.onLogChange('p4', () => { throw new Error('boom'); });
    const said = console.error;
    console.error = () => {};
    let second = 0;
    const off2 = FMT.onLogChange('p4', () => { second += 1; });
    try { assert.equal(FMT.appendLine(log, [{ text: 'still written' }]), true); } finally { console.error = said; }
    assert.equal(second, 1, 'the watcher after the throwing one still runs');
    off();
    off2();
});

test('after the console\'s own `creds`, the password is on the console screen and not in the panel', async () => {
    const { TerminalRenderer } = await load('network-view-terminal.js');
    const el = host();
    const root = el.appendChild(document.createElement('div'));
    const side = el.appendChild(document.createElement('div'));
    window.pauseKeyboardInput = () => {};
    const r = new TerminalRenderer({ readCreds: async () => [{ owner: 'a', source: 'b', where: 'c', value: 'made-up-secret' }] });
    r.mount(root, {});
    r.render({ id: 'p5' }, [], { footholdId: 'p5' });
    const panel = mountLogPanel(side, 'p5');
    r._log(true);
    await r._readCreds();
    assert.equal(root.querySelector('.network-term-secret')?.dataset.value, 'made-up-secret');
    assert.match(side.textContent, /\*{3}/);
    assert.equal(side.innerHTML.includes('made-up-secret'), false);
    panel.destroy();
    r.unmount();
});

test('a player who has scrolled up is left there; at the end it follows again', () => {
    const log = FMT.logFor('p6', { create: true });
    const el = host();
    const panel = mountLogPanel(el, 'p6');
    const box = el.querySelector('.network-term-logpanel');
    let top = 0;
    Object.defineProperty(box, 'scrollHeight', { configurable: true, get: () => 1000 });
    Object.defineProperty(box, 'clientHeight', { configurable: true, get: () => 200 });
    Object.defineProperty(box, 'scrollTop', { configurable: true, get: () => top, set: (v) => { top = v; } });
    FMT.appendLine(log, [{ text: 'one' }]);
    assert.equal(top, 1000);
    top = 100;
    box.dispatchEvent(new window.Event('scroll'));
    FMT.appendLine(log, [{ text: 'two' }]);
    assert.equal(top, 100);
    top = 800;
    box.dispatchEvent(new window.Event('scroll'));
    FMT.appendLine(log, [{ text: 'three' }]);
    assert.equal(top, 1000);
    panel.destroy();
});

test('a panel taken off the page without destroy() stops watching', () => {
    const log = FMT.logFor('p7', { create: true });
    const el = host();
    mountLogPanel(el, 'p7');
    const box = el.querySelector('.network-term-logpanel');
    el.remove();
    FMT.appendLine(log, [{ text: 'after removal' }]);
    const rows = box.querySelectorAll('.network-term-line-out').length;
    document.body.appendChild(el);
    FMT.appendLine(log, [{ text: 'back on the page' }]);
    assert.equal(box.querySelectorAll('.network-term-line-out').length, rows);
    assert.doesNotMatch(box.textContent, /after removal|back on the page/);
});

test('a table swiped sideways: new lines bring the log back to its left edge, a redraw with nothing new does not', async () => {
    const { createLineView } = await import(new URL('../../public/break_escape/js/minigames/network-view/terminal-log-lines.js', import.meta.url));
    const box = document.createElement('div');
    const view = createLineView(box);
    const lines = [[{ text: 'one', w: 9 }]];
    view.draw(lines);
    box.scrollLeft = 120;
    view.draw(lines);
    view.toNewest();
    assert.equal(box.scrollLeft, 120, 'nothing new: the swipe stays');
    lines.push([{ text: 'two' }]);
    view.draw(lines);
    assert.equal(box.scrollLeft, 0);
    view.destroy();
});
