// terminal-format.js and cli-gen/registry.js (Ops S6 unit 13): the trip's log and the plain layouts.
// Run with: node test/js/network-terminal-format.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const load = (f) => import(pathToFileURL(join(NV, f)));
const FMT = await load('terminal-format.js');
const REG = await load('cli-gen/registry.js');
const GR = await load('terminal-grammar.js');
const TC = await load('terminal-clock.js');
const OM = await load('ops-model.js');
const VT = await load('view-texts.js');
const SC = await load('cli-gen/scanner-output.js');
const FW = await load('cli-gen/framework-console.js');
const CODES = JSON.parse(readFileSync(join(here, '../fixtures/files/ops_refusal_codes.json'), 'utf8'));

const fx = (name) => JSON.parse(readFileSync(join(here, 'fixtures/network-view', `${name}.json`), 'utf8'));
const viewOf = (name) => { const d = fx(name); return { ...d.footholds[0], techniques: d.techniques || fx('techniques').techniques }; };
const clone = (v) => JSON.parse(JSON.stringify(v));
const text = (lines) => lines.map(l => l.map(s => s.text).join(''));
const flat = (lines) => text(lines).join('\n');
const CLASSES = ['prompt', 'head', 'ok', 'bad', 'note'];

const swept = viewOf('swept_hosts');
const states = viewOf('findings_states');
const tech = viewOf('techniques');
let n = 0;
const fresh = () => FMT.logFor(`trip_${(n += 1)}`, { create: true });

const sweepOffer = { action: 'sweep', target: 'lab_net', ids: { networkId: 'lab_net' } };
const scanOffer = { action: 'scan', target: 'print01', ids: { hostId: 'print01' } };
const checkOffer = { action: 'check', target: 'print01:web', ids: { hostId: 'print01', service: 'web' } };
const fid = (alias) => OM.findFinding(states, alias).finding.id;
const confirmOffer = (alias) => ({ action: 'confirm', target: fid(alias), ids: { findingId: fid(alias) } });
const useOffer = (alias, t = 'phish') => ({ action: 'use', target: { card: t, finding: fid(alias) }, ids: { findingId: fid(alias), techniqueId: t, itemId: `card_${t}` } });
const row = (v, id) => [...v.hosts, ...(v.networks || []).flatMap(b => b.hosts || [])].find(r => r.id === id);

test('the registry maps exactly five actions', () => {
    assert.deepEqual(Object.keys(REG.GENERATORS).sort(), ['check', 'confirm', 'scan', 'sweep', 'use']);
    assert.ok(Object.isFrozen(REG.GENERATORS));
    for (const a of ['sweep', 'scan', 'check']) assert.equal(REG.generatorFor(a), SC);
    for (const a of ['confirm', 'use']) assert.equal(REG.generatorFor(a), FW);
    for (const a of ['sign-in', 'open', 'observe', 'unplug', 'toString', '__proto__', null, undefined]) assert.equal(REG.generatorFor(a), null);
});

test('a new log holds the opening line, and logFor without create makes none', () => {
    assert.equal(FMT.logFor('no_such_trip'), null);
    assert.equal(FMT.logFor('no_such_trip', { create: false }), null);
    assert.equal(FMT.logFor(''), null);
    const log = fresh();
    assert.deepEqual(text(log.lines), ['Type help, or pick a command below.']);
    assert.equal(FMT.logFor(`trip_${n}`), log);
    assert.equal(FMT.logFor(`trip_${n}`, { create: true }), log, 'one log per foothold');
});

test('recordSent writes the echo, then started, before any answer', (t0) => {
    TC._setClock(() => Date.UTC(2026, 11, 31, 9, 5, 30));
    t0.after(() => TC._setClock(null));
    const log = fresh();
    FMT.recordSent(log, sweepOffer, undefined, swept);
    const t = text(log.lines);
    assert.equal(t.length, 3);
    assert.match(t[1], /^\$ nmap -sn 10\.\d+\.\d+\.0\/24$/);
    assert.deepEqual(log.lines[1].map(s => s.cls), ['prompt', undefined]);
    assert.deepEqual(log.lines.slice(2), SC.started(sweepOffer, swept, null, { when: '2026-12-31 09:05 UTC' }));
    assert.match(t[2], / at 2026-12-31 09:05 UTC$/, 'the start line carries the real request time, in UTC');
    // One finding on the port: the module path names it
    const alone = JSON.parse(JSON.stringify(states));
    for (const r of [...alone.hosts, ...(alone.networks || []).flatMap(b => b.hosts || [])]) r.findings = (r.findings || []).slice(0, 1);
    const log2 = fresh();
    FMT.recordSent(log2, confirmOffer('f1'), undefined, alone);
    assert.ok(text(log2.lines)[1].startsWith('msf > use '), 'the framework line carries its own mark');
    assert.equal(log2.lines[1][0].cls, 'prompt');
    assert.deepEqual(log2.lines.slice(2), FW.started(confirmOffer('f1'), alone));
    // Findings sharing a module path on one port cannot be told apart by path: the game verb
    const log3 = fresh();
    FMT.recordSent(log3, confirmOffer('f1'), undefined, states);
    assert.equal(text(log3.lines)[1], '$ confirm f1');
});

test('an echo is used as given', () => {
    const log = fresh();
    FMT.recordSent(log, scanOffer, 'scan print01', swept);
    assert.equal(text(log.lines)[1], '$ scan print01');
    FMT.recordSent(log, confirmOffer('f1'), 'msf (training/x) > check', states);
    assert.deepEqual(log.lines[3].slice(0, 1), [{ text: 'msf (training/x) > ', cls: 'prompt' }]);
});

test('recordResult writes the result once, directly after the sent lines', (t0) => {
    let now = Date.UTC(2026, 11, 31, 9, 5, 30);
    TC._setClock(() => now);
    t0.after(() => TC._setClock(null));
    const log = fresh();
    const answer = { success: true, host: clone(row(swept, 'print01')) };
    FMT.recordSent(log, scanOffer, undefined, swept);
    const before = log.lines.length;
    now += 1500;
    FMT.recordResult(log, scanOffer, answer, swept);
    const want = SC.result(scanOffer, answer, swept, null, { seconds: 2.4, when: '2026-12-31 09:05 UTC', networkId: swept.network?.id ?? null });
    assert.deepEqual(log.lines.slice(before), want);
    assert.equal(log.lines.length, before + want.length);
    assert.match(text(log.lines).at(-1), / in 2\.40 seconds$/, 'the done line carries the time the request took and the 0.9s the report takes to draw');
    // A clock that cannot be read leaves the times out
    TC._setClock(() => { throw new Error('no clock'); });
    const log2 = fresh();
    FMT.recordSent(log2, scanOffer, undefined, swept);
    FMT.recordResult(log2, scanOffer, answer, swept);
    assert.deepEqual(log2.lines.slice(before), SC.result(scanOffer, answer, swept));
});

