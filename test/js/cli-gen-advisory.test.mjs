// realism/advisory.js and the per-game advisory record in terminal-addresses.js: shown ids, start day, dates, numbers
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const A = await import(pathToFileURL(join(NV, 'realism/advisory.js')));
const D = await import(pathToFileURL(join(NV, 'cli-gen/defaults.js')));
const TA = await import(pathToFileURL(join(NV, 'terminal-addresses.js')));
const TC = await import(pathToFileURL(join(NV, 'terminal-clock.js')));
const G = await import(pathToFileURL(join(NV, 'terminal-grammar.js')));

const localMs = (y, m, d, hh = 12) => new Date(y, m - 1, d, hh, 0, 0).getTime();

/** A page with a game id and a working localStorage (a Map), put back after the test. */
function inGame(t, gameId = 'g_cve_test', stored = new Map()) {
    const saved = globalThis.window;
    globalThis.window = {
        breakEscapeConfig: { gameId },
        localStorage: { getItem: (k) => (stored.has(k) ? stored.get(k) : null), setItem: (k, v) => stored.set(k, String(v)), removeItem: (k) => stored.delete(k) }
    };
    TA._resetAddressMemory();
    t.after(() => { globalThis.window = saved; TA._resetAddressMemory(); TC._setClock(null); });
    return stored;
}

const host = (id, findings) => ({ id, kind: 'pc', name: id, scanned: true, services: [{ name: 'web', port: 80 }], findings });
// A software flaw, the one class that shows a number
const fnd = (id, extra = {}) => ({ id, alias: id, service: 'web', class: 'unpatched', status: 'unconfirmed', ...extra });

/** Two finding ids whose seeded numbers are the same (found by search; the hash is fixed). */
function clashingPair() {
    const seen = new Map();
    for (let i = 0; i < 200000; i++) {
        const id = `f${i}`;
        const n = A.seedNumber(id);
        if (seen.has(n)) return [seen.get(n), id];
        seen.set(n, id);
    }
    throw new Error('no clash found');
}

test('the shown form: CVE-<start year>-9NNNNN, the leading 9 one constant', () => {
    assert.equal(A.NUMBER_LEAD, '9');
    assert.equal(A.shownId('31416', '2026-05-01'), 'CVE-2026-931416');
    assert.match(A.advisoryId('a.web.x', '2030-01-01'), /^CVE-2030-9\d{5}$/);
    // the five digits are the ones the placeholder years had
    assert.equal(A.advisoryId('a.file-share.x', '2026-05-01'), 'CVE-2026-917946');
    assert.equal(A.showText('see CVE-0000-31416 and cve_0000_20201', '2028-02-29'), 'see CVE-2028-931416 and cve_2028_920201');
    assert.equal(A.showText('CVE-2019-1234 stays', '2028-02-29'), 'CVE-2019-1234 stays');
});

test('dates are never later than the start day: a later month and day go to the year before', () => {
    assert.equal(A.capDate(5, 14, '2026-06-01'), '2026-05-14');
    assert.equal(A.capDate(6, 1, '2026-06-01'), '2026-06-01');
    assert.equal(A.capDate(6, 2, '2026-06-01'), '2025-06-02');
    // a start on 1 January: everything but 1 January is last year
    assert.equal(A.capDate(1, 1, '2027-01-01'), '2027-01-01');
    assert.equal(A.capDate(1, 2, '2027-01-01'), '2026-01-02');
    // a start on 29 February, and 29 February in a year without one
    assert.equal(A.capDate(2, 29, '2028-02-29'), '2028-02-29');
    assert.equal(A.capDate(3, 1, '2028-02-29'), '2027-03-01');
    assert.equal(A.capDate(2, 29, '2027-06-01'), '2027-02-28');
    assert.equal(A.capDate(2, 29, '2028-02-28'), '2027-02-28');
    assert.equal(A.showText('Disclosed: 0000-02-29', '2027-01-01'), 'Disclosed: 2026-02-28');
    // every seeded date, for many seeds and start days, is on or before the start day and in its year or the one before
    for (const day of ['2027-01-01', '2028-02-29', '2026-12-31', '2026-07-15']) {
        const y = Number(day.slice(0, 4));
        for (let i = 0; i < 400; i++) {
            const d = A.disclosureDate(`seed${i}`, day);
            assert.ok(A.isDay(d) && d <= day, `${d} > ${day}`);
            assert.ok([y, y - 1].includes(Number(d.slice(0, 4))), d);
        }
    }
});

