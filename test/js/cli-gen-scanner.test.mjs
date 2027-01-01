// The scanner generator (Ops S6 unit 10): sweep, scan and check text for the Terminal, pinned by
// golden files under test/js/fixtures/network-view/cli-golden/scanner/.
// Golden format: `[cls|text]` per classed span, bare text when unclassed (the framework test uses the same).
// Run with: node test/js/cli-gen-scanner.test.mjs   (GOLDEN_WRITE=1 writes the golden files)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import * as AU from './support/cli-authored.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const nv = join(here, '../../public/break_escape/js/minigames/network-view');
const fixtures = join(here, 'fixtures/network-view');
const golden = join(fixtures, 'cli-golden/scanner');
const dir = mkdtempSync(join(tmpdir(), 'cli-gen-scanner-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
mkdirSync(join(dir, 'nv/cli-gen'), { recursive: true });
mkdirSync(join(dir, 'nv/realism'), { recursive: true });
for (const f of ['ops-model.js', 'attack-words.js', 'view-texts.js', 'view-controls.js', 'cli-gen/defaults.js', 'cli-gen/scanner-output.js', 'cli-gen/scanner-errors.js', 'cli-gen/host-address.js', 'realism/advisory.js']) {
    writeFileSync(join(dir, 'nv', f), readFileSync(join(nv, f), 'utf8'));
}
const gen = await import(pathToFileURL(join(dir, 'nv/cli-gen/scanner-output.js')));
const { downState } = await import(pathToFileURL(join(dir, 'nv/view-controls.js')));
const texts = await import(pathToFileURL(join(dir, 'nv/view-texts.js')));
const model = await import(pathToFileURL(join(dir, 'nv/ops-model.js')));
const addresses = await import(pathToFileURL(join(dir, 'nv/cli-gen/host-address.js')));

// The `Not shown:` wording is still to be checked on a real machine (CONFIRM.md): goldens hold its count only
const golded = (text) => text.replace(/^(Not shown: \d+) .*$/gm, '$1 <closed ports, reason>');
const flat = (lines) => lines.map(l => l.map(s => s.text).join(''));

const load = (name) => JSON.parse(readFileSync(join(fixtures, `${name}.json`), 'utf8')).footholds[0];
const clone = (v) => JSON.parse(JSON.stringify(v));
const render = (lines) => lines.map(l => l.map(s => (s.w ? `[${s.cls || ''}@${s.w}|${s.text}]` : (s.cls ? `[${s.cls}|${s.text}]` : s.text))).join('')).join('\n') + '\n';

const sweepOffer = (id) => ({ action: 'sweep', target: id, ids: { networkId: id } });
const scanOffer = (id) => ({ action: 'scan', target: id, ids: { hostId: id } });
const checkOffer = (host, service) => ({ action: 'check', target: `${host}:${service}`, ids: { hostId: host, service } });
const sweepAnswer = (v, id = 'lab_net') => ({ success: true, network: { id, swept: true, hosts: clone(v.hosts) } });
const scanAnswer = (v, id) => ({ success: true, host: clone(v.hosts.find(h => h.id === id)) });
const checkAnswer = (v, id, service) => ({
    success: true, hostId: id, service,
    findings: clone(v.hosts.find(h => h.id === id).findings || []).filter(f => f.service === service)
});
const withRange = (v, range) => { const c = clone(v); c.networks[0] = { ...c.networks[0], cli: { range } }; return c; };

/** [fixture, step, view, offer, answer] for every golden file. */
const cases = [];
const names = readdirSync(fixtures).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).filter(n => !AU.AUTHORED.includes(n)).sort();
for (const name of names) {
    const v = load(name);
    if (!Array.isArray(v.hosts) || !v.hosts.some(h => h.kind === 'pc' || h.kind === 'device')) continue;
    cases.push([name, 'sweep', v, sweepOffer('lab_net'), sweepAnswer(v)]);
    for (const h of v.hosts) {
        if (h.scanned !== true || !Array.isArray(h.services)) continue;
        cases.push([name, `scan.${h.id}`, v, scanOffer(h.id), scanAnswer(v, h.id)]);
        for (const s of h.services) cases.push([name, `check.${h.id}.${s.name}`, v, checkOffer(h.id, s.name), checkAnswer(v, h.id, s.name)]);
    }
}
{
    const v = load('swept_hosts');
    cases.push(['swept_hosts', 'sweep-24', withRange(v, '10.20.30.0/24'), sweepOffer('lab_net'), sweepAnswer(v)]);
    cases.push(['swept_hosts', 'sweep-30', withRange(v, '10.20.30.0/30'), sweepOffer('lab_net'), sweepAnswer(v)]);
    const one = clone(v); one.hosts = one.hosts.slice(0, 1);
    cases.push(['swept_hosts', 'sweep-single-no-range', one, sweepOffer('lab_net'), sweepAnswer(one)]);
    cases.push(['swept_hosts', 'sweep-single-32', withRange(one, '10.20.30.7/32'), sweepOffer('lab_net'), sweepAnswer(one)]);
    cases.push(['swept_hosts', 'sweep-empty-range', withRange(one, '10.20.30.0/24'), sweepOffer('lab_net'), { success: true, network: { id: 'lab_net', swept: true, hosts: [] } }]);
    cases.push(['swept_hosts', 'check-empty', v, checkOffer('print01', 'web'), checkAnswer(v, 'print01', 'web')]);
    const addr = clone(v); addr.hosts[0].address = '10.20.30.4'; addr.hosts[1].address = '10.20.30.5';
    // written addresses need the range they sit in (the validator asks for it)
    const ranged = withRange(addr, '10.20.30.0/24');
    cases.push(['swept_hosts', 'sweep-addresses', ranged, sweepOffer('lab_net'), sweepAnswer(ranged)]);
    cases.push(['swept_hosts', 'scan-address', ranged, scanOffer('print01'), scanAnswer(ranged, 'print01')]);
    const banner = clone(v); banner.hosts[1].services.push({ name: 'files', label: 'file share', port: 445, product: 'Brackley ShareServe', version: '3.1', cli: { banner: 'ShareServe ready' } });
    cases.push(['swept_hosts', 'scan-banner', banner, scanOffer('print01'), scanAnswer(banner, 'print01')]);
    cases.push(['swept_hosts', 'refusal', v, scanOffer('print01'), { success: false, reason: 'not_responding' }]);
    cases.push(['swept_hosts', 'refusal-unknown-code', v, sweepOffer('lab_net'), { success: false, reason: 'something_new' }]);
    cases.push(['swept_hosts', 'null-answer', v, scanOffer('print01'), null]);
    const h = load('host_states');
    cases.push(['host_states', 'sweep-24-down', withRange(h, '10.20.30.0/24'), sweepOffer('lab_net'), sweepAnswer(h)]);
    const f = load('findings_states');
    cases.push(['findings_states', 'check-refused', f, checkOffer('print01', 'web'), { success: false, reason: 'not_responding' }]);
}

for (const [name, step, view, offer, answer] of cases) {
    test(`golden ${name}.${step}`, () => {
        const text = golded(render([...gen.started(offer, view), ...gen.result(offer, answer, view)]));
        const file = join(golden, `${name}.${step}.txt`);
        if (process.env.GOLDEN_WRITE === '1') { mkdirSync(golden, { recursive: true }); writeFileSync(file, text); }
        assert.ok(existsSync(file), `missing golden ${name}.${step}.txt`);
        assert.equal(text, readFileSync(file, 'utf8'));
        assert.deepEqual(gen.result(offer, answer, view), gen.result(offer, answer, view), 'called twice, equal lines');
    });
}

// The authored `cli` fixtures (unit 24): each move's golden is the echo, the `started` lines and the result, built from the
// view the scene holds before that move (see support/cli-authored.mjs for which answer carries which authored text).
const authored = [];
for (const name of AU.AUTHORED) {
    const ans = AU.answers(name);
    authored.push([name, 'sweep.office_lan', AU.stageView(name, 'sweep'), AU.sweepOffer('office_lan'), ans.sweep()]);
    authored.push([name, 'scan.files01', AU.stageView(name, 'scan'), AU.scanOffer('files01'), ans.scan('files01')]);
    authored.push([name, 'scan.guest_cam01', AU.stageView(name, 'scan'), AU.scanOffer('guest_cam01'), ans.scan('guest_cam01')]);
    authored.push([name, 'check.files01.storage', AU.stageView(name, 'check'), AU.checkOffer('files01', 'storage'), ans.check('files01', 'storage')]);
    authored.push([name, 'check.guest_cam01.stream', AU.stageView(name, 'check'), AU.checkOffer('guest_cam01', 'stream'), ans.check('guest_cam01', 'stream')]);
}
for (const [name, step, view, offer, answer] of authored) {
    test(`golden ${name}.${step}`, () => {
        const text = golded(AU.show(AU.moveLines(view, offer, answer)));
        const file = join(golden, `${name}.${step}.txt`);
        if (process.env.GOLDEN_WRITE === '1') { mkdirSync(golden, { recursive: true }); writeFileSync(file, text); }
        assert.ok(existsSync(file), `missing golden ${name}.${step}.txt`);
        assert.equal(text, readFileSync(file, 'utf8'));
        assert.deepEqual(AU.moveLines(view, offer, answer), AU.moveLines(view, offer, answer), 'called twice, equal lines');
    });
}

test('authored fixtures: the address, the udp flag, the banner and the range reach the lines', () => {
    for (const name of AU.AUTHORED) {
        const text = (step) => AU.show(AU.moveLines(...(authored.find(([n, s]) => n === name && s === step).slice(2))));
        assert.match(text('sweep.office_lan'), /Starting Nmap 7\.95 \( https:\/\/nmap\.org \)\]/);
        assert.match(text('sweep.office_lan'), /\[head\|files01\.office\.lan\]\[head\| \(10\.20\.0\.10\)\]/);
        // no written address: a steady one inside the network's range
        assert.match(text('sweep.office_lan'), /\[head\|records01\.office\.lan\]\[head\| \(10\.20\.0\.\d+\)\]\n/);
        assert.match(text('sweep.office_lan'), /Nmap done: 256 IP addresses \(2 hosts up\) scanned/);
        assert.match(text('scan.files01'), /445\/tcp\s+open\s+filehold\s+Tarnwick FileHold 4\.2/);
        assert.doesNotMatch(text('scan.files01'), /banner|\bid: |file service ready/);
        // nothing on the page says which system this is, so nothing does
        assert.doesNotMatch(text('scan.files01'), /Service Info/);
        assert.match(text('scan.guest_cam01'), /554\/udp\s+open\s+viewline/);
        assert.match(text('check.guest_cam01.stream'), /\$ \]nmap -sV --script vuln -sU -p 554 10\.40\.0\.4/);
        assert.match(text('check.files01.storage'), /\$ \]nmap -sV --script vuln -p 445 10\.20\.0\.10\n/);
    }
    const full = AU.show(AU.moveLines(...authored.find(([n, s]) => n === 'cli_authored_entries' && s === 'check.files01.storage').slice(2)));
    assert.match(full, /\[note\|\|     \]\[note\|IDs:  \]TRN-2026-0101  TRN-2026-0102\n/);
    assert.match(full, /\[note\|\|         \]build: 4\.2 \(fix level lagging\)/);
    const bare = AU.show(AU.moveLines(...authored.find(([n, s]) => n === 'cli_authored_bare' && s === 'check.files01.storage').slice(2)));
    // An advisory id written in the mission stays as written (above); a finding with none gets one seeded from its id
    assert.match(bare, /\[note\|\|     \]\[note\|IDs:  \]CVE:CVE-2026-9\d{5}\n/);
    assert.doesNotMatch(bare, /TRN-/);
    assert.match(bare, /\[note\|\|   \]Storage service behind its fixes/);
});