test('a typed -p list reaches the scanner: the scan prints the ports it names', () => {
    const answer = { success: true, host: clone(row(swept, 'print01')) };
    const typedRun = (typed) => {
        const log = fresh();
        FMT.withTyped(scanOffer, typed, () => FMT.recordSent(log, scanOffer, 'nmap x', swept));
        const before = log.lines.length;
        FMT.recordResult(log, scanOffer, answer, swept);
        return text(log.lines.slice(before));
    };
    const named = typedRun({ ports: '22,80', versions: true });
    assert.ok(named.some(l => /^22\/tcp +closed +ssh/.test(l)), named.join('\n'));
    assert.ok(named.some(l => /^80\/tcp +open +http/.test(l)));
    assert.ok(!named.some(l => /^Not shown/.test(l)));
    const plain = typedRun(null);
    assert.ok(plain.some(l => /^Not shown: 999 closed tcp ports/.test(l)), plain.join('\n'));
    // What was typed holds for that one request only: a later chip press prints the full scan
    const log = fresh();
    FMT.withTyped({ action: 'scan', target: 'print02' }, { ports: '22' }, () => {});
    FMT.recordSent(log, scanOffer, undefined, swept);
    FMT.recordResult(log, scanOffer, answer, swept);
    assert.ok(text(log.lines).some(l => /^Not shown: 999/.test(l)));
    // a typed offer for another target leaves this one alone
    const log2 = fresh();
    FMT.withTyped({ action: 'scan', target: 'print02' }, { ports: '22' }, () => FMT.recordSent(log2, scanOffer, undefined, swept));
    FMT.recordResult(log2, scanOffer, answer, swept);
    assert.ok(text(log2.lines).some(l => /^Not shown: 999/.test(l)));
    assert.throws(() => FMT.withTyped(scanOffer, { ports: '1' }, () => { throw new Error('x'); }), /x/);
    const log3 = fresh();
    FMT.recordSent(log3, scanOffer, undefined, swept);
    FMT.recordResult(log3, scanOffer, answer, swept);
    assert.ok(text(log3.lines).some(l => /^Not shown: 999/.test(l)), 'a throw inside clears what was typed');
});

test('one layout per answer shape', () => {
    const cases = [
        [sweepOffer, { success: true, network: { id: 'lab_net', swept: true, hosts: clone(swept.hosts) } }, swept, 'Nmap done'],
        [scanOffer, { success: true, host: clone(row(swept, 'print01')) }, swept, 'Brackley PrintPanel'],
        [checkOffer, { success: true, hostId: 'print01', service: 'web', findings: [] }, swept, VT.NO_FINDINGS_TEXT],
        [confirmOffer('f2'), { success: true, finding: OM.findFinding(states, 'f2').finding }, states, 'f2 is real'],
        [confirmOffer('f3'), { success: true, finding: OM.findFinding(states, 'f3').finding }, states, 'is not real'],
        [useOffer('f1'), { success: true, grant: 'session', session: { displayName: 'Sam' } }, states, 'Sam'],
        [useOffer('f1'), { success: true, grant: 'session', session: { displayName: 'Sam', access: 'admin' } }, states, 'admin'],
        [useOffer('f1'), { success: true, grant: 'credential' }, states, 'saved sign-in'],
        [useOffer('f1'), { success: true, grant: 'session', already: true, session: { displayName: 'Sam' } }, states, 'You now hold a session']
    ];
    for (const [offer, answer, view, expect] of cases) {
        const log = fresh();
        FMT.recordSent(log, offer, undefined, view);
        FMT.recordResult(log, offer, answer, view);
        assert.ok(flat(log.lines).includes(expect), `${offer.action}: ${expect}`);
        assert.ok(log.lines.every(l => l.every(s => typeof s.text === 'string' && (s.cls === undefined || CLASSES.includes(s.cls)))));
    }
});

test('a line nmap refuses: its own words, then our hint in the note class; the exec line at the msf prompt', () => {
    const drawn = (name, args) => {
        const log = fresh();
        const before = log.lines.length;
        for (const line of FMT.localLines({ kind: 'local', name, args }, states, 'shell')) FMT.appendLine(log, line);
        return log.lines.slice(before);
    };
    const SEE = 'See the output of nmap -h for a summary of options.';
    const cases = [
        [{ kind: 'flag', flag: '-z' }, ["nmap: unrecognized option '-z'", SEE, 'Type help to see the commands this terminal takes.']],
        [{ kind: 'missing', flag: '-p' }, ["nmap: option requires an argument -- 'p'", SEE, 'Put a value after that option, such as -p 80.']]
    ];
    for (const [args, want] of cases) assert.deepEqual(text(drawn('nmap.error', args)), want);
});

test('a refusal writes its words and no table', () => {
    for (const offer of [sweepOffer, scanOffer, checkOffer, confirmOffer('f1'), useOffer('f1')]) {
        for (const code of [...CODES, 'a_code_nobody_sent']) {
            const log = fresh();
            FMT.recordSent(log, offer, undefined, states);
            const before = log.lines.length;
            FMT.recordResult(log, offer, { success: false, reason: code }, states);
            const added = text(log.lines.slice(before));
            // A host scan answered not_responding is nmap's host-down report, then the shared words
            if (offer.action === 'scan' && code === 'not_responding') {
                assert.ok(added.length === 3 && /Host seems down/.test(added[0]) && added[2].startsWith(OM.refusalText(code)), added.join(' / '));
                continue;
            }
            // A host scan answered not_needed is nmap's all-closed report and our note (network-terminal-renderer)
            if (offer.action === 'scan' && code === 'not_needed') {
                assert.ok(added.some(l => /are in ignored states\.$/.test(l)) && /nothing to attack/.test(added[added.length - 1]), added.join(' / '));
                continue;
            }
            // A check or an attack also gets the console's own line first; the line both views share is last
            const most = ['confirm', 'use'].includes(offer.action) ? 2 : 1;
            assert.ok(added.length >= 1 && added.length <= most, `${offer.action} ${code}: ${added.join(' / ')}`);
            assert.ok(added.join('\n').includes(OM.refusalLine({ reason: code }, states, offer.target)), `${offer.action} ${code}: ${added.join(' / ')}`);
        }
    }
    const log = fresh();
    FMT.recordResult(log, useOffer('f1'), { success: false, reason: 'need_unmet', need: { label: 'Admin login' } }, states);
    assert.ok(flat(log.lines).includes('Missing: Admin login'));
});