test('a bad or missing start day falls back to the fixed day', () => {
    for (const bad of [null, undefined, '', '2026-02-30', '0000-01-01', 'today', 20260101]) {
        assert.equal(A.dayOf(bad), A.FALLBACK_DAY, String(bad));
    }
});

test('typed ids match on the number, whatever the year, with or without CVE-, the placeholder too', () => {
    for (const w of ['CVE-2026-931416', 'cve-2019-931416', '2026-931416', '931416', 'CVE-0000-31416', '0000-31416', '31416', 'cve:931416']) {
        assert.equal(A.typedNumber(w), '31416', w);
    }
    for (const w of ['2026', 'cve-2026', 'abc', '831416', '1234']) assert.equal(A.typedNumber(w), null, w);
    assert.equal(A.shownNumber('CVE-2026-931416'), '31416');
    assert.equal(A.shownNumber('CVE-2019-1234'), null);
});

test('the start day is saved the first time and kept: a game started 31 December keeps its ids on 1 January', (t) => {
    const stored = inGame(t);
    TC._setClock(() => localMs(2026, 12, 31, 23));
    const view = { hosts: [host('h1', [fnd('a.web.one')])] };
    const first = TA.addressBook(view).advisory;
    assert.equal(first.day, '2026-12-31');
    const id = D.findingCli(view.hosts[0].findings[0], { name: 'web' }, first).advisories[0];
    assert.match(id, /^CVE-2026-9\d{5}$/);
    // the next day, and after a reload (memory forgotten, storage kept)
    TC._setClock(() => localMs(2027, 1, 1, 9));
    TA._resetAddressMemory();
    const later = TA.addressBook({ hosts: [host('h1', [fnd('a.web.one')])] }).advisory;
    assert.equal(later.day, '2026-12-31');
    assert.equal(D.findingCli(fnd('a.web.one'), { name: 'web' }, later).advisories[0], id);
    assert.match([...stored.values()][0], /"day":"2026-12-31"/);
    assert.equal(TA.startDay(), '2026-12-31');
});

test('a record saved before this change gets a day and keeps its addresses', (t) => {
    const stored = inGame(t, 'g_old');
    const view = { id: 'me', network: { id: 'n1', range: '10.0.0.0/24' }, hosts: [host('h1', [fnd('a.web.one')])] };
    TC._setClock(() => localMs(2026, 3, 3));
    const before = TA.addressBook(view);
    const old = JSON.parse(stored.get('breakEscape.consoleAddresses.g_old'));
    delete old.advisory;
    stored.set('breakEscape.consoleAddresses.g_old', JSON.stringify(old));
    TA._resetAddressMemory();
    TC._setClock(() => localMs(2026, 4, 4));
    const after = TA.addressBook({ ...view });
    assert.deepEqual(after.addresses, before.addresses);
    assert.equal(after.advisory.day, '2026-04-04');
    // a bad saved day is replaced with today
    const bad = JSON.parse(stored.get('breakEscape.consoleAddresses.g_old'));
    bad.advisory.day = '2026-13-40';
    stored.set('breakEscape.consoleAddresses.g_old', JSON.stringify(bad));
    TA._resetAddressMemory();
    assert.equal(TA.addressBook({ ...view }).advisory.day, '2026-04-04');
});

test('startDay saves the day when the book has not been built yet (the friendly view opening first)', (t) => {
    inGame(t, 'g_friendly');
    TC._setClock(() => localMs(2026, 8, 9));
    assert.equal(TA.startDay(), '2026-08-09');
    TC._setClock(() => localMs(2026, 8, 20));
    assert.equal(TA.addressBook({ hosts: [] }).advisory.day, '2026-08-09');
});