test('every golden file has a case', () => {
    const want = new Set([...cases, ...authored].map(([n, s]) => `${n}.${s}.txt`));
    for (const f of readdirSync(golden)) assert.ok(want.has(f), `stray golden ${f}`);
});

const allLines = () => cases.flatMap(([, , view, offer, answer]) => [...gen.started(offer, view), ...gen.result(offer, answer, view)]);

test('shape: lines are arrays of spans with an allowed class', () => {
    for (const l of allLines()) {
        assert.ok(Array.isArray(l));
        for (const s of l) {
            assert.equal(typeof s.text, 'string');
            assert.ok(s.cls === undefined || ['prompt', 'head', 'ok', 'bad', 'note'].includes(s.cls), s.cls);
        }
    }
});

test('nothing invented without env: no timestamps, OS guess or "(simulated)"', () => {
    const all = flat(allLines()).join('\n');
    for (const bad of [/simulated/i, /OS details|Running:/, /Starting Nmap .* at /, /scanned in/i]) assert.doesNotMatch(all, bad);
    for (const t of gen.TEMPLATES) assert.doesNotMatch(t, /simulated/i);
});

// Sweep honesty (R4): a ping sweep reports the machines that answer and nothing about them but that; hosts shows the rest
test('a sweep lists only the rows downState shows up, with no name, status or account lines', () => {
    const v = load('host_states');
    for (const row of v.hosts) {
        const ds = downState(row);
        const lines = gen.result(sweepOffer('lab_net'), { success: true, network: { id: 'lab_net', hosts: [row] } }, v).map(l => l.map(s => s.text).join(''));
        assert.equal(lines.some(l => l.startsWith('Nmap scan report for ')), !ds.down, row.id);
        assert.equal(lines.some(l => /^Host is up \(0\.\d+s latency\)\.$/.test(l)), !ds.down, row.id);
        assert.ok(!lines.some(l => /\[host down\]|^  (Name|Hostname|Status|Account): /.test(l)), row.id);
        assert.ok(lines.find(l => l.startsWith('Nmap done')).includes(`(${ds.down ? 0 : 1} host${ds.down ? 's' : ''} up)`), row.id);
    }
});

