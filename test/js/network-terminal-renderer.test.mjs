// The Terminal renderer (Ops S6 unit 14): the log, the prompt, the quick commands and the use strip.
// Run with: node test/js/network-terminal-renderer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mount as mountPanels, loadFixture, fixtureNames, settle } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const NVSRC = join(js, 'minigames/network-view');

// The renderer and the pure modules it imports, copied beside a package.json (the repository folder is not an ES module package)
const tmp = mkdtempSync(join(tmpdir(), 'network-terminal-renderer-'));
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
const { TerminalRenderer, HISTORY_MAX } = await load('network-view-terminal.js');
const { offers: offersOf } = await load('view-controls.js');
const { commandFor } = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');
const OM = await load('ops-model.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const viewOf = (name) => {
    const d = loadFixture(name);
    return clone({ ...d.footholds[0], techniques: d.techniques || loadFixture('techniques').techniques });
};
let n = 0;

/** A mounted Terminal on a view, with a recording ctx. */
function setup(view, { pending = [], unplugJack = null, keys = true } = {}) {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    const paused = [];
    window.pauseKeyboardInput = () => paused.push(1);
    const t = { calls: [], closed: 0, skins: [], paused, root };
    const footholdId = `term_${(n += 1)}`;
    t.footholdId = footholdId;
    t.log = FMT.logFor(footholdId, { create: true });
    t.ctx = {
        perform: (offer, echo) => { t.calls.push([offer, echo]); return undefined; },
        requestClose: () => { t.closed += 1; },
        requestSkin: (name) => { t.skins.push(name); return false; }
    };
    t.view = view;
    t.pendingSet = new Set(pending);
    t.offers = () => offersOf(t.view, { pending: t.pendingSet, unplugJack }).map(o => ({ ...o, command: commandFor(o, t.view) }));
    t.r = new TerminalRenderer();
    t.r.mount(root, t.ctx);
    t.draw = () => t.r.render(t.view, t.offers(), { footholdId });
    t.draw();
    t.input = root.querySelector('input');
    t.type = (text) => { t.input.value = text; t.input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    t.enter = (text) => { if (text !== undefined) t.type(text); t.input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
    t.key = (key, extra = {}) => {
        const e = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
        t.input.dispatchEvent(e);
        return e;
    };
    t.logText = () => [...root.querySelectorAll('.network-term-line-out')].map(e => e.textContent);
    t.buttons = () => [...root.querySelectorAll('.network-term-list button')];
    return t;
}

const attrKey = (btn) => {
    const own = btn.closest('[data-host-id], [data-resource-id], [data-network-id]');
    const parts = [btn.hasAttribute('data-unplug') ? 'unplug' : btn.dataset.action];
    if (own) parts.push(own.dataset.hostId || own.dataset.resourceId || own.dataset.networkId);
    for (const a of ['service', 'finding', 'technique']) {
        const el = btn.closest(`[data-${a}]`);
        if (el) parts.push(el.dataset[a]);
    }
    return parts.join('|');
};
const lineTexts = (t) => t.log.lines.map(l => l.map(s => s.text).join(''));
const scanOffer = (t) => t.offers().find(o => o.action === 'scan');

test('a typed line that resolves calls perform once with the offer and the typed line', () => {
    const t = setup(viewOf('swept_hosts'));
    const want = scanOffer(t);
    assert.ok(want, 'the fixture offers a scan');
    t.enter(`scan ${want.ids.hostId}`);
    assert.equal(t.calls.length, 1);
    assert.equal(t.calls[0][0].action, 'scan');
    assert.equal(t.calls[0][0].target, want.target);
    assert.equal(t.calls[0][1], `scan ${want.ids.hostId}`);
    assert.equal(t.input.value, '');
});

test('a typed nmap line sends the offer with its -p list: the scan the scene logs prints those ports', () => {
    const t = setup(viewOf('swept_hosts'));
    const want = scanOffer(t);
    // the scene writes the sent line while perform runs, as network-view-minigame.js logSent does
    t.ctx.perform = (offer, echo) => { t.calls.push([offer, echo]); FMT.recordSent(t.log, offer, echo, t.view); };
    t.enter(`nmap -sV -p 22,80 ${want.ids.hostId}`);
    assert.equal(t.calls.length, 1);
    const row = t.view.hosts.concat(...(t.view.networks || []).map(b => b.hosts || [])).find(r => r.id === want.ids.hostId);
    FMT.recordResult(t.log, t.calls[0][0], { success: true, host: clone(row) }, t.view);
    const out = t.log.lines.map(l => l.map(s => s.text).join(''));
    assert.ok(out.some(l => /^22\/tcp +closed/.test(l)), out.join('\n'));
    assert.ok(!out.some(l => /^Not shown/.test(l)));
});

test('a repeat nmap of a scanned host prints its report and performs no request', () => {
    const t = setup(viewOf('swept_hosts'));
    const rows = t.view.hosts.concat(...(t.view.networks || []).map(b => b.hosts || []));
    const scans = t.offers().filter(o => o.action === 'scan').map(o => o.ids.hostId);
    const row = rows.find(r => r.scanned === true && r.responding !== false && !scans.includes(r.id));
    assert.ok(row, 'the fixture has a scanned host');
    for (const line of [`nmap ${row.id}`, `nmap -sV ${row.id}`]) {
        const before = t.logText().length;
        t.enter(line);
        assert.ok(t.logText().slice(before).some(l => /^Nmap scan report for /.test(l)), line);
    }
    assert.equal(t.calls.length, 0);
    t.r.unmount();
});

test('a local line, a typo and a pending line call nothing, and log the echo then the reply', () => {
    const t = setup(viewOf('swept_hosts'));
    t.enter('help');
    assert.equal(t.calls.length, 0);
    let text = t.logText();
    assert.ok(text.some(l => l === '$ help'), 'echo');
    assert.ok(text.length > 3, 'reply');
    const before = text.length;
    t.enter('frobnicate');
    assert.equal(t.calls.length, 0);
    text = t.logText();
    assert.equal(text[before], '$ frobnicate');
    assert.ok(text.length > before + 1, 'a reply to the typo');

    const first = scanOffer(t);
    const p = setup(viewOf('swept_hosts'), { pending: [OM.pendingKey('scan', first.target)] });
    p.enter(`scan ${first.ids.hostId}`);
    assert.equal(p.calls.length, 0);
    assert.ok(p.logText().length >= 3, 'echo and the pending line');
});

test('an empty prompt does nothing', () => {
    const t = setup(viewOf('swept_hosts'));
    const before = t.logText().length;
    t.enter('   ');
    t.enter('');
    assert.equal(t.calls.length, 0);
    assert.equal(t.logText().length, before);
    assert.equal(t.r.history.length, 0);
});

test('every quick command calls perform with its offer and its command', () => {
    for (const name of ['swept_hosts', 'discovery_unswept', 'shares', 'findings_states', 'host_states']) {
        const t = setup(viewOf(name));
        const want = t.offers().filter(o => o.action !== 'use');
        const buttons = t.buttons().filter(b => !b.matches('[data-action="select-technique"]') && !b.classList.contains('network-term-fold'));
        assert.equal(buttons.length, want.length, name);
        buttons.forEach((b, i) => {
            b.click();
            const [offer, echo] = t.calls[t.calls.length - 1];
            assert.equal(offer.action, want[i].action, `${name} ${i}`);
            assert.equal(OM.pendingKey(offer.action, offer.target), OM.pendingKey(want[i].action, want[i].target));
            assert.equal(echo, want[i].command ?? undefined);
        });
        assert.equal(t.calls.length, want.length, name);
    }
});

test('the quick command holds the label in a span and the command in a code', () => {
    const t = setup(viewOf('swept_hosts'));
    const b = t.root.querySelector('[data-action="scan"]');
    assert.equal(b.querySelector('span').textContent, 'Scan');
    assert.equal(b.querySelector('code').textContent, scanOffer(t).command);
});

test('the two-press use: the first press alone calls nothing', () => {
    const t = setup(viewOf('techniques'));
    const tech = t.root.querySelector('[data-action="select-technique"]');
    assert.ok(tech, 'a held technique');
    const id = tech.closest('[data-technique]').dataset.technique;
    tech.click();
    assert.equal(t.calls.length, 0);
    assert.equal(t.input.value, '', 'nothing half typed is left at the prompt');
    const uses = t.buttons().filter(b => b.dataset.action === 'use');
    assert.ok(uses.length > 0, 'the strip now holds the findings');
    assert.equal(t.buttons().filter(b => b.dataset.action === 'scan').length, 0, 'the full list is swapped out');
    const alias = uses[0].closest('[data-finding]').dataset.finding;
    assert.ok(uses[0].textContent.includes(': '), 'the machine and its service');
    for (const b of uses) assert.doesNotMatch(b.textContent, /\bf\d+\b/, 'never our own id for a finding');
    assert.equal(new Set(uses.map(b => b.textContent)).size, uses.length, 'no two buttons read the same');
    uses[0].click();
    assert.equal(t.calls.length, 1);
    const [offer, echo] = t.calls[0];
    assert.equal(offer.action, 'use');
    assert.equal(offer.ids.techniqueId, id);
    assert.equal(echo, offer.command ?? undefined);
    assert.equal(t.input.value, '');
    assert.ok(t.buttons().some(b => b.dataset.action === 'select-technique'), 'back to the full list');
});

test('Back on the use strip comes after the targets, returns to the full list and sends nothing', () => {
    const t = setup(viewOf('techniques'));
    t.root.querySelector('[data-action="select-technique"]').click();
    const x = t.root.querySelector('.network-term-back');
    assert.equal(x.textContent, 'Back');
    const kids = [...x.parentNode.children];
    assert.equal(kids[kids.length - 1], x, 'Back is the last thing on the strip');
    assert.ok(kids.indexOf(x) > 0, 'the targets come first');
    x.click();
    assert.equal(t.calls.length, 0);
    assert.ok(t.buttons().some(b => b.dataset.action === 'select-technique'));
    assert.equal(t.root.querySelector('.network-term-back'), null);
});

test('hooks equal the Panels control for every fixture offer, and each title is the offer\'s (the Panels draw no title today)', async () => {
    let compared = 0;
    for (const name of fixtureNames()) {
        const unplug = name === 'planted_box';
        const h = await mountPanels(loadFixture(name), { unplug });
        const skip = new Set(['select-finding', 'select-technique', 'use']);
        const panels = h.controls().filter(b => !skip.has(b.dataset.action))
            .map(b => attrKey(b)).sort();
        h.end();
        const entry = loadFixture(name).footholds[0];
        const jack = unplug ? (entry.sourceId || 'port_a') : null;
        const t = setup(clone(entry), { unplugJack: jack });
        const term = t.buttons().filter(b => !skip.has(b.dataset.action) && !b.classList.contains('network-term-fold') && !b.classList.contains('network-term-back'))
            .map(b => attrKey(b)).sort();
        assert.deepEqual(term, panels, name);
        compared += term.length;
        for (const b of t.buttons().filter(x => x.dataset.action && !skip.has(x.dataset.action) && !x.classList.contains('network-term-fold') && !x.classList.contains('network-term-back'))) {
            assert.equal(b.title, t.offers().find(o => o.action === b.dataset.action).title, `${name} ${b.dataset.action}`);
        }
    }
    assert.ok(compared > 20, `compared ${compared} controls`);
});

test('a pending offer shows disabled with the Panels pending label', () => {
    const view = viewOf('swept_hosts');
    const probe = setup(view);
    const first = probe.offers().find(o => o.action === 'scan');
    const t = setup(view, { pending: [OM.pendingKey('scan', first.target)] });
    const b = t.root.querySelector(`[data-host-id="${first.ids.hostId}"] [data-action="scan"]`);
    assert.equal(b.disabled, true);
    assert.equal(b.querySelector('span').textContent, 'Scanning...');
    b.click();
    assert.equal(t.calls.length, 0);
});

test('folding uses the hidden attribute only', () => {
    const t = setup(viewOf('swept_hosts'));
    const list = t.root.querySelector('.network-term-list');
    assert.equal(list.hidden, true, 'layout C1: the list starts folded');
    assert.equal(t.root.querySelector('.network-term-fold').textContent, 'Show commands');
    t.root.querySelector('.network-term-fold').click();
    assert.equal(t.root.querySelector('.network-term-fold').textContent, 'Hide commands');
    assert.equal(list.hasAttribute('hidden'), false);
    t.root.querySelector('.network-term-fold').click();
    assert.equal(list.hasAttribute('hidden'), true);
    assert.equal(t.r.testState().folded, true);
    assert.equal(list.getAttribute('style'), null);
    t.draw();
    assert.equal(t.root.querySelector('.network-term-list').hidden, true, 'a redraw keeps the fold');
    t.root.querySelector('.network-term-fold').click();
    assert.equal(list.hasAttribute('hidden'), false);
});

test('history walks HISTORY_MAX entries with up and down and keeps the draft', () => {
    const t = setup(viewOf('swept_hosts'));
    for (let i = 0; i < HISTORY_MAX + 5; i++) t.enter(`nonsense${i}`);
    assert.equal(t.r.history.length, HISTORY_MAX);
    t.type('half');
    t.key('ArrowUp');
    assert.equal(t.input.value, `nonsense${HISTORY_MAX + 4}`);
    t.key('ArrowUp'); t.key('ArrowUp');
    assert.equal(t.input.value, `nonsense${HISTORY_MAX + 2}`);
    for (let i = 0; i < HISTORY_MAX * 2; i++) t.key('ArrowUp');
    assert.equal(t.input.value, 'nonsense5');
    t.key('ArrowDown');
    assert.equal(t.input.value, 'nonsense6');
    for (let i = 0; i < HISTORY_MAX * 2; i++) t.key('ArrowDown');
    assert.equal(t.input.value, 'half');
});

test('Tab completes, and data-own-tab-cycle is on the input only while it holds text', () => {
    const t = setup(viewOf('swept_hosts'));
    assert.equal(t.input.hasAttribute('data-own-tab-cycle'), false);
    t.type('sw');
    assert.equal(t.input.hasAttribute('data-own-tab-cycle'), true);
    const e = t.key('Tab');
    assert.equal(e.defaultPrevented, true);
    assert.ok(t.input.value.startsWith('sweep'), t.input.value);
    t.type('');
    assert.equal(t.input.hasAttribute('data-own-tab-cycle'), false);
    assert.equal(t.key('Tab').defaultPrevented, false, 'an empty prompt leaves Tab alone');
    t.type('x');
    t.enter();
    assert.equal(t.input.hasAttribute('data-own-tab-cycle'), false);
});

test('the prompt has a visible label, autocomplete off and no autocapitalise or spellcheck', () => {
    const t = setup(viewOf('swept_hosts'));
    assert.equal(t.input.type, 'text');
    const label = t.root.querySelector(`label[for="${t.input.id}"]`);
    assert.ok(label && label.textContent === FMT.PROMPT_LABEL);
    assert.equal(t.input.getAttribute('autocomplete'), 'off');
    assert.equal(t.input.getAttribute('autocapitalize'), 'off');
    assert.equal(t.input.getAttribute('spellcheck'), 'false');
    const log = t.root.querySelector('[role="log"]');
    assert.equal(log.getAttribute('aria-live'), 'polite');
});

test('showResult writes no log line', () => {
    const t = setup(viewOf('swept_hosts'));
    const lines = t.log.lines.length;
    const shown = t.logText().length;
    t.r.showResult(scanOffer(t), { success: true }, { footholdId: t.footholdId });
    assert.equal(t.log.lines.length, lines);
    assert.equal(t.logText().length, shown);
});

test('lines the scene writes to the log appear on the next render, and the log is not redrawn', () => {
    const t = setup(viewOf('swept_hosts'));
    const first = t.root.querySelector('.network-term-line-out');
    FMT.appendLine(t.log, [{ text: 'from the hooks', cls: 'ok' }]);
    t.draw();
    assert.equal(t.root.querySelector('.network-term-line-out'), first, 'the first line is the same element');
    assert.equal(t.logText().pop(), 'from the hooks');
    assert.equal(t.root.querySelector('.network-term-span.ok').textContent, 'from the hooks');
});

test('noteChange appends the change line once for a new machine and ignores the Panels lines', () => {
    const t = setup(viewOf('swept_hosts'));
    const shown = t.logText().length;
    t.view.hosts.push({ id: 'new_pc', kind: 'pc', name: 'New PC', host: 'LAB-09' });
    t.draw();
    t.r.noteChange({ footholdId: t.footholdId }, 'notice');
    t.r.noteChange({ footholdId: t.footholdId }, 'unplug');
    assert.equal(t.logText().length, shown);
    t.r.noteChange({ footholdId: t.footholdId });
    assert.equal(t.logText().length, shown + 1);
    assert.equal(t.logText().pop(), FMT.CHANGE_LINE_TEXT);
    t.r.noteChange({ footholdId: t.footholdId });
    assert.equal(t.logText().length, shown + 1, 'said once');
});

test('at the framework prompt the change note says hosts, the command that lists there', () => {
    const t = setup(viewOf('swept_hosts'));
    t.r.mode = { ...t.r.mode, prompt: 'msf' };
    t.view.hosts.push({ id: 'new_pc', kind: 'pc', name: 'New PC', host: 'LAB-09' });
    t.draw();
    t.r.noteChange({ footholdId: t.footholdId });
    assert.equal(t.logText().pop(), FMT.CHANGE_LINE_MSF_TEXT);
});

test('at the framework prompt a network alone never sends the player to hosts, which would list nothing new', () => {
    const t = setup(viewOf('pivot_locked'));
    t.r.mode = { ...t.r.mode, prompt: 'msf' };
    const open = viewOf('pivot_locked');
    for (const b of open.networks) if (b.via) b.via.locked = false;
    t.view = open; t.draw();
    t.r.noteChange({ footholdId: t.footholdId });
    assert.equal(t.logText().pop(), FMT.CHANGE_LINE_NET_TEXT);
    const fewer = clone(open);
    fewer.networks = fewer.networks.map(b => (b.via ? { ...b, via: { ...b.via, locked: true } } : b));
    t.view = fewer; t.draw();
    t.r.noteChange({ footholdId: t.footholdId });
    assert.equal(t.logText().pop(), FMT.CHANGE_LINE_NET_OTHER_TEXT);
});

const changeNotes = (t) => t.logText().filter(l => l === FMT.CHANGE_LINE_TEXT).length;
const refetch = (t, view) => { t.view = view; t.draw(); t.r.noteChange({ footholdId: t.footholdId }); };

test('a check, a confirmed finding or a session that adds nothing prints no change line', () => {
    const t = setup(viewOf('findings_states'));
    const view = clone(t.view);
    const rows = view.hosts.concat(...(view.networks || []).map(b => b.hosts || []));
    for (const row of rows) {
        row.scanned = true;
        for (const f of row.findings || []) f.status = 'confirmed';
        if (row.kind === 'pc') row.session = { username: 'kim', access: 'user', via: 'technique' };
    }
    refetch(t, view);
    assert.equal(changeNotes(t), 0);
});

test('a session that opens a new network prints the change line once', () => {
    const t = setup(viewOf('pivot_locked'));
    refetch(t, viewOf('pivot_open'));
    refetch(t, viewOf('pivot_open'));
    assert.equal(changeNotes(t), 1);
    const gone = viewOf('pivot_open');
    gone.networks = gone.networks.filter(b => b.id !== 'far_net');
    refetch(t, gone);
    assert.equal(changeNotes(t), 2, 'a network removed');
});

test('what show or a sweep has just listed is not announced again', () => {
    const more = () => {
        const v = viewOf('swept_hosts');
        v.hosts.push({ id: 'new_pc', kind: 'pc', name: 'New PC', host: 'LAB-09' });
        return v;
    };
    const t = setup(viewOf('swept_hosts'));
    t.view = more();
    t.draw();
    t.enter('show');
    t.r.noteChange({ footholdId: t.footholdId });
    assert.equal(changeNotes(t), 0, 'show listed it');

    const s = setup(viewOf('swept_hosts'));
    const offer = { action: 'sweep', target: 'lab_net', ids: { networkId: 'lab_net' } };
    s.r.showResult(offer, { success: true, network: { id: 'lab_net', swept: true, hosts: [{ id: 'new_pc', kind: 'pc' }] } });
    refetch(s, more());
    assert.equal(changeNotes(s), 0, 'the sweep reported them');
});

test('mount pauses the game keys; exit closes; panels asks for the Panels skin; clear empties the screen only', () => {
    const t = setup(viewOf('swept_hosts'));
    assert.equal(t.paused.length, 1);
    t.enter('panels');
    assert.deepEqual(t.skins, ['gui']);
    t.enter('exit');
    assert.equal(t.closed, 1);
    t.enter('clear');
    assert.equal(t.logText().length, 0);
    assert.ok(t.log.lines.length > 1, 'the log keeps its lines');
    t.enter('help');
    assert.equal(t.logText()[0], '$ help');
    assert.equal(t.calls.length, 0);
});

test('the mode changes with msfconsole and use, shows in the mark, and is dropped on unmount', () => {
    const t = setup(viewOf('findings_states'));
    t.enter('msfconsole');
    assert.equal(t.r.testState().mode.prompt, 'msf');
    assert.ok(t.root.querySelector('.network-term-mark').textContent.startsWith('msf'));
    t.enter('search');
    assert.equal(t.calls.length, 0);
    t.enter('use 0');
    assert.ok(t.r.testState().mode.module, 'a module is selected');
    t.enter('back');
    assert.equal(t.r.testState().mode.module, null);
    t.r.unmount();
    assert.deepEqual(t.r.mode, { prompt: 'shell', module: null, technique: null });
    assert.equal(t.root.querySelector('.network-term'), null);
});

test('testState has the skin, the log lines, the fold and the mode', () => {
    const t = setup(viewOf('swept_hosts'));
    const s = t.r.testState();
    assert.equal(s.skin, 'cli');
    assert.deepEqual(s.log, t.logText());
    assert.equal(s.folded, true);
    assert.deepEqual(s.mode, { prompt: 'shell', module: null, technique: null });
});

test('the log is capped on screen as in the log itself', () => {
    const t = setup(viewOf('swept_hosts'));
    for (let i = 0; i < FMT.LOG_CAP + 20; i++) FMT.appendLine(t.log, [{ text: `line ${i}` }]);
    t.draw();
    assert.equal(t.logText().length, FMT.LOG_CAP);
    assert.equal(t.logText().pop(), `line ${FMT.LOG_CAP + 19}`);
});

test('hostile text from the scenario and the server goes in as text, never as markup', () => {
    const evil = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=2</script>&amp;';
    const view = viewOf('findings_states');
    view.hosts[0].name = evil;
    view.hosts[0].host = evil;
    for (const f of view.hosts[0].findings || []) { f.alias = f.alias; f.summary = evil; }
    view.techniques = { phish: { name: evil, summary: evil, worksOn: [], itemId: 'card_phish' } };
    const t = setup(view);
    FMT.appendLine(t.log, [{ text: evil, cls: 'bad' }, { text: evil }]);
    t.enter(evil);
    t.enter('show');
    t.draw();
    t.r.showResult(null, null, { footholdId: t.footholdId, notice: evil, status: evil });
    assert.equal(t.root.querySelectorAll('img, script, style, iframe').length, 0);
    assert.equal(window.__pwned, undefined);
    for (const el of t.root.querySelectorAll('*')) {
        for (const a of el.attributes) assert.ok(!/^on/i.test(a.name), `attribute ${a.name}`);
    }
    assert.ok(t.logText().some(l => l.includes(evil)), 'the hostile text is shown literally');
    assert.ok(t.root.textContent.includes(evil));
});

test('control characters and an unlisted class in a log line cannot reach the screen', () => {
    const t = setup(viewOf('swept_hosts'));
    FMT.appendLine(t.log, [{ text: 'a‮b\u0007c', cls: '"><x onclick=1' }]);
    t.draw();
    const el = [...t.root.querySelectorAll('.network-term-span')].pop();
    assert.ok(!/[‮\u0007]/.test(el.textContent));
    assert.equal(el.className, 'network-term-span');
});

test('the renderer source names no HTML-writing call, eval, request or storage', () => {
    const src = readFileSync(join(NVSRC, 'network-view-terminal.js'), 'utf8');
    assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\b|new Function/);
    assert.doesNotMatch(src, /set(Timeout|Interval)\(\s*['"`]/);
    assert.doesNotMatch(src, /fetch\(|ApiClient|networkLinks|window\.open|window\.start|localStorage|window\.location/);
    assert.doesNotMatch(src, /eventDispatcher|\.emit\(|\._emit\(/);
});

test('search numbers and use numbers are one list: use <shown number> picks that hit, then check and run name its finding', async () => {
    const FW = await load('cli-gen/framework-console.js');
    const GR = await load('terminal-grammar.js');
    const view = viewOf('techniques');
    // the filtered hit is not the first module of the whole list; `search f10` numbers its own table from 0
    const all = GR.modulesOf(view, 'f10');
    const target = all.find(m => m.alias === 'f10');
    assert.ok(target && GR.modulesOf(view).findIndex(m => m.alias === 'f10') > 0, 'the fixture has a later finding to search for');
    for (const row of view.hosts) for (const f of row.findings || []) if (f.alias === 'f10') f.status = 'unconfirmed';
    const t = setup(view);
    t.enter('msfconsole');
    t.enter('search f10');
    // One row per path (f1 takes the same modules, so the rows name no finding), each carrying the number `use` counts
    const hits = all.filter(m => m.alias === 'f10');
    const shown = t.logText().filter(l => hits.some(m => l.includes(` ${m.module} `)));
    assert.equal(shown.length, hits.length, JSON.stringify(t.logText()));
    assert.ok(!t.logText().some(l => /\(f10\)|\(f1\)/.test(l)), 'no row names a finding');
    shown.forEach((line, i) => assert.match(line, new RegExp(`^\\s*${hits[i].number}\\s`), 'the hit carries the number use counts'));
    t.enter(`use ${target.number}`);
    // The path has two targets: RHOSTS is unset, as the real tool loads it, and check says so and sends nothing
    assert.equal(t.r.testState().mode.opts.RHOSTS, '');
    t.enter('check');
    assert.equal(t.calls.length, 0);
    assert.ok(t.logText().includes('[-] Msf::OptionValidateError One or more options failed to validate: RHOSTS.'));
    t.enter(`set RHOSTS ${GR.hostAddress(view, target.row)}`);
    assert.equal(t.r.testState().mode.module, target.findingId);
    t.enter('check');
    assert.equal(t.calls.length, 1);
    assert.equal(t.calls[0][0].action, 'confirm');
    assert.equal(t.calls[0][0].ids.findingId, target.findingId);
    for (const row of t.view.hosts) for (const f of row.findings || []) if (f.alias === 'f10') f.status = 'confirmed';
    t.draw();
    t.enter('run');
    const last = t.calls[t.calls.length - 1][0];
    assert.equal(last.action, 'use');
    assert.equal(last.ids.findingId, target.findingId);
    assert.equal(last.ids.techniqueId, target.attackId, 'the module is the attack');

    // both lists keep one order even with another block placed before the own one
    const v2 = clone(view);
    const extra = clone(v2.networks[0]);
    extra.id = 'other_net';
    extra.hosts = extra.hosts.map(h => ({ ...h, id: `${h.id}_o`, findings: (h.findings || []).map(f => ({ ...f, id: `${f.id}_o`, alias: `${f.alias}o`, hostId: `${h.id}_o` })) }));
    v2.networks = [extra, ...v2.networks];
    assert.deepEqual(FW.moduleList(v2).map(m => [m.number, m.finding.id]), GR.modulesOf(v2).map(m => [m.number, m.findingId]));
});

test('R1-C7: a redraw keeps focus on the quick command that had it; the log is silent until its first fill is drawn', () => {
    const t = setup(viewOf('swept_hosts'));
    const btns = t.buttons().filter(b => !b.disabled);
    assert.ok(btns.length >= 2);
    const target = btns[btns.length - 1];
    const want = attrKey(target);
    target.focus();
    assert.equal(document.activeElement, target);
    t.draw();
    assert.notEqual(document.activeElement, t.input, 'focus did not move to the prompt');
    assert.equal(attrKey(document.activeElement), want);
    // a command that is gone: the prompt takes the focus
    t.buttons().filter(b => !b.disabled)[0].focus();
    t.view = viewOf('plain');
    t.draw();
    assert.ok(document.activeElement === t.input || t.root.contains(document.activeElement));
    // the first fill comes before the log speaks
    const fresh = document.createElement('div');
    document.body.appendChild(fresh);
    const r = new TerminalRenderer();
    r.mount(fresh, t.ctx);
    assert.equal(fresh.querySelector('[role="log"]').getAttribute('aria-live'), 'off');
    r.render(t.view, [], { footholdId: t.footholdId });
    assert.equal(fresh.querySelector('[role="log"]').getAttribute('aria-live'), 'polite');
});

test('R1-C13 / D3b: the first Tab that adds nothing lists nothing; the second lists the matches in columns, filled downwards', () => {
    const t = setup(viewOf('swept_hosts'));
    t.type('s');          // sweep, scan, search... more than one verb starts with s
    const lines = t.log.lines.length;
    t.key('Tab');
    assert.equal(t.input.value, 's', 'nothing more to add');
    assert.equal(t.log.lines.length, lines, 'the first Tab lists nothing');
    t.key('Tab');
    const added = lineTexts(t).slice(lines);
    assert.equal(added[0], '$ s', 'the line is echoed above the list');
    const words = t.log.lines.slice(lines + 1).flatMap(l => l.map(x => x.text));
    assert.ok(words.includes('scan') && words.includes('sweep'), JSON.stringify(words));
    const sorted = [...words].sort();
    // Filled down the columns: the first column holds the first names in order
    const rows = t.log.lines.length - lines - 1;
    const firstCol = t.log.lines.slice(lines + 1).map(l => l[0].text);
    assert.deepEqual(firstCol, sorted.slice(0, rows));
    assert.ok(t.log.lines.slice(lines + 1).every(l => l.slice(0, -1).every(x => x.w > 0)), 'cells pad to one width');
    // A changed line starts again: one match completes and lists nothing
    const n = t.log.lines.length;
    t.type('swee'); t.key('Tab');
    assert.equal(t.input.value, 'sweep ');
    assert.equal(t.log.lines.length, n);
});

test('D3b: Tab after sessions -i completes the open session numbers', () => {
    const t = setup(sessionView());
    t.enter('msfconsole');
    t.type('sessions -i ');
    t.key('Tab');
    assert.equal(t.input.value, 'sessions -i 1 ');
    assert.equal(t.calls.length, 0);
});

test('D3b: in a shell a second Tab lists the shell\'s own matches under its prompt', () => {
    const t = setup(sessionView());
    t.enter('msfconsole');
    t.enter('sessions -i 1');
    const mark = t.root.querySelector('.network-term-mark').textContent;
    t.type('c');
    t.key('Tab'); t.key('Tab');
    const text = lineTexts(t);
    const at = text.lastIndexOf(`${mark} c`);
    assert.ok(at >= 0, text.slice(-4).join('\n'));
    const words = t.log.lines.slice(at + 1).flatMap(l => l.map(x => x.text));
    assert.ok(words.includes('cd') && words.includes('cat'), JSON.stringify(words));
    assert.ok(!words.includes('msfconsole') && !words.includes('sessions'), 'no framework words');
});

test('R2-8: a held Tab key does not grow the log: the same matches line is written once', () => {
    const t = setup(viewOf('swept_hosts'));
    t.type('s');
    t.key('Tab');
    t.type(t.input.value);
    t.key('Tab');
    const after = t.logText().length;
    for (let i = 0; i < 1000; i++) t.key('Tab');
    assert.equal(t.logText().length, after);
});

test('a span with a width is a cell (class and its width as --cell-w); a plain line has neither', () => {
    const t = setup(viewOf('swept_hosts'));
    FMT.appendLine(t.log, [{ text: 'NAME ', w: 12, cls: 'head' }, { text: 'STATUS' }]);
    FMT.appendLine(t.log, [{ text: 'plain words' }]);
    FMT.appendLine(t.log, [{ text: 'bad ', w: 81 }, { text: 'x' }]);
    t.draw();
    const lines = [...t.root.querySelectorAll('.network-term-log .network-term-line-out')];
    const cellLine = lines.find(l => l.textContent === 'NAME STATUS');
    assert.ok(cellLine.classList.contains('network-term-row'));
    const cell = cellLine.children[0];
    assert.ok(cell.classList.contains('network-term-cell') && cell.classList.contains('head'));
    assert.equal(cell.style.getPropertyValue('--cell-w'), '12ch');
    assert.ok(!cellLine.children[1].classList.contains('network-term-cell'));
    assert.equal(cellLine.children[1].style.getPropertyValue('--cell-w'), '');
    const plain = lines.find(l => l.textContent === 'plain words');
    assert.ok(!plain.classList.contains('network-term-row'));
    assert.ok(!plain.children[0].classList.contains('network-term-cell') && plain.children[0].style.getPropertyValue('--cell-w') === '');
    const bad = lines.find(l => l.textContent === 'bad x');
    assert.ok(!bad.classList.contains('network-term-row'), 'a bad width never reaches a style');
    assert.equal(bad.children[0].style.getPropertyValue('--cell-w'), '');
});

test('Confirm and Use buttons name the machine and service, never a finding id', () => {
    let confirms = 0, uses = 0;
    for (const name of fixtureNames()) {
        let t;
        try { t = setup(viewOf(name)); } catch (e) { continue; }
        const aliases = new Set();
        for (const b of [...(t.view.hosts || []), ...(t.view.networks || []).flatMap(nw => nw.hosts || [])]) for (const f of b?.findings || []) if (f?.alias) aliases.add(f.alias);
        for (const btn of t.buttons()) {
            const words = btn.textContent.split(/[^\w.-]+/);
            for (const a of aliases) assert.ok(!words.includes(a), `${name}: "${btn.textContent}" names ${a}`);
            const action = btn.getAttribute('data-action');
            if (action === 'confirm') {
                confirms += 1;
                assert.equal(btn.querySelector('.network-term-quick-label').textContent, 'Confirm');
                assert.match(btn.querySelector('.network-term-quick-place')?.textContent || '', /^\(.+\)$/, `${name}: a confirm names its place`);
            }
            if (action === 'select-technique' && btn.querySelector('.network-term-quick-place')) uses += 1;
        }
    }
    assert.ok(confirms > 0 && uses > 0, `fixtures reach both kinds (${confirms}, ${uses})`);
});

test('a table row keeps its columns at any width: the log scrolls sideways inside itself, and no narrow rule wraps a row', () => {
    const css = readFileSync(new URL('../../public/break_escape/css/network-console.css', import.meta.url), 'utf8');
    const base = readFileSync(new URL('../../public/break_escape/css/network-view-minigame.css', import.meta.url), 'utf8');
    // Desktop: the column's width comes from the renderer's variable, one line per row, sideways scroll kept
    assert.match(base, /\.network-term-cell \{[^}]*white-space: pre;[^}]*min-width: var\(--cell-w, 0\);/);
    assert.match(base, /\.network-term-row \{ white-space: pre;/);
    assert.match(css, /\.network-term-log \{ container: term-log \/ inline-size; \}/);
    assert.match(base, /\.network-term-log:has\(\.network-term-row\) \{ overflow-x: auto; \}/);
    assert.doesNotMatch(css, /@container term-log/);
    assert.doesNotMatch(css, /\.network-term-(row|cell)\b[^{]*\{[^}]*(flex|pre-wrap|text-overflow|overflow: hidden)/, 'nothing wraps a row or is cut');
});

test('the practice line shows above the log only when the page says so, and is not a log line', () => {
    const drawn = (config) => {
        window.breakEscapeConfig = config;
        const t = setup(viewOf(fixtureNames()[0]));
        const el = t.root.querySelector('.network-term-practice');
        assert.equal(t.logText().join(' ').includes('for practice'), false);
        if (el) assert.equal(el.parentNode.firstElementChild, el);
        t.r.unmount();
        return el?.textContent ?? null;
    };
    const before = window.breakEscapeConfig;
    try {
        assert.equal(drawn({ practiceNote: true }), FMT.PRACTICE_TEXT); // development and test
        assert.equal(drawn({ practiceNote: false }), null); // production
        assert.equal(drawn({}), null); // flag missing
        assert.equal(drawn({ practiceNote: 'true' }), null);
        assert.equal(drawn(undefined), null);
    } finally { window.breakEscapeConfig = before; }
});

// ----- layout C1 -----

test('C1: log, then prompt, then the key row, then the suggestion bar', () => {
    const t = setup(viewOf('swept_hosts'));
    const order = [...t.root.querySelector('.network-term').children].map(c => c.className).filter(c => c !== 'network-term-practice');
    assert.deepEqual(order, ['network-term-body', 'network-term-form', 'network-term-keys', 'network-term-suggest']);
});

test('C1: the log follows its newest line, but not while the player has scrolled up', () => {
    const t = setup(viewOf('swept_hosts'));
    const el = t.r.logEl;
    let top = 0;
    Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => 1000 });
    Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => 200 });
    Object.defineProperty(el, 'scrollTop', { configurable: true, get: () => top, set: (v) => { top = v; } });
    const line = (text) => { FMT.appendLine(t.log, [{ text }]); t.draw(); };
    line('one');
    assert.equal(top, 1000);
    top = 100;
    el.dispatchEvent(new window.Event('scroll'));
    line('two');
    assert.equal(top, 100, 'reading: left where they are');
    top = 790;
    el.dispatchEvent(new window.Event('scroll'));
    line('three');
    assert.equal(top, 1000, 'back at the end: following again');
    top = 100;
    el.dispatchEvent(new window.Event('scroll'));
    t.enter('help');
    assert.equal(top, 1000, 'a line just sent shows its answer');
});

test('C1: the touch keys Tab, Up and Enter act on the prompt and keep it focused', () => {
    const t = setup(viewOf('swept_hosts'));
    const key = (k) => t.root.querySelector(`.network-term-key[data-key="${k}"]`);
    for (const k of ['tab', 'up', 'enter']) {
        assert.equal(key(k).type, 'button');
        const down = new window.MouseEvent('pointerdown', { bubbles: true, cancelable: true });
        key(k).dispatchEvent(down);
        assert.equal(down.defaultPrevented, true);
    }
    t.input.value = 'hel';
    key('tab').click();
    assert.equal(t.input.value, 'help ');
    key('enter').click();
    assert.equal(t.input.value, '');
    assert.equal(document.activeElement, t.input);
    key('up').click();
    assert.equal(t.input.value, 'help '); // the line as it was sent
});

test('C1 stylesheet: 44px keys and chips on touch, 2px borders, square corners, reduced motion', () => {
    const css = readFileSync(new URL('../../public/break_escape/css/network-console.css', import.meta.url), 'utf8');
    assert.match(css, /\.network-term \.network-term-key \{[^}]*min-height: 44px;[^}]*min-width: 44px;/);
    assert.match(css, /@media \(pointer: coarse\) \{\s*\.network-term \.network-term-keys \{\s*display: flex;/);
    assert.match(css, /prefers-reduced-motion: reduce/);
    assert.doesNotMatch(css, /border-radius: (?!0)/);
    assert.doesNotMatch(css, /border(-width)?: [13-9]px/);
    const page = readFileSync(new URL('../../app/views/break_escape/games/show.html.erb', import.meta.url), 'utf8');
    assert.ok(page.indexOf('network-console.css') > page.indexOf('network-view-minigame.css'));
});

test('phone prompt rule: after a long prompt the typing field takes a line of its own', () => {
    const css = readFileSync(new URL('../../public/break_escape/css/network-console.css', import.meta.url), 'utf8');
    const rule = (sel) => new RegExp(`\\.network-term \\.${sel} \\{([^}]*)\\}`).exec(css)?.[1] || '';
    // the line wraps, so the field can drop below the prompt instead of being squeezed beside it
    assert.match(rule('network-term-line'), /flex-wrap: wrap;/);
    // the prompt (a module's path) may break and never grows wider than the line (the base sheet has white-space: pre)
    const mark = rule('network-term-mark');
    assert.match(mark, /min-width: 0;/);
    assert.match(mark, /max-width: 100%;/);
    assert.match(mark, /white-space: pre-wrap;/);
    assert.match(mark, /overflow-wrap: anywhere;/);
    // the field keeps a usable width, so with a long prompt it wraps to the next line rather than shrinking to nothing
    const input = rule('network-term-input');
    assert.match(input, /flex: 1 1 12em;/);
    assert.match(input, /min-width: min\(12em, 100%\);/);
});

test('FIX_L2 I: the Show commands button never shrinks in the height-capped strip, so its label sits inside its border', () => {
    const css = readFileSync(new URL('../../public/break_escape/css/network-console.css', import.meta.url), 'utf8');
    const fold = /\.network-term \.network-term-fold \{([^}]*)\}/.exec(css)?.[1] || '';
    // The strip is a column with a max-height: a flex item shrinks to its min-height, under the 9-slice border and padding
    assert.match(fold, /flex: 0 0 auto;/);
    assert.match(fold, /padding-top: (\d+)px;/);
    assert.match(fold, /padding-bottom: (\d+)px;/);
    const pad = Number(/padding-top: (\d+)px;/.exec(fold)[1]) + Number(/padding-bottom: (\d+)px;/.exec(fold)[1]);
    // the thickest theme border (14px a side) plus padding plus a 20px line fits the 44px touch height with room
    assert.ok(2 * 14 + pad + 16 <= 56, `padding ${pad}`);
    assert.match(fold, /line-height: 20px;/);
});

test('a dropped option is noted above a listing and on an error answer', () => {
    const t = setup(viewOf('swept_hosts'));
    t.enter('msfconsole -q');
    t.enter('hosts -v');
    const at = t.logText().indexOf('Ignored by this console: -v');
    assert.ok(at >= 0);
    assert.ok(at < t.logText().length - 1, 'the listing follows the note');
    t.enter('run -j');
    assert.ok(!t.logText().includes('Ignored by this console: -j'), 'run is refused here: the error alone');
    t.enter('run -j 10.20.0.13');
    assert.ok(t.logText().some(l => l.includes('Not read here: 10.20.0.13')));
    assert.equal(t.calls.length, 0);
});

test('the commands strip comes before the log, and the visual viewport listener goes on close', () => {
    const seen = [];
    const vv = { addEventListener: (n, f) => seen.push(['add', n, f]), removeEventListener: (n, f) => seen.push(['remove', n, f]) };
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: vv });
    try {
        const t = setup(viewOf('swept_hosts'));
        assert.equal(t.root.querySelector('.network-term-body').firstElementChild.className, 'network-term-strip');
        t.r.unmount();
        assert.deepEqual(seen.map(x => x.slice(0, 2)), [['add', 'resize'], ['remove', 'resize']]);
        assert.equal(seen[0][2], seen[1][2]);
    } finally { delete window.visualViewport; }
});

test('run -j sends the same offer as run; with an inline target it sends nothing', async () => {
    const GR = await load('terminal-grammar.js');
    const view = viewOf('techniques');
    for (const row of view.hosts) for (const f of row.findings || []) if (f.alias === 'f10') f.status = 'confirmed';
    const target = GR.allModules(view).find(m => m.alias === 'f10');
    const sent = (line) => {
        const t = setup(clone(view));
        t.enter('msfconsole');
        t.enter(`use ${target.module}`);
        t.enter(`set RHOSTS ${GR.hostAddress(view, target.row)}`);
        t.enter(line);
        return { offers: t.calls.map(c => c[0]), log: t.logText() };
    };
    const plain = sent('run').offers;
    assert.equal(plain.length, 1);
    const flagged = sent('run -j');
    assert.deepEqual(flagged.offers, plain);
    assert.ok(flagged.log.includes('Ignored by this console: -j'));
    for (const line of ['run -j RHOSTS=10.20.0.13', 'exploit -j RHOSTS=10.20.0.13', 'run -z 10.20.0.13']) assert.deepEqual(sent(line).offers, [], line);
});

test('a line typed while a win waits is echoed at once, and once only after it runs', () => {
    const host = (t) => t.offers().find(o => o.action === 'scan').command.split(' ').pop();
    const cases = [
        ['a local command', () => 'help', 0],
        ['an offer with earlier output', (t) => `nmap -sV --reason ${host(t)}`, 1],
        ['a plain offer', (t) => `nmap -sV ${host(t)}`, 1]
    ];
    for (const [label, lineFor, calls] of cases) {
        const t = setup(viewOf('swept_hosts'));
        const line = lineFor(t);
        const echo = `$ ${line}`;
        const echoes = () => t.logText().filter(l => l === echo).length;
        t.r.holdsWin();
        t.enter(line);
        assert.equal(echoes(), 1, `${label}: at once`);
        const before = t.logText().length;
        assert.equal(t.calls.length, 0, `${label}: waits`);
        t.r.focusWin();
        assert.equal(echoes(), 1, `${label}: after it runs`);
        assert.equal(t.calls.length, calls, label);
        // The scene is handed no echo of its own to log
        if (calls) assert.equal(t.calls[0][1], '', label);
        if (label !== 'a plain offer') assert.ok(t.logText().length > before, `${label}: output follows`);
        t.r.unmount();
    }
});

test('a line still held when the console is switched away is noted as not run, once, and never sent', () => {
    const t = setup(viewOf('swept_hosts'));
    const scan = `nmap -sV ${t.offers().find(o => o.action === 'scan').command.split(' ').pop()}`;
    t.r.holdsWin();
    t.enter(scan);
    t.enter('help');
    t.r.unmount();
    const lines = () => t.log.lines.map(spans => spans.map(s => s.text).join(''));
    for (const line of [scan, 'help']) {
        const note = `Not run: ${line}. Type it again.`;
        assert.equal(lines().filter(l => l === note).length, 1, note);
        assert.equal(t.log.lines[lines().indexOf(note)][0].cls, 'note');
    }
    assert.equal(t.calls.length, 0);
    const count = lines().length;
    t.r.unmount();
    t.r.mount(t.root, t.ctx);
    t.draw();
    t.r.focusWin();
    assert.equal(lines().length, count, 'nothing is added or run later');
    assert.equal(t.calls.length, 0);
    t.r.unmount();
});

test('a password on a line still held when the console is switched away is never shown', () => {
    const t = setup(viewOf('swept_hosts'));
    t.r.holdsWin();
    t.enter('set PASSWORD made-up-word');
    t.r.unmount();
    const text = t.log.lines.map(spans => spans.map(s => s.text).join('')).join('\n');
    assert.match(text, /Not run: set PASSWORD \*+\. Type it again\./);
    assert.ok(!text.includes('made-up-word'), text);
});

test('a host the server says runs nothing: all ports closed and our note; a repeat prints it again and sends nothing; no chip', () => {
    const t = setup(viewOf('swept_hosts'));
    const want = scanOffer(t);
    t.ctx.perform = (offer, echo) => { t.calls.push([offer, echo]); FMT.recordSent(t.log, offer, echo, t.view); };
    t.enter(`nmap ${want.ids.hostId}`);
    assert.equal(t.calls.length, 1);
    FMT.recordResult(t.log, t.calls[0][0], { success: false, reason: 'not_needed' }, t.view);
    t.draw();
    const report = (lines) => {
        assert.ok(lines.some(l => /^All 1000 scanned ports on .+ are in ignored states\.$/.test(l)), lines.join('\n'));
        assert.ok(lines.some(l => l === 'Not shown: 1000 closed tcp ports (reset)'));
        assert.ok(lines.some(l => /^Host is up/.test(l)) && lines.some(l => /^Nmap done: 1 IP address \(1 host up\)/.test(l)));
        assert.ok(!lines.some(l => /nothing more to find out/.test(l)));
    };
    const first = t.log.lines.map(l => l.map(s => s.text).join(''));
    report(first);
    const noteLine = t.log.lines.find(l => /nothing to attack on it directly/.test(l.map(s => s.text).join('')));
    assert.ok(noteLine && noteLine.every(s => s.cls === 'note'), 'our note is in the note class');
    const at = t.log.lines.length;
    for (const line of [`nmap ${want.ids.hostId}`, `scan ${want.ids.hostId}`]) {
        t.enter(line);
        assert.equal(t.calls.length, 1, `${line}: nothing sent`);
    }
    const again = t.log.lines.slice(at).map(l => l.map(s => s.text).join(''));
    report(again);
    assert.equal(again.filter(l => /nothing to attack on it directly/.test(l)).length, 2);
    const chips = [...t.root.querySelectorAll('button.network-term-chip')].map(b => b.textContent);
    const line = commandFor(want, t.view);
    assert.ok(!chips.includes(line), `${line} in ${chips.join(' | ')}`);
    // A sweep answered not_needed keeps its words
    const sweep = FMT.logFor(`term_sweep_${n}`, { create: true });
    FMT.recordResult(sweep, { action: 'sweep', target: 'n', ids: { networkId: 'n' } }, { success: false, reason: 'not_needed' }, t.view);
    assert.ok(sweep.lines.some(l => /nothing more to find out/.test(l.map(s => s.text).join(''))));
    t.r.unmount();
});

test('each line nmap refuses prints its own words and sends nothing; nmap at the msf prompt says it runs the system one', () => {
    const view = viewOf('swept_hosts');
    view.hosts = [...(view.hosts || [])];
    for (const n of view.networks) n.hosts = [...n.hosts, { id: 'dead01', kind: 'device', name: 'dead01', responding: false, scanned: false, services: [], findings: [] }];
    const t = setup(view);
    const host = scanOffer(t).ids.hostId;
    const shown = (line) => { const before = t.logText().length; t.enter(line); return t.logText().slice(before + 1); };
    const SEE = 'See the output of nmap -h for a summary of options.';
    const HELP = 'Type help to see the commands this terminal takes.';
    assert.deepEqual(shown(`nmap --badflag ${host}`), ["nmap: unrecognized option '--badflag'", SEE, HELP]);
    assert.deepEqual(shown(`nmap -z ${host}`), ["nmap: unrecognized option '-z'", SEE, HELP]);
    assert.deepEqual(shown('nmap -p'), ["nmap: option requires an argument -- 'p'", SEE, 'Put a value after that option, such as -p 80.']);
    const noTarget = shown('nmap -sV');
    assert.match(noTarget[0], /^Starting Nmap 7\.95 \( https:\/\/nmap\.org \)/);
    assert.equal(noTarget[1], 'WARNING: No targets were specified, so 0 hosts scanned.');
    assert.match(noTarget[2], /^Nmap done: 0 IP addresses \(0 hosts up\) scanned( in \d+\.\d\d seconds)?$/);
    const name = shown('nmap frobbox');
    assert.equal(name[1], 'Failed to resolve "frobbox".');
    assert.equal(name[2], 'WARNING: No targets were specified, so 0 hosts scanned.');
    assert.match(name[4], /^Machines listed here: /);
    const ports = shown(`nmap -p abc ${host}`);
    assert.deepEqual(ports.slice(1), ["Found no matches for the service mask 'abc' and your specified protocols", 'QUITTING!', 'Give ports as numbers, such as -p 80 or -p 80,443.']);
    const down = shown('nmap dead01');
    assert.equal(down[1], 'Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn');
    assert.match(down[2], /^Nmap done: 1 IP address \(0 hosts up\) scanned( in \d+\.\d\d seconds)?$/);
    assert.equal(down[3], 'Find out why it is switched off, then scan it again.');
    assert.equal(t.calls.length, 0, 'nothing was sent');
    t.enter('msfconsole');
    const msf = shown('nmap -sV frobbox');
    assert.deepEqual(msf.slice(0, 2), ['[*] exec: nmap -sV frobbox', '']);
    assert.equal(t.calls.length, 0);
    const db = shown('db_nmap frobbox');
    assert.ok(!db.some(l => l.startsWith('[*] exec:')), db.join(' / '));
});

test('plain nmap shows no versions; the same machine again with -sV prints them from the record and sends nothing', () => {
    const t = setup(viewOf('swept_hosts'));
    const want = scanOffer(t);
    const rows = [...(t.view.hosts || []), ...(t.view.networks || []).flatMap(b => b.hosts || [])].filter(h => h.id === want.ids.hostId);
    const row = rows[0];
    t.ctx.perform = (offer, echo) => { t.calls.push([offer, echo]); FMT.recordSent(t.log, offer, echo, t.view); };
    const text = (from) => t.log.lines.slice(from).map(l => l.map(s => s.text).join(''));
    t.enter(`nmap ${want.ids.hostId}`);
    // what the server's scan leaves in the view
    Object.assign(row, { scanned: true, services: [{ name: 'web', label: 'web', port: 80, product: 'TestHttpd', version: '9.9' }] });
    for (const other of rows.slice(1)) Object.assign(other, clone(row));
    FMT.recordResult(t.log, t.calls[0][0], { success: true, host: clone(row) }, t.view);
    t.draw();
    const plain = text(0);
    assert.ok(plain.some(l => /^PORT +STATE +SERVICE$/.test(l)), plain.join('\n'));
    assert.ok(!plain.some(l => /TestHttpd/.test(l)), plain.join('\n'));
    const at = t.log.lines.length;
    t.enter(`nmap -sV ${want.ids.hostId}`);
    assert.equal(t.calls.length, 1, 'nothing sent');
    const again = text(at);
    assert.ok(again.some(l => /^PORT +STATE +SERVICE +VERSION$/.test(l)), again.join('\n'));
    assert.ok(again.some(l => /TestHttpd 9\.9/.test(l)), again.join('\n'));
    t.r.unmount();
});

test('hosts -R / services -R: one match runs set RHOSTS as typed and sends nothing; several set nothing and say so', () => {
    const t = setup(viewOf('findings_states'));
    t.enter('msfconsole');
    t.enter('use 0');
    let mark = t.logText().length;
    t.enter('hosts -R');
    // (a path several findings share loads with RHOSTS unset: -R sets it, and the typed line then changes nothing)
    const mode = JSON.stringify(t.r.testState().mode);
    const one = t.logText().slice(mark);
    const addr = one.map(l => /^\s+(\d+\.\d+\.\d+\.\d+)\s/.exec(l)).find(Boolean)[1];
    assert.ok(one.some(l => l.trim() === `RHOSTS => ${addr}`), JSON.stringify(one));
    // The same line typed by hand prints the same
    mark = t.logText().length;
    t.enter(`set RHOSTS ${addr}`);
    assert.deepEqual(t.logText().slice(mark + 1), one.slice(one.findIndex(l => /RHOSTS =>/.test(l))));
    assert.equal(JSON.stringify(t.r.testState().mode), mode, 'the same host: the module is unchanged');
    // A second host listed: -R alone matches both and sets nothing
    const row = t.view.hosts[0];
    const copy = { ...clone(row), id: `${row.id}_two`, name: 'Second copy', findings: [] };
    // A new view object: the address book is kept per view
    t.view = clone(t.view);
    t.view.hosts.push(copy);
    for (const b of t.view.networks || []) if ((b.hosts || []).some(h => h.id === row.id)) b.hosts.push(clone(copy));
    t.draw();
    mark = t.logText().length;
    t.enter('hosts -R');
    const many = t.logText().slice(mark);
    assert.equal(many.filter(l => /^\s+\d+\.\d+\.\d+\.\d+\s/.test(l)).length, 2, JSON.stringify(many));
    assert.ok(many.some(l => /takes one target, so RHOSTS is unchanged\. Matched: /.test(l)), JSON.stringify(many));
    assert.ok(!many.some(l => /RHOSTS =>/.test(l)));
    mark = t.logText().length;
    t.enter('services -S no-such-service -R');
    assert.ok(t.logText().slice(mark).some(l => l === 'Nothing matched, so RHOSTS is unchanged.'));
    assert.equal(t.calls.length, 0, 'nothing sent');
});

// ---------------------------------------------------------------------------------------------
// The session shell (slice D3): sessions -i <n> enters cli-gen/session-shell.js; only desktop sends
// ---------------------------------------------------------------------------------------------

/** A view whose first host is a pc holding a session, as sessions lists it (number 1). */
function sessionView(session = { username: 'sam', displayName: 'Sam' }) {
    const v = viewOf('swept_hosts');
    v.networks = [];
    Object.assign(v.hosts[0], { kind: 'pc', name: 'Linux PC', session: { ...session } });
    return v;
}
const inShell = (t) => t.r.testState().shell;

test('sessions -i 1 enters the shell and sends nothing; the prompt is the shell\'s; commands run there', () => {
    const t = setup(sessionView());
    t.enter('msfconsole');
    t.calls.length = 0;
    t.enter('sessions -i 1');
    assert.equal(t.calls.length, 0, 'sessions -i sends nothing');
    assert.equal(inShell(t), 1);
    const text = t.log.lines.map(l => l.map(s => s.text).join(''));
    assert.ok(text.includes('[*] Starting interaction with 1...'), text.join('\n'));
    const mark = t.root.querySelector('.network-term-mark').textContent;
    assert.match(mark, /^sam@[A-Za-z0-9-]+:~\$$/);
    t.enter('whoami');
    const after = t.log.lines.map(l => l.map(s => s.text).join(''));
    assert.equal(after[after.length - 1], 'sam');
    assert.equal(after[after.length - 2], `${mark} whoami`);
    assert.equal(t.calls.length, 0);
    // Inside the shell the chips are the shell's own, and one tap runs one
    const chips = () => [...t.root.querySelectorAll('.network-term-suggest button')].map(b => b.textContent);
    assert.ok(['ls', 'dir'].includes(chips()[0]) && chips().includes('exit'), chips().join(' | '));
    assert.ok(!chips().includes('msfconsole') && !chips().includes('search'));
});

test('a version scan after the shell opened leaves what the machine already showed', () => {
    const v = sessionView();
    const smb = { name: 'smb', port: 445 };
    Object.assign(v.hosts[0], { name: 'Office NAS', machineKind: 'nas', scanned: true, services: [{ name: 'ssh', port: 22 }, smb] });
    const t = setup(v);
    t.enter('msfconsole');
    t.enter('sessions -i 1');
    const read = () => {
        const from = t.log.lines.length;
        for (const c of ['cat /opt/cobblestack/VERSION', 'grep -h starting /var/log/cobblestack/volmgrd.log']) t.enter(c);
        return t.log.lines.slice(from).map(l => l.map(s => s.text).join('').replace(/^.*\$ /, '$ ')).join('\n');
    };
    const before = read();
    assert.match(before, /Cobblestack 2\./);
    Object.assign(smb, { product: 'Cobblestack', version: '9.4' });
    assert.equal(read(), before);
});

test('desktop in the shell sends the row\'s Open offer once; background and exit return to msf', () => {
    const t = setup(sessionView());
    t.enter('msfconsole');
    t.enter('sessions -i 1');
    t.calls.length = 0;
    t.enter('desktop');
    assert.equal(t.calls.length, 1);
    assert.equal(t.calls[0][0].action, 'open');
    assert.equal(t.calls[0][0].ids.hostId, t.view.hosts[0].id);
    assert.equal(inShell(t), 1, 'still in the shell');
    t.enter('cd /tmp');
    t.enter('background');
    assert.match(t.root.querySelector('.network-term-mark').textContent, /^Background session 1\? \[y\/N\]$/);
    t.enter('y');
    assert.equal(inShell(t), null);
    const text = t.log.lines.map(l => l.map(s => s.text).join(''));
    assert.ok(text.includes('Background session 1? [y/N] y'), 'the y shows after the question, as at a real prompt');
    assert.ok(!t.r.history.includes('y'));
    // Back in: the same folder
    t.enter('sessions -i 1');
    t.enter('pwd');
    const pwd = t.log.lines.map(l => l.map(s => s.text).join(''));
    assert.equal(pwd[pwd.length - 1], '/tmp');
    t.enter('exit');
    assert.equal(inShell(t), null);
    const afterExit = t.log.lines.map(l => l.map(s => s.text).join('')).join('\n');
    assert.doesNotMatch(afterExit, /closed/, 'the session stays open: no closed line');
    assert.match(afterExit, /Session 1 is still open: sessions lists it, and sessions -i 1 opens a shell on it again\./);
    t.enter('sessions -i 1');
    t.enter('pwd');
    const fresh = t.log.lines.map(l => l.map(s => s.text).join(''));
    assert.equal(fresh[fresh.length - 1], '/home/sam', 'exit dropped the state');
    assert.equal(t.calls.length, 1, 'only desktop sent anything');
});

test('a session the view no longer holds: our note, back to msf; a kept one keeps its place', () => {
    const t = setup(sessionView());
    t.enter('msfconsole');
    t.enter('sessions -i 1');
    t.enter('cd /tmp');
    // The link goes down with the account kept: the session is kept
    Object.assign(t.view.hosts[0], { responding: false, heldAs: 'sam' });
    t.draw();
    assert.equal(inShell(t), null);
    const last = t.log.lines[t.log.lines.length - 1];
    assert.match(last.map(s => s.text).join(''), /^Session 1 is not responding/);
    assert.ok(last.every(s => s.cls === 'note'));
    Object.assign(t.view.hosts[0], { responding: true });
    delete t.view.hosts[0].heldAs;
    t.draw();
    t.enter('sessions -i 1');
    t.enter('pwd');
    assert.equal(t.log.lines[t.log.lines.length - 1].map(s => s.text).join(''), '/tmp');
    // The session goes for good: the state goes with it
    delete t.view.hosts[0].session;
    t.draw();
    assert.equal(inShell(t), null);
    assert.match(t.log.lines[t.log.lines.length - 1].map(s => s.text).join(''), /^Session 1 is no longer open/);
});

test('Up in the shell walks the shell\'s own lines; Tab completes its commands', () => {
    const t = setup(sessionView());
    t.enter('msfconsole');
    t.enter('search x');
    t.enter('sessions -i 1');
    t.enter('hostname');
    t.key('ArrowUp');
    assert.equal(t.input.value, 'hostname');
    t.key('ArrowUp');
    assert.equal(t.input.value, 'hostname', 'no framework line from before');
    t.type('whoa');
    t.key('Tab');
    assert.equal(t.input.value, 'whoami ');
});

// ---------------------------------------------------------------------------------------------
// Slice D3b: the Ctrl keys, the phone key row
// ---------------------------------------------------------------------------------------------


test('Ctrl+Z in a shell asks to background it; y returns to msf; at msf or the plain shell it does nothing', () => {
    const t = setup(sessionView());
    const before = t.log.lines.length;
    // outside a session's shell Ctrl+Z is left to the field (undo)
    assert.equal(t.key('z', { ctrlKey: true }).defaultPrevented, false);
    assert.equal(t.log.lines.length, before, 'nothing at the plain shell');
    t.enter('msfconsole');
    const atMsf = t.log.lines.length;
    t.key('z', { ctrlKey: true });
    assert.equal(t.log.lines.length, atMsf, 'nothing at msf');
    t.enter('sessions -i 1');
    const mark = t.root.querySelector('.network-term-mark').textContent;
    t.type('ls');
    t.key('z', { ctrlKey: true });
    assert.equal(t.input.value, '');
    assert.equal(lineTexts(t).at(-1), `${mark} ls^Z`);
    assert.match(t.root.querySelector('.network-term-mark').textContent, /^Background session 1\? \[y\/N\]$/);
    t.enter('y');
    assert.equal(inShell(t), null);
    assert.equal(t.calls.length, 0);
});

test('Ctrl+C drops the line with ^C; msf adds its interrupt line; a shell question is dropped; a selection copies', () => {
    const t = setup(sessionView());
    t.type('nmap');
    assert.equal(t.key('c', { ctrlKey: true }).defaultPrevented, true);
    assert.equal(t.input.value, '');
    assert.equal(lineTexts(t).at(-1), '$ nmap^C');
    t.enter('msfconsole');
    t.type('search x');
    t.key('c', { ctrlKey: true });
    const msf = lineTexts(t);
    assert.match(msf.at(-2), /^msf6? > search x\^C$/);
    assert.equal(msf.at(-1), "Interrupt: use the 'exit' command to quit");
    t.enter('sessions -i 1');
    t.key('z', { ctrlKey: true });
    t.type('secret words');
    t.key('c', { ctrlKey: true });
    assert.ok(!lineTexts(t).some(l => l.includes('secret words')), 'a typed answer is never logged');
    assert.equal(inShell(t), 1);
    assert.match(t.root.querySelector('.network-term-mark').textContent, /\$$/, 'back at the shell prompt');
    // Text selected in the prompt: the browser copies, nothing is dropped
    t.type('whoami');
    t.input.setSelectionRange(0, 3);
    const n = t.log.lines.length;
    assert.equal(t.key('c', { ctrlKey: true }).defaultPrevented, false);
    assert.equal(t.input.value, 'whoami');
    assert.equal(t.log.lines.length, n);
    // Cmd+C on a Mac is the browser's
    t.input.setSelectionRange(6, 6);
    assert.equal(t.key('c', { ctrlKey: true, metaKey: true }).defaultPrevented, false);
});

test('Ctrl+L clears the screen; Ctrl+U, A and E edit the line; Ctrl+W, T, N and R stay the browser\'s', () => {
    const t = setup(sessionView());
    t.enter('help');
    t.key('l', { ctrlKey: true });
    assert.equal(t.logText().length, 0);
    t.type('nmap -sV host');
    t.input.setSelectionRange(5, 5);
    t.key('u', { ctrlKey: true });
    assert.equal(t.input.value, '-sV host');
    t.key('e', { ctrlKey: true });
    assert.equal(t.input.selectionStart, 8);
    t.key('a', { ctrlKey: true });
    assert.equal(t.input.selectionStart, 0);
    for (const k of ['w', 't', 'n', 'r']) assert.equal(t.key(k, { ctrlKey: true }).defaultPrevented, false, k);
});

test('Ctrl+D at an empty shell prompt leaves as exit does; the session stays open, said once', () => {
    const t = setup(sessionView());
    assert.equal(t.key('d', { ctrlKey: true }).defaultPrevented, true, 'at $: taken, and nothing happens (FIX_R2 B)');
    t.enter('msfconsole');
    t.enter('sessions -i 1');
    t.type('x');
    assert.equal(t.key('d', { ctrlKey: true }).defaultPrevented, true, 'a line typed: taken, and nothing happens');
    t.type('');
    assert.equal(t.key('d', { ctrlKey: true }).defaultPrevented, true);
    assert.equal(inShell(t), null);
    const note = /Session 1 is still open/;
    assert.equal(lineTexts(t).filter(l => note.test(l)).length, 1);
    t.enter('sessions -i 1');
    t.enter('exit');
    assert.equal(lineTexts(t).filter(l => note.test(l)).length, 1, 'said once');
    assert.ok(!lineTexts(t).some(l => /closed/.test(l)));
    t.enter('sessions');
    assert.ok(lineTexts(t).slice(-6).some(l => /^\s*1\s/.test(l)), 'sessions still lists it');
});

test('D3b: the touch row has Ctrl+C and Ctrl+Z, and they act as the keys do', () => {
    const t = setup(sessionView());
    const key = (k) => t.root.querySelector(`.network-term-key[data-key="${k}"]`);
    assert.equal(key('ctrlc').textContent, 'Ctrl+C');
    assert.equal(key('ctrlz').textContent, 'Ctrl+Z');
    t.enter('msfconsole');
    t.enter('sessions -i 1');
    key('ctrlz').click();
    assert.match(t.root.querySelector('.network-term-mark').textContent, /^Background session 1\?/);
    key('ctrlc').click();
    assert.equal(inShell(t), 1);
    assert.equal(document.activeElement, t.input);
});

test('D3b: help in an administrator session adds our one line about the desktop; a user session does not', async () => {
    const line = /^This is an administrator session: the machine's desktop \(type desktop\) also has the saved accounts screen\.$/;
    for (const [access, want] of [['admin', 1], ['user', 0]]) {
        const t = setup(sessionView({ username: 'sam', displayName: 'Sam', access }));
        t.enter('msfconsole');
        t.enter('sessions -i 1');
        t.enter('help');
        // An administrator's `help` first asks the desktop whether it offers `records`
        for (let i = 0; i < 6; i++) await new Promise(r => setTimeout(r, 0));
        const last = t.log.lines[t.log.lines.length - 1];
        assert.equal(lineTexts(t).filter(l => line.test(l)).length, want, access);
        if (want) assert.ok(last.every(x => x.cls === 'note') && line.test(last.map(x => x.text).join('')));
        t.enter('help cd');
        assert.equal(lineTexts(t).filter(l => line.test(l)).length, want, 'only after help alone');
        assert.equal(t.calls.length, 0);
    }
});

test('D3b screen reader: the prompt is described by its mark and the key hint; a shell question is spoken; Tab at an empty prompt leaves', () => {
    const t = setup(sessionView());
    const ids = t.input.getAttribute('aria-describedby').split(' ');
    const [mark, hint] = ids.map(id => document.getElementById(id));
    assert.ok(mark.classList.contains('network-term-mark'));
    assert.match(hint.textContent, /at an empty prompt Tab moves on/);
    assert.match(hint.textContent, /Escape closes the console/);
    assert.equal(t.root.querySelector('[role="log"]').getAttribute('aria-live'), 'polite');
    const status = t.root.querySelector('.network-term-status');
    assert.equal(status.getAttribute('role'), 'status');
    t.enter('msfconsole');
    t.enter('sessions -i 1');
    assert.equal(status.textContent, '', 'a plain prompt is not spoken');
    t.key('z', { ctrlKey: true });
    assert.equal(status.textContent, 'Background session 1? [y/N]');
    t.enter('n');
    assert.equal(status.textContent, '');
    t.type('');
    assert.equal(t.key('Tab').defaultPrevented, false, 'the page moves focus on');
    assert.equal(t.input.hasAttribute('data-own-tab-cycle'), false, 'the focus trap takes Tab at an empty prompt');
    t.type('who');
    assert.equal(t.input.hasAttribute('data-own-tab-cycle'), true);
});

test('the upright key row fits a 320px screen: five keys, each at least 40px wide and high', () => {
    const css = readFileSync(new URL('../../public/break_escape/css/network-console.css', import.meta.url), 'utf8');
    const px = (re) => Number((css.match(re) || [])[1]);
    const keyRule = css.match(/\.network-term \.network-term-key \{[^}]*\}/)[0];
    const minW = Number(keyRule.match(/min-width: (\d+)px/)[1]);
    const minH = Number(keyRule.match(/min-height: (\d+)px/)[1]);
    const border = Number(keyRule.match(/border: (\d+)px/)[1]);
    assert.ok(minW >= 40 && minH >= 40, `${minW}x${minH}`);
    const gap = px(/\.network-term\.network-term-keyed \.network-term-keys \{ gap: (\d+)px; \}/);
    assert.ok(gap > 0);
    // Ctrl+Z is hidden on the keyed row, and [hidden] wins over the key's own display
    assert.match(css, /\.network-term\.network-term-keyed \.network-term-keys \.network-term-key\[hidden\] \{ display: none; \}/);
    // Commands: 8 VT323 glyphs at 16px (about 7.2px each), no padding on the key row, plus its borders
    const commands = Math.ceil('Commands'.length * 7.2) + 2 * border;
    const row = 4 * minW + Math.max(minW, commands) + 4 * gap;
    // 320px less the console's 8px padding each side
    assert.ok(row <= 320 - 16, `${row}px`);
    // Six keys would not have fitted
    assert.ok(row + minW + gap > 320 - 16 - 16, 'six keys leave no room for the frame around the console');
});

test('msfconsole -q prints no banner and no note; echo prints its words; long lines and fields are clipped', () => {
    const view = viewOf('findings_states');
    const row = view.hosts.find(h => Array.isArray(h.services) && h.services.length);
    row.services[0].product = 'P'.repeat(3000);
    const t = setup(view);
    t.enter('echo hello there');
    assert.equal(t.logText().at(-1), 'hello there');
    let mark = t.logText().length;
    t.enter('msfconsole -q');
    assert.deepEqual(t.logText().slice(mark + 1), [], 'no banner, no note');
    t.enter('services');
    assert.ok(!t.logText().some(l => l.includes('P'.repeat(61))), 'product clipped');
    assert.ok(t.logText().some(l => l.includes(`${'P'.repeat(57)}...`)));
    t.enter(`search ${'x'.repeat(1500)}`);
    assert.ok(t.r.history.at(-1).endsWith('...') && t.r.history.at(-1).length === 1003, t.r.history.at(-1).length);
    t.r.unmount();
});

test('an upright phone has Commands in Ctrl+Z\'s place on the key row; elsewhere it stays over its list', () => {
    const real = window.matchMedia;
    const seen = [];
    let change = null;
    const query = { matches: true, addEventListener: (_, fn) => { change = fn; }, removeEventListener: () => { change = null; } };
    window.matchMedia = (q) => { seen.push(q); return q.includes('max-width: 600px') ? query : { matches: false }; };
    try {
        const t = setup(viewOf('swept_hosts'));
        assert.ok(seen.includes('(max-width: 600px) and (min-height: 500.02px) and (pointer: coarse)'));
        const toggle = () => t.root.querySelector('.network-term-fold');
        const list = t.root.querySelector('.network-term-list');
        const keys = () => [...t.root.querySelectorAll('.network-term-keys button')].filter(b => !b.hidden).map(b => b.textContent);
        // Six keys of 44px do not fit a 320px screen: Ctrl+Z steps aside (typing background does its job)
        assert.deepEqual(keys(), ['Tab', 'Up', 'Ctrl+C', 'Enter', 'Commands']);
        assert.equal(toggle().classList.contains('network-term-key'), true);
        assert.equal(toggle().getAttribute('aria-controls'), list.id);
        // The list opens right under its button, not over the log
        assert.equal(list.parentElement.previousElementSibling.className, 'network-term-keys');
        assert.equal(toggle().getAttribute('aria-expanded'), 'false');
        toggle().click();
        assert.equal(list.hidden, false);
        assert.equal(toggle().getAttribute('aria-expanded'), 'true');
        // Turned on its side: the button goes back above the list, labelled as the open list's button
        query.matches = false;
        change();
        assert.deepEqual(keys(), ['Tab', 'Up', 'Ctrl+C', 'Ctrl+Z', 'Enter']);
        assert.equal(toggle().parentElement.className, 'network-term-strip');
        assert.equal(toggle().nextElementSibling, list);
        assert.equal(list.parentElement.nextElementSibling.classList.contains('network-term-log'), true);
        assert.equal(toggle().textContent, FMT.STRIP_OPEN_LABEL);
        assert.equal(toggle().classList.contains('minigame-button'), true);
        assert.equal(toggle().getAttribute('aria-expanded'), 'true');
        t.r.unmount();
        assert.equal(change, null, 'the watch goes with the console');
    } finally { window.matchMedia = real; }
});

test('a card only for people is left out of the quick commands on a machine, unless the fits list names it there', () => {
    const v = viewOf('techniques');
    v.techniques = { ...v.techniques, borrowed_authority: { name: 'Authority impersonation', summary: '', itemId: 'card_authority' } };
    const t = setup(v);
    const listed = () => [...t.root.querySelectorAll('[data-action="select-technique"]')].map(b => b.closest('[data-technique]').dataset.technique);
    assert.ok(t.offers().some(o => o.action === 'use' && o.ids?.techniqueId === 'borrowed_authority'), 'the scene still offers it');
    assert.ok(!listed().includes('borrowed_authority'), 'not in the list');
    assert.ok(listed().includes('phish'), 'the machine cards stay');
    // The server's own fits list names it on one finding: listed, with that place only
    const rows = [...(v.hosts || []), ...(v.networks || []).flatMap(n => n.hosts || [])];
    const f = rows.flatMap(r => r.findings || []).find(x => t.offers().some(o => o.action === 'use' && o.ids?.findingId === x.id && o.ids?.techniqueId === 'borrowed_authority'));
    f.fits = ['borrowed_authority'];
    t.draw();
    assert.ok(listed().includes('borrowed_authority'));
    t.root.querySelector('[data-technique="borrowed_authority"] [data-action="select-technique"]').click();
    const uses = t.buttons().filter(b => b.dataset.action === 'use');
    assert.equal(uses.length, 1, 'only the finding the fits list names');
    assert.equal(uses[0].closest('[data-finding]').dataset.finding, f.alias);
});

test('H1: exit -y with a session open prints on screen that the sessions are kept', () => {
    const t = setup(sessionView());
    t.enter('msfconsole');
    t.enter('exit -y');
    assert.ok(lineTexts(t).includes('(here your sessions stay open after exit -y: msfconsole lists them again)'), lineTexts(t).join('\n'));
});

test('H1: a command typed as the answer to "Background session 1? [y/N]" is not run, and the question is asked again', () => {
    const t = setup(sessionView());
    t.enter('msfconsole');
    t.enter('sessions -i 1');
    const mark = () => t.root.querySelector('.network-term-mark').textContent;
    const home = mark();
    for (const typed of ['cd /etc', 'exit', 'desktop', 'clear', 'background', 'msfconsole', 'hostname', 'yes please; ls']) {
        t.enter('background');
        t.calls.length = 0;
        const before = lineTexts(t);
        t.enter(typed);
        assert.equal(inShell(t), 1, typed);
        assert.equal(mark().trimEnd(), 'Background session 1? [y/N]', `${typed}: asked again`);
        const after = lineTexts(t).slice(before.length).map(l => l.trimEnd());
        assert.ok(after.includes('Background session 1? [y/N]'), typed);
        assert.ok(!after.some(l => /No such file|command not found|\/etc/.test(l)), `${typed}: nothing ran`);
        assert.ok(after.includes('Type y or n.'), typed);
        assert.equal(t.calls.length, 0, `${typed}: sends nothing`);
        t.enter('n');
        assert.equal(mark(), home, `${typed}: same folder after n`);
    }
});
