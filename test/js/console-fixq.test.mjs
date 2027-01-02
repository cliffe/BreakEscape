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
// The terminal's desktop helpers (and what they import) sit outside the folder
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js', 'minigames/container/container-item-image.js', 'minigames/ops-cracker/ops-cracker-model.js']) {
    mkdirSync(dirname(join(tmp, f)), { recursive: true });
    writeFileSync(join(tmp, f), readFileSync(join(js, f), 'utf8'));
}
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

test('8: an advisory id in any line is kept whole in a no-break span; the text is unchanged', async () => {
    const { createLineView, NOBREAK_CLASS } = await load('terminal-log-lines.js');
    document.body.innerHTML = '';
    const box = document.createElement('div');
    document.body.appendChild(box);
    const view = createLineView(box);
    const text = '|     References: CVE-2027-924117, CVE-2026-931416 (see info)';
    view.draw([[{ text }], [{ text: 'no id here' }], [{ text: '  CVE-2027-924117', cls: 'note network-term-id' }]]);
    const [withIds, plain, marked] = [...box.children];
    assert.equal(withIds.textContent, text, 'what is copied is the line as written');
    assert.deepEqual([...withIds.querySelectorAll(`.${NOBREAK_CLASS}`)].map(e => e.textContent), ['CVE-2027-924117', 'CVE-2026-931416']);
    assert.equal(plain.querySelector(`.${NOBREAK_CLASS}`), null);
    assert.equal(marked.querySelector(`.${NOBREAK_CLASS}`), null, 'a table id span is already whole');
    assert.match(CSS, /\.network-term-nobreak \{ white-space: nowrap; \}/);
});

// ----- a module path several targets share, loaded with RHOSTS unset -----

/** The techniques view with each module's finding on more than one machine, listed out of address order. */
function sharedView() {
    const view = viewOf('techniques');
    const [web, banner] = view.networks[0].hosts;
    const twin = (row, id, address) => ({ ...clone(row), id, name: id, address,
        findings: row.findings.map(f => ({ ...clone(f), id: `${id}.web.${f.id.split('.')[2]}`, hostId: id, alias: `${id}_${f.alias}` })) });
    view.networks[0].hosts = [twin(web, 'alpha', '10.0.0.100'), twin(banner, 'bravo', '10.0.0.30'),
        twin(web, 'charlie', '10.0.0.5'), twin(web, 'delta', '10.0.0.20'), twin(banner, 'echo', '10.0.0.9')];
    view.hosts = view.networks[0].hosts;
    return view;
}
const PATH = ['exploit/multi/http/brackley_printpanel_phish', 'exploit/multi/http/brackley_printpanel_phish_sms'];
// Either technique can be tried on any finding, so each module's path has all five machines; this is address order
const TARGETS = ['10.0.0.5', '10.0.0.9', '10.0.0.20', '10.0.0.30', '10.0.0.100'];
const SET_LINES = [...TARGETS.map(a => `set RHOSTS ${a}`), 'show options', 'back'];
const AFTER_SET = ['show options', 'check', 'run', 'back'];

const press = (t, key) => t.input.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const linesOf = (t) => t.log.lines.map(l => l.map(s => s.text).join('').trimEnd());
/** Enter a line and give back what it added to the log. */
function said(t, line) {
    const at = linesOf(t).length;
    t.enter(line);
    return linesOf(t).slice(at).join('\n');
}
/** The line after one Tab. */
function tabbed(t, line) {
    t.type(line);
    press(t, 'Tab');
    const out = t.input.value;
    t.type('');
    return out;
}

test('6: a shared path loaded with RHOSTS unset has one chip per target in address order, then show options and back', () => {
    media(['(pointer: coarse)']);
    const t = setup(sharedView());
    for (const c of ['msfconsole -q', 'search']) t.enter(c);
    for (const n of [0, 1]) {
        t.enter(`use ${n}`);
        assert.deepEqual(t.chips(), SET_LINES, `module ${n}`);
        chipButton(t, `set RHOSTS ${TARGETS[1]}`).click();
        assert.equal(t.r.testState().mode.opts.RHOSTS, undefined, 'the target is set');
        assert.deepEqual(t.chips(), AFTER_SET);
        t.enter('unset RHOSTS');
        assert.deepEqual(t.chips(), SET_LINES, 'unset again, the targets come back');
        t.enter('back');
    }
    assert.equal(t.calls.length, 0, 'no chip sends anything');
});

