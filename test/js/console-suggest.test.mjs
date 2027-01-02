// The Terminal's suggestion bar (terminal-suggest.js, mock-up C1).
// Run with: node test/js/console-suggest.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFixture } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const tmp = mkdtempSync(join(tmpdir(), 'console-suggest-'));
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
const S = await load('terminal-suggest.js');
const C = await load('view-controls.js');
const G = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');
const { TerminalRenderer } = await load('network-view-terminal.js');

const SHELL = { prompt: 'shell', module: null, technique: null };
const MSF = { prompt: 'msf', module: null, technique: null };
const TECH = {
    default_logins: { name: 'Default logins', itemId: 'a', worksOn: { class: 'default_creds' } },
    shared_accounts: { name: 'Shared accounts', itemId: 'b', worksOn: { class: 'default_creds' } }
};
// One scanned host with one finding; `extra` is merged into the finding (truth markers, other words)
const view = (extra = {}, scanned = true) => {
    const finding = { id: 'h.web.x', alias: 'f1', hostId: 'h', service: 'web', class: 'default_creds', severity: 'high', summary: 'S.', status: 'unconfirmed', ...extra };
    const rows = [{ id: 'h', kind: 'device', scanned, address: '10.0.0.5', services: scanned ? [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '1' }] : [], findings: scanned ? [finding] : [] },
        { id: 'k', kind: 'device', scanned: false, address: '10.0.0.6', services: [], findings: [] }];
    return { id: 'j', via: 'jack', hosts: [], networks: [{ id: 'n', name: 'N', route: 'up', hosts: rows, swept: true, ops: true }], techniques: TECH };
};
const sug = (v, mode = MSF) => S.suggestions(v, C.offers(v, {}), v && mode);
const cmds = (list) => list.map(x => x.command);

test('the switch is on by default and the bar holds at most four', () => {
    assert.equal(S.SUGGEST_BAR_ON, true);
    assert.equal(S.SUGGEST_MAX, 4);
    for (const mode of [SHELL, MSF]) assert.ok(sug(view(), mode).length <= 4);
});

test('every chip is a whole line the grammar accepts now', () => {
    const v = view();
    for (const mode of [SHELL, MSF, G.parse('use 0', C.offers(v, {}), v, MSF).mode]) {
        for (const item of S.suggestions(v, C.offers(v, {}), mode)) {
            const r = G.parse(item.command, C.offers(v, {}), v, mode);
            assert.notEqual(r.kind, 'message', item.command);
        }
    }
});

test('from the shell the framework comes first', () => assert.equal(sug(view(), SHELL)[0].command, 'msfconsole'));