test('a null answer writes the Panels no-reply sentence and no table', () => {
    for (const offer of [sweepOffer, scanOffer, checkOffer, confirmOffer('f1'), useOffer('f1')]) {
        const log = fresh();
        FMT.recordSent(log, offer, undefined, states);
        const before = log.lines.length;
        FMT.recordResult(log, offer, null, states);
        // The words the Panels notice says (the row's own sentence is drawn by `show` from the scene's rowNotice)
        const rowToo = ['sweep', 'scan'].includes(offer.action) ? [VT.REQUEST_FAILED_TEXT] : [];
        assert.deepEqual(text(log.lines.slice(before)), [...rowToo, OM.REFUSAL_TEXT.no_answer], offer.action);
    }
});

test('a failed unplug writes the unplug sentence; a good one writes nothing', () => {
    const offer = { action: 'unplug', target: 'port_a', ids: {} };
    const log = fresh();
    FMT.recordSent(log, offer, undefined, swept);
    assert.deepEqual(text(log.lines), ['Type help, or pick a command below.', '$ unplug']);
    FMT.recordResult(log, offer, null, swept);
    FMT.recordResult(log, offer, { success: false, message: 'The box is still in use.' }, swept);
    FMT.recordResult(log, offer, { success: false }, swept);
    FMT.recordResult(log, offer, { action: 'unplugged', footholdId: 'f', endedPcIds: [] }, swept);
    FMT.recordResult(log, offer, { action: 'not_planted', message: 'Nothing is plugged in here.' }, swept);
    assert.deepEqual(text(log.lines).slice(2), [
        OM.unplugNoticeText(null), 'The box is still in use.', OM.unplugNoticeText({})
    ]);
    assert.ok(log.lines.slice(2).every(l => l.length === 1 && l[0].cls === 'bad'));
});

test('an action with no registry entry writes the echo only', () => {
    for (const offer of [
        { action: 'sign-in', target: 'desk_pc', ids: { hostId: 'desk_pc' } },
        { action: 'open', target: 'desk_pc', ids: { hostId: 'desk_pc' } }
    ]) {
        const log = fresh();
        FMT.recordSent(log, offer, undefined, swept);
        assert.equal(log.lines.length, 2);
        // The echo names the machine by its address, never its row id
        assert.equal(text(log.lines)[1], `$ ${CommandVerb(offer)} ${GR.hostAddress(swept, 'desk_pc')}`);
        assert.ok(!text(log.lines).join('\n').includes('desk_pc'));
        FMT.recordResult(log, offer, undefined, swept);
        assert.equal(log.lines.length, 2, 'nothing more when there is no answer to print');
    }
});
function CommandVerb(offer) { return offer.action === 'sign-in' ? 'signin' : 'open'; }

test('Look prints the observations, or the plain sentence', () => {
    const v = clone(swept);
    v.hosts.push({ id: 'note_board', kind: 'printer', name: 'Notice board', host: 'LAB-PRN', observations: 'A note about the rota.' });
    const log = fresh();
    const offer = { action: 'observe', target: 'note_board', ids: { resourceId: 'note_board' } };
    FMT.recordSent(log, offer, undefined, v);
    FMT.recordResult(log, offer, undefined, v);
    // A printer is typed by its address, never its row id
    const [echo, ...rest] = text(log.lines).slice(1);
    assert.match(echo, /^\$ look \d+\.\d+\.\d+\.\d+$/);
    assert.deepEqual(rest, ['Notice board', 'A note about the rota.']);
    assert.deepEqual(text(FMT.lookLines({ id: 'x', name: 'X' })), ['X', 'Nothing more to see from here.']);
    assert.deepEqual(text(FMT.lookLines({ id: 'x', name: 'X' }, 'A notice.')), ['X', 'A notice.']);
});

test('a call after dropLog writes nothing and makes no log', () => {
    const log = fresh();
    const id = log.footholdId;
    FMT.dropLog(id);
    const count = log.lines.length;
    FMT.recordSent(log, sweepOffer, undefined, swept);
    FMT.recordResult(log, sweepOffer, null, swept);
    assert.equal(FMT.appendLine(log, [{ text: 'x' }]), false);
    assert.equal(log.lines.length, count);
    assert.equal(FMT.logFor(id), null);
    FMT.recordSent(null, sweepOffer, undefined, swept);
    FMT.recordResult(undefined, sweepOffer, null, swept);
    assert.equal(FMT.logFor(id), null, 'no log was created');
    assert.notEqual(FMT.logFor(id, { create: true }), log, 'a new trip starts a new log');
});

test('the log is capped at 300 lines, oldest dropped, and the opening line goes with them', () => {
    const log = fresh();
    for (let i = 0; i < 350; i += 1) FMT.appendLine(log, [{ text: `line ${i}` }]);
    assert.equal(log.lines.length, 300);
    assert.equal(log.lines[0][0].text, 'line 50');
    assert.equal(log.lines[299][0].text, 'line 349');
});