test('two findings whose seeded numbers clash: found in either order, the first shown keeps its number, also after a reload', (t) => {
    const [a, b] = clashingPair();
    const n = A.seedNumber(a);
    for (const order of [[a, b], [b, a]]) {
        inGame(t, `g_clash_${order[0]}`);
        TC._setClock(() => localMs(2026, 5, 5));
        const one = TA.addressBook({ hosts: [host('h1', [fnd(order[0])])] }).advisory;
        assert.equal(one.numbers[order[0]], n);
        const both = TA.addressBook({ hosts: [host('h1', [fnd(order[0]), fnd(order[1])])] }).advisory;
        assert.equal(both.numbers[order[0]], n);
        assert.notEqual(both.numbers[order[1]], n);
        TA._resetAddressMemory();
        const reloaded = TA.addressBook({ hosts: [host('h1', [fnd(order[1]), fnd(order[0])])] }).advisory;
        assert.deepEqual(reloaded.numbers, both.numbers);
    }
    // both new in one render: finding-id order decides, the same whichever way the view lists them
    inGame(t, 'g_clash_same');
    TC._setClock(() => localMs(2026, 5, 5));
    const x = TA.addressBook({ hosts: [host('h1', [fnd(b), fnd(a)])] }).advisory;
    TA._resetAddressMemory();
    globalThis.window.breakEscapeConfig.gameId = 'g_clash_same2';
    const y = TA.addressBook({ hosts: [host('h1', [fnd(a), fnd(b)])] }).advisory;
    assert.deepEqual(x.numbers, y.numbers);
    assert.equal(x.numbers[[a, b].sort()[0]], n);
});

test('a mission-written number is not taken by a new seeded one; no two findings show the same number', (t) => {
    const [a, b] = clashingPair();
    inGame(t, 'g_written');
    TC._setClock(() => localMs(2026, 5, 5));
    const written = fnd(b, { cli: { advisories: [`CVE-0000-${A.seedNumber(a)}`] } });
    const adv = TA.addressBook({ hosts: [host('h1', [written, fnd(a)])] }).advisory;
    assert.notEqual(adv.numbers[a], A.seedNumber(a));
    const ids = [written, fnd(a)].map(f => D.findingCli(f, { name: 'web' }, adv).advisories[0]);
    assert.notEqual(ids[0], ids[1]);
    assert.equal(ids[0], `CVE-2026-9${A.seedNumber(a)}`);
});

test('many findings: every shown number is different', (t) => {
    inGame(t, 'g_many');
    TC._setClock(() => localMs(2026, 5, 5));
    const list = Array.from({ length: 600 }, (_, i) => fnd(`m${i}`));
    const adv = TA.addressBook({ hosts: [host('h1', list)] }).advisory;
    const shown = list.map(f => D.findingCli(f, { name: 'web' }, adv).advisories[0]);
    assert.equal(new Set(shown).size, shown.length);
});

test('a check answer brings findings the view does not list yet: they get their numbers then', (t) => {
    inGame(t, 'g_check');
    TC._setClock(() => localMs(2026, 5, 5));
    const view = { hosts: [host('h1', [])] };
    const book = TA.answerBook(view, { action: 'check', ids: { hostId: 'h1' } }, { success: true, findings: [fnd('new.one')] });
    assert.equal(book.advisory.numbers['new.one'], A.seedNumber('new.one'));
    assert.equal(TA.addressBook({ hosts: [host('h1', [fnd('new.one')])] }).advisory.numbers['new.one'], A.seedNumber('new.one'));
});

test('search finds a module by its id, by number, with cve: and by year', () => {
    const d = JSON.parse(readFileSync(join(here, 'fixtures/network-view/findings_states.json'), 'utf8'));
    const view = { ...d.footholds[0], techniques: d.techniques || JSON.parse(readFileSync(join(here, 'fixtures/network-view/techniques.json'), 'utf8')).techniques };
    const all = G.allModules(view);
    assert.ok(all.length > 0);
    const id = all.find(m => m.advisory).advisory;
    assert.match(id, /^CVE-2026-9\d{5}$/);
    const num = id.split('-')[2];
    const hits = (w) => G.modulesOf(view, w).filter(m => m.advisory === id).length;
    for (const w of [id, id.toLowerCase(), num, num.slice(1), `CVE-0000-${num.slice(1)}`, `2019-${num}`, 'cve-2026']) assert.ok(hits(w) > 0, w);
    // typed through the grammar: `search cve:<year>` and `search cve:<number>` keep to advisory ids
    const word = (line) => G.parse(line, [], view, { prompt: 'msf' })?.args?.word;
    assert.equal(word('search cve:2026'), 'cve-2026');
    assert.equal(word(`search cve:${num}`), `cve-${num}`);
    assert.equal(word(`search cve:${id}`), id);
    for (const line of ['search cve:2026', `search cve:${num}`, `search ${id}`]) assert.ok(hits(word(line)) > 0, line);
    assert.equal(hits('cve-2019'), 0);
});

test('a finding id that is an Object property name gets its own saved number', async () => {
    const { addressBook } = await import('../../public/break_escape/js/minigames/network-view/terminal-addresses.js');
    const ids = ['constructor', '__proto__', 'toString'];
    const book = addressBook({ hosts: [{ id: 'h', findings: ids.map(id => ({ id })) }] });
    for (const id of ids) assert.match(String(Object.hasOwn(book.advisory.numbers, id) && book.advisory.numbers[id]), /^\d{5}$/, id);
});

