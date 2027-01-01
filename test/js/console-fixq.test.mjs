// FIX_Q: the commands list on a phone, the console kept over a reopen, one search row per module, narrow tables,
// chips after a win and at the shell's y/N question, the Use picker's Back button
// Run with: node test/js/console-fixq.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFixture } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const CSS = readFileSync(join(here, '../../public/break_escape/css/network-console.css'), 'utf8');

const tmp = mkdtempSync(join(tmpdir(), 'console-fixq-'));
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
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const TERM = await load('network-view-terminal.js');
const { TerminalRenderer, _resetShells } = TERM;
const { offers: offersOf } = await load('view-controls.js');
const { commandFor } = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const viewOf = (name) => {
    const d = loadFixture(name);
    return clone({ ...d.footholds[0], techniques: d.techniques || loadFixture('techniques').techniques });
};
let n = 0;

/** The media queries that match, for a stubbed matchMedia. */
function media(matching) {
    window.matchMedia = (q) => ({ matches: matching.includes(q), addEventListener() {}, removeEventListener() {} });
}

/** A mounted Terminal on a view, with a recording ctx. */
function setup(view, { footholdId = `term_fixq_${(n += 1)}`, pending = [] } = {}) {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const t = { calls: [], root, footholdId, view };
    t.log = FMT.logFor(footholdId, { create: true });
    t.ctx = {
        perform: (offer, echo) => { t.calls.push([offer, echo]); return undefined; },
        requestClose: () => {},
        requestSkin: () => false
    };
    t.pendingSet = new Set(pending);
    t.offers = () => offersOf(t.view, { pending: t.pendingSet }).map(o => ({ ...o, command: commandFor(o, t.view) }));
    t.mount = () => {
        t.r = new TerminalRenderer({ suggest: true });
        t.r.mount(root, t.ctx);
        t.draw();
        t.input = root.querySelector('input');
    };
    t.draw = () => t.r.render(t.view, t.offers(), { footholdId });
    t.type = (text) => { t.input.value = text; t.input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    t.enter = (text) => { if (text !== undefined) t.type(text); t.input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
    t.logText = () => [...root.querySelectorAll('.network-term-line-out')].map(e => e.textContent);
    t.buttons = () => [...root.querySelectorAll('.network-term-list button')];
    t.chips = () => [...root.querySelectorAll('.network-term-chip')].map(b => b.textContent);
    t.mount();
    return t;
}

// ----- 1. the commands list on a small screen -----

test('1: the open list marks the console open, and the stylesheet gives it the log\'s place on a small screen', () => {
    media([]);
    const t = setup(viewOf('techniques'));
    const wrap = t.root.querySelector('.network-term');
    assert.equal(wrap.classList.contains('network-term-open'), false);
    t.root.querySelector('.network-term-fold').click();
    assert.equal(wrap.classList.contains('network-term-open'), true);
    t.root.querySelector('.network-term-fold').click();
    assert.equal(wrap.classList.contains('network-term-open'), false);
    // The stylesheet and the renderer name the same small screen
    assert.ok(CSS.includes(`@media ${TERM.SMALL_SCREEN_QUERY} {`));
    const block = CSS.slice(CSS.indexOf(`@media ${TERM.SMALL_SCREEN_QUERY} {`));
    // Not upright, where the list opens under the keys with the log still in sight (network-term-keyed)
    assert.match(block, /\.network-term\.network-term-open:not\(\.network-term-keyed\) \.network-term-log \{ display: none; \}/);
    // The list scrolls inside the strip; the fold button is outside it
    assert.match(CSS, /\.network-term \.network-term-list \{[^}]*overflow-y: auto/);
    assert.match(CSS, /\.network-term \.network-term-list \.minigame-button \{ min-height: 44px; \}/);
    // A phone on its side with the keyboard up keeps the log
    assert.match(CSS, /\.network-term\.network-term-open:has\(\.network-term-input:focus\) \.network-term-log \{ display: block; \}/);
});

test('1: on a small screen a command pressed in the open list folds it; picking an attack and Back do not', () => {
    media([TERM.SMALL_SCREEN_QUERY]);
    const t = setup(viewOf('techniques'));
    t.r.fold(false);
    t.root.querySelector('[data-action="select-technique"]').click();
    assert.equal(t.r.folded, false, 'the Use picker stays open');
    t.root.querySelector('.network-term-back').click();
    assert.equal(t.r.folded, false, 'Back stays open');
    const cmd = t.buttons().find(b => b.dataset.action && b.dataset.action !== 'select-technique' && !b.disabled);
    assert.ok(cmd, 'a command to press');
    cmd.click();
    assert.equal(t.r.folded, true);
    assert.equal(t.root.querySelector('.network-term').classList.contains('network-term-open'), false);
    // A typed line folds it too
    t.r.fold(false);
    t.enter('help');
    assert.equal(t.r.folded, true);
});

test('1: on a large screen the open list stays open after a press', () => {
    media([]);
    const t = setup(viewOf('techniques'));
    t.r.fold(false);
    const cmd = t.buttons().find(b => b.dataset.action && b.dataset.action !== 'select-technique' && !b.disabled);
    cmd.click();
    t.enter('help');
    assert.equal(t.r.folded, false);
});

// ----- 2. the framework's prompt over a close and reopen -----

const markOf = (t) => t.root.querySelector('.network-term-mark').textContent;

/** The console at a loaded module, closed, and a new one mounted on the same log (as a reopen makes). */
function closedAtModule(view = viewOf('techniques')) {
    media([]);
    const t = setup(view);
    for (const c of ['msfconsole', 'search', 'use 0']) t.enter(c);
    t.r.mode = { ...t.r.mode, opts: { PASSWORD: 'hunter2', SMBPass: 'hunter3', TARGETURI: '/admin' } };
    const before = markOf(t);
    t.r.unmount();
    return { t, before };
}

test('2: closed with a module loaded, the next console on the same log opens at that module with its options', () => {
    const { t, before } = closedAtModule();
    assert.match(before, /^msf exploit\(.+\) >$/);
    t.mount();
    assert.equal(markOf(t), before);
    assert.equal(t.r.mode.prompt, 'msf');
    assert.deepEqual(t.r.mode.opts, { TARGETURI: '/admin' }, 'options kept, never a password');
    assert.ok(!JSON.stringify(t.r.mode).includes('hunter'));
    // The module still runs its commands
    t.enter('show options');
    assert.ok(t.root.querySelector('.network-term-log').textContent.includes('Module options ('));
});

test('2: closed at a bare msf prompt, it reopens at msf; a reload (the page\'s maps cleared) starts at $', () => {
    media([]);
    const t = setup(viewOf('techniques'));
    t.enter('msfconsole');
    t.r.unmount();
    t.mount();
    assert.equal(markOf(t), 'msf >');
    t.r.unmount();
    _resetShells();
    t.mount();
    assert.equal(markOf(t), '$');
});

test('2: a module whose finding has gone reopens at the bare msf prompt, and the console still works', () => {
    const { t } = closedAtModule();
    const id = 'web.web.factory_login';
    const strip = (rows) => { for (const r of rows || []) if (Array.isArray(r.findings)) r.findings = r.findings.filter(f => f.id !== id); };
    strip(t.view.hosts);
    for (const b of t.view.networks || []) strip(b.hosts);
    t.mount();
    assert.equal(markOf(t), 'msf >');
    assert.equal(t.r.mode.module, null);
    t.enter('search');
    assert.equal(markOf(t), 'msf >');
});

test('2: a different log starts fresh', () => {
    closedAtModule();
    const other = setup(viewOf('techniques'));
    assert.equal(markOf(other), '$');
});

// ----- 5. chips after a win and at the shell's y/N question -----

const chipButton = (t, text) => [...t.root.querySelectorAll('.network-term-chip')].find(b => b.textContent === text);

test('5: while the shell asks "Background session 1? [y/N]" the chips are y and n, and a tap on a touch screen answers without focusing the prompt', () => {
    media(['(pointer: coarse)']);
    const t = setup(viewOf('technique_session'));
    for (const c of ['msfconsole', 'sessions -i 1']) t.enter(c);
    assert.ok(t.r.testState().shell, 'in the shell');
    assert.ok(!t.chips().includes('y'));
    t.enter('background');
    assert.deepEqual(t.chips(), ['y', 'n']);
    t.input.blur();
    chipButton(t, 'n').click();
    assert.ok(t.r.testState().shell, 'n keeps the shell');
    assert.notEqual(document.activeElement, t.input, 'a chip never focuses the prompt');
    assert.ok(!t.chips().includes('y'), 'the question answered, its chips go');
    t.enter('background');
    t.input.blur();
    chipButton(t, 'y').click();
    assert.equal(t.r.testState().shell, null, 'y backgrounds it');
    assert.notEqual(document.activeElement, t.input);
});

test('5: with a module loaded and no session on its machine, no session chip', () => {
    media(['(pointer: coarse)']);
    const t = setup(viewOf('techniques'));
    for (const c of ['msfconsole', 'search', 'use 0']) t.enter(c);
    assert.ok(t.r.testState().mode.module, 'a module is loaded');
    assert.ok(!t.chips().some(c => c.startsWith('sessions -i')));
});

test('5: after a win, with the module still loaded, the first chip opens the session on its machine', () => {
    media(['(pointer: coarse)']);
    // The server's answer to a win: the module's machine holds a session (a fixture machine with one, given a finding)
    const view = viewOf('admin_session');
    const web = viewOf('techniques').hosts.find(h => (h.findings || []).length);
    view.hosts[0].findings = clone(web.findings);
    const t = setup(view);
    for (const c of ['msfconsole', 'search', 'use 0']) t.enter(c);
    assert.ok(t.r.testState().mode.module, 'a module is loaded');
    const chips = t.chips();
    assert.match(chips[0], /^sessions -i \d+$/);
    assert.ok(chips.length <= 4);
    t.input.blur();
    chipButton(t, chips[0]).click();
    assert.ok(t.r.testState().shell, 'the chip opens the session');
    assert.notEqual(document.activeElement, t.input, 'a chip never focuses the prompt');
});

// ----- 4. tables on a narrow log -----

test('4: sessions and hosts mark where a narrow log starts a row\'s second line, head and rule alike', async () => {
    const F = await load('cli-gen/framework-console.js');
    const { BREAK_CLASS } = await load('cli-gen/msf-table.js');
    const at = (line) => line.findIndex(s => s.cls === BREAK_CLASS);
    const sessions = F.sessions(viewOf('admin_session')).filter(l => l.some(s => s.w !== undefined));
    assert.ok(sessions.length >= 3, 'head, rule and a session');
    for (const l of sessions) {
        const i = at(l);
        assert.ok(i > 0, 'a break on every line');
        assert.equal(l[i].text, '', 'the break adds no text');
        assert.match(l[i + 1].text, /^(Information|-+|\S)/);
        assert.match(l.slice(1, i).map(s => s.text).join(''), /^(Id|--|\d)/, 'Id, Name and Type come first');
    }
    assert.match(sessions[0][at(sessions[0]) + 1].text, /^Information/);
    const hosts = F.hosts(viewOf('techniques')).filter(l => l.some(s => s.w !== undefined));
    assert.ok(hosts.length >= 3);
    for (const l of hosts) assert.ok(at(l) > 0, 'hosts break before info');
    assert.match(hosts[0][at(hosts[0]) + 1].text, /^info/);
    // A table with no break asked for has none
    assert.ok(!F.search(viewOf('techniques')).some(l => at(l) >= 0));
});

test('4: a narrow log never breaks inside an id, an address or a host name unless it is longer than the line', () => {
    const block = CSS.slice(CSS.indexOf('@container term-log'), CSS.indexOf('@media (max-width: 600px)'));
    assert.ok(block.length > 0);
    assert.doesNotMatch(block, /overflow-wrap:\s*anywhere/);
    assert.match(block, /\.network-term-cell \{[^}]*overflow-wrap: break-word/);
    assert.match(block, /:last-child:not\(\.network-term-cell\) \{[^}]*overflow-wrap: break-word/);
    assert.doesNotMatch(block.match(/:last-child:not\(\.network-term-cell\) \{[^}]*\}/)[0], /min-width:\s*0/, 'the last column keeps its longest word');
    assert.match(block, /\.network-term-break \{ flex: 0 0 100%; height: 0; \}/);
});

test('4: vulns gives a reference id its own class, and the stylesheet keeps it whole', async () => {
    const F = await load('cli-gen/framework-console.js');
    const refs = F.vulns(viewOf('techniques')).flat().filter(s => s.cls === `note ${F.ID_CLASS}`);
    assert.ok(refs.length > 0, 'a reference id is marked');
    for (const s of refs) assert.match(s.text, /^ {2}\S+$/, 'the id alone, no spaces inside');
    assert.match(CSS, /\.network-term-span\.network-term-id \{ display: inline-block; max-width: 100%; white-space: pre; \}/,
        'a hyphen is a break point even under break-word, so the id must not wrap');
});

test('4: the log keeps the break and id classes a table line carries (they were dropped, so no narrow rule applied)', async () => {
    const F = await load('cli-gen/framework-console.js');
    const { BREAK_CLASS } = await load('cli-gen/msf-table.js');
    const log = FMT.logFor(`term_fixq_cls_${(n += 1)}`, { create: true });
    FMT.appendLine(log, [{ text: 'a ', w: 2 }, { text: '', cls: BREAK_CLASS }, { text: '  CVE-2027-924117', cls: `note ${F.ID_CLASS}` }, { text: 'x', cls: 'network-term-row' }]);
    const line = log.lines[log.lines.length - 1];
    assert.equal(line[1].cls, BREAK_CLASS);
    assert.equal(line[2].cls, `note ${F.ID_CLASS}`);
    assert.equal(line[3].cls, undefined, 'any other class is still dropped');
});