test('control characters become U+FFFD and add no line', () => {
    const log = fresh();
    const nasty = ['\u0000', '\u0007', '\n', '\r', '\u001B', '\u001F', '\u007F', '\u0085', '\u009F', '\u2028', '\u2029',
        '\u202A', '\u202B', '\u202C', '\u202D', '\u202E', '\u2066', '\u2067', '\u2068', '\u2069'];
    const before = log.lines.length;
    FMT.appendLine(log, [{ text: `a${nasty.join('b')}c`, cls: 'note' }, { text: 'plain \u00A0 ok', cls: 'ok' }]);
    assert.equal(log.lines.length, before + 1);
    const [first, second] = log.lines[before];
    assert.equal(first.text, `a${nasty.map(() => '\uFFFD').join('b')}c`);
    assert.equal(first.cls, 'note');
    assert.equal(second.text, 'plain \u00A0 ok', 'a plain space and a no-break space stay');
    assert.ok(!/[\u0000-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/.test(log.lines[before].map(s => s.text).join('')));
});

test('a tab prints as spaces to the next multiple of eight, counted across the whole line', () => {
    const log = fresh();
    FMT.appendLine(log, [{ text: '10 8 * * *\tpos\t/opt/x' }]);
    FMT.appendLine(log, [{ text: 'abc' }, { text: '\tx' }]);
    FMT.appendLine(log, [{ text: 'ab', w: 9 }, { text: '\tx' }]);
    FMT.appendLine(log, [{ text: '12345678\tx\u0007' }]);
    assert.deepEqual(text(log.lines).slice(-4), ['10 8 * * *      pos     /opt/x', 'abc     x', 'ab       x', '12345678        x\uFFFD']);
});

test('control characters in an echo or an answer are cleaned too, and the input is not changed', () => {
    const log = fresh();
    FMT.recordSent(log, scanOffer, 'scan print01\u001B[31m\nsecond', swept);
    assert.equal(log.lines.length, 3, 'a newline in an echo adds no line');
    assert.ok(text(log.lines)[1].includes('\uFFFD[31m\uFFFDsecond'));
    const spans = [{ text: 'x\u0000y', cls: 'weird' }];
    FMT.appendLine(log, spans);
    assert.equal(spans[0].text, 'x\u0000y');
    assert.deepEqual(log.lines[log.lines.length - 1], [{ text: 'x\uFFFDy' }], 'an unknown class is dropped');
    FMT.appendLine(log, 'not an array');
    FMT.appendLine(log, null);
});

// ---------------------------------------------------------------------------------------------
// The plain layouts
// ---------------------------------------------------------------------------------------------

test('show: with techniqueHints on ask, no finding line carries its class word until it is opened', () => {
    const v = { ...viewOf('techniques'), techniques: {}, techniqueHints: 'ask' };
    const all = [];
    for (const r of [...v.hosts, ...(v.networks || []).flatMap(b => b.hosts || [])]) for (const s of OM.rowServices(r)) all.push(...OM.rowFindings(r, s.name).map(f => [r, s, f]));
    assert.ok(all.length > 0);
    const line = (r, s, f, view, shown) => flat(FMT.findingList(r, s.name, '', x => x === f, view, shown)).split('\n')[0];
    for (const [r, s, f] of all) {
        const word = OM.classWord(f.class);
        f.status = 'unconfirmed';
        assert.ok(!line(r, s, f, v).includes(word), f.alias);
        assert.ok(line(r, s, f, v, new Set([f.id])).includes(word), f.alias);
        f.status = 'confirmed';
        assert.ok(line(r, s, f, v).includes(word), `${f.alias}: a confirm earns the word`);
        assert.ok(line(r, s, f, { ...v, techniqueHints: 'show' }).includes(word), f.alias);
    }
});

test('show: hosts, services, findings, needs, techniques and shares are all listed', () => {
    for (const name of ['findings_states', 'techniques', 'host_states', 'pivot_locked', 'pivot_open', 'shares', 'swept_hosts', 'plain', 'admin_session']) {
        const v = viewOf(name);
        const all = flat(FMT.formatListing(v));
        const rows = [...v.hosts, ...(v.networks || []).flatMap(b => b.hosts || [])];
        for (const r of rows) {
            assert.ok(all.includes(r.kind === 'pc' ? (r.host || r.id) : (r.name || r.id)), `${name}: ${r.id}`);
            for (const s of OM.rowServices(r)) {
                assert.ok(all.includes(String(s.port)) && all.includes(s.product), `${name}: ${r.id} ${s.name}`);
                for (const f of OM.rowFindings(r, s.name)) {
                    for (const piece of [f.alias, OM.classWord(f.class), OM.severityWord(f.severity), OM.statusWord(f.status), OM.findingSummary(f), OM.falseReason(f)]) {
                        assert.ok(all.includes(piece), `${name}: ${f.alias} ${piece}`);
                    }
                    for (const need of OM.findingNeeds(f)) assert.ok(all.includes(OM.needLine(need)), `${name}: need ${need.label}`);
                    if (OM.isFixed(f)) assert.ok(all.includes(OM.FIXED_TEXT));
                }
            }
        }
        for (const t of OM.techniqueList(v)) assert.ok(all.includes(t.name) && all.includes(t.worksOn), `${name}: ${t.id}`);
    }
});

test('show: a technique card\'s summary and its Type line read as two sentences', () => {
    const v = viewOf('techniques');
    const cards = OM.techniqueList(v).filter(t => t.summary);
    assert.ok(cards.length);
    for (const line of FMT.formatListing(v)) {
        const text = line.map(s => s.text).join('');
        if (!/Type: use /.test(text)) continue;
        assert.doesNotMatch(text, /\S(?=Type: use )/, text);
    }
});

test('show: the headings, tables and marks', () => {
    const all = flat(FMT.formatListing(tech));
    for (const head of ['HOST', 'NAME', 'STATUS', 'SERVICE', 'PORT', 'PRODUCT', 'VERSION', 'TECHNIQUE', 'WORKS ON', 'Reachable', 'Techniques']) {
        assert.ok(all.includes(head), head);
    }
    const shares = flat(FMT.formatListing(viewOf('shares')));
    assert.ok(shares.includes('RESOURCE') && shares.includes(VT.SHARE_LOCKED_LABEL) && shares.includes(VT.SHARE_LOCKED_TEXT));
    const pivot = flat(FMT.formatListing(viewOf('pivot_locked')));
    assert.ok(pivot.includes(', through ') && pivot.includes('(Locked)'));
});

test('show: a settled finding shows its needs, the fixed mark and its reason', () => {
    const all = FMT.formatListing(states);
    const t = flat(all);
    assert.ok(t.includes('Fixed'));
    assert.ok(t.includes(OM.falseReason(OM.findFinding(states, 'f3').finding)));
    assert.ok(all.some(l => l.some(s => s.text === 'Fixed')), 'Fixed is its own span');
    assert.ok(all.some(l => l.some(s => s.text === OM.statusWord('confirmed'))), 'a status word is its own span');
    assert.ok(all.some(l => l.some(s => s.text === OM.falseReason(OM.findFinding(states, 'f3').finding))), 'the reason is its own span');
});

test('show: status texts, down blocks and link lines', () => {
    const hs = flat(FMT.formatListing(viewOf('host_states')));
    for (const piece of [VT.POWERED_DOWN_TAG, VT.REMOTE_OFF_TEXT]) assert.ok(hs.includes(piece), piece);
    const pl = FMT.formatListing(viewOf('pivot_locked'), { status: 'Joined. Reaches 2 hosts.', message: 'A message.', stale: true, hint: 'A hint.', notice: 'A notice.' });
    const t = text(pl);
    assert.deepEqual(t.slice(0, 4), ['Joined. Reaches 2 hosts.', 'A message.', VT.STALE_TEXT, 'A hint.']);
    assert.equal(t[t.length - 1], 'A notice.');
    const off = clone(viewOf('plain'));
    off.responding = false; off.via = 'jack'; off.sourceHost = 'Box PC';
    assert.ok(flat(FMT.formatListing(off)).includes(VT.linkOffText('Box PC')));
    const down = clone(viewOf('pivot_open'));
    down.networks.find(b => b.route === 'up' && b.id !== down.network.id).route = 'down';
    assert.ok(flat(FMT.formatListing(down)).includes(VT.NO_ROUTE_TEXT));
    const empty = clone(viewOf('discovery_unswept'));
    assert.ok(flat(FMT.formatListing(empty)).includes(VT.SWEEP_HINT_TEXT));
});

test('show: a technique session and an admin session are marked', () => {
    const t = flat(FMT.formatListing(viewOf('technique_session')));
    assert.ok(t.includes(VT.COMPROMISED_TEXT));
    assert.ok(flat(FMT.formatListing(viewOf('admin_session'))).includes('admin'));
    const grant = flat(FMT.formatListing(tech, { lastGrant: { host: 'Web gateway', who: 'Sam', access: 'admin' } }));
    assert.ok(grant.includes(VT.sessionGrantText('Web gateway', 'Sam')) && grant.includes('admin'));
});

test('show lists nothing of a missing or empty view without throwing', () => {
    for (const v of [null, undefined, {}, { hosts: 'x', networks: 'y' }]) assert.doesNotThrow(() => FMT.formatListing(v));
    assert.ok(text(FMT.formatListing({})).includes('Nothing answers on this network.'));
});

test('localLines: one answer per grammar local name', () => {
    const shell = { prompt: 'shell', module: null, technique: null };
    const msf = { prompt: 'msf', module: fid('f1'), technique: 'phish' };
    const L = (name, args, mode) => FMT.localLines({ name, args }, states, mode, {});
    assert.deepEqual(L('help', { verb: null }, shell), GR.helpFor(null, shell).map((t, i) => (i === 0 ? [{ text: t, cls: 'head' }] : [{ text: t }])));
    assert.deepEqual(text(L('help', { verb: 'sweep' }, shell)), GR.helpFor('sweep', shell));
    assert.deepEqual(L('show', {}, shell), FMT.formatListing(states));
    assert.deepEqual(L('msfconsole', {}, msf), FW.banner(states));
    // A word with no match also says how to see them all
    const none = L('msf.search', { word: 'cosmetic' }, msf);
    assert.deepEqual(none, FW.search(states, 'cosmetic'));
    assert.equal(none[1][0].text, 'Type search on its own to list them all.');
    assert.deepEqual(L('msf.info', { findingId: fid('f2'), alias: 'f2' }, msf), FW.info(states, { ...msf, module: fid('f2') }));
    assert.deepEqual(L('msf.options', { findingId: fid('f1'), alias: 'f1' }, msf), FW.showOptions(states, msf));
    assert.deepEqual(L('msf.sessions', {}, msf), FW.sessions(states));
    assert.deepEqual(text(L('msf.set', { name: 'TECHNIQUE', value: 'phish' }, msf)), ['TECHNIQUE => phish']);
    assert.deepEqual(text(L('msf.unset', { name: 'TECHNIQUE' }, msf)), ['Unsetting TECHNIQUE...']);
    for (const name of ['clear', 'exit', 'panels', 'back', 'msf.use', 'nothing_known']) assert.deepEqual(L(name, {}, msf), [], name);
});

// A repeat prints what the first print did, apart from the start time and how long it took
const untimed = (lines) => text(lines).map(l => l.replace(/ at \d{4}-\d\d-\d\d \d\d:\d\d UTC$/, '').replace(/ in \d+\.\d\d seconds$/, ''));
const firstPrint = (offer, answer, view, echo) => {
    const log = fresh();
    FMT.recordSent(log, offer, echo, view);
    const before = log.lines.length;
    FMT.recordResult(log, offer, answer, view);
    return [...log.lines.slice(1, 2).filter(l => l[0]?.cls !== 'prompt'), ...log.lines.slice(before - 1)];
};

test('sweep.listed: a network swept again prints the sweep report again, with no note of our own', (t0) => {
    let now = Date.UTC(2026, 11, 31, 9, 5, 30);
    TC._setClock(() => now);
    t0.after(() => TC._setClock(null));
    const block = swept.networks[0];
    const lines = FMT.localLines({ name: 'sweep.listed', args: { networkId: block.id, block, rows: block.hosts } }, swept, { prompt: 'shell' });
    const offer = { action: 'sweep', target: block.id, ids: { networkId: block.id } };
    const first = firstPrint(offer, { success: true, network: { id: block.id, swept: true, hosts: clone(block.hosts) } }, swept, undefined);
    assert.deepEqual(untimed(lines), untimed(first));
    assert.match(text(lines)[0], / at 2026-12-31 09:05 UTC$/);
    assert.match(text(lines).at(-1), / in \d+\.\d\d seconds$/);
    assert.ok(!lines.some(l => l.some(s => s.cls === 'note' && /listed/.test(s.text))));
    assert.doesNotThrow(() => FMT.sweepListed(null, null));
});

test('scan.listed: a repeat equals the first print apart from time, honouring -p', (t0) => {
    let now = Date.UTC(2026, 11, 31, 9, 5, 30);
    TC._setClock(() => now);
    t0.after(() => TC._setClock(null));
    const r = row(swept, 'print01');
    const first = firstPrint(scanOffer, { success: true, host: clone(r) }, swept, 'scan print01');
    now += 60000;
    const again = FMT.localLines({ kind: 'local', name: 'scan.listed', args: { hostId: 'print01', word: 'print01', ports: null, versions: true } }, swept, { prompt: 'shell' });
    assert.deepEqual(untimed(again), untimed(first));
    assert.match(text(again)[0], /09:06 UTC$/, 'the repeat has its own start time');
    const named = text(FMT.localLines({ kind: 'local', name: 'scan.listed', args: { hostId: 'print01', word: 'print01', ports: '22,80' } }, swept, {}));
    assert.ok(named.some(l => /^22\/tcp +closed/.test(l)), named.join('\n'));
    for (const bad of [null, {}, { hostId: 'nothere' }]) {
        assert.doesNotThrow(() => FMT.scanListed(bad, states));
    }
});

test('TERMINAL_ONLY_TEXT holds what Panels never shows, and not the shared words', () => {
    const T = FMT.TERMINAL_ONLY_TEXT;
    assert.ok(Object.isFrozen(T));
    for (const piece of [FMT.OPENING_TEXT, FMT.PRACTICE_TEXT, FMT.STRIP_LABEL, FMT.CHANGE_LINE_TEXT, '$', 'msf >', ...SC.TEMPLATES, ...FW.TEMPLATES, ...GR.GRAMMAR_TEXT,
        'HOST', 'NAME', 'STATUS', 'SERVICE', 'PORT', 'PRODUCT', 'VERSION', 'TECHNIQUE', 'WORKS ON']) assert.ok(T.includes(piece), piece);
    assert.equal(FMT.OPENING_TEXT, 'Type help, or pick a command below.');
    assert.equal(FMT.STRIP_LABEL, 'Show commands');
    assert.equal(FMT.CHANGE_LINE_TEXT, 'The network has changed. Type show to list it again.');
    for (const piece of [FMT.CHANGE_LINE_MSF_TEXT, FMT.CHANGE_LINE_SESSION_TEXT]) assert.ok(T.includes(piece), piece);
    const shared = [VT.REQUEST_FAILED_TEXT, OM.FIXED_TEXT, OM.ACCESS_TAG_TEXT, ...Object.values(OM.STATUS_WORDS), ...Object.values(OM.CLASS_WORDS), ...Object.values(OM.REFUSAL_TEXT), OM.UNKNOWN_REFUSAL_TEXT];
    for (const s of shared) assert.ok(!T.includes(s), s);
});

test('the format module is pure and draws no HTML', () => {
    const src = readFileSync(join(NV, 'terminal-format.js'), 'utf8') + readFileSync(join(NV, 'cli-gen/registry.js'), 'utf8');
    for (const word of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'setTimeout', 'setInterval', 'localStorage', 'window.', 'document.', 'fetch(', 'Date.now', 'Math.random']) {
        assert.ok(!src.includes(word), word);
    }
});