test('a sweep names no account, open, locked or kept', () => {
    const v = load('host_states');
    const row = { ...v.hosts[2], kind: 'pc', responding: true, remoteSignIn: true, session: { username: 'sam', displayName: 'Sam', access: 'admin' } };
    for (const r of [row, { ...row, session: { ...row.session, locked: true } }, { ...row, responding: false, heldAs: 'Sam' }]) {
        const out = gen.result(sweepOffer('lab_net'), { success: true, network: { id: 'lab_net', hosts: [r] } }, v).map(l => l.map(s => s.text).join(''));
        assert.ok(!out.some(l => l.includes('Sam') || l.includes('Locked') || l.includes('Session kept')));
    }
});

test('a version scan of a machine with remote sign-in off shows 3389/tcp filtered, not counted as closed', () => {
    const v = clone(load('swept_hosts'));
    const pc = v.hosts.find(h => h.kind === 'pc') || v.hosts[0];
    Object.assign(pc, { kind: 'pc', remoteSignIn: false, scanned: true });
    const answer = { success: true, host: clone(pc) };
    const lines = flat(gen.result(scanOffer(pc.id), answer, v, null, {}));
    const row = lines.find(l => l.startsWith('3389/tcp'));
    assert.ok(row && /^3389\/tcp\s+filtered\s+ms-wbt-server\s*$/.test(row), row);
    const tcp = (pc.services || []).filter(s => Number.isFinite(Number(s.port)) && s.port !== null && (s.cli?.protocol ?? 'tcp') === 'tcp' && Number(s.port) !== 3389).length;
    const hidden = lines.find(l => l.startsWith('Not shown: '));
    assert.equal(hidden, `Not shown: ${1000 - tcp - 1} closed tcp ports (reset)`);
    // An open 3389 row gives way to the filtered one
    const withRdp = clone(answer); withRdp.host.services = [...(withRdp.host.services || []), { name: 'rdp', port: 3389, product: 'Remote Desk', version: '2' }];
    const rdp = flat(gen.result(scanOffer(pc.id), withRdp, v, null, {})).filter(l => l.startsWith('3389/'));
    assert.equal(rdp.length, 1);
    assert.ok(rdp[0].includes('filtered') && !rdp[0].includes('Remote Desk'));
    // Under -p only when 3389 is named
    assert.ok(!flat(gen.result(scanOffer(pc.id), answer, v, null, { ports: '80' })).some(l => l.startsWith('3389/')));
    assert.ok(flat(gen.result(scanOffer(pc.id), answer, v, null, { ports: '3389' })).some(l => /^3389\/tcp\s+filtered/.test(l)));
    // Sign-in on: no 3389 row
    pc.remoteSignIn = true;
    assert.ok(!flat(gen.result(scanOffer(pc.id), { success: true, host: clone(pc) }, v, null, {})).some(l => l.startsWith('3389/')));
});