test('6: use <n>, info <n>, Tab and the Use picker agree on one listing', () => {
    media([]);
    const t = setup(sharedView());
    t.enter('msfconsole -q');
    // The whole table, then a filtered one whose 0 is the other module
    for (const [search, order] of [['search', [0, 1]], ['search sms', [1]]]) {
        const table = said(t, search);
        const listed = [...table.matchAll(/^\s+(\d+)\s+(exploit\/\S+)/gm)].map(m => [Number(m[1]), m[2]]);
        assert.deepEqual(listed, order.map((m, n) => [n, PATH[m]]), search);
        for (const [n, path] of listed) {
            const m = PATH.indexOf(path);
            assert.equal(tabbed(t, `use ${n}`), `use ${n} `);
            const info = said(t, `info ${n}`);
            assert.ok(info.includes(`Module: ${path}\n`), info);
            assert.match(info, /Target: none set: set RHOSTS <address>/);
            assert.equal(t.r.testState().mode.module, null, 'info loads nothing');

            t.enter(`use ${n}`);
            assert.ok(markOf(t).includes(path.replace('exploit/', '')), markOf(t));
            assert.equal(t.r.testState().mode.opts.RHOSTS, '');
            const refused = /OptionValidateError One or more options failed to validate: RHOSTS\./;
            assert.match(said(t, 'run'), refused);
            assert.equal(t.calls.length, 0);
            // Tab after `set RHOSTS` offers the machines the chips do
            t.type('set RHOSTS ');
            press(t, 'Tab'); // adds what the addresses share
            press(t, 'Tab'); // adds nothing: rings
            const before = linesOf(t).length;
            press(t, 'Tab'); // lists them
            // (the echo of the line, then the columns)
            const offered = t.log.lines.slice(before + 1).flatMap(l => l.map(s => s.text.trim())).filter(Boolean);
            assert.deepEqual([...offered].sort(), [...TARGETS].sort());
            t.type('');

            const address = TARGETS[0];
            t.enter(`set RHOSTS ${address}`);
            t.enter('run');
            assert.equal(t.calls.length, 1, 'the run is sent');
            assert.equal(t.calls[0][0].action, 'use');
            assert.equal(t.calls[0][0].command, `msf > use ${path}; set RHOSTS ${address}; run`);
            t.calls.length = 0;

            t.enter('unset RHOSTS');
            assert.equal(t.r.testState().mode.opts.RHOSTS, '');
            assert.match(said(t, 'run'), refused);
            assert.match(said(t, `info ${n}`), /Target: none set: set RHOSTS <address>/);
            assert.equal(t.calls.length, 0);

            // The Use picker sends its own offer (path and target), and leaves the prompt as it was
            const mode = clone(t.r.testState().mode);
            const techniqueId = m === 0 ? 'phish' : 'phish_sms';
            const open = () => t.root.querySelector(`.network-term-list [data-technique="${techniqueId}"] [data-action="select-technique"]`)
                || [...t.root.querySelectorAll('[data-action="select-technique"]')].find(b => b.closest(`[data-technique="${techniqueId}"]`));
            open().click();
            const pick = () => [...t.root.querySelectorAll(`.network-term-list [data-technique="${techniqueId}"] [data-action="use"]`)];
            assert.equal(pick().length, TARGETS.length);
            const sent = [];
            for (let i = 0; i < TARGETS.length; i++) {
                if (!pick().length) open().click();
                pick()[i].click();
                const [offer, echo] = t.calls.pop();
                assert.equal(echo, offer.command);
                const line = /^msf > use (\S+); set RHOSTS (\S+); run$/.exec(echo);
                assert.ok(line, echo);
                assert.equal(line[1], path);
                sent.push(line[2]);
            }
            assert.deepEqual(sent.sort(), [...TARGETS].sort());
            assert.deepEqual(clone(t.r.testState().mode), mode);
            t.enter('back');
        }
        assert.equal(tabbed(t, `use ${order.length}`), `use ${order.length}`, 'no number past the table');
    }
});