test('R1-C14: the cap never cuts into the newest command: its echo stays above its output', () => {
    const log = fresh();
    for (let i = 0; i < 50; i++) FMT.appendLine(log, [{ text: `old ${i}` }]);
    FMT.appendLine(log, [{ text: '$ ', cls: 'prompt' }, { text: 'show' }]);
    for (let i = 0; i < FMT.LOG_CAP + 120; i++) FMT.appendLine(log, [{ text: `device ${i}` }]);
    assert.equal(log.lines[0].map(s => s.text).join(''), '$ show', 'the echo is the first line left');
    assert.equal(log.lines.length, FMT.LOG_CAP + 121);
    // the next command's echo lets the old one go
    FMT.appendLine(log, [{ text: '$ ', cls: 'prompt' }, { text: 'help' }]);
    for (let i = 0; i < 5; i++) FMT.appendLine(log, [{ text: `h ${i}` }]);
    assert.equal(log.lines.length, FMT.LOG_CAP);
    assert.ok(log.lines.some(l => l.map(s => s.text).join('') === '$ help'));
});

test('R2-8: past a hard ceiling the oldest lines go, whatever they are', () => {
    const log = fresh();
    FMT.appendLine(log, [{ text: '$ ', cls: 'prompt' }, { text: 'show' }]);
    for (let i = 0; i < FMT.LOG_HARD_CAP * 2; i++) FMT.appendLine(log, [{ text: `matches ${i}` }]);
    assert.ok(log.lines.length <= FMT.LOG_HARD_CAP, String(log.lines.length));
    assert.equal(log.lines[log.lines.length - 1].map(s => s.text).join(''), `matches ${FMT.LOG_HARD_CAP * 2 - 1}`);
});