test('a finding with no advisories shows one id and one date, before and after its kind opens', async (t) => {
    inGame(t);
    TC._setClock(() => localMs(2026, 6, 1));
    const M = await import(pathToFileURL(join(NV, 'ops-model.js')));
    const S = await import(pathToFileURL(join(NV, 'cli-gen/scanner-output.js')));
    const F = await import(pathToFileURL(join(NV, 'terminal-format.js')));
    const finding = fnd('a.web.own', {
        kindHidden: true, summary: 'Fixed in CVE-0000-31416 on 0000-03-01',
        cli: { title: 'Flaw cve_0000_31416', output: ['Disclosed: 0000-07-04'] }
    });
    const view = { hosts: [host('a', [finding])] };
    const report = (v) => {
        const answer = { success: true, hostId: 'a', service: 'web', findings: v.hosts[0].findings };
        const env = { book: TA.addressBook(v) };
        const lines = S.result({ action: 'check', ids: { hostId: 'a', service: 'web' } }, answer, v, null, env);
        const list = F.findingList(v.hosts[0], 'web', '    ', () => true, v);
        return JSON.stringify([lines, list]);
    };
    const ids = [];
    for (const shown of [new Set(), new Set(['a.web.own'])]) {
        const v = M.maskKinds({ ...view, techniqueHints: 'ask' }, shown);
        assert.equal(!!v.hosts[0].findings[0].class, shown.size > 0);
        const text = report(v);
        assert.doesNotMatch(text, /0000-|[-_]0000/);
        // hidden: no number and no date; opened: one of each
        if (shown.size) assert.match(text, /Fixed in CVE-/);
        else assert.doesNotMatch(text, /CVE|Disclos/);
        for (const id of text.match(/CVE[-_]\d{4}[-_]\d+/gi) || []) ids.push(id.toUpperCase().replace(/_/g, '-'));
        const date = A.disclosureDate('a.web.own', '2026-06-01');
        for (const d of text.match(/\d{4}-\d\d-\d\d/g) || []) if (d !== '2026-06-01') assert.equal(d, date);
    }
    assert.equal(new Set(ids).size, 1);
});

test('another id of year 0000 gets the year only, and a search finds the shown and the written form', () => {
    assert.equal(A.showText('TRN-0000-0101 and trn_0000_7', '2027-03-01'), 'TRN-2027-0101 and trn_2027_7');
    assert.equal(A.showText('TRN-2019-0101', '2027-03-01'), 'TRN-2019-0101');
    const d = JSON.parse(readFileSync(join(here, 'fixtures/network-view/findings_states.json'), 'utf8'));
    const techniques = d.techniques || JSON.parse(readFileSync(join(here, 'fixtures/network-view/techniques.json'), 'utf8')).techniques;
    const view = JSON.parse(JSON.stringify({ ...d.footholds[0], techniques }));
    const target = G.allModules(view).find(m => m.advisory).finding.id;
    const write = (o) => {
        if (!o || typeof o !== 'object') return;
        if (o.id === target) o.cli = { ...o.cli, advisories: ['TRN-0000-0101'] };
        Object.values(o).forEach(write);
    };
    write(view);
    const shownId = G.allModules(view).find(m => m.finding.id === target).advisory;
    assert.match(shownId, /^TRN-\d{4}-0101$/);
    for (const w of [shownId, shownId.toLowerCase(), 'TRN-0000-0101', 'trn-0000-0101']) {
        assert.ok(G.modulesOf(view, w).some(m => m.finding.id === target), w);
    }
});

// ---------------------------------------------------------------------------------------------
// Only a software flaw whose kind is shown carries a number
// ---------------------------------------------------------------------------------------------
const CLASSES = ['unpatched', 'misconfig', 'default_creds', 'weak_auth', 'cleartext', undefined];
const NUMBERED = /CVE[-_:]?\d|Disclosed|Disclosure date:|\d{4}-\d\d-\d\d|advisories\.example|References/i;
const BROKEN = /undefined|0000-|[-_]0000|\[\s*\]|\(\s*\)|no advisory id|[^ ] {3,}[.,]| [.,;:](\s|$)/;