test('with a finding listed: search and vulns, and no attack singled out', () => {
    const list = cmds(sug(view()));
    assert.ok(list.includes('search') && list.includes('vulns'), list.join(' | '));
    for (const c of list) {
        assert.ok(!/^use\b|^run\b|^check\b|exploit\//.test(c), `no attack chip: ${c}`);
        assert.ok(!G.modulesOf(view()).some(m => c.includes(m.module)), `no module named: ${c}`);
    }
});

test('before any finding: the scans the player can make next, from the open offers', () => {
    const v = view({}, false);
    const list = cmds(sug(v));
    assert.ok(list.some(c => c.startsWith('db_nmap ')), list.join(' | '));
    assert.ok(!list.includes('search'));
});

test('inside a picked module: options, check, run and back', () => {
    const v = view();
    const mode = G.parse('use 0', C.offers(v, {}), v, MSF).mode;
    const list = sug(v, mode);
    assert.deepEqual(cmds(list), ['show options', 'check', 'run', 'back']);
});

test('PROOF: the bar is identical for a real finding and a decoy', () => {
    const real = view({ real: true, decoy: false, summary: 'Default admin login still set.' });
    const decoy = view({ real: false, decoy: true, falsePositive: true, summary: 'Login page answers to admin.', severity: 'medium', references: ['CVE-0000-00001'] });
    for (const mode of [SHELL, MSF]) assert.deepEqual(sug(real, mode), sug(decoy, mode));
    const inReal = G.parse('use 0', C.offers(real, {}), real, MSF).mode;
    const inDecoy = G.parse('use 0', C.offers(decoy, {}), decoy, MSF).mode;
    assert.deepEqual(sug(real, inReal), sug(decoy, inDecoy));
    // and blind to the finding's class word at the msf prompt
    assert.deepEqual(sug(view({ class: 'weak_auth' })), sug(view()));
});

test('a pending offer is not suggested', () => {
    const v = view({}, false);
    const offers = C.offers(v, {}).map(o => ({ ...o, pending: true }));
    assert.ok(!S.suggestions(v, offers, MSF).some(x => x.command.startsWith('db_nmap')));
});

test('in a session: look around, read and search (starts only), the addresses, the desktop only when it opens, and the way out', () => {
    assert.deepEqual(cmds(S.shellSuggestions('linux', true)), ['ls', 'cat ', 'grep -i ', 'find .', 'ip a', 'help', 'desktop', 'exit']);
    assert.deepEqual(cmds(S.shellSuggestions('windows', false)), ['dir', 'type ', 'findstr /i ', 'tree', 'ipconfig', 'help', 'exit']);
    assert.deepEqual(S.shellSuggestions('windows', false).filter(x => x.fill).map(x => x.command), ['type ', 'findstr /i ']);
});

test('bad input gives no chip and no throw', () => {
    assert.ok(Array.isArray(S.suggestions(null, null, null)));
    assert.ok(Array.isArray(S.suggestions({ hosts: 'x', networks: [null] }, [null, 4], MSF)));
});

// ----- the bar in the Terminal -----

let n = 0;
function setup(options = {}) {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const footholdId = `sug_${(n += 1)}`;
    FMT.logFor(footholdId, { create: true });
    const t = { root, calls: [] };
    const v = options.view || view();
    t.r = new TerminalRenderer(options);
    t.r.mount(root, { perform: (o) => t.calls.push(o), requestClose() {}, requestSkin() { return false; } });
    t.r.render(v, C.offers(v, {}), { footholdId });
    t.input = root.querySelector('input');
    t.chips = () => [...root.querySelectorAll('.network-term-suggest button.network-term-chip')];
    t.log = () => [...root.querySelectorAll('.network-term-line-out')].map(e => e.textContent);
    return t;
}

test('the bar sits in the flow under the prompt; the switch off draws none', () => {
    const t = setup();
    const bar = t.root.querySelector('.network-term-suggest');
    assert.ok(bar);
    assert.equal(bar.getAttribute('role'), 'toolbar');
    assert.equal(bar.previousElementSibling.className, 'network-term-keys');
    assert.ok(bar.previousElementSibling.previousElementSibling.classList.contains('network-term-form'));
    assert.equal(bar.nextElementSibling, null);
    assert.equal(setup({ suggest: false }).root.querySelector('.network-term-suggest'), null);
});

test('one tap on a chip runs it, a scan too; no chip carries our finding ids', () => {
    const t = setup();
    const msf = t.chips().find(b => b.textContent === 'msfconsole');
    assert.ok(msf, 'msfconsole chip');
    msf.click();
    assert.ok(t.log().some(l => l.endsWith('msfconsole')), 'ran');
    assert.equal(t.r.mode.prompt, 'msf');
    assert.ok(t.chips().some(b => b.textContent === 'search'), 'the bar follows the mode');
    const t2 = setup({ view: view({}, false) });
    t2.chips().find(b => b.textContent === 'msfconsole').click();
    const scan = t2.chips().find(b => b.textContent.startsWith('db_nmap'));
    assert.ok(scan, 'a scan chip');
    scan.click();
    assert.equal(t2.input.value, '');
    assert.equal(t2.calls.length, 1, 'sent by the one tap');
    for (const b of [...t.chips(), ...t2.chips()]) assert.doesNotMatch(b.textContent, /\bf\d+\b/);
});

test('on a touch screen no chip focuses the prompt, so the keyboard stays down', () => {
    const saved = window.matchMedia;
    window.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' });
    try {
        const t = setup({ view: view({}, false) });
        t.input.blur();
        t.chips().find(b => b.textContent === 'msfconsole').click();
        assert.notEqual(document.activeElement, t.input);
        t.chips().find(b => b.textContent.startsWith('db_nmap')).click();
        assert.notEqual(document.activeElement, t.input);
    } finally { window.matchMedia = saved; }
    const fine = setup();
    fine.input.blur();
    fine.chips().find(b => b.textContent === 'msfconsole').click();
    assert.equal(document.activeElement, fine.input);
});

test('a short screen with the prompt focused hides the bars and keeps the keys and three log lines', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/network-console.css'), 'utf8');
    assert.match(css, /\.network-term \.network-term-suggest \{[^}]*flex-wrap: wrap;[^}]*overflow: visible;/);
    assert.match(css, /\.network-term \.network-term-chip \{[^}]*min-height: 44px;/);
    const short = css.slice(css.indexOf('@media (max-height: 460px)'), css.indexOf('@media (max-height: 300px)'));
    assert.match(short, /:has\(\.network-term-input:focus\) :is\(\.network-term-suggest, \.network-term-practice, \.network-term-strip\) \{ display: none; \}/);
    assert.match(short, /\.network-term-log\) \{ min-height: 76px; \}/);
    assert.doesNotMatch(short, /network-term-keys/);
});