// ----- a typed password, with the prompt's mode held while a shell is open -----

test('7: a password set before entering a shell is nowhere on screen, in history, Tab, what is sent or what is kept', () => {
    media([]);
    const SECRET = /Zq7vK/i;
    const view = sharedView();
    const row = view.networks[0].hosts.find(h => h.id === 'charlie');
    row.kind = 'pc';
    row.session = { username: 'sam', displayName: 'Sam', via: 'technique', access: 'user', openHere: true, finding: row.findings[0].id };
    const t = setup(view);
    // The page's storage, as a browser has it (the harness's origin has none), so anything written there is seen
    const written = new Map();
    const store = { get length() { return written.size; }, key: (i) => [...written.keys()][i] ?? null,
        getItem: (k) => written.get(k) ?? null, setItem: (k, v) => written.set(k, String(v)), removeItem: (k) => written.delete(k) };
    for (const where of [window, globalThis]) {
        for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(where, name, { configurable: true, value: store });
    }
    // Everything put in a Map while a console closes (KEPT_MODES is one)
    const kept = [];
    const close = () => {
        const set = Map.prototype.set;
        Map.prototype.set = function (k, v) { if (v && typeof v === 'object' && v.prompt) kept.push(JSON.stringify(v)); return set.call(this, k, v); };
        try { t.r.unmount(); } finally { Map.prototype.set = set; }
    };
    const stored = () => [...written].map(([k, v]) => `${k}=${v}`).join('\n');
    const clean = (when) => {
        const all = [document.body.innerHTML, t.input.value, linesOf(t).join('\n'), JSON.stringify(t.log.lines),
            JSON.stringify(t.r.testState()), JSON.stringify(t.calls), kept.join('\n'), stored()];
        all.forEach((text, i) => assert.doesNotMatch(text, SECRET, `${when}, place ${i}`));
    };
    const walkHistory = (when) => {
        const seen = [];
        for (let i = 0; i < 30; i++) { press(t, 'ArrowUp'); seen.push(t.input.value); }
        assert.doesNotMatch(seen.join('\n'), SECRET, `${when}, history`);
        t.type('');
        return seen;
    };
    const tabs = (when) => {
        for (const line of ['set PASSWORD ', 'set PASSWORD Zq', 'set SMBPass ', 'setg PASSWORD ', 'set ', 'set P']) {
            t.type(line);
            press(t, 'Tab');
            press(t, 'Tab');
            if (!line.includes('Zq')) assert.doesNotMatch(t.input.value, SECRET, `${when}, Tab`);
            t.type('');
        }
        clean(`${when}, after Tab`);
    };

    for (const c of ['msfconsole -q', 'search', 'use 0', 'set RHOSTS 10.0.0.20', 'set PASSWORD Zq7vKone', 'set SMBPass Zq7vKtwo',
        'setg PASSWORD Zq7vKsix', 'set HttpPassword "Zq7vK three words"']) t.enter(c);
    clean('set');
    assert.ok(walkHistory('set').some(h => /^set PASSWORD \*+$/.test(h)), 'history holds the masked line');
    tabs('set');
    t.enter('run');
    assert.equal(t.calls.length, 1);
    clean('run');

    t.enter('sessions -i 1');
    assert.ok(t.r.testState().shell, 'in the shell, the prompt\'s mode held');
    t.enter('history');
    walkHistory('shell');
    tabs('shell');
    // Closed and opened in the shell, then out of it: the held mode comes back
    close();
    t.mount();
    assert.ok(t.r.testState().shell);
    t.enter('exit');
    assert.equal(t.r.testState().mode.prompt, 'msf');
    assert.ok(t.r.testState().mode.module, 'the held mode');
    for (const c of ['show options', 'info', 'set', 'setg']) t.enter(c);
    clean('back from the shell');
    tabs('back from the shell');

    // Closed at msf: what is kept for the next console has no secret option at all
    kept.length = 0;
    close();
    assert.ok(kept.length > 0, 'a mode was kept');
    assert.doesNotMatch(kept.join('\n'), /pass/i);
    t.mount();
    t.enter('show options');
    walkHistory('reopened');
    tabs('reopened');
});