const M = await import(pathToFileURL(join(NV, 'ops-model.js')));
const S = await import(pathToFileURL(join(NV, 'cli-gen/scanner-output.js')));
const F = await import(pathToFileURL(join(NV, 'terminal-format.js')));
const FC = await import(pathToFileURL(join(NV, 'cli-gen/framework-console.js')));
const FILL = await import(pathToFileURL(join(NV, 'realism/fill.js')));

const WRITTEN = {
    summary: 'Fixed in CVE-0000-31416 on 0000-03-01.',
    falseBecause: 'The fix (CVE-0000-31416, disclosed 0000-03-01) is installed.',
    cli: { title: 'Flaw cve_0000_31416', script: 'web-cve-0000-31416', advisories: ['CVE-0000-31416'], output: ['Disclosed: 0000-07-04', 'See CVE-0000-31416.'] }
};

/** The view of one finding of a class, as the Terminal is handed it; `hidden` keeps its kind unopened. */
function classView(cls, { hidden = false, written = {}, status = 'unconfirmed', name = 'web', port = 80, shown = hidden ? new Set() : new Set(['a.web.own']) } = {}) {
    const finding = { id: 'a.web.own', alias: 'f1', service: name, status, severity: 'high', ...structuredClone(written) };
    if (cls) finding.class = cls;
    if (hidden) finding.kindHidden = true;
    const hosts = [{ id: 'a', kind: 'device', address: '10.0.0.5', scanned: true, services: [{ name, label: name, port, product: 'Prod', version: '1' }], findings: [finding] }];
    const view = { id: 'j', via: 'jack', techniqueHints: 'ask', hosts, networks: [{ id: 'n', route: 'up', hosts, swept: true, ops: true }],
        techniques: { default_logins: { name: 'Default logins', itemId: 'c', summary: 'Try factory accounts, see CVE-0000-31416.' } } };
    return M.maskKinds(view, shown);
}

/** Every line the console prints for the view's one finding, by command. */
function printed(view) {
    const plain = (lines) => lines.map(l => l.map(s => s.text).join('')).join('\n');
    const host = view.hosts[0];
    const f = host.findings[0];
    const service = host.services[0].name;
    const book = TA.addressBook(view);
    const m = G.modulesOf(view)[0];
    const mode = { prompt: 'msf', module: f.id, technique: m.attackId };
    const ids = { findingId: f.id, techniqueId: m.attackId, itemId: 'c', hostId: 'a', service };
    const use = { action: 'use', ids, target: M.useTarget(m.attackId, f.id) };
    const confirm = { action: 'confirm', ids, target: f.id };
    const answer = { success: true, hostId: 'a', service, findings: host.findings };
    return {
        check: plain(S.result({ action: 'check', ids: { hostId: 'a', service } }, answer, view, null, { book })),
        list: plain(F.findingList(host, service, '    ', () => true, view)),
        search: plain(FC.search(view, '')),
        info: plain(FC.info(view, mode)),
        vulns: plain(FC.vulns(view)),
        confirmFalse: plain(FC.result(confirm, { success: true, finding: { ...f, status: 'false' } }, view, mode)),
        run: ['wrong_class', 'false_positive', 'not_confirmed'].map(reason => plain(FC.result(use, { success: false, reason }, view, mode))).join('\n'),
        module: m.module
    };
}

const noBlanks = (out, label) => {
    for (const [command, text] of Object.entries(out)) for (const line of text.split('\n').filter(l => !l.startsWith('Service detection'))) assert.doesNotMatch(line, BROKEN, `${label} ${command}: [${line}]`);
};

test('each class shown: only unpatched has a number and a date', (t) => {
    inGame(t, 'g_classes');
    TC._setClock(() => localMs(2026, 6, 1));
    for (const written of [{}, WRITTEN]) for (const cls of CLASSES) {
        const out = printed(classView(cls, { written }));
        noBlanks(out, cls);
        if (cls === 'unpatched') {
            for (const command of ['check', 'search', 'info', 'vulns']) assert.match(out[command], command === 'search' ? /\d{4}-\d\d-\d\d/ : /CVE-2026-9\d{5}/, `${command}: ${out[command]}`);
            assert.match(out.info, /Disclosed: \d{4}-\d\d-\d\d/);
            assert.match(out.info, /References:/);
        } else {
            for (const [command, text] of Object.entries(out)) assert.doesNotMatch(text, NUMBERED, `${cls} ${command}: ${text}`);
        }
    }
});