test('chips are buttons, and Left/Right move between them', () => {
    const t = setup();
    t.chips()[0].click();
    const chips = t.chips();
    assert.ok(chips.length >= 2);
    for (const b of chips) { assert.equal(b.tagName, 'BUTTON'); assert.equal(b.type, 'button'); }
    chips[0].focus();
    chips[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    assert.equal(document.activeElement, chips[1]);
    chips[0].focus();
    chips[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    assert.equal(document.activeElement, chips[chips.length - 1]);
});

test('a hostile command is drawn as text only', () => {
    window.__pwned = 0;
    const bar = new S.SuggestBar(document, () => {});
    document.body.appendChild(bar.el);
    const evil = '<img src=x onerror="window.__pwned=1">';
    bar.update([{ command: evil }]);
    assert.equal(bar.el.querySelectorAll('img').length, 0);
    assert.equal(bar.el.querySelector('button').textContent, evil);
    assert.equal(window.__pwned, 0);
    bar.destroy();
});

test('pixel-art chips: 40px targets, 2px borders, square corners, the game font; the bar is never laid over the output', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/network-view-minigame.css'), 'utf8');
    const block = (sel) => {
        const at = css.indexOf(`${sel} {`);
        assert.ok(at >= 0, sel);
        return css.slice(at, css.indexOf('}', at));
    };
    const chip = block('.network-term-chip');
    assert.match(chip, /min-height:\s*40px/);
    assert.match(chip, /border:\s*2px solid/);
    assert.match(chip, /border-radius:\s*0/);
    assert.match(chip, /font-family:\s*'VT323'/);
    const bar = block('.network-term-suggest');
    assert.doesNotMatch(bar, /position:\s*(absolute|fixed)/);
    assert.match(bar, /flex-wrap:\s*nowrap/);
    assert.match(bar, /overflow-x:\s*auto/);
});

test('a quick second tap never runs the chip that has just replaced the one pressed; a key press or a later tap does', async () => {
    const picks = [];
    const bar = new S.SuggestBar(document, (item) => { picks.push(item.command); bar.update([{ command: `after ${item.command}` }]); });
    bar.update([{ command: 'one' }]);
    const tap = (detail) => bar.el.querySelector('button').dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail }));
    tap(1); tap(2); tap(3);
    assert.deepEqual(picks, ['one']);
    tap(0);
    assert.deepEqual(picks, ['one', 'after one'], 'a key press is never held');
    await new Promise(r => setTimeout(r, 650));
    tap(1);
    assert.equal(picks.length, 3, 'a later tap works');
    // Slower taps, each soon after the last: still one burst
    await new Promise(r => setTimeout(r, 650));
    tap(1);
    for (const n of [2, 1]) { await new Promise(r => setTimeout(r, 450)); tap(n); }
    assert.equal(picks.length, 4, 'a slow triple tap runs one command');
    bar.destroy();
});

