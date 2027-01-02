// FIX_H: sessions that end say so, the open sessions after a reopen, shell chips, the sessions chip
// Run with: node test/js/console-fixh.test.mjs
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

const tmp = mkdtempSync(join(tmpdir(), 'console-fixh-'));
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

function media(matching) {
    window.matchMedia = (q) => ({ matches: matching.includes(q), addEventListener() {}, removeEventListener() {} });
}

/** A mounted Terminal on a view, with a recording ctx; `mount` again makes a reopen on the same log. */
function setup(view, { footholdId = `term_fixh_${(n += 1)}` } = {}) {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const t = { calls: [], root, footholdId, view };
    t.ctx = { perform: (offer, echo) => { t.calls.push([offer, echo]); return undefined; }, requestClose: () => {}, requestSkin: () => false };
    t.offers = () => offersOf(t.view, { pending: new Set() }).map(o => ({ ...o, command: commandFor(o, t.view) }));
    t.mount = () => {
        t.log = FMT.logFor(footholdId, { create: true });
        t.r = new TerminalRenderer({ suggest: true });
        t.r.mount(root, t.ctx);
        t.draw();
        t.input = root.querySelector('input');
    };
    t.draw = () => t.r.render(t.view, t.offers(), { footholdId });
    t.type = (text) => { t.input.value = text; t.input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    t.enter = (text) => { if (text !== undefined) t.type(text); t.input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
    t.logText = () => [...root.querySelectorAll('.network-term-log')].map(e => e.textContent).join('\n');
    t.lines = () => [...root.querySelectorAll('.network-term-line-out')].map(e => e.textContent);
    t.chips = () => [...root.querySelectorAll('.network-term-chip')].map(b => b.textContent);
    t.mark = () => root.querySelector('.network-term-mark').textContent;
    /** A reopen: the log goes with the console (network-view-minigame.js cleanup), the page's maps stay. */
    t.reopen = () => { t.r.unmount(); FMT.dropLog?.(footholdId); t.mount(); };
    t.mount();
    return t;
}

/** The session fixture with a second PC holding a session too. */
function twoSessions() {
    const v = viewOf('technique_session');
    const pc = v.hosts.find(h => h.id === 'desk_pc');
    v.hosts.push({ ...clone(pc), id: 'desk_pc2', name: 'Second desk PC' });
    return v;
}
const endSession = (view, id) => { const h = view.hosts.find(x => x.id === id); delete h.session; };
const closedLines = (t) => t.lines().filter(l => /Command shell session \d+ closed\./.test(l));

// ----- 1. a session that ends says so -----

test('1: a session that ends while the console is open prints one closed line, once', () => {
    media([]);
    const t = setup(viewOf('technique_session'));
    t.enter('msfconsole');
    assert.equal(closedLines(t).length, 0);
    endSession(t.view, 'desk_pc');
    t.draw();
    t.draw();
    const got = closedLines(t);
    assert.equal(got.length, 1);
    assert.match(got[0], /^\[\*\] (\S+ - )?Command shell session 1 closed\.$/);
    assert.ok(!/Reason/.test(got[0]), 'no reason the data does not hold');
});

test('1: two sessions that ended while the console was closed are named in number order on reopening', () => {
    media([]);
    const t = setup(twoSessions());
    t.enter('msfconsole');
    t.r.unmount();
    endSession(t.view, 'desk_pc2');
    endSession(t.view, 'desk_pc');
    t.mount();
    const got = closedLines(t).map(l => l.match(/session (\d+)/)[1]);
    assert.deepEqual(got, ['1', '2']);
    t.reopen();
    assert.equal(closedLines(t).length, 0, 'said once');
});

test('1: closed in the session\'s shell, the reopened console is at the msf prompt, not $', () => {
    media([]);
    const t = setup(viewOf('technique_session'));
    for (const c of ['msfconsole', 'sessions -i 1']) t.enter(c);
    assert.ok(t.r.testState().shell);
    t.r.unmount();
    endSession(t.view, 'desk_pc');
    t.mount();
    assert.equal(t.r.testState().shell, null);
    assert.equal(t.mark(), 'msf >');
    assert.equal(closedLines(t).length, 1);
});

test('1: in the shell when it ends, the console returns to msf with the closed line', () => {
    media([]);
    const t = setup(viewOf('technique_session'));
    for (const c of ['msfconsole', 'sessions -i 1']) t.enter(c);
    endSession(t.view, 'desk_pc');
    t.draw();
    assert.equal(t.mark(), 'msf >');
    assert.equal(closedLines(t).length, 1);
});

test('1: a page load only records the sessions open (no closed line for what it never saw)', () => {
    media([]);
    const t = setup(viewOf('technique_session'));
    t.r.unmount();
    _resetShells();
    endSession(t.view, 'desk_pc');
    t.mount();
    assert.equal(closedLines(t).length, 0);
});

// ----- 2. a fresh console says how many sessions are still open -----

test('2: a fresh console after a reload names the open sessions and sessions, only when there are some', () => {
    const v = twoSessions();
    const log = FMT.logFor(`term_fixh_earlier_${(n += 1)}`, { create: true });
    FMT.recordEarlier(log, v);
    const text = log.lines.map(l => l.map(s => s.text).join('')).join('\n');
    assert.ok(text.includes('Sessions still open: 2.'), text);
    assert.ok(text.includes('sessions lists them'));
    assert.equal(text.split('Sessions still open').length, 2, 'one note');
    const none = viewOf('technique_session');
    endSession(none, 'desk_pc');
    const log2 = FMT.logFor(`term_fixh_earlier_${(n += 1)}`, { create: true });
    FMT.recordEarlier(log2, none);
    assert.ok(!log2.lines.flat().some(s => /Sessions still open/.test(s.text)));
});

test('2: a console that reopens straight into the only open session\'s shell does not count the open sessions', () => {
    media([]);
    // As network-view-minigame.js reopens: the log goes, a fresh one gets the earlier lines, then the Terminal mounts
    const reopenEarlier = (t) => { t.r.unmount(); FMT.dropLog(t.footholdId); FMT.recordEarlier(FMT.logFor(t.footholdId, { create: true }), t.view); t.mount(); };
    const one = setup(viewOf('technique_session'));
    for (const c of ['msfconsole', 'sessions -i 1']) one.enter(c);
    reopenEarlier(one);
    assert.ok(one.r.testState().shell, 'back in the shell');
    assert.ok(!/Sessions still open/.test(one.logText()), one.logText());
    // Out of the shell again, a reopen counts it
    one.enter('exit');
    reopenEarlier(one);
    assert.ok(/Sessions still open: 1\./.test(one.logText()), one.logText());
    // With another session open too, the note still says how many
    const two = setup(twoSessions());
    for (const c of ['msfconsole', 'sessions -i 1']) two.enter(c);
    reopenEarlier(two);
    assert.ok(two.r.testState().shell);
    assert.ok(/Sessions still open: 2\./.test(two.logText()), two.logText());
});

// ----- 3. shell chips: reading, searching, the folder tree and the addresses -----

const chipEl = (t, label) => [...t.root.querySelectorAll('.network-term-chip')].find(b => b.textContent === label);
const NOT_FOUND = /not recognized|command not found|is not part of this console/i;

for (const [system, rename, whole, starts] of [
    ['windows', null, ['dir', 'tree', 'ipconfig'], ['type', 'findstr /i']],
    ['linux', 'Linux build box', ['ls', 'find .', 'ip a'], ['cat', 'grep -i']]
]) {
    test(`3: a ${system} shell offers ${[...whole, ...starts].join(', ')}; a start waits in the prompt, a whole one runs`, () => {
        media([]);
        const v = viewOf('technique_session');
        if (rename) v.hosts.find(h => h.id === 'desk_pc').name = rename;
        const t = setup(v);
        for (const c of ['msfconsole', 'sessions -i 1']) t.enter(c);
        assert.ok(t.r.testState().shell);
        const chips = t.chips();
        for (const w of whole) assert.ok(chips.includes(w), `${w} in ${chips}`);
        for (const s of starts) assert.ok(chips.includes(`${s} \u2026`), `${s} in ${chips}`);
        assert.ok(chips.includes('exit') && chips.includes('help'));
        // No chip names a file
        assert.ok(chips.every(c => !/\.\w{2,4}\b/.test(c)), chips.join('|'));
        const before = t.lines().length;
        chipEl(t, `${starts[0]} \u2026`).click();
        assert.equal(t.input.value, `${starts[0]} `, 'the start is in the prompt');
        assert.equal(t.lines().length, before, 'nothing ran');
        assert.equal(document.activeElement, t.input, 'the prompt has focus for the name');
        // Each whole chip on a fresh console (a look into Desktop waits for its list, which no test server sends)
        for (const w of whole) {
            const u = setup(clone(v));
            for (const c of ['msfconsole', 'sessions -i 1']) u.enter(c);
            const at = u.lines().length;
            chipEl(u, w).click();
            const out = u.lines().slice(at).join('\n');
            assert.ok(u.lines().length > at, `${w} printed`);
            assert.ok(!NOT_FOUND.test(out), `${w}: ${out}`);
        }
    });
}

test('3: arp -a is a chip where the shell has a second card or machines the map shows near it, within the cap', () => {
    media([]);
    // A file server the map shows on the PC's network
    const v = viewOf('technique_session');
    const pc = v.hosts.find(h => h.id === 'desk_pc');
    const other = { ...clone(pc), id: 'files_near', name: 'File server', kind: 'pc' };
    delete other.session;
    v.hosts.push(other);
    const t = setup(v);
    for (const c of ['msfconsole', 'sessions -i 1']) t.enter(c);
    const chips = t.chips();
    assert.ok(chips.includes('arp -a'), chips.join('|'));
    assert.ok(chips.length <= 8, chips.join('|'));
    for (const keep of ['dir', 'ipconfig', 'help', 'exit']) assert.ok(chips.includes(keep), `${keep} kept: ${chips.join('|')}`);
    chipEl(t, 'arp -a').click();
    assert.ok(t.lines().some(l => /Interface:|\(\d+\.\d+\.\d+\.\d+\) at /.test(l)), t.lines().slice(-6).join('\n'));
    // Alone on its network (nothing else shown, no second card): no arp chip
    const alone = viewOf('technique_session');
    assert.deepEqual(alone.hosts.map(h => h.id), ['desk_pc']);
    const u = setup(alone);
    for (const c of ['msfconsole', 'sessions -i 1']) u.enter(c);
    assert.ok(u.r.testState().shell, 'in the shell');
    assert.ok(!u.chips().includes('arp -a'), u.chips().join('|'));
});

// ----- 4. the sessions chip at the framework's prompt -----

test('4: several sessions open: sessions -i <n> for each, lowest first, at most three, then sessions', () => {
    media([]);
    const many = (count) => {
        const v = viewOf('technique_session');
        const pc = v.hosts.find(h => h.id === 'desk_pc');
        for (let i = 2; i <= count; i++) v.hosts.push({ ...clone(pc), id: `desk_pc${i}`, name: `Desk PC ${i}` });
        return v;
    };
    const t = setup(many(2));
    t.enter('msfconsole');
    assert.deepEqual(t.chips().slice(0, 2), ['sessions -i 1', 'sessions -i 2'], t.chips().join('|'));
    assert.ok(!t.chips().includes('desktop'), 'desktop only with one session');
    const u = setup(many(4));
    u.enter('msfconsole');
    assert.deepEqual(u.chips(), ['sessions -i 1', 'sessions -i 2', 'sessions -i 3', 'sessions'], u.chips().join('|'));
});

test('4: with a session open the msf prompt offers sessions -i <n>, once, and a loaded module still offers sessions -i <n> only', () => {
    media([]);
    const t = setup(viewOf('technique_session'));
    t.enter('msfconsole');
    const chips = t.chips();
    assert.equal(chips.filter(c => c === 'sessions -i 1').length, 1, chips.join('|'));
    assert.equal(chips[0], 'sessions -i 1', 'one tap back into the shell');
    assert.ok(chips.length <= 4);
    chipEl(t, 'sessions -i 1').click();
    assert.equal(t.r.testState().shell, 1, 'the chip opens the shell');
    const none = viewOf('technique_session');
    endSession(none, 'desk_pc');
    const u = setup(none);
    u.enter('msfconsole');
    assert.ok(!u.chips().includes('sessions'));
    // After a win with the module loaded: sessions -i <n> first, no second sessions chip
    const view = viewOf('admin_session');
    const web = viewOf('techniques').hosts.find(h => (h.findings || []).length);
    view.hosts[0].findings = clone(web.findings);
    const w = setup(view);
    for (const c of ['msfconsole', 'search', 'use 0']) w.enter(c);
    const wc = w.chips();
    assert.match(wc[0], /^sessions -i \d+$/);
    assert.equal(wc.filter(c => c.startsWith('sessions')).length, 1, wc.join('|'));
});
