// H5: a scanner answer drawn at a set pace (cli-gen/reveal.js), on a fake clock
// Run with: node test/js/console-pace.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

// The renderer and the pure modules it imports, copied beside a package.json (the repository folder is not an ES module package)
const tmp = mkdtempSync(join(tmpdir(), 'console-pace-'));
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
copyFolder('minigames/ops-cracker');
// The terminal's desktop helpers (and what they import) sit outside the folder
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js', 'minigames/container/container-item-image.js']) {
    mkdirSync(dirname(join(tmp, f)), { recursive: true });
    writeFileSync(join(tmp, f), readFileSync(join(js, f), 'utf8'));
}
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const { TerminalRenderer, _resetShells, TYPEAHEAD_WAIT_MS } = await load('network-view-terminal.js');
const { offers: offersOf } = await load('view-controls.js');
const { commandFor } = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');

const tick = () => new Promise(r => setImmediate(r));

/** Two machines with a weak login each, attackable with the shared accounts technique. */
function view() {
    const rows = ['web01', 'web02'].map((id, i) => ({ id, kind: 'pc', name: `Linux PC ${i + 1}`, scanned: true, address: `10.0.0.${i + 5}`,
        services: [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '1' }],
        findings: [{ id: `${id}.web.x`, alias: `f${i + 1}`, hostId: id, service: 'web', class: 'default_creds', severity: 'high', summary: 'S.', status: 'confirmed' }] }));
    return { id: 'j', via: 'jack', hosts: [], networks: [{ id: 'n', name: 'N', route: 'up', hosts: rows, swept: true, ops: true }],
        techniques: { shared_accounts: { name: 'Shared accounts', itemId: 'b', worksOn: { class: 'default_creds' } } } };
}

let n = 0;
/**
 * A mounted Terminal whose ctx.perform answers as the scene does: a request (use, scan, sweep...) returns a promise
 * the test settles with `t.reply(i, how)`; a row's own move (open, signin) is answered at once, as `act` is.
 */