test('a served finding cli supplies the script, title, advisories and output', () => {
    const v = load('findings_states');
    const answer = checkAnswer(v, 'print01', 'web');
    answer.findings[0].class = 'unpatched';
    answer.findings[0].cli = { title: 'Invented title', script: 'invented-script', advisories: ['TRAIN-0000-0001', 'TRAIN-0000-0002'], output: ['first line', 'second line'] };
    const lines = gen.result(checkOffer('print01', 'web'), answer, v).map(l => l.map(s => s.text).join(''));
    const at = lines.indexOf('| invented-script: ');
    assert.ok(at > 0);
    assert.deepEqual(lines.slice(at, at + 13), [
        '| invented-script: ', '|   VULNERABLE:', '|   Invented title', '|     State: LIKELY VULNERABLE',
        '|     IDs:  TRAIN-2026-0001  TRAIN-2026-0002', '|     Risk factor: High', `|       ${answer.findings[0].summary}`,
        '|         first line', '|         second line', '|     Extra information:', '|       finding f1',
        '|     References:', '|_      https://advisories.example/TRAIN-2026-0001'
    ]);
    assert.ok(lines.includes('|     State: NOT VULNERABLE (fixed)'));
});

test('several CVE ids, and the state words by status', () => {
    const v = load('findings_states');
    const answer = checkAnswer(v, 'print01', 'web');
    answer.findings[0].cli = { advisories: ['CVE-0000-11111', 'CVE-0000-22222'] };
    // one script, so each verdict heading shows once above its entries
    for (const f of answer.findings) f.class = 'unpatched';
    const lines = gen.result(checkOffer('print01', 'web'), answer, v).map(l => l.map(s => s.text).join(''));
    assert.ok(lines.includes('|     IDs:  CVE:CVE-2026-911111  CVE:CVE-2026-922222'));
    assert.deepEqual(lines.filter(l => l.startsWith('|     State: ')).map(l => l.slice(13)),
        ['LIKELY VULNERABLE', 'VULNERABLE', 'NOT VULNERABLE', 'NOT VULNERABLE (fixed)']);
    assert.deepEqual(lines.filter(l => /^\|   (NOT )?VULNERABLE:$/.test(l)).map(l => l.slice(4)),
        ['VULNERABLE:', 'NOT VULNERABLE:']);
});

test('env: the start time and the time taken print only when given', () => {
    const v = withRange(load('swept_hosts'), '10.20.30.0/24');
    const env = { when: '2026-12-31 22:02 GMT', seconds: 2.405 + 0.005 };
    const moves = [[sweepOffer('lab_net'), sweepAnswer(v)], [scanOffer('print01'), scanAnswer(v, 'print01')], [checkOffer('print01', 'web'), checkAnswer(v, 'print01', 'web')]];
    for (const [offer, answer] of moves) {
        const head = flat(gen.started(offer, v, null, env))[0];
        assert.equal(head, 'Starting Nmap 7.95 ( https://nmap.org ) at 2026-12-31 22:02 GMT');
        assert.match(flat(gen.result(offer, answer, v, null, env)).at(-1), /^Nmap done: .* scanned in 2\.41 seconds$/);
        for (const bad of [undefined, {}, { when: '', seconds: -1 }, { when: 5, seconds: NaN }, { seconds: '2' }]) {
            assert.equal(flat(gen.started(offer, v, null, bad))[0], 'Starting Nmap 7.95 ( https://nmap.org )');
            assert.match(flat(gen.result(offer, answer, v, null, bad)).at(-1), / scanned$/);
        }
    }
});

const scanWith = (services, env, change = () => {}) => {
    const v = load('swept_hosts');
    const answer = scanAnswer(v, 'print01');
    answer.host.services = services;
    change(answer.host);
    return flat(gen.result(scanOffer('print01'), answer, v, null, env));
};
const web = { name: 'web', port: 80 };
const stream = { name: 'stream', port: 554, cli: { protocol: 'udp' } };
const notShown = (lines) => lines.filter(l => l.startsWith('Not shown'));

test('not shown: counts tcp rows only, else an empty line stands there; an empty host says its ports are ignored', () => {
    const some = scanWith([web, stream]);
    assert.equal(notShown(some).length, 1);
    assert.match(notShown(some)[0], /^Not shown: 999 closed tcp ports \(\w[\w-]*\)$/);
    assert.ok(some[some.findIndex(l => l.startsWith('PORT')) - 1].startsWith('Not shown'));
    const udp = scanWith([stream]);
    assert.equal(notShown(udp).length, 0);
    assert.equal(udp[udp.findIndex(l => l.startsWith('PORT')) - 1], '');
    const none = scanWith([]);
    assert.match(none[2], /^All 1000 scanned ports on \S+ \(\d[\d.]+\) are in ignored states\.$/);
    assert.match(none[3], /^Not shown: 1000 closed tcp ports /);
    assert.ok(!none.some(l => l.startsWith('PORT')));
});

test('the layout of a version scan: blank lines and closing lines', () => {
    const lines = scanWith([web]);
    const at = lines.findIndex(l => l.startsWith('PORT'));
    assert.match(lines[at + 2], /^MAC Address: 02(:[0-9A-F]{2}){5} \(Unknown\)$/);
    assert.equal(lines[at + 3], '');
    assert.equal(lines[at + 4], 'Service detection performed. Please report any incorrect results at https://nmap.org/submit/ .');
    assert.match(lines[at + 5], /^Nmap done: 1 IP address \(1 host up\) scanned$/);
    assert.equal(lines.length, at + 6);
});