test('a tap just after a late answer changes the chips runs nothing; one a moment later runs', async () => {
    const picks = [];
    const bar = new S.SuggestBar(document, (item) => picks.push(item.command));
    bar.update([{ command: 'one' }]);
    const tap = () => bar.el.querySelector('button').dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 1 }));
    tap();
    await new Promise(r => setTimeout(r, 700));
    bar.update([{ command: 'two' }]);
    tap();
    assert.deepEqual(picks, ['one']);
    await new Promise(r => setTimeout(r, 650));
    tap();
    assert.deepEqual(picks, ['one', 'two']);
    bar.destroy();
});

test('a burst of taps on a chip that stays runs it once; another chip straight after it runs', async () => {
    const picks = [];
    const bar = new S.SuggestBar(document, (item) => picks.push(item.command));
    bar.update([{ command: 'help' }, { command: 'hosts' }]);
    const tap = (i, detail) => bar.el.querySelectorAll('button')[i].dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail }));
    tap(0, 1); tap(0, 2); tap(0, 3);
    assert.deepEqual(picks, ['help']);
    tap(1, 1);
    assert.deepEqual(picks, ['help', 'hosts']);
    tap(1, 0); tap(1, 0);
    assert.equal(picks.length, 4, 'key presses are never held');
    bar.destroy();
});

test('on Tough no chip is offered in either prompt, help still lists the commands, and Easy and Normal are as they were', () => {
    try {
        for (const difficulty of ['easy', 'normal', undefined]) {
            window.breakEscapeConfig = { difficulty };
            const t = setup();
            assert.ok(t.chips().length > 0, `chips on ${difficulty}`);
            assert.ok(t.log().some(l => l.includes(FMT.OPENING_TEXT)), t.log().join('\n'));
        }
        window.breakEscapeConfig = { difficulty: 'tough' };
        const t = setup();
        const type = (line) => { t.input.value = line; t.root.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
        assert.equal(t.chips().length, 0);
        assert.ok(t.log().some(l => l.includes(FMT.OPENING_TOUGH_TEXT)) && !t.log().some(l => l.includes('pick a command')));
        type('help');
        for (const verb of ['nmap', 'msfconsole', 'scan']) assert.ok(t.log().some(l => l.startsWith(`${verb}:`) || l.startsWith(`${verb} `)), `help lists ${verb}`);
        type('msfconsole');
        assert.equal(t.r.mode.prompt, 'msf');
        assert.equal(t.chips().length, 0);
        type('help');
        for (const verb of ['search', 'use', 'set', 'run', 'sessions', 'creds']) assert.ok(t.log().some(l => l.trimStart().startsWith(`${verb} `)), `help lists ${verb}`);
    } finally { delete window.breakEscapeConfig; }
});

test('a Console opened with the sweep already done says so once; one with the sweep still to run does not', () => {
    const rows = view().networks[0].hosts;
    const own = (block, hosts) => ({ ...view(), network: { id: 'n', name: 'N' }, hosts, networks: [{ id: 'n', name: 'N', route: 'up', ops: true, ...block }] });
    const said = (t) => t.log().filter(l => l.includes(FMT.FIRST_SWEEP_TEXT)).length;
    const done = own({ swept: true }, rows);
    const t = setup({ view: done });
    assert.equal(said(t), 1);
    t.r.render(done, C.offers(done, {}), { footholdId: `sug_${n}` });
    assert.equal(said(t), 1, 'not again on a redraw');
    const before = own({ swept: false }, []);
    const t2 = setup({ view: before });
    assert.equal(said(t2), 0);
    t2.r.render(done, C.offers(done, {}), { footholdId: `sug_${n}` });
    assert.equal(said(t2), 0, 'nor after the player sweeps here');
    assert.equal(said(setup({ view: own({ swept: true, route: 'down' }, []) })), 0);
});