test('each class hidden: no number or date, and the same output whatever the class, apart from name, service and port', (t) => {
    inGame(t, 'g_hidden');
    TC._setClock(() => localMs(2026, 6, 1));
    for (const written of [{}, WRITTEN]) {
        const all = CLASSES.map(cls => printed(classView(cls, { hidden: true, written })));
        for (const out of all) {
            noBlanks(out, 'hidden');
            for (const [command, text] of Object.entries(out)) assert.doesNotMatch(text, NUMBERED, `${command}: ${text}`);
            assert.deepEqual(out, all[0]);
        }
        const moved = printed(classView('unpatched', { hidden: true, written, name: 'alt', port: 8080 }));
        noBlanks(moved, 'moved');
        for (const [command, text] of Object.entries(moved)) assert.doesNotMatch(text, NUMBERED, `${command}: ${text}`);
    }
});

test('hidden then shown: the number appears once the kind opens and is the same every time', (t) => {
    inGame(t, 'g_then');
    TC._setClock(() => localMs(2026, 6, 1));
    const ids = new Set();
    for (const written of [{}, {}]) {
        assert.doesNotMatch(Object.values(printed(classView('unpatched', { hidden: true, written }))).join('\n'), NUMBERED);
        const out = printed(classView('unpatched', { hidden: true, written, shown: new Set(['a.web.own']) }));
        ids.add(out.info.match(/References:\n  (CVE-\d{4}-\d+)/)[1]);
        ids.add(out.check.match(/CVE-\d{4}-\d+/)[0]);
        TA._resetAddressMemory();
    }
    assert.equal(ids.size, 1, [...ids].join(' '));
});

test('a mission-written number on a misconfig is not shown, and its words read cleanly', (t) => {
    inGame(t, 'g_written_mis');
    const out = printed(classView('misconfig', { written: WRITTEN }));
    assert.match(out.check, /Fixed\./);
    assert.match(out.check, /\bFlaw\b/);
    assert.match(out.confirmFalse, /The fix is installed\./);
    assert.deepEqual(D.findingCli({ id: 'x', class: 'misconfig', cli: WRITTEN.cli }, { name: 'web' }).advisories, []);
});

test('dropIds: ids and placeholder dates go with their brackets and lead-ins; other words stay', () => {
    for (const [from, to] of [
        ['Fixed in CVE-0000-31416 on 0000-03-01.', 'Fixed.'],
        ['The flaw (CVE-2019-1234) is old.', 'The flaw is old.'],
        ['CVE-0000-31416: the share is open.', 'The share is open.'],
        ['See CVE-0000-31416.', ''],
        ['The share is open, see TRN-0000-0101.', 'The share is open.'],
        ['Disclosed: 0000-07-04', ''],
        ['exploit/x/cve_0000_31416_thing', 'exploit/x/thing'],
        ['x-cve-0000-31416', 'x'],
        ['exploit/x/cve_0000_31416', ''],
        ['Patched 2023-05-14, build 4.1.', 'Patched 2023-05-14, build 4.1.']
    ]) assert.equal(A.dropIds(from), to, from);
});

test('search by number and cve: finds numbered modules only', (t) => {
    inGame(t, 'g_search');
    TC._setClock(() => localMs(2026, 6, 1));
    const flaw = classView('unpatched');
    const id = G.modulesOf(flaw)[0].advisory;
    const num = id.split('-')[2];
    for (const w of [id, num, 'cve-2026', `cve-${num}`]) assert.ok(G.modulesOf(flaw, w.toLowerCase()).length > 0, w);
    for (const view of [classView('misconfig', { written: WRITTEN }), classView('unpatched', { hidden: true })]) {
        assert.equal(G.modulesOf(view)[0].advisory, '');
        for (const w of [id.toLowerCase(), num, 'cve-2026', 'cve-', '31416', 'cve-0000-31416']) assert.equal(G.modulesOf(view, w).length, 0, w);
    }
});

test('{advisory} with no number leaves no stray word, space, bracket or punctuation', () => {
    for (const [template, want] of [
        ['Check {host} ({advisory})', 'Check h'], ['Check {host} [CVE {advisory}]', 'Check h'], ['{host}: CVE-{advisory}', 'h'],
        ['Check {host}, {advisory}.', 'Check h.'], ['exploit/x/{advisory}', 'exploit/x'], ['exploit/x/thing_{advisory}', 'exploit/x/thing']
    ]) assert.equal(FILL.fill(template, { host: 'h', advisory: '' }), want, template);
    assert.equal(FILL.fill('Check {host} ({advisory})', { host: 'h', advisory: 'CVE-2026-931416' }), 'Check h (CVE-2026-931416)');
});