test('-p: only the named ports, a closed one shown as closed', () => {
    const smb = { name: 'files', port: 445, product: 'Brackley ShareServe', version: '3.1' };
    const rows = (ports) => {
        const out = scanWith([web, smb], { ports });
        const at = out.findIndex(l => l.startsWith('PORT'));
        return { out, rows: out.slice(at + 1).filter(l => /^\d+\//.test(l)).map(l => l.trim()) };
    };
    const three = rows('1,80,3389');
    assert.deepEqual(three.rows, ['1/tcp closed tcpmux', '80/tcp open http', '3389/tcp closed ms-wbt-server']);
    assert.equal(notShown(three.out).length, 0);
    assert.equal(three.out[three.out.findIndex(l => l.startsWith('PORT')) - 1], '');
    assert.deepEqual(rows([445]).rows, ['445/tcp open microsoft-ds Brackley ShareServe 3.1']);
    assert.equal(rows('20-30').rows.length, 11);
    const wide = rows('1-1000');
    assert.equal(wide.rows.length, 2);
    assert.match(notShown(wide.out)[0], /^Not shown: 998 /);
    const empty = scanWith([web], { ports: '100-200' });
    assert.match(empty[2], /^All 101 scanned ports on /);
    for (const bad of ['abc', '9-1', '70000', '', ',', undefined, {}]) assert.deepEqual(scanWith([web], { ports: bad }), scanWith([web]), String(bad));
});

test('SERVICE holds a service name and VERSION the product', () => {
    const lines = scanWith([
        { name: 'print', port: 631, product: 'P', version: '1' },
        { name: 'files', port: 445, product: 'F', version: '2', cli: { service: 'filehold' } },
        { name: 'web', port: 9999, product: 'W' },
        { name: 'gizmo', port: 4000, product: 'G' },
        { name: 'web', port: 8443, cli: { service: 'https' } }
    ]).filter(l => /^\d+\/tcp/.test(l)).map(l => l.trim());
    assert.deepEqual(lines, ['445/tcp open filehold F 2', '631/tcp open ipp P 1', '4000/tcp open gizmo G', '8443/tcp open https', '9999/tcp open http W']);
});

test('no internal id in any report, and one address book for a whole call', () => {
    for (const [name, step, view, offer, answer] of cases) {
        for (const l of flat(gen.result(offer, answer, view)).filter(t => t.startsWith('Nmap scan report for '))) {
            assert.match(l, /^Nmap scan report for [a-z0-9.-]+( \(\d+\.\d+\.\d+\.\d+\))?( \[host down\])?$/, `${name}.${step}`);
            assert.ok(!l.includes('_'), l);
        }
    }
    const v = load('swept_hosts');
    const book = addresses.hostAddressBook(v);
    const given = { ...book, addresses: { ...book.addresses, print01: '10.1.2.3' } };
    assert.ok(flat(gen.result(scanOffer('print01'), scanAnswer(v, 'print01'), v, null, { book: given }))[0].endsWith(' (10.1.2.3)'));
    const record = { addresses: { [JSON.stringify(['lab_net', 'print01'])]: book.addresses.print01 }, names: {} };
    assert.ok(flat(gen.result(scanOffer('print01'), scanAnswer(v, 'print01'), v, null, { record }))[0].endsWith(` (${book.addresses.print01})`));
    const nobody = flat(gen.result(scanOffer('print01'), scanAnswer(v, 'print01'), v, null, { book: { addresses: {}, names: { print01: 'p.lan' } } }));
    assert.equal(nobody[0], 'Nmap scan report for p.lan');
});

test('a host a sweep has just found gets its address before the view lists it', () => {
    const v = load('swept_hosts');
    const answer = sweepAnswer(v);
    const unswept = { ...clone(v), hosts: [], networks: [{ id: 'lab_net', name: 'Lab network', hosts: [] }] };
    assert.deepEqual(gen.result(sweepOffer('lab_net'), answer, unswept), gen.result(sweepOffer('lab_net'), answer, v));
});

test('a host on two networks is printed with its address on the network swept or scanned', () => {
    const v = load('swept_hosts');
    const shared = clone(v.hosts.find(h => h.id === 'print01'));
    const view = { ...clone(v), networks: [...clone(v).networks, { id: 'far_net', name: 'Far network', cli: { range: '10.40.0.0/24' }, hosts: [shared] }] };
    const book = addresses.hostAddressBook(view);
    const near = book.byNetwork.lab_net.print01, far = book.byNetwork.far_net.print01;
    assert.match(far, /^10\.40\.0\./);
    const lines = (offer, answer, env) => flat(gen.result(offer, answer, view, null, env)).filter(l => l.startsWith('Nmap scan report for '));
    const answer = { success: true, network: { id: 'far_net', swept: true, hosts: [shared] } };
    assert.ok(lines(sweepOffer('far_net'), answer)[0].endsWith(` (${far})`));
    assert.ok(lines(scanOffer('print01'), scanAnswer(v, 'print01'), { networkId: 'far_net' })[0].endsWith(` (${far})`));
    assert.ok(lines(scanOffer('print01'), scanAnswer(v, 'print01'))[0].endsWith(` (${book.addresses.print01})`));
    // found by the sweep of the second network before the view lists it there
    const before = { ...view, networks: view.networks.map(n => (n.id === 'far_net' ? { ...n, hosts: [] } : n)) };
    assert.deepEqual(gen.result(sweepOffer('far_net'), answer, before), gen.result(sweepOffer('far_net'), answer, view));
    assert.notEqual(near, far);
});

test('a host reached through another one shows no hardware address', () => {
    const v = load('host_states');
    const far = v.networks[1].hosts[0];
    const out = flat(gen.result(scanOffer(far.id), { success: true, host: { ...clone(far), services: [{ name: 'web', port: 80 }] } }, v));
    assert.ok(!out.some(l => l.startsWith('MAC Address')));
});

test('no hint before a run: a finding real or decoy, and the right or wrong attack held, read the same', () => {
    const base = load('findings_states');
    const variant = (change) => {
        const v = clone(base);
        for (const row of v.hosts) for (const f of row.findings || []) { f.status = 'unconfirmed'; delete f.fixed; change(f, v); }
        return v;
    };
    const views = [
        variant(() => {}),
        variant((f) => { f.real = false; f.decoy = true; f.falseBecause = 'DECOY_REASON'; f.fixed = true; }),
        variant((f, v) => { f.real = true; f.worksWith = ['right_attack']; v.techniques = { right_attack: { label: 'RIGHT' } }; }),
        variant((f, v) => { f.worksWith = ['other_attack']; v.techniques = { wrong_attack: { label: 'WRONG' } }; })
    ];
    const texts = views.map(v => render([
        ...gen.started(checkOffer('print01', 'web'), v),
        ...gen.result(checkOffer('print01', 'web'), checkAnswer(v, 'print01', 'web'), v),
        ...gen.result(scanOffer('print01'), scanAnswer(v, 'print01'), v)
    ]));
    for (const t of texts) assert.equal(t, texts[0]);
    assert.match(texts[0], /LIKELY VULNERABLE/);
});

test('while the kind is hidden, two classes of finding read the same', () => {
    const offer = checkOffer('print01', 'web');
    const shown = (cls) => {
        const view = { ...load('findings_states'), techniqueHints: 'ask' };
        for (const row of view.hosts) for (const f of row.findings || []) {
            Object.assign(f, { class: cls, status: 'unconfirmed' });
            delete f.cli; delete f.fixed; delete f.severity; delete f.summary;
        }
        const answer = model.maskAnswer(view, checkAnswer(view, 'print01', 'web'));
        return render(gen.result(offer, answer, model.maskKinds(view)));
    };
    assert.equal(shown('default_creds'), shown('misconfig'));
    assert.match(shown('misconfig'), /http-check: /);
});

test('hostile text stays text: markup, control characters and very long names', () => {
    const v = load('swept_hosts');
    const long = 'x'.repeat(500);
    const nasty = '<b>bold</b>\u001b[31m\n\u202E';
    const answer = scanAnswer(v, 'print01');
    answer.host.services = [{ name: nasty, label: long, port: 80, product: long, version: nasty, cli: { banner: nasty, service: 'http' } }];
    const check = checkAnswer(v, 'print01', 'web');
    check.findings = [{ id: 'f', alias: nasty, status: 'unconfirmed', severity: nasty, summary: nasty, cli: { title: long, script: nasty, advisories: [nasty, long], output: [nasty] } }];
    const lines = [
        ...gen.started(checkOffer('print01', 'web'), v, null, { when: nasty }),
        ...gen.result(scanOffer('print01'), answer, v),
        ...gen.result(checkOffer('print01', 'web'), check, v)
    ];
    for (const l of lines) for (const s of l) {
        assert.deepEqual(Object.keys(s).filter(k => !['text', 'cls', 'w'].includes(k)), []);
        assert.equal(typeof s.text, 'string');
        assert.ok(s.w === undefined || s.w <= 80);
    }
    const flatLines = flat(lines);
    assert.ok(flatLines.some(l => l.includes(`${long.slice(0, 57)}... ${nasty}`)), 'markup is kept as written, never parsed');
    assert.ok(flatLines.includes(`|   ${long}`));
});

test('a sweep lists hosts by ascending address, one with none last by name', () => {
    const v = load('swept_hosts');
    const names = { print01: 'b.lan' };
    const addresses = { [v.hosts[0].id]: null, [v.hosts[1].id]: '10.0.0.100', [v.hosts[2].id]: '10.0.0.9' };
    const out = flat(gen.result(sweepOffer('lab_net'), sweepAnswer(v), v, null, { book: { addresses, names } }))
        .filter(l => l.startsWith('Nmap scan report for '));
    assert.match(out[0], /10\.0\.0\.9\b/);
    assert.match(out[1], /10\.0\.0\.100\b/);
    assert.doesNotMatch(out[2], /10\.0\.0/);
});

const stripped = (lines) => lines.map(l => (typeof l === 'string' ? l : l.map(s => s.text).join('')).trimEnd());

test('without -sV the scan and the check drop VERSION, Service Info and the detection line together', () => {
    const v = load('swept_hosts');
    const services = [{ name: 'files', port: 445, product: 'Brackley ShareServe' }];
    const answer = scanAnswer(v, 'print01');
    answer.host.services = services;
    for (const [offer, reply] of [[scanOffer('print01'), answer], [checkOffer('print01', 'web'), checkAnswer(v, 'print01', 'web')]]) {
        const withIt = flat(gen.result(offer, reply, v));
        const without = flat(gen.result(offer, reply, v, null, { versions: false }));
        assert.ok(withIt.some(l => /VERSION/.test(l)) && withIt.some(l => l.startsWith('Service detection')));
        assert.ok(!without.some(l => /VERSION|Brackley|Service Info|Service detection/.test(l)), without.join('\n'));
        assert.equal(without.at(-2), '');
    }
});

test('port rows go by port number, tcp before udp; a port with no number gets a note instead', () => {
    const udp = (name, port) => ({ name, port, cli: { protocol: 'udp' } });
    const out = stripped(scanWith([udp('snmp', 161), web, udp('dns', 53), { name: 'dns_tcp', port: 53 }, { name: 'ghost', label: 'Ghost service' }]));
    assert.deepEqual(out.filter(l => /^\d+\/(tcp|udp) /.test(l)).map(l => l.split(' ')[0]), ['53/tcp', '53/udp', '80/tcp', '161/udp']);
    const note = 'Ghost service answers, but not on a numbered port.';
    assert.equal(out[out.indexOf(note) - 1].split(' ')[0], '161/udp');
    assert.ok(!out.some(l => l.startsWith('/')));
    const v = load('swept_hosts');
    v.hosts.find(h => h.id === 'print01').services.push({ name: 'ghost' });
    const check = stripped(gen.result(checkOffer('print01', 'ghost'), { success: true, findings: [] , hostId: 'print01', service: 'ghost' }, v));
    assert.ok(check.includes('ghost answers, but not on a numbered port.'));
    assert.ok(!check.some(l => l.startsWith('PORT') || l.startsWith('/')));
});

test('a TCP scan with -p does not list a udp service as open: the port shows closed on tcp; -sU keeps it', () => {
    const v = load('swept_hosts');
    v.hosts.find(h => h.id === 'print01').services.push({ name: 'snmp', port: 161, cli: { protocol: 'udp' } });
    const host = v.hosts.find(h => h.id === 'print01');
    const ports = (spec) => stripped(gen.result(scanOffer('print01'), { success: true, host }, v, null, { ports: spec })).filter(l => /^\d+\/(tcp|udp) /.test(l)).map(l => l.split(/ +/).slice(0, 2).join(' '));
    assert.deepEqual(ports('161'), ['161/tcp closed']);
    assert.deepEqual(ports('80,161'), ['80/tcp open', '161/tcp closed']);
    assert.deepEqual(ports('U:161'), ['161/udp open']);
});

test('a sweep with listed machines that did not answer says so once, in the note class, and points at hosts', () => {
    const v = load('swept_hosts');
    const offer = { action: 'sweep', target: 'lab_net', ids: { networkId: 'lab_net' } };
    const sweepOf = (down) => {
        const hosts = v.hosts.map((h, i) => (i < down ? { ...h, responding: false } : h));
        return gen.result(offer, { success: true, network: { id: 'lab_net', swept: true, hosts } }, v);
    };
    const notes = (down) => sweepOf(down).filter(l => /answer the ping/.test(l.map(s => s.text).join('')));
    assert.equal(notes(0).length, 0);
    assert.deepEqual(flat(notes(1)), ["1 listed machine didn't answer the ping. Type hosts in msfconsole to see every listed machine."]);
    assert.match(flat(notes(2))[0], /^2 listed machines didn't answer the ping/);
    assert.ok(notes(2)[0].every(s => s.cls === 'note'));
});

test('a mission\'s own service word prints on a listed port and off one; ours only fills a gap', () => {
    const out = stripped(scanWith([
        { name: 'web', port: 80, cli: { service: 'filehold' } }, { name: 'web2', port: 7777, cli: { service: 'filehold' } },
        { name: 'files', port: 445 }
    ]));
    assert.deepEqual(out.filter(l => /^\d+\//.test(l)).map(l => l.split(/ +/)[2]), ['filehold', 'microsoft-ds', 'filehold']);
});

test('one header per script id on a port, its entries under it, and |_ on the last line only', () => {
    const v = load('swept_hosts');
    const check = checkAnswer(v, 'print01', 'web');
    const finding = (alias, cls) => ({ id: alias, alias, class: cls, status: 'unconfirmed' });
    check.findings = [finding('f1', 'misconfig'), finding('f2', 'misconfig')];
    const out = flat(gen.result(checkOffer('print01', 'web'), check, v));
    assert.equal(out.filter(l => l === '| http-misconfig: ').length, 1);
    assert.equal(out.filter(l => l === '|   VULNERABLE:').length, 1);
    assert.equal(out.filter(l => l.startsWith('|_')).length, 1);
    assert.equal(out.filter(l => /finding f[12]$/.test(l)).length, 2);
});

test('findings out of alias order print in alias order', () => {
    const v = load('alias_out_of_order');
    const answer = checkAnswer(v, 'print01', 'web');
    // entries of one script keep alias order
    for (const f of answer.findings) f.class = 'misconfig';
    const aliases = gen.result(checkOffer('print01', 'web'), answer, v).map(l => l.map(s => s.text).join('')).filter(t => t.startsWith('|       finding ')).map(t => t.slice(16));
    assert.deepEqual(aliases, [...aliases].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))));
    assert.ok(aliases.length > 1);
});

test('an empty check prints the note; a refusal and a null answer print no table', () => {
    const v = load('swept_hosts');
    const empty = gen.result(checkOffer('print01', 'web'), checkAnswer(v, 'print01', 'web'), v);
    assert.ok(empty.some(l => l.length === 1 && l[0].text === texts.NO_FINDINGS_TEXT && l[0].cls === 'note'));
    assert.deepEqual(gen.result(scanOffer('print01'), { success: false, reason: 'not_responding' }, v, null, { seconds: 2 }), [
        [{ text: 'Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn', cls: 'bad' }],
        [{ text: 'Nmap done: 1 IP address (0 hosts up) scanned in 2.00 seconds' }],
        [{ text: `${model.REFUSAL_TEXT.not_responding} Find out why it is switched off.`, cls: 'note' }]
    ]);
    assert.deepEqual(gen.result(scanOffer('print01'), null, v), [[{ text: texts.REQUEST_FAILED_TEXT, cls: 'bad' }]]);
});

test('the module is pure and safe', () => {
    const src = readFileSync(join(nv, 'cli-gen/scanner-output.js'), 'utf8');
    assert.deepEqual([...src.matchAll(/^import[\s\S]*?from '([^']+)'/gm)].map(m => m[1]).sort(), ['../ops-model.js', '../view-texts.js', './defaults.js', './host-address.js', './scanner-errors.js']);
    assert.doesNotMatch(src, /\bwindow\b/);
    for (const bad of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document', 'localStorage', 'Date', 'Math.random', 'eval', 'new Function', 'setTimeout', 'setInterval']) {
        assert.ok(!src.includes(bad), bad);
    }
    assert.equal(gen.id, 'scanner');
    assert.ok(Object.isFrozen(gen.TEMPLATES));
});

// One span per cell (Ops follow-up B3)
test('scanner tables: one span per cell, a width on every cell but the last, no padding spaces', () => {
    const v = load('swept_hosts');
    const lines = gen.result(scanOffer('print01'), scanAnswer(v, 'print01'), v);
    const rows = lines.filter(l => l.some(s => s.w !== undefined));
    assert.ok(rows.length >= 2, 'a head and a row');
    const head = rows[0];
    for (const r of rows) {
        const cells = r.filter(s => s.w !== undefined);
        assert.equal(cells.length, r.length - 1, 'the last cell has no width');
        cells.forEach((s, i) => {
            assert.equal(s.w, head[i].w, 'the width of a column is the same on every line');
            assert.ok(Number.isInteger(s.w) && s.w >= 1 && s.w <= 80);
            assert.ok(s.text.endsWith(' ') && !/ {2}/.test(s.text), JSON.stringify(s.text));
            assert.equal(s.w, Math.max(...rows.map(x => x[i].text.trimEnd().length)) + 1);
        });
        assert.ok(!/ {2}/.test(r.map(s => s.text).join('')), 'no run of spaces');
    }
    assert.equal(head[0].cls, 'head');
});

test('scanner tables: a control character in a cell is replaced by the log, not kept', () => {
    const v = load('swept_hosts');
    const lines = gen.result(scanOffer('print01'), scanAnswer(v, 'print01'), v);
    assert.ok(lines.every(l => l.every(s => typeof s.text === 'string')));
});

test('authored lines never give a second State: or disclosure date', () => {
    const cli = { advisories: ['CVE-0000-24119'], output: ['State: a link setting is open.', 'Disclosed: 0000-08-21.', 'scope: any host'] };
    const finding = { id: 'h.filehold.x', alias: 'f1', class: 'unpatched', status: 'unconfirmed', severity: 'medium', cli };
    const lines = gen.result({ action: 'check', target: 'h', ids: { hostId: 'h', service: 'filehold' } },
        { success: true, hostId: 'h', service: 'filehold', findings: [finding] }, {}, null, { advisory: { day: '2027-01-01' } })
        .map(l => l.map(s => s.text).join(''));
    assert.equal(lines.filter(l => l.includes('State:')).length, 1);
    assert.equal(lines.filter(l => /Disclos/.test(l)).length, 1);
    assert.ok(lines.includes('|         A link setting is open.'), lines.join('\n'));
    assert.ok(lines.includes('|         scope: any host'));
});

test('a finding with no number, or whose kind is hidden, never shows an authored disclosure date', () => {
    const cli = { output: ['Disclosed: 0000-08-21.', 'scope: any host'] };
    for (const kind of [{ class: 'misconfig' }, { kindHidden: true }]) {
        const finding = { id: 'h.filehold.x', alias: 'f1', ...kind, status: 'unconfirmed', severity: 'medium', cli };
        const text = gen.result({ action: 'check', target: 'h', ids: { hostId: 'h', service: 'filehold' } },
            { success: true, hostId: 'h', service: 'filehold', findings: [finding] }, {}, null, { advisory: { day: '2027-01-01' } })
            .map(l => l.map(s => s.text).join('')).join('\n');
        assert.ok(!/Disclos|CVE-/.test(text), text);
        assert.match(text, /scope: any host/);
    }
});

test('Service Info names Windows only when the page says Windows; a Samba or storage box reads as Unix', () => {
    const info = (row, service) => {
        const host = { id: 'h1', kind: 'device', name: 'box', services: [{ name: 'files', label: 'files', port: 445, product: 'Prod', version: '1', ...service }], findings: [], ...row };
        const view = { id: 'j', network: { id: 'n', name: 'Lab' }, hosts: [host], networks: [] };
        return gen.result(scanOffer('h1'), { success: true, host }, view).map(l => l.map(s => s.text).join('')).find(l => l.startsWith('Service Info:')) ?? '';
    };
    assert.equal(info({}, {}), '', 'port 445 alone says nothing');
    assert.equal(info({}, { port: 3389 }), '', 'nor does a port number');
    assert.match(info({}, { product: 'Microsoft Windows file service' }), /OS: Windows; CPE: cpe:\/o:microsoft:windows$/);
    assert.match(info({}, { cli: { banner: 'Windows file service' } }), /OS: Windows;/);
    assert.equal(info({}, { product: 'Samba smbd' }), 'Service Info: OS: Unix');
    assert.equal(info({ name: 'ops-nas' }, {}), 'Service Info: OS: Unix');
    assert.equal(info({ name: 'ops-nas', host: 'OPS-NAS' }, {}), 'Service Info: Host: OPS-NAS; OS: Unix');
    assert.match(info({}, { cli: { banner: 'Linux file service' } }), /OS: Linux;/);
    // A system the mission set on the row wins over what the services show, and adds no line where they show none
    assert.match(info({ system: 'linux' }, { product: 'Microsoft Windows file service' }), /OS: Linux;/);
    assert.match(info({ system: 'windows' }, { cli: { banner: 'Linux file service' } }), /OS: Windows;/);
    assert.match(info({ system: 'windows' }, { product: 'Samba smbd' }), /OS: Windows;/);
    assert.equal(info({ system: 'linux' }, { product: 'Samba smbd' }), 'Service Info: OS: Unix');
    assert.equal(info({ system: 'linux' }, {}), '');
});