test('R1-C17: an echo recognises the prompt as the grammar reads it: any case, any spacing, a path with a bracket', () => {
    for (const [typed, mark, rest] of [['MSF> check', 'MSF>', 'check'], ['msf  > check', 'msf  >', 'check'], ['msf (a)b) > check', 'msf (a)b) >', 'check'], ['$ show', '$', 'show']]) {
        const log = fresh();
        FMT.recordSent(log, { action: 'open', ids: {} }, typed, null);
        const line = log.lines[log.lines.length - 1];
        assert.deepEqual(line.map(s => s.text), [`${mark} `, rest], typed);
        assert.equal(line[0].cls, 'prompt');
    }
    const log = fresh();
    FMT.recordSent(log, { action: 'open', ids: {} }, 'open x', null);
    assert.deepEqual(log.lines[log.lines.length - 1].map(s => s.text), ['$ ', 'open x']);
});

// ---------------------------------------------------------------------------------------------
// Ranges and addresses (K3e): the view is shaped as the server sent it for the guest network
// (playtest capture of GET network after a session on files01: a device row with no `host`, `cli.range` on the block)
// ---------------------------------------------------------------------------------------------

const served = {
    id: 'jack_office_port',
    name: 'Drop box: Lobby',
    network: { id: 'office_lan', name: 'Office network' },
    hosts: [
        { id: 'files01', kind: 'pc', name: 'File server', host: 'FILES01', sprite: 'pc_desktop', headless: true, address: '10.20.0.10', scanned: true, remoteSignIn: true },
        { id: 'records01', kind: 'pc', name: 'Records server', host: 'RECORDS01', sprite: 'pc_desktop', headless: true, remoteSignIn: false }
    ],
    networks: [
        {
            id: 'guest_lan', name: 'Guest network', via: { hostId: 'files01', host: 'FILES01', displayName: 'Ian Okafor' },
            hosts: [{ id: 'guest_cam01', kind: 'device', name: 'Guest lounge camera', sprite: 'cctv_camera1', address: '10.40.0.4' }],
            route: 'up', cli: { range: '10.40.0.0/28' }, ops: true
        },
        {
            id: 'office_lan', name: 'Office network', via: null, route: 'up', cli: { range: '10.20.0.0/24' }, ops: true,
            hosts: [
                { id: 'files01', kind: 'pc', name: 'File server', host: 'FILES01', address: '10.20.0.10', scanned: true, remoteSignIn: true },
                { id: 'records01', kind: 'pc', name: 'Records server', host: 'RECORDS01', remoteSignIn: false }
            ]
        }
    ]
};

test('show: a linked network lists its range and its hosts addresses, as the own network does', () => {
    const lines = text(FMT.formatListing(served));
    const all = lines.join('\n');
    assert.ok(lines.includes('Reachable (10.20.0.0/24)'), all);
    assert.ok(lines.some(l => l.startsWith('Guest network (10.40.0.0/28), through FILES01')), all);
    assert.ok(lines.some(l => l.includes('FILES01') && l.includes('10.20.0.10')), all);
    assert.ok(lines.some(l => l.includes('Guest lounge camera') && l.includes('10.40.0.4')), all);
    assert.ok(lines.some(l => l.includes('ADDRESS')), 'the table names its column');
});

test('show: with no address or range served the listing is the old one', () => {
    const plain = clone(served);
    for (const b of plain.networks) { delete b.cli; for (const r of b.hosts) delete r.address; }
    for (const r of plain.hosts) delete r.address;
    const all = flat(FMT.formatListing(plain));
    assert.ok(!all.includes('ADDRESS') && !all.includes('10.'), all);
});

// ---------------------------------------------------------------------------------------------
// One span per cell (Ops follow-up B3)
// ---------------------------------------------------------------------------------------------

/** The table lines of a list of lines: those holding at least one cell span (a span with a width). */
const cellLines = (lines) => lines.filter(l => l.some(s => s.w !== undefined));
/** Checks that hold for every table: one span per cell, one space, no layout by spaces, equal widths down a column. */
function assertCells(lines, label) {
    const rows = cellLines(lines);
    assert.ok(rows.length >= 2, `${label}: a head and a row`);
    const cells = rows.map(l => l.filter(s => s.w !== undefined));
    rows.forEach((l, ri) => {
        const r = cells[ri];
        for (const s of r) {
            const lastOfLine = l[l.length - 1] === s; // R2-1: the last span of a row keeps no trailing space
            assert.ok(Number.isInteger(s.w) && s.w >= 1 && s.w <= 80, `${label}: w ${s.w}`);
            assert.ok((lastOfLine ? !s.text.endsWith(' ') : s.text.endsWith(' ') && !s.text.endsWith('  ')) && !/ {2}/.test(s.text), `${label}: one space in ${JSON.stringify(s.text)}`);
            assert.ok(s.w >= s.text.length + 1 || s.w === 80, `${label}: w holds the value and a gap`);
        }
    });
    // each run of table lines (a table) has one width per column
    let runFirst = null;
    lines.forEach((l, i) => {
        const own = l.filter(s => s.w !== undefined);
        if (!own.length) { runFirst = null; return; }
        if (!runFirst || (l.some(s => s.cls === 'head') && own.length && !(lines[i - 1] || []).some(s => s.w !== undefined))) runFirst = own;
        own.forEach((s, k) => assert.equal(s.w, runFirst[k].w, `${label}: column ${k}`));
    });
    for (const l of rows) for (const s of l) assert.ok(!/ {2}/.test(s.w === undefined ? s.text.trim() : s.text), `${label}: no padding spaces`);
}