function setup(v = view()) {
    _resetShells();
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const t = { calls: [], closed: 0, root, view: v, out: [], timers: new Map(), next: 0 };
    t.pace = { setTimeout: (fn, ms) => { t.timers.set(++t.next, { fn, ms }); return t.next; }, clearTimeout: (id) => t.timers.delete(id) };
    const footholdId = `ta_${(n += 1)}`;
    t.footholdId = footholdId;
    t.log = FMT.logFor(footholdId, { create: true });
    t.ctx = {
        perform: (offer, echo) => {
            t.calls.push([offer, echo]);
            if (offer.action === 'open' || offer.action === 'signin' || offer.action === 'observe') return true;
            let settle;
            const p = new Promise((resolve, reject) => { settle = { resolve, reject }; });
            t.out.push({ offer, settle });
            return p;
        },
        requestClose: () => { t.closed += 1; },
        requestSkin: () => false
    };
    t.offers = () => offersOf(t.view, {}).map(o => ({ ...o, command: commandFor(o, t.view) }));
    t.mount = () => {
        t.r = new TerminalRenderer({ suggest: true, pace: t.pace });
        t.r.mount(root, t.ctx);
        t.draw = () => t.r.render(t.view, t.offers(), { footholdId });
        t.draw();
        t.input = root.querySelector('input');
    };
    t.mount();
    t.type = (text) => { t.input.value = text; t.input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    t.enter = (text) => { if (text !== undefined) t.type(text); t.input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
    t.key = (key, extra = {}) => {
        const e = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
        t.input.dispatchEvent(e);
        return e;
    };
    t.lines = () => t.log.lines.map(l => l.map(s => s.text).join('').trimEnd());
    /** The scene's answer to request `i`: 'session' opens one on web01 (holdsWin, refetch, focusWin, then resolve). */
    t.reply = async (i, how = 'plain') => {
        const { offer, settle } = t.out[i];
        if (how === 'reject') { settle.reject(new Error('network')); await tick(); return; }
        if (how === 'session') {
            t.r.showResult(offer, { success: true, grant: 'session' });
            t.r.holdsWin(offer.ids?.findingId);
            await tick();
            t.view.networks[0].hosts[0].session = { username: 'sam', displayName: 'Sam', via: 'technique', finding: 'web01.web.x' };
            t.draw();
            t.r.focusWin(offer.ids?.findingId);
        } else if (how === 'plain') {
            t.r.showResult(offer, { success: false, reason: 'not_vulnerable' });
        }
        settle.resolve({ sent: true, answer: how === 'null' ? null : { success: false } });
        await tick();
    };
    return t;
}
// Both machines share the module's path: search lists it once, and `use 0` loads it with RHOSTS unset until one is set
const atModule = (t) => { t.enter('msfconsole -q'); t.enter('search'); t.enter('use 0'); t.enter('set RHOSTS 10.0.0.5'); };
const WEB02 = 'use 0; set RHOSTS 10.0.0.6';

const { PACE, _resetPace, Reveal, markPaced } = await load('cli-gen/reveal.js');

/** Run the fake clock: `steps` timers, or all of them; the time they asked for. */
function run(t, steps = Infinity) {
    let ms = 0;
    for (let i = 0; i < steps && t.timers.size; i++) {
        const [id, timer] = t.timers.entries().next().value;
        t.timers.delete(id);
        ms += timer.ms;
        timer.fn();
    }
    return ms;
}

/** A view with one network not yet swept, and its sweep answered with two machines. */
async function sweeping({ reset = true, land = true, target = null } = {}) {
    if (reset) _resetPace();
    const v = view();
    const rows = v.networks[0].hosts;
    v.networks[0] = { ...v.networks[0], hosts: [], swept: false, cli: { range: '10.0.0.0/24' } };
    const t = setup(v);
    t.enter('nmap -sn 10.0.0.0/24');
    assert.equal(t.calls.length, 1, t.lines().join('\n'));
    const { offer, settle } = t.out[0];
    const answer = { success: true, network: { id: 'n', swept: true, hosts: rows } };
    t.land = () => { FMT.recordResult(t.log, target ? { ...offer, target } : offer, answer, t.view); t.draw(); };
    if (land) t.land();
    t.settle = async () => { settle.resolve({ sent: true, answer }); await tick(); };
    t.screen = () => t.r.testState().log;
    return t;
}
const has = (lines, re) => lines.some(l => re.test(l));

test('a sweep is drawn line by line, within the cap, and the log keeps its order', async () => {
    const t = await sweeping();
    const saved = t.lines();
    assert.ok(!has(t.screen(), /Nmap done/));
    await t.settle();
    const ms = run(t);
    assert.ok(ms > 0 && ms <= PACE.sweepMs, String(ms));
    assert.ok(has(t.screen(), /Nmap done/));
    assert.deepEqual(t.lines(), saved);
});

const STATS = /^Stats: 0:00:01 elapsed; \d hosts completed .* undergoing Ping Scan/;
const count = (lines, re) => lines.filter(l => re.test(l)).length;

test('Enter or Space on an empty prompt prints a Stats line each time; a letter prints none', async () => {
    const t = await sweeping();
    await t.settle();
    run(t, 1);
    t.key('a');
    t.type('h');
    assert.equal(count(t.screen(), STATS), 0);
    t.type('');
    t.enter('');
    assert.equal(count(t.screen(), STATS), 1);
    assert.equal(t.key(' ').defaultPrevented, true);
    assert.equal(count(t.screen(), STATS), 2);
    t.type(' '); // a touch keyboard: `input` alone
    assert.equal(count(t.screen(), STATS), 3);
    assert.equal(t.input.value, '');
    assert.ok(!has(t.screen(), /Nmap done/), 'the reveal goes on');
});

test('Enter with a command typed draws the rest at once, then runs it', async () => {
    const t = await sweeping();
    await t.settle();
    run(t, 1);
    t.enter('help');
    const shown = t.screen();
    assert.ok(shown.findIndex(l => /^\$ help/.test(l)) > shown.findIndex(l => /Nmap done/.test(l)), shown.join('\n'));
    assert.equal(t.timers.size, 0);
});

test('a tapped chip does the same', async () => {
    const t = await sweeping();
    await t.settle();
    run(t, 1);
    t.r._pickSuggestion({ command: 'help' });
    assert.ok(has(t.screen(), /Nmap done/) && has(t.screen(), /^\$ help/), t.screen().join('\n'));
});

test('a line typed while the request is out: the answer is not paced', async () => {
    const t = await sweeping({ land: false });
    t.enter('help');
    t.land();
    assert.ok(has(t.screen(), /Nmap done/));
    await t.settle();
    const shown = t.screen();
    assert.equal(count(shown, /^\$ help/), 1);
});

test('after three paced scans, or for the same target again, a reveal takes 0.3 s at most', async () => {
    const first = await sweeping();
    await first.settle();
    assert.ok(run(first) > PACE.repeatMs);
    const again = await sweeping({ reset: false });
    await again.settle();
    assert.ok(run(again) <= PACE.repeatMs + 1);
    // Other targets: the second and third are still paced, the fourth is quick
    const times = [];
    for (const target of ['a', 'b', 'c', 'd']) {
        const t = await sweeping({ reset: times.length === 0, target });
        times.push(run(t));
    }
    assert.ok(times.slice(0, 3).every(ms => ms > PACE.repeatMs) && times[3] <= PACE.repeatMs + 1, String(times));
});

// A closing line that took 0.04 s to ask for, in a report of ten lines
const closing = () => [...Array.from({ length: 9 }, () => [{ text: 'Host is up.' }]), [{ text: 'Nmap done: 1 IP address (1 host up) scanned in 0.04 seconds' }]];
const seconds = (log) => Number(/in (\d+\.\d\d) seconds/.exec(log.lines.at(-1)[0].text)[1]);
function paced(r, lines, { action = 'scan', target = 'h1', still = false } = {}) {
    const log = { lines };
    markPaced(log, lines.slice(), { action, target });
    r.take(log, still);
    return log;
}
const clockOf = () => { const t = { timers: new Map(), next: 0 }; t.pace = { setTimeout: (fn, ms) => { t.timers.set(++t.next, { fn, ms }); return t.next; }, clearTimeout: (id) => t.timers.delete(id) }; return t; };

test('the closing time counts the drawing the player watched, and only that', () => {
    _resetPace();
    const t = clockOf();
    const r = new Reveal({ timers: t.pace });
    const first = paced(r, closing());
    const watched = run(t);
    assert.equal(seconds(first), Number((0.04 + watched / 1000).toFixed(2)));
    // The same host again is drawn quickly, and says so
    const again = paced(r, closing());
    const quick = run(t);
    assert.ok(quick <= PACE.repeatMs + 1);
    assert.equal(seconds(again), Number((0.04 + quick / 1000).toFixed(2)));
    // Shown at once: the request alone
    assert.equal(seconds(paced(r, closing(), { target: 'h2', still: true })), 0.04);
});

test('a range report\'s closing time and Stats clock count its earlier hosts', () => {
    _resetPace();
    const t = clockOf();
    const r = new Reveal({ timers: t.pace });
    r.range = { done: 0, total: 2 };
    paced(r, closing().slice(0, 9), { target: 'a' });
    const one = run(t);
    r.range = { done: 1, total: 2 };
    const log = paced(r, closing(), { target: 'b' });
    r.stats();
    assert.match(log.lines[0][0].text, /^Stats: 0:00:01 elapsed; 1 hosts completed \(2 up\), 1 undergoing Service Scan/);
    const two = run(t);
    assert.equal(seconds(log), Number((0.04 + (one + two) / 1000).toFixed(2)));
});

test('an answer that joins a report still being drawn says how long the whole took', () => {
    _resetPace();
    const t = clockOf();
    const r = new Reveal({ timers: t.pace });
    const log = paced(r, closing());
    const before = run(t, 3);
    const more = closing();
    log.lines.push(...more);
    markPaced(log, more, { action: 'scan', target: 'h3' });
    r.take(log);
    assert.equal(seconds(log), Number((0.04 + (before + run(t)) / 1000).toFixed(2)));
});

test('Ctrl+C stops the reveal and prints nothing more', async () => {
    const t = await sweeping();
    await t.settle();
    run(t, 1);
    const before = t.screen();
    t.key('c', { ctrlKey: true });
    run(t);
    assert.deepEqual(t.screen().slice(before.length), ['^C']);
    assert.ok(!has(t.lines(), /Nmap done/));
    t.enter('help');
    assert.ok(has(t.screen(), /^\$ help/), 'the prompt is back');
});

test('Ctrl+C while the request is out: ^C and none of the answer', async () => {
    const t = await sweeping({ land: false });
    const before = t.screen();
    t.key('c', { ctrlKey: true });
    t.land();
    run(t);
    await t.settle();
    assert.deepEqual(t.screen().slice(before.length), ['^C']);
    assert.ok(!has(t.lines(), /Nmap done|scan report/));
});

test('reduced motion shows it all at once', async () => {
    window.matchMedia = (q) => ({ matches: /reduced-motion/.test(q), addEventListener() {}, removeEventListener() {} });
    try {
        const t = await sweeping();
        assert.ok(has(t.screen(), /Nmap done/));
    } finally { delete window.matchMedia; }
});

// H8: `nmap -sV <range>` sends the existing scan for each swept host, and prints one report
const RANGE = '10.0.0.0/24';

/** One swept network (a machine already scanned, two not), and one not swept with a machine of its own. */
function rangeView() {
    const v = view();
    const [scanned] = v.networks[0].hosts;
    const bare = (id, last) => ({ id, kind: 'pc', name: id, scanned: false, address: `10.0.0.${last}`, services: [], findings: [] });
    v.networks[0] = { ...v.networks[0], cli: { range: RANGE }, hosts: [bare('late', 40), scanned, bare('early', 3)] };
    v.networks.push({ id: 'far', name: 'F', route: 'up', ops: true, swept: false, cli: { range: '10.9.0.0/24' }, hosts: [{ ...bare('hidden', 9), address: '10.9.0.9' }] });
    return v;
}

/** `setup`, with the scan request recorded as the scene records it; `answer(i)` lands request `i`. */
function ranging(v = rangeView()) {
    _resetPace();
    const t = setup(v);
    const perform = t.ctx.perform;
    t.ctx.perform = (offer, echo) => { FMT.recordSent(t.log, offer, echo, t.view); return perform(offer, echo); };
    t.answer = async (i, { draw = true } = {}) => {
        const { offer, settle } = t.out[i];
        const row = t.view.networks[0].hosts.find(h => h.id === offer.ids.hostId);
        const host = { ...row, scanned: true, services: [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '2' }] };
        FMT.recordResult(t.log, offer, { success: true, host }, t.view);
        row.scanned = true;
        row.services = host.services;
        t.draw();
        settle.resolve({ sent: true });
        await tick();
        if (draw) run(t);
    };
    return t;
}
const sent = (t) => t.calls.map(([o]) => `${o.action}:${o.ids.hostId}`);

test('a range version scan asks for each swept host in address order, in one report', async () => {
    const t = ranging();
    t.enter(`nmap -sV ${RANGE}`);
    assert.deepEqual(sent(t), ['scan:early'], t.lines().join('\n'));
    await t.answer(0);
    assert.deepEqual(sent(t), ['scan:early', 'scan:late']);
    await t.answer(1);
    const text = t.lines().join('\n');
    assert.equal(count(t.lines(), /^Starting Nmap /), 1, text);
    assert.equal(count(t.lines(), /^Nmap done: 256 IP addresses \(3 hosts up\) scanned in /), 1, text);
    assert.equal(count(t.lines(), /^Nmap done: /), 1, text);
    assert.deepEqual(t.lines().filter(l => /^Nmap scan report for /.test(l)).map(l => /10\.0\.0\.\d+/.exec(l)[0]), ['10.0.0.3', '10.0.0.5', '10.0.0.40']);
    assert.ok(!/10\.9\./.test(text), text);
});

test('a range nothing is listed on says what to run first and sends nothing', () => {
    const t = ranging();
    t.enter('nmap -sV 10.9.0.0/24');
    assert.equal(t.calls.length, 0);
    assert.ok(has(t.lines(), /Run nmap -sn 10\.9\.0\.0\/24 first\./), t.lines().join('\n'));
});

test('db_nmap takes the same path; a typed line runs after the range, Ctrl+C drops the rest', async () => {
    const t = ranging();
    t.enter('msfconsole -q');
    t.enter(`db_nmap -sV ${RANGE}`);
    t.enter('help');
    await t.answer(0);
    await t.answer(1);
    const lines = t.lines();
    assert.ok(lines.findIndex(l => /^Nmap done/.test(l)) < lines.findIndex(l => /Core Commands/i.test(l)), lines.join('\n'));

    const stop = ranging();
    stop.enter(`nmap -sV ${RANGE}`);
    stop.key('c', { ctrlKey: true });
    await stop.answer(0);
    assert.deepEqual(sent(stop), ['scan:early']);
    assert.ok(!has(stop.lines(), /scan report|Nmap done/), stop.lines().join('\n'));
    assert.equal(stop.lines().at(-1), '^C');
});

// Review fixes
test('an answer written while no Terminal is up is shown whole when it opens', async () => {
    const t = await sweeping({ land: false });
    t.r.unmount();
    t.land();
    t.mount();
    assert.ok(has(t.r.testState().log, /Nmap done/), t.r.testState().log.join('\n'));
    assert.equal(t.timers.size, 0, 'nothing is being typed out');
});

test('once the answer is in the log, Ctrl+C is the prompt\'s own and leaves no stop mark', async () => {
    const t = await sweeping();
    run(t); // drawn, and the request's promise not yet settled
    t.key('c', { ctrlKey: true });
    assert.notEqual(t.lines().at(-1), '^C', t.lines().join('\n'));
    // The same scan made from Panels afterwards is written
    const before = t.lines().length;
    t.land();
    assert.ok(t.lines().length > before);
});

/** As the scene draws it while the sweep is out. */
const sweepOut = (t) => t.r.render(t.view, t.offers().map(o => (o.action === 'sweep' ? { ...o, pending: true } : o)), { footholdId: t.footholdId });

for (const answerFirst of [false, true]) {
    test(`Ctrl+C on a request still out frees the prompt; the answer ${answerFirst ? 'before' : 'after'} the next line prints nothing`, async () => {
        const t = await sweeping({ land: false });
        sweepOut(t);
        t.key('c', { ctrlKey: true });
        if (answerFirst) { t.land(); await t.settle(); }
        t.enter('help');
        const help = t.screen();
        assert.ok(help.findIndex(l => /^\$ help/.test(l)) < help.length - 1, 'help ran at once: ' + help.join('\n'));
        if (!answerFirst) {
            t.enter('nmap -sn 10.0.0.0/24');
            assert.equal(t.calls.length, 1, 'not sent twice');
            assert.ok(has(t.screen(), /Still waiting for the last answer/), t.screen().join('\n'));
            const before = t.lines();
            t.land();
            await t.settle();
            assert.deepEqual(t.lines(), before);
        }
        run(t);
        assert.equal(count(t.screen(), /^\$ help/), 1);
        assert.ok(!has(t.lines(), /Nmap done|scan report/));
    });
}

test('a range run again while a stopped host is still out says so and does not send it again', () => {
    const t = ranging();
    t.enter(`nmap -sV ${RANGE}`);
    t.key('c', { ctrlKey: true });
    t.r.render(t.view, t.offers().map(o => (o.action === 'scan' && o.ids.hostId === 'early' ? { ...o, pending: true } : o)), { footholdId: t.footholdId });
    t.enter(`nmap -sV ${RANGE}`);
    assert.ok(has(t.lines(), /earlier scan of 10\.0\.0\.3 has not answered/), t.lines().join('\n'));
    assert.deepEqual(sent(t), ['scan:early', 'scan:late']);
});

test('a swept range where no listed host answers reports 0 hosts up', () => {
    const v = rangeView();
    v.networks[0].hosts = v.networks[0].hosts.map(h => ({ ...h, responding: false }));
    const t = ranging(v);
    t.enter(`nmap -sV ${RANGE}`);
    assert.equal(t.calls.length, 0);
    assert.ok(t.lines().some(l => /^Starting Nmap /.test(l)), t.lines().join('\n'));
    assert.equal(t.lines().at(-1), 'Nmap done: 256 IP addresses (0 hosts up) scanned in 0.20 seconds');
    assert.ok(!has(t.lines(), /Run nmap -sn|Service detection/));
});

test('a range report says Service detection once, before Nmap done', async () => {
    const t = ranging();
    t.enter(`nmap -sV ${RANGE}`);
    await t.answer(0);
    await t.answer(1);
    const lines = t.lines();
    assert.equal(count(lines, /^Service detection performed\./), 1, lines.join('\n'));
    assert.match(lines[lines.findIndex(l => /^Nmap done/.test(l)) - 1], /^Service detection performed\./);
});

test('Stats during a range counts the range\'s hosts', async () => {
    const t = ranging();
    t.enter(`nmap -sV ${RANGE}`);
    await t.answer(0, { draw: false });
    t.enter('');
    assert.ok(has(t.lines(), /^Stats: .* 0 hosts completed \(3 up\), 3 undergoing Service Scan/), t.lines().join('\n'));
    run(t);
    await t.answer(1, { draw: false });
    t.enter('');
    assert.ok(has(t.lines(), /^Stats: .* 2 hosts completed \(3 up\), 1 undergoing Service Scan/), t.lines().join('\n'));
});

test('the chips stay as they were until the report is drawn', async () => {
    const t = await sweeping({ land: false });
    const chips = () => [...t.root.querySelectorAll('.network-term-suggest button')].map(b => b.textContent).join(' | ');
    const before = chips();
    assert.ok(before);
    // The refetched view lists the two machines the sweep found
    t.view.networks[0] = { ...t.view.networks[0], swept: true, hosts: view().networks[0].hosts.map(h => ({ ...h, scanned: false, services: [], findings: [] })) };
    t.land();
    assert.equal(chips(), before);
    run(t);
    assert.notEqual(chips(), before);
});