test('tables: one span per cell with a width, equal down every column', () => {
    assertCells(FMT.formatListing(swept), 'listing');
    assertCells(FMT.formatListing(tech), 'techniques');
    const serviced = FMT.formatListing(states);
    assert.ok(cellLines(serviced).length > 0);
});

test('tables: a cell with a control character still has it replaced, and the width stays', () => {
    const v = clone(swept);
    const target = [...v.hosts, ...(v.networks || []).flatMap(b => b.hosts || [])].find(r => r.kind === 'pc');
    target.name = 'Ann\u001B[31mX';
    const log = fresh();
    for (const l of FMT.formatListing(v)) FMT.appendLine(log, l);
    const t = text(log.lines).join('\n');
    assert.ok(log.lines.some(l => l.some(s => s.w !== undefined)));
    assert.ok(!t.includes('\u001B'));
    assert.ok(t.includes('Ann�[31mX'));
});

test('appendLine keeps a good w and drops a bad one', () => {
    const log = fresh();
    const base = log.lines.length;
    for (const w of [1, 6, 80]) FMT.appendLine(log, [{ text: 'a ', w }]);
    for (const w of [0, 81, 2.5, '6', null, NaN, -3, Infinity]) FMT.appendLine(log, [{ text: 'a ', w }]);
    const got = log.lines.slice(base).map(l => l[0]);
    assert.deepEqual(got.slice(0, 3).map(s => s.w), [1, 6, 80]);
    for (const s of got.slice(3)) assert.ok(!('w' in s), `dropped ${JSON.stringify(s)}`);
});

test('the log reads as cells joined by single spaces, and the cap still holds', () => {
    const log = fresh();
    FMT.appendLine(log, [{ text: 'PORT ', w: 7 }, { text: 'STATE ', w: 8 }, { text: 'SERVICE' }]);
    assert.equal(text(log.lines).at(-1), 'PORT STATE SERVICE');
    for (let i = 0; i < 400; i += 1) FMT.appendLine(log, [{ text: `c${i} `, w: 6 }, { text: 'x' }]);
    assert.ok(log.lines.length <= 300, 'the cap holds');
});

test('R1-B1: a last cell keeps the space between its spans, and a table keeps its indent as one cell', () => {
    const spansOf = (name) => FMT.formatListing(viewOf(name), {});
    const hs = spansOf('host_states');
    const down = hs.find(l => l.some(s => s.text === 'FAR-01 ') || l.some(s => s.text.startsWith('FAR-01')));
    assert.ok(down, 'a down row exists');
    const i = down.findIndex(s => s.text === '(down)');
    assert.ok(i > 0);
    assert.equal(down[i + 1]?.text, ' ', 'a space between (down) and its reason');
    const sh = viewOf('shares');
    const lines = FMT.formatListing(sh, {});
    const locked = lines.find(l => l.some(s => s.text === 'Needs account'));
    assert.ok(locked, 'a locked share row exists');
    const j = locked.findIndex(s => s.text === 'Needs account');
    assert.equal(locked[j + 1]?.text, ' ');
    const fl = FMT.formatListing(states, {});
    const svc = fl.find(l => l.some(s => s.text.trim() === 'SERVICE'));
    assert.equal(svc[0].w, 4, 'service table indent is one cell of width 4');
    assert.equal(svc[0].text, ' ');
    const hostHead = fl.find(l => l.some(s => s.text.trim() === 'HOST' || s.text.trim() === 'NAME'));
    if (hostHead) assert.equal(hostHead[0].w, 2);
});

test('R2-1: a row whose last cell is empty keeps no trailing space', () => {
    const hs = FMT.formatListing(viewOf('host_states'), {});
    for (const line of hs) {
        const text = line.map(s => s.text).join('');
        assert.equal(text, text.replace(/\s+$/, ''), `trailing space in ${JSON.stringify(text)}`);
    }
});

test('a silent console is given what the player already knows, once, marked as earlier', async () => {
    const F = await import('../../public/break_escape/js/minigames/network-view/terminal-format.js');
    const view = { id: 'box', hosts: [{ id: 'h1', kind: 'host', host: 'print01', name: 'Printer', scanned: true, services: [
        { name: 'web', label: 'Web', port: 80, product: 'PrintServ', version: '1.0' }], findings: [
            { id: 'f1', service: 'web', alias: 'f1', class: 'default_login', severity: 'high', status: 'confirmed', summary: 'Shipped account.' },
            { id: 'f2', service: 'web', alias: 'f2', class: 'default_login', severity: 'low', status: 'unconfirmed', summary: 'A guess.' }] }] };
    const log = F.logFor('earlier_test', { create: true });
    F.recordEarlier(log, view);
    const text = () => log.lines.map(l => l.map(s => s.text).join('')).join('\n');
    assert.equal(log.lines[1][0].text, F.EARLIER_TEXT);
    assert.match(text(), /print01/);
    assert.match(text(), /Shipped account\./);
    assert.doesNotMatch(text(), /A guess\./);
    const n = log.lines.length;
    F.recordEarlier(log, view);
    assert.equal(log.lines.length, n);
    F.dropLog('earlier_test');
    const bare = F.logFor('earlier_bare', { create: true });
    F.recordEarlier(bare, { id: 'box', hosts: [] });
    assert.equal(bare.lines.length, 1);
});

// ---------------------------------------------------------------------------------------------
// The generators' env: the network a typed address names, and a game whose storage is broken
// ---------------------------------------------------------------------------------------------

const TA = await load('terminal-addresses.js');
const C = await load('view-controls.js');

const twoNetView = () => {
    const h = { id: 'dual01', kind: 'device', name: 'Dual', scanned: true, services: [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '1' }], findings: [] };
    const own = { id: 'own01', kind: 'device', name: 'Own', scanned: true, services: [], findings: [] };
    return {
        id: 'jack_a', via: 'jack', network: { id: 'net_a', name: 'A' }, hosts: [own, h],
        networks: [
            { id: 'net_a', name: 'A', route: 'up', via: null, hosts: [own, h], swept: true, ops: true },
            { id: 'net_b', name: 'B', route: 'up', via: null, hosts: [h], swept: true, ops: true }
        ],
        techniques: {}
    };
};

test('a host on two networks: the scan prints the address the line typed', () => {
    const view = twoNetView();
    const book = TA.addressBook(view);
    const a = book.byNetwork?.net_a?.dual01;
    const b = book.byNetwork?.net_b?.dual01;
    assert.ok(a && b && a !== b, JSON.stringify(book.byNetwork));
    const offer = { action: 'scan', target: 'dual01', ids: { hostId: 'dual01' } };
    const answer = { success: true, host: clone(view.hosts[1]) };
    for (const [typed, other] of [[b, a], [a, b]]) {
        const log = fresh();
        FMT.recordSent(log, offer, `nmap -sV ${typed}`, view);
        FMT.recordResult(log, offer, answer, view);
        const out = flat(log.lines);
        assert.ok(out.includes(`(${typed})`) || out.includes(`for ${typed}`), out);
        assert.ok(!out.includes(other), `${other} is not printed when ${typed} was typed`);
        assert.ok(!out.includes('dual01'), 'no row id');
    }
});

test('a game whose storage throws: the record stays in memory and the console still works', (t0) => {
    const saved = globalThis.window;
    const boom = () => { throw new Error('storage off'); };
    globalThis.window = {
        breakEscapeConfig: { gameId: 'g_d1_test' },
        localStorage: { getItem: boom, setItem: boom, removeItem: boom }
    };
    t0.after(() => { globalThis.window = saved; TA._resetAddressMemory(); });
    TA._resetAddressMemory();
    const view = twoNetView();
    const first = TA.addressBook(view).addresses.own01;
    assert.ok(first, 'an address with storage throwing');
    // A new view object of the same game reads the record kept in memory: the address holds
    assert.equal(TA.addressBook(twoNetView()).addresses.own01, first);
    const offers = C.offers(view, {});
    const r = GR.parse(`scan ${first}`, offers, view, { prompt: 'shell' });
    assert.ok(r.kind === 'offer' || r.kind === 'message' || r.name === 'scan.listed', JSON.stringify(r));
    if (r.name === 'scan.listed') assert.ok(flat(FMT.localLines(r, view, { prompt: 'shell' })).includes(first));
    const log = fresh();
    const offer = { action: 'scan', target: 'own01', ids: { hostId: 'own01' } };
    FMT.recordSent(log, offer, undefined, view);
    FMT.recordResult(log, offer, { success: true, host: clone(view.hosts[0]) }, view);
    assert.ok(flat(log.lines).includes(first), flat(log.lines));
});

test('a scan names a machine in its own network\'s domain, as the sweep did', () => {
    const nas = { id: 'nas01', kind: 'device', name: 'ops-nas', scanned: true, services: [{ name: 'files', label: 'files', port: 445, product: 'Prod', version: '1' }], findings: [] };
    const view = { id: 'jack_a', via: 'jack', network: { id: 'office_net', name: 'Office network' }, hosts: [],
        networks: [{ id: 'office_net', name: 'Office network', route: 'up', via: null, hosts: [], swept: true, ops: true },
            { id: 'plant_net', name: 'Plant network', route: 'up', via: null, hosts: [nas], swept: true, ops: true }], techniques: {} };
    const named = (offer) => {
        const log = fresh();
        FMT.recordSent(log, offer, 'x', view);
        FMT.recordResult(log, offer, offer.action === 'sweep' ? { success: true, network: { id: 'plant_net', swept: true, hosts: [nas] } } : { success: true, host: nas }, view);
        return text(log.lines).join('\n').match(/ops-nas[\w.-]*/g);
    };
    assert.deepEqual([...new Set(named({ action: 'sweep', target: 'plant_net', ids: { networkId: 'plant_net' } }))], ['ops-nas.plant.lan']);
    assert.deepEqual([...new Set(named({ action: 'scan', target: 'nas01', ids: { hostId: 'nas01' } }))], ['ops-nas.plant.lan']);
});

test('help and -h draw the real pages: the framework list, usage pages and nmap\'s', () => {
    const flat = (args, mode) => text(FMT.localLines({ name: 'help', args }, states, mode, {}));
    const msf = { prompt: 'msf' }, shell = { prompt: 'shell' };
    assert.ok(flat({ verb: null }, msf).includes('Core Commands'));
    assert.ok(flat({ verb: 'sessions' }, msf)[0].startsWith('Usage: sessions'));
    assert.match(flat({ verb: 'nmap' }, shell)[0], /^Nmap 7\.95/);
    assert.match(flat({ verb: 'msfconsole' }, shell)[0], /^Usage: msfconsole/);
    // no page: the grammar's sentence, and the shell's own list and `use`
    assert.deepEqual(flat({ verb: 'back' }, msf), GR.helpFor('back', msf));
    assert.deepEqual(flat({ verb: 'use' }, shell), GR.helpFor('use', shell));
});

test('the change note names a command the prompt has: show at the shell, hosts at msf, neither in a session', () => {
    assert.equal(FMT.changeLineText({ prompt: 'shell' }), 'The network has changed. Type show to list it again.');
    assert.equal(FMT.changeLineText(undefined), FMT.CHANGE_LINE_TEXT);
    assert.equal(FMT.changeLineText({ prompt: 'msf' }), 'The network has changed. Type hosts to list it again.');
    assert.equal(FMT.changeLineText({ prompt: 'msf', module: 'f1' }), FMT.CHANGE_LINE_MSF_TEXT);
    const inside = FMT.changeLineText({ prompt: 'msf' }, true);
    assert.equal(inside, 'The network has changed. It can be listed again from the framework prompt.');
    assert.ok(!/\b(show|hosts)\b/.test(inside), 'no command the session shell lacks');
});

test('H1: nmap -h is cut to a screenful with how to read the rest, and | less shows all of it', () => {
    const shell = { prompt: 'shell' };
    const shown = (line, mode = shell) => {
        const r = GR.parse(line, [], states, mode);
        return text(FMT.localLines({ name: r.name, args: r.args }, states, mode, {}));
    };
    for (const mode of [shell, { prompt: 'msf' }]) {
        for (const line of ['nmap -h', 'nmap --help', 'help nmap']) {
            const cut = shown(line, mode);
            assert.equal(cut.length, 22, line);
            assert.ok(cut.some(l => l.includes('--script <name>')), line);
            assert.equal(cut.at(-1), '(more: nmap -h | less)', line);
        }
        for (const line of ['nmap -h | less', 'nmap --help|less']) {
            const all = shown(line, mode);
            assert.ok(all.includes('EXAMPLES:') && !all.some(l => l.startsWith('(more:')), line);
        }
    }
    // no other pipe opens
    for (const line of ['nmap -h | grep sV', 'show | less', 'nmap 10.0.0.1 | less']) {
        assert.equal(GR.parse(line, [], states, shell).kind, 'message', line);
    }
});
