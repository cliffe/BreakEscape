// What is on the machine a session lands on (hack1 stage 1, S1A): the kind, the file tree and the facts the
// shell's tools read. Scenery only: no secret, no other person, no odd hour, nothing the map still hides.
// Run with: node test/js/session-machine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const FS = await import(pathToFileURL(join(NV, 'cli-gen/session-fs.js')));
const SM = await import(pathToFileURL(join(NV, 'cli-gen/session-machine.js')));
const ROOT = join(here, '../..');

const ENV = { env: { when: '2026-12-31 22:02 GMT' } };

// Row ids unlike anything printed: an id must never appear
const PRODUCTS = ['Harrow Webserve', 'Tallis Helpdesk', 'Brackley PrintPanel', 'Quell Records', 'Marsh Share', 'Oriel Vista Cam',
    'Fenwick Gate', 'Lumen Tally', 'Pellam Portal', 'Cask Files'];
const KIND_NAMES = [['Intranet web server', 'device', [{ name: 'http', port: 80 }]], ['Reception desk PC', 'pc', [{ name: 'smb', port: 445 }]],
    ['Second floor printer', 'printer', [{ name: 'ipp', port: 631 }]], ['Records database', 'device', [{ name: 'sql', port: 5432 }]],
    ['Office file share', 'device', [{ name: 'smb', port: 445 }]], ['Car park camera', 'device', [{ name: 'rtsp', port: 554 }]],
    ['Office router', 'device', [{ name: 'http', port: 8080 }]], ['Spare box', 'device', [{ name: 'misc', port: 7000 }]]];
const ACCOUNTS = [['sam', 'Sam Okafor'], ['raffle', 'Raffle'], ['svc_print', 'Print Service'], ['ada', 'Ada Brook'], ['jo', 'Jo Vale']];

function makeRow(i, over = {}) {
    const [name, kind, services] = KIND_NAMES[i % KIND_NAMES.length];
    const [username, displayName] = ACCOUNTS[i % ACCOUNTS.length];
    const product = PRODUCTS[i % PRODUCTS.length];
    const linux = i % 3 !== 1;
    return {
        id: `zqid_${i}_row`, host: `HOST-${String(i).padStart(2, '0')}`, kind, name, address: `10.20.${i % 5}.${10 + i}`, scanned: true,
        services: [...(linux ? [{ name: 'ssh', port: 22 }] : [{ name: 'msrpc', port: 135 }]),
            ...services.map(s => ({ ...s, product, version: `${1 + (i % 4)}.${i % 7}` }))],
        session: { username, displayName, ...(i % 4 === 0 ? { access: 'admin' } : {}) },
        ...over
    };
}
const ROWS = Array.from({ length: 30 }, (_, i) => makeRow(i));
// What a Windows install listens on whatever the row says
const WIN_BASE = [135, 139, 49664, 49665, 49666, 49667, 49668, 49669];

const files = (node, path = [], out = []) => {
    if (node.dir) for (const c of node.children) files(c, [...path, c.name], out);
    else out.push({ path, node });
    return out;
};
const nodes = (node, path = [], out = []) => {
    out.push({ path, node });
    if (node.dir) for (const c of node.children) nodes(c, [...path, c.name], out);
    return out;
};
const dump = (fs) => JSON.stringify({ root: fs.root, facts: fs.facts });
const allText = (fs) => [...nodes(fs.root).map(n => n.node.name), ...files(fs.root).flatMap(f => f.node.lines), JSON.stringify(fs.facts)];
const machine = (row, opts = ENV) => {
    const fs = FS.fsFor(row, null, opts);
    return SM.machineFor(row, { ...fs, displayName: row.session?.displayName || '', from: '' }, opts,
        { os: FS.OS_NAME, version: FS.OS_VERSION, kernel: FS.KERNEL });
};

// ---------------------------------------------------------------------------------------------

test('the same row gives the same tree and facts; every part is frozen', () => {
    for (const row of ROWS.slice(0, 8)) {
        const a = FS.fsFor(row, null, ENV);
        assert.equal(dump(a), dump(FS.fsFor(row, null, ENV)));
        assert.ok(Object.isFrozen(a.facts) && Object.isFrozen(a.facts.processes) && Object.isFrozen(a.facts.processes[0]));
        for (const { node } of nodes(a.root)) assert.ok(Object.isFrozen(node));
    }
});

test('30 rows give 30 different trees; two machines of one kind differ in files, sizes, times and lines', () => {
    const seen = new Set(ROWS.map(r => JSON.stringify(FS.fsFor(r, null, ENV).root)));
    assert.equal(seen.size, 30);
    const a = FS.fsFor(makeRow(0), null, ENV);
    const b = FS.fsFor(makeRow(8), null, ENV);
    assert.equal(a.kind, b.kind);
    const syslog = (fs) => FS.nodeAt(fs, ['var', 'log', 'syslog']).lines;
    assert.notDeepEqual(syslog(a), syslog(b));
    assert.notDeepEqual(FS.nodeAt(a, ['proc', 'meminfo']).lines, FS.nodeAt(b, ['proc', 'meminfo']).lines);
    assert.notEqual(a.facts.uptimeSeconds, b.facts.uptimeSeconds);
});

test('the kind comes from the row: words first, then ports, then pc rows; the table is open for more kinds', () => {
    const kinds = KIND_NAMES.map((_, i) => FS.fsFor(makeRow(i)).kind);
    assert.deepEqual(kinds, ['web_server', 'office_pc', 'printer', 'database', 'file_server', 'camera', 'router', 'unknown']);
    assert.equal(SM.kindFor({ kind: 'device', scanned: true, services: [{ name: 'x', port: 3306 }] }), 'database');
    assert.equal(SM.kindFor({ kind: 'pc', name: 'Box' }), 'office_pc');
    assert.equal(SM.kindFor({ kind: 'device', name: 'Box', session: { displayName: 'Printer Pat' } }), 'unknown', 'never the person');
    assert.ok(Object.isFrozen(SM.KINDS) && SM.KINDS.every(k => typeof k.id === 'string'));
});

test('no row id, and no name but the session account, anywhere', () => {
    for (const row of ROWS) {
        const fs = FS.fsFor(row, null, ENV);
        for (const t of allText(fs)) assert.ok(!t.includes('zqid'), `${row.id}: ${t.slice(0, 80)}`);
        const other = ACCOUNTS.filter(([u]) => u !== fs.account);
        for (const t of allText(fs)) for (const [u, d] of other) {
            const first = d.split(' ')[0];
            const person = first !== 'Print' && first.length > 2;
            assert.ok(!new RegExp(`\\b${u}\\b`).test(t) && !(person && new RegExp(`\\b${first}\\b`).test(t)), `${row.id}: ${u} in ${t.slice(0, 80)}`);
        }
        if (fs.system === 'linux') {
            const people = FS.nodeAt(fs, ['etc', 'passwd']).lines.filter(l => l.endsWith('/bin/bash')).map(l => l.split(':')[0]);
            assert.deepEqual(people.filter(p => p !== 'root'), fs.account === 'root' ? [] : [fs.account]);
            assert.deepEqual(FS.nodeAt(fs, ['home']).children.map(c => c.name), [fs.account]);
            for (const l of FS.nodeAt(fs, ['etc', 'passwd']).lines) {
                if (!l.startsWith(`${fs.account}:`)) assert.ok(!l.includes(row.session.displayName.split(' ')[0]), l);
            }
        } else {
            assert.deepEqual(FS.nodeAt(fs, ['Users']).children.map(c => c.name).sort(), ['Public', fs.account].sort());
        }
        for (const l of fs.facts.logins) assert.equal(l.user, fs.user);
        // A reverse shell is no login; a sign-in is one
        assert.equal(fs.facts.logins.length, 0);
        assert.equal(FS.fsFor(row, null, { ...ENV, session: { opened: 'signin' } }).facts.logins.length, 1);
    }
});

test('session model: a reverse shell calls out to the player, a sign-in comes in on 22; no from, no connection', () => {
    const row = makeRow(0);
    const from = '10.20.9.9';
    const attack = FS.fsFor(row, null, { ...ENV, from });
    const est = attack.facts.sockets.filter(s => s.state === 'ESTABLISHED');
    assert.equal(est.length, 1);
    assert.equal(est[0].peer.address, from);
    assert.equal(est[0].peer.port, 4444);
    assert.ok(est[0].port >= 40000, 'own end is an ephemeral port');
    assert.equal(est[0].program, 'bash');
    assert.equal(FS.fsFor(row, null, { ...ENV, from, session: { lport: 9001 } }).facts.sockets.find(s => s.peer).peer.port, 9001);
    assert.ok(!attack.facts.processes.some(p => /^sshd: /.test(p.command)), 'no sshd session processes');
    assert.equal(attack.facts.session.tty, '?');
    const signin = FS.fsFor(row, null, { ...ENV, from, session: { opened: 'signin' } });
    const s2 = signin.facts.sockets.find(s => s.state === 'ESTABLISHED');
    assert.equal(s2.port, 22);
    assert.equal(s2.program, 'sshd');
    assert.equal(s2.peer.address, from);
    assert.ok(s2.peer.port >= 40000);
    assert.equal(signin.facts.logins[0].minutes, null, 'still logged in');
    assert.equal(signin.facts.session.tty, 'pts/0');
    const shell = signin.facts.processes.find(p => p.command === '-bash');
    assert.equal(shell.time, '0:00');
    assert.ok(shell.rss >= 3200 && shell.rss <= 5600);
    assert.deepEqual(FS.fsFor(row, null, ENV).facts.sockets.filter(s => s.state === 'ESTABLISHED'), []);
});

// Words and shapes that would read as a clue, a secret or something that happened
const FORBIDDEN = [/password/i, /passphrase/i, /secret/i, /token/i, /api.?key/i, /private key/i, /BEGIN /, /ssh-(rsa|ed25519)/, /\$[0-9ay]\$/,
    /NOPASSWD/, /delet/i, /remov/i, /transfer/i, /upload/i, /exfil/i, /suspicious/i, /unauthori/i, /attack/i, /malware/i, /backdoor/i,
    /fail/i, /invalid user/i, /flag\{/i, /credential/i, /\bkey\b/i, /breach/i, /warning/i, /\berrors?\b(?!=)/i, /denied/i,
    /\b[0-9a-f]{16,}\b/i, /[A-Za-z0-9+/]{32,}={0,2}/, /\bsudo\b.*\b(ALL|NOPASSWD)\b.*/];

test('no secret, hash-like text, odd event or sudo rule for the account: a word list over every file and fact', () => {
    for (const row of ROWS) {
        const fs = FS.fsFor(row, null, ENV);
        for (const { path, node } of files(fs.root)) {
            assert.ok(node.lines.length <= 60, `${path.join('/')}: ${node.lines.length} lines`);
            for (const l of node.lines) for (const re of FORBIDDEN) {
                if (path.join('/') === 'etc/sudoers' && /^(root|Defaults)\s/.test(l)) continue;
                assert.doesNotMatch(l, re, `${row.id} ${path.join('/')}: ${l}`);
            }
        }
        const facts = JSON.stringify(fs.facts);
        for (const re of FORBIDDEN.slice(0, 30)) assert.doesNotMatch(facts, re);
        if (fs.user !== 'root') assert.equal(fs.facts.sudo, null);
        assert.deepEqual(fs.facts.cron, []);
        const sudoers = FS.nodeAt(fs, ['etc', 'sudoers']);
        if (sudoers) assert.ok(!sudoers.lines.some(l => l.includes(fs.account) && fs.account !== 'root'));
    }
});

test('every dated log line is in working hours, except the player\'s own session', () => {
    const stamp = /^(?:[A-Z][a-z]{2} [ \d]\d |\d{4}-\d\d-\d\d )(\d\d):\d\d:\d\d/;
    for (const row of ROWS) {
        const fs = FS.fsFor(row, null, ENV);
        for (const { path, node } of files(fs.root)) for (const l of node.lines) {
            const m = stamp.exec(l);
            if (!m || l.includes(`user ${fs.user}`)) continue;
            assert.ok(+m[1] >= 8 && +m[1] <= 17, `${path.join('/')}: ${l}`);
        }
    }
});

test('no env.when: no dates in logs or process start times', () => {
    const fs = FS.fsFor(ROWS[0], null, {});
    for (const { node } of files(fs.root)) for (const l of node.lines) assert.doesNotMatch(l, /^(?:[A-Z][a-z]{2} [ \d]\d \d\d:|\d{4}-\d\d-\d\d \d\d:)/, l);
    assert.ok(fs.facts.processes.every(p => p.start === ''));
    assert.ok(fs.facts.uptimeSeconds > 0);
});

test('facts and files agree: each service has a process, a config naming its port and a log', () => {
    for (const row of ROWS) {
        const fs = FS.fsFor(row, null, ENV);
        const m = machine(row);
        const pids = new Set(fs.facts.processes.map(p => p.pid));
        assert.equal(m.services.flatMap(s => s.ports).length, row.services.length);
        for (const s of m.services) {
            if (s.config === null) continue; // a Windows built-in service: no file of its own
            assert.ok(pids.has(s.pid), `${row.id}: pid ${s.pid}`);
            const conf = FS.nodeAt(fs, s.config);
            assert.ok(conf && !conf.dir, `${row.id}: config ${s.config.join('/')}`);
            for (const port of s.ports) assert.ok(conf.lines.some(l => new RegExp(`\\b${port}\\b`).test(l)), `${s.config.join('/')} names ${port}`);
            assert.ok(FS.nodeAt(fs, s.log) && !FS.nodeAt(fs, s.log).dir, `${row.id}: log ${s.log.join('/')}`);
        }
        for (const s of fs.facts.sockets) assert.ok(pids.has(s.pid), `${row.id}: socket pid ${s.pid}`);
        const listening = fs.facts.sockets.filter(s => s.state !== 'ESTABLISHED').map(s => s.port).sort();
        const rowPorts = row.services.map(s => s.port);
        // A scanned row listens on its scanned ports only: Windows' own RPC and NetBIOS listeners would contradict the scan
        assert.deepEqual(listening, [...rowPorts].sort());
        // explorer.exe's parent (userinit) has exited, as on a real machine
        for (const p of fs.facts.processes) assert.ok(p.ppid === 0 || pids.has(p.ppid) || p.command === 'explorer.exe', `${row.id}: ppid ${p.ppid}`);
        if (fs.system === 'linux') {
            const users = FS.nodeAt(fs, ['etc', 'passwd']).lines.map(l => l.split(':')[0]);
            for (const p of fs.facts.processes) assert.ok(users.includes(p.user), `${row.id}: ${p.user}`);
            const groupFile = FS.nodeAt(fs, ['etc', 'group']).lines;
            for (const g of fs.facts.groups) assert.ok(groupFile.some(l => l.startsWith(`${g}:`)), g);
            const procMounts = FS.nodeAt(fs, ['proc', 'mounts']).lines;
            assert.deepEqual(procMounts.map(l => l.split(' ')[1]), fs.facts.mounts.map(x => x.target));
            assert.equal(Math.floor(Number(FS.nodeAt(fs, ['proc', 'uptime']).lines[0].split(' ')[0])), fs.facts.uptimeSeconds);
            const home = fs.facts.env.find(([k]) => k === 'HOME')[1];
            assert.ok(FS.nodeAt(fs, home.split('/').filter(Boolean))?.dir, home);
            assert.ok(FS.nodeAt(fs, ['proc', 'loadavg']).lines[0].includes(`/${fs.facts.processes.length} `));
        } else {
            const temp = fs.facts.env.find(([k]) => k === 'TEMP')[1];
            assert.ok(FS.resolvePath(fs, [], temp).node?.dir, temp);
            assert.equal(fs.facts.mounts[0].target, 'C:\\');
        }
        for (const x of fs.facts.mounts) assert.ok(x.used + x.avail <= x.size && x.percent >= 0 && x.percent <= 100);
    }
});

test('an unscanned row shows no services: only the player\'s own connection', () => {
    for (const i of [0, 1, 2, 3]) {
        const scanned = makeRow(i);
        const row = { ...scanned, scanned: false };
        const fs = FS.fsFor(row, null, { ...ENV, from: '10.20.9.9' });
        assert.deepEqual(fs.facts.sockets.filter(x => !(fs.system === 'windows' && WIN_BASE.includes(x.port))).map(x => x.state), ['ESTABLISHED']);
        const text = allText(fs).join('\n');
        assert.ok(!text.includes(PRODUCTS[i % PRODUCTS.length].split(' ')[0]), 'no product');
        assert.ok(!/\b(5432|631|8080)\b/.test(fs.facts.sockets.map(s => s.port).join(' ')));
        assert.equal(machine(row).services.length, 0);
    }
    const none = FS.fsFor({ id: 'zqid_x', kind: 'device', session: { username: 'sam' } }, null, ENV);
    assert.deepEqual(none.facts.sockets, [], 'no address: not even a connection line');
});

test('hostile row text stays plain: safe names, no control characters, no path escape', () => {
    const evil = '<b>x</b>\n../../etc/evil\u202e\u0007 __proto__';
    const rows = [
        makeRow(0, { name: evil, host: evil, services: [{ name: evil, port: 80, product: evil, version: evil }, { name: 'ssh', port: 22 }] }),
        makeRow(1, { name: evil, services: [{ name: 'http', port: 8080, product: '../..', version: '\u2028' }, { name: 'x', port: 135 }] }),
        makeRow(2, { services: [{ name: '__proto__', port: 9100, product: 'constructor' }, { name: 'ssh', port: 22 }] })
    ];
    const control = /[\u0000-\u0008\u000A-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/;
    for (const row of rows) {
        const fs = FS.fsFor(row, null, ENV);
        for (const { path, node } of nodes(fs.root)) {
            if (!path.length) continue;
            assert.ok(!/[\\/:]/.test(node.name) && !/^\.+$/.test(node.name) && !control.test(node.name), JSON.stringify(node.name));
        }
        for (const t of allText(fs)) assert.doesNotMatch(t, control);
        assert.equal(FS.nodeAt(fs, ['etc', 'evil']), null);
    }
});

test('an admin session reads what an ordinary one cannot; the files are the same', () => {
    const plain = FS.fsFor(makeRow(2), null, ENV);
    const admin = FS.fsFor(makeRow(2, { session: { username: 'svc_print', displayName: 'Print Service', access: 'admin' } }), null, ENV);
    const denied = files(plain.root).filter(f => f.node.deny === 'admin');
    assert.ok(denied.length >= 3);
    for (const f of denied) assert.ok(f.node.lines.length > 0 || f.node.name === 'sudoers', f.path.join('/'));
    assert.equal(admin.user, 'root');
    assert.deepEqual(admin.facts.sudo, ['(ALL : ALL) ALL']);
    assert.deepEqual(plain.facts.groups[0], plain.account);
    assert.deepEqual(FS.nodeAt(FS.fsFor(makeRow(4)), ['Users']) ? 'windows' : 'linux', 'windows');
});

test('small enough to walk: 15 to 80 files, none over 60 lines, quick to build', () => {
    const t0 = process.hrtime.bigint();
    for (const row of ROWS) {
        const fs = FS.fsFor(row, null, ENV);
        // program files and devices are stubs, not reading matter
        const n = files(fs.root).filter(f => !f.node.binary && f.path[0] !== 'dev').length;
        assert.ok(n >= (fs.system === 'windows' ? 15 : 30) && n <= 80, `${row.id}: ${n} files`);
    }
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    assert.ok(ms < 1500, `${ms} ms for 30 machines`);
});

test('every file line is a template from TEMPLATES, filled (or a computed hosts or version line)', () => {
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const usable = SM.TEMPLATES.filter(t => !/<msg>$/.test(t) && (/^[#;] <\w+>$/.test(t) || t.replace(/<\w+>/g, '').replace(/\s/g, '').length >= 2));
    const res = usable.map(t => new RegExp(`^${esc(t).replace(/<\w+>/g, '.*')}$`, 's'));
    const prefixes = [/^(?:[A-Z][a-z]{2} [ \d]\d \d\d:\d\d:\d\d )?\S+ (?:kernel: \[[ \d.]+\] |[\w-]+\[\d+\]: )/,
        /^(?:\d{4}-\d\d-\d\d \d\d:\d\d:\d\d ?)?(?:\[info\] |INFO  |, Info +(?:(?:CBS|DISM) +)?)/, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d /];
    const computed = ['fstab', 'hostname', 'hosts', 'VERSION', 'uptime', 'loadavg', 'services', 'networks'];
    for (const row of ROWS) {
        const fs = FS.fsFor(row, null, ENV);
        for (const { path, node } of files(fs.root)) {
            if (computed.includes(node.name)) continue;
            for (const l of node.lines) {
                if (/^#?$/.test(l)) continue;
                if (node.name === 'README.txt' && l === node.lines[0] && path[0] === 'Program Files') continue; // product and version, as VERSION
                if (/^\s*(fi|esac|done|else|then)$/.test(l) && node.name.startsWith('.')) continue; // a shell keyword alone, in a dotfile
                const bare = prefixes.reduce((s, p) => s.replace(p, ''), l);
                assert.ok(SM.TEMPLATES.includes(l) || res.some(re => re.test(l) || re.test(bare)), `${path.join('/')}: ${l}`);
            }
        }
    }
    assert.ok(Object.isFrozen(SM.TEMPLATES));
});

test('pure: no clock, random source, storage or DOM in the code', () => {
    const src = readFileSync(join(NV, 'cli-gen/session-machine.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
        .replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
    for (const re of [/\bDate\b/, /Math\.random/, /performance\.now/, /\bcrypto\b/, /localStorage/, /\bdocument\b/, /\bwindow\b/, /fetch\(/, /\bimport\s*\(/]) {
        assert.doesNotMatch(src, re, re.source);
    }
});

// ---------------------------------------------------------------------------------------------
// Stable scenery (S1D item 5): more scanning, time passing or a different kind changes nothing already shown
// ---------------------------------------------------------------------------------------------

test('a scanned row listens on what its scan showed open, no more and no less, and a sign-in keeps its connection', () => {
    const from = '10.20.9.9';
    const listening = (fs) => fs.facts.sockets.filter(s => s.state !== 'ESTABLISHED').map(s => `${s.proto}/${s.port}`).sort();
    // Every port closed: a Windows sign-in lists no listener, and its RDP connection is still there
    const closedWin = { id: 'zqid_closed_row', host: 'BACKUP-77', address: '10.20.3.77', kind: 'pc', scanned: true, services: [], session: { username: 'sam' } };
    for (const opened of ['signin', 'attack']) {
        const fs = FS.fsFor(closedWin, null, { ...ENV, from, session: { opened } });
        assert.equal(fs.system, 'windows');
        assert.deepEqual(listening(fs), [], `windows ${opened}: nothing listens`);
        const est = fs.facts.sockets.filter(s => s.state === 'ESTABLISHED');
        assert.equal(est.length, 1);
        if (opened === 'signin') assert.equal(est[0].port, 3389, 'the remote desktop connection stays');
    }
    // Remote sign-in off: the scan shows 3389 filtered, so a listener behind the firewall may stay
    const off = FS.fsFor({ ...closedWin, remoteSignIn: false }, null, { ...ENV, from, session: { opened: 'signin' } });
    assert.deepEqual(listening(off), ['tcp/3389']);
    // Linux, ssh not scanned: a sign-in's connection on 22 with no listener the scan would have found
    const web = { ...closedWin, kind: 'device', services: [{ name: 'http', port: 8081, product: 'Harrow Webserve', version: '2.4' }] };
    const lin = FS.fsFor(web, null, { ...ENV, from, session: { opened: 'signin' } });
    assert.equal(lin.system, 'linux');
    assert.deepEqual(listening(lin), ['tcp/8081']);
    assert.equal(lin.facts.sockets.find(s => s.state === 'ESTABLISHED').port, 22);
    // The other way: every open service the scan shows is listening, on Linux and Windows, however many there are
    const many = Array.from({ length: 20 }, (_, i) => ({ name: 'http', port: 8000 + i, product: `Harrow Webserve ${i}`, version: '2.4' }));
    for (const [system, first] of [['linux', { name: 'ssh', port: 22 }], ['windows', { name: 'msrpc', port: 135 }]]) {
        const row = { ...closedWin, kind: 'device', services: [first, ...many, { name: 'snmp', port: 161, cli: { protocol: 'udp' } }] };
        const fs = FS.fsFor(row, null, { ...ENV, from, session: { opened: 'signin' } });
        assert.equal(fs.system, system);
        const want = row.services.map(s => `${s.cli?.protocol === 'udp' ? 'udp' : 'tcp'}/${s.port}`).sort();
        assert.deepEqual(listening(fs), want, `${system}: listeners match the scan`);
    }
});

const STABLE_BASE = { id: 'zqid_stable_row', host: 'HOST-77', address: '10.20.3.77', scanned: true, session: { username: 'sam', displayName: 'Sam Okafor' } };
const stableRow = (system, extra = [], over = {}) => ({
    ...STABLE_BASE, kind: 'device', name: 'Spare box',
    services: [...(system === 'linux' ? [{ name: 'ssh', port: 22 }] : [{ name: 'msrpc', port: 135 }]),
        { name: 'http', port: 8081, product: 'Harrow Webserve', version: '2.4' }, ...extra],
    ...over
});
const at = (when) => ({ env: { when } });
const node = (fs, p) => FS.nodeAt(fs, p);
const lines = (fs, p) => node(fs, p)?.lines || null;
const procBy = (fs, re) => fs.facts.processes.find(p => re.test(p.command));
const p2t = (n) => String(n).padStart(2, '0');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// The day (since 1970) a log line is dated, or null; syslog stamps have no year: December is 2026, the rest 2027
function dayOfLine(l) {
    let m = /^(\d{4})-(\d{2})-(\d{2}) /.exec(l);
    if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000;
    m = /^(\w{3}) ([ \d]\d) \d\d:/.exec(l);
    if (m && MON.includes(m[1])) return Date.UTC(m[1] === 'Dec' ? 2026 : 2027, MON.indexOf(m[1]), +m[2]) / 86400000;
    return null;
}

function sameScenery(a, b, system, label) {
    assert.equal(a.facts.uptimeSeconds, b.facts.uptimeSeconds, `${label}: uptime`);
    assert.deepEqual(a.facts.mounts.filter(m => ['/', '/run', 'C:\\'].includes(m.target)), b.facts.mounts.filter(m => ['/', '/run', 'C:\\'].includes(m.target)), `${label}: disks`);
    const own = (fs) => fs.facts.sockets.filter(s => s.state === 'ESTABLISHED');
    assert.deepEqual(own(a), own(b), `${label}: own connection`);
    assert.deepEqual(a.facts.logins, b.facts.logins, `${label}: login`);
    const web = (fs) => fs.facts.sockets.find(s => s.port === 8081);
    assert.equal(web(a).pid, web(b).pid, `${label}: the first program's pid`);
    const facts = (fs, pid) => fs.facts.processes.find(p => p.pid === pid);
    assert.deepEqual(facts(a, web(a).pid), facts(b, web(b).pid), `${label}: the first program's ps line`);
    if (system === 'linux') {
        for (const p of [['proc', 'meminfo'], ['proc', 'cpuinfo'], ['etc', 'harrow-webserve', 'harrow-webserve.conf'], ['var', 'log', 'harrow-webserve', 'harrow-webserve.log'], ['var', 'log', 'apt', 'history.log'], ['var', 'log', 'kern.log'], ['var', 'log', 'auth.log']]) {
            assert.deepEqual(lines(a, p), lines(b, p), `${label}: ${p.join('/')}`);
        }
        assert.deepEqual(lines(a, ['var', 'log', 'dpkg.log']).slice(0, 9), lines(b, ['var', 'log', 'dpkg.log']).slice(0, 9), `${label}: base packages`);
        for (const re of [/^\/sbin\/init$/, /systemd-journald/, /^-bash$/]) assert.deepEqual(procBy(a, re), procBy(b, re), `${label}: ${re}`);
    } else {
        for (const p of [['Program Files', 'Harrow Webserve', 'HarrowWebserve.ini'], ['Program Files', 'Harrow Webserve', 'logs', 'service.log'], ['Windows', 'Logs', 'CBS', 'CBS.log'], ['Windows', 'Logs', 'DISM', 'dism.log']]) {
            assert.deepEqual(lines(a, p), lines(b, p), `${label}: ${p.join('\\')}`);
        }
        assert.deepEqual(a.facts.env, b.facts.env, `${label}: environment`);
        for (const re of [/^System$/, /^lsass\.exe$/, /^cmd\.exe$/]) assert.deepEqual(procBy(a, re), procBy(b, re), `${label}: ${re}`);
    }
}

test('scanning more, or a different kind, changes nothing already shown (Linux and Windows)', () => {
    for (const system of ['linux', 'windows']) {
        const over = system === 'windows' ? { kind: 'pc' } : {};
        const one = FS.fsFor(stableRow(system, [], over), null, ENV);
        assert.equal(one.system, system);
        const more = FS.fsFor(stableRow(system, [{ name: 'sql', port: 5432, product: 'Quell Records', version: '3.1' }, { name: 'ipp', port: 631, product: 'Brackley PrintPanel', version: '1.0' }], over), null, ENV);
        assert.notEqual(one.kind, undefined);
        sameScenery(one, more, system, `${system} scan more`);
        const named = FS.fsFor(stableRow(system, [], { ...over, name: 'Records database' }), null, ENV);
        assert.notEqual(named.kind, one.kind, `${system}: the name changes the kind`);
        assert.equal(named.facts.uptimeSeconds, one.facts.uptimeSeconds, `${system}: the kind is no salt (uptime)`);
        assert.deepEqual(lines(named, system === 'linux' ? ['proc', 'meminfo'] : ['Windows', 'Logs', 'CBS', 'CBS.log']),
            lines(one, system === 'linux' ? ['proc', 'meminfo'] : ['Windows', 'Logs', 'CBS', 'CBS.log']), `${system}: the kind is no salt`);
    }
});

test('time passing changes nothing already shown: boot, dated lines, pids (Linux and Windows)', () => {
    const pairs = [['2026-12-31 11:00 GMT', '2026-12-31 15:40 GMT'], ['2026-12-31 22:02 GMT', '2027-01-01 10:30 GMT'], ['2027-01-04 09:10 GMT', '2027-01-06 16:55 GMT']];
    for (const system of ['linux', 'windows']) for (const [w1, w2] of pairs) {
        const row = stableRow(system, [], system === 'windows' ? { kind: 'pc' } : {});
        const since = w1.replace(/(\d\d):(\d\d) GMT$/, (m, h, mm) => `${h}:${p2t(Math.max(0, +mm - 8))} GMT`);
        const a = FS.fsFor(row, null, { env: { when: w1, since } });
        const b = FS.fsFor(row, null, { env: { when: w2, since } });
        const label = `${system} ${w1} -> ${w2}`;
        const boot = (fs, when) => SM.clockOf(at(when)) - fs.facts.uptimeSeconds;
        if (boot(a, w1) === boot(b, w2)) {
            const logs = system === 'linux'
                ? [['var', 'log', 'harrow-webserve', 'harrow-webserve.log'], ['var', 'log', 'kern.log'], ['var', 'log', 'auth.log'], ['var', 'log', 'dpkg.log']]
                : [['Program Files', 'Harrow Webserve', 'logs', 'service.log'], ['Windows', 'Logs', 'CBS', 'CBS.log']];
            for (const p of logs) {
                const before = lines(a, p);
                const after = lines(b, p);
                // Every line shown earlier is still there, word for word; days before yesterday may roll off a log
                const from = Math.floor(SM.clockOf(at(w2)) / 86400) - 1;
                const bootDay = Math.floor(boot(b, w2) / 86400);
                const kept = before.filter(l => { const d = dayOfLine(l); return d === null || d >= from || d === bootDay; });
                for (const l of kept) assert.ok(after.includes(l), `${label}: ${p.join('/')} lost "${l}"`);
            }
            const sys = system === 'linux' ? /systemd-journald/ : /^lsass\.exe$/;
            assert.deepEqual(procBy(a, sys), procBy(b, sys), `${label}: a system process`);
        } else {
            // A reboot between the two times: only allowed when both are far apart, as a reboot is rare
            assert.ok(SM.clockOf(at(w2)) - SM.clockOf(at(w1)) > 86400, `${label}: rebooted within a day`);
        }
    }
});

test('a login time from env.since stays put as time passes', () => {
    for (const system of ['linux', 'windows']) {
        const row = stableRow(system);
        const a = FS.fsFor(row, null, { env: { when: '2026-12-31 11:00 GMT', since: '2026-12-31 10:52 GMT' }, session: { opened: 'signin' } });
        const b = FS.fsFor(row, null, { env: { when: '2026-12-31 11:40 GMT', since: '2026-12-31 10:52 GMT' }, session: { opened: 'signin' } });
        assert.equal(a.facts.logins[0].secondsAgo + 40 * 60, b.facts.logins[0].secondsAgo, system);
        assert.equal(a.facts.logins[0].secondsAgo, 8 * 60, system);
    }
});

test('Windows text is our own: no Microsoft header or sample lines, no unused network names', () => {
    const fs = FS.fsFor(stableRow('windows'), null, ENV);
    const text = files(fs.root).flatMap(f => f.node.lines).join('\n');
    for (const bad of [/Microsoft Corp/i, /sample HOSTS file/i, /Microsoft TCP\/IP/i, /\bcampus\b/i, /\blondon\b/i, /284\.122/]) {
        assert.ok(!bad.test(text), `${bad} in the Windows tree`);
    }
});

test('no header or comment copied from a real product\'s files (Linux and Windows)', () => {
    // Known wording from shipped system files; a real-looking path is fine, the words in it must be ours
    const COPIED = [/Copyright \(c\)/i, /executed by bash\(1\)/, /executed by the command interpreter/, /If not running interactively/,
        /static file system information/, /system-wide crontab/, /Example of job definition/, /The programs included with the/,
        /exact distribution terms/, /usr\/share\/doc\/\*\/copyright/, /defined by IANA/, /network name\/network number mappings/,
        /as defined by various/, /for 16-bit app support/, /generated using ETW/, /Get-WindowsUpdateLog/, /Microsoft Windows Firewall/,
        /Startup Repair diagnosis/, /CDISMProviderStore|CDISMManager/, /TrustedInstaller/, /woafont=dosapp/, /set PATH so it includes user's private bin/];
    for (const system of ['linux', 'windows']) {
        const fs = FS.fsFor(stableRow(system, [], { session: { username: 'ada', displayName: 'Ada Brook', access: 'admin' } }), null, ENV);
        const text = files(fs.root).flatMap(f => f.node.lines);
        for (const re of COPIED) assert.ok(!text.some(l => re.test(l)), `${system}: ${re}`);
    }
    for (const t of SM.TEMPLATES) for (const re of COPIED) assert.ok(!re.test(t), `TEMPLATES: ${re} in "${t}"`);
});

test('Windows built-in services have no config or log path of their own', () => {
    const row = stableRow('windows', [{ name: 'microsoft-ds', port: 445 }, { name: 'ms-wbt-server', port: 3389 }]);
    const m = machine(row);
    const builtins = m.services.filter(s => s.ports.some(p => [135, 445, 3389].includes(p)));
    assert.ok(builtins.length >= 2);
    for (const s of builtins) {
        assert.equal(s.config, null, `${s.ports}: config`);
        assert.equal(s.log, null, `${s.ports}: log`);
    }
    const own = m.services.find(s => s.ports.includes(8081));
    assert.ok(own.config && own.log, 'a made-up product keeps its own files');
});

test('an extra account keeps its uid whatever else is scanned on the machine', () => {
    const extras = (row) => new Map(FS.fsFor(row, null, ENV).root.children.find(c => c.name === 'etc').children
        .find(c => c.name === 'passwd').lines.map(l => l.split(':')).filter(p => p[0].startsWith('_') && p[0] !== '_apt').map(p => [p[0], Number(p[2])]));
    let seen = 0;
    for (let i = 0; i < 60; i++) {
        const services = PRODUCTS.slice(0, 5).map((product, k) => ({ name: 'http', port: 8000 + k, product, version: '1.0' }));
        const row = makeRow(i, { services: [{ name: 'ssh', port: 22 }, services[i % 5]] });
        const before = extras(row);
        const after = extras({ ...row, services: [{ name: 'ssh', port: 22 }, ...services] });
        const reversed = extras({ ...row, services: [{ name: 'ssh', port: 22 }, ...services].reverse() });
        for (const [name, uid] of before) {
            seen++;
            assert.equal(after.get(name), uid, `${name} on ${row.host} after more services`);
        }
        assert.deepEqual([...reversed].sort(), [...after].sort(), 'order of the services changes nothing');
        const ids = [...after.values()];
        assert.equal(new Set(ids).size, ids.length, 'no clashes');
        assert.ok(ids.every(u => u >= 110 && u <= 990), ids.join(' '));
    }
    assert.ok(seen > 10, 'the rows really have extra accounts');
});

const SH = await import(pathToFileURL(join(NV, 'cli-gen/session-shell.js')));

/** Every file and every command's output on a machine, as one record. */
function everything(row) {
    const fs = FS.fsFor(row, null, ENV);
    const record = { system: FS.systemFor(row), root: dump(fs), out: {} };
    const win = fs.system === 'windows';
    const start = SH.enter(row, null, ENV).state;
    const run = (line) => { record.out[line] = JSON.stringify(SH.run(line, start, row, null, ENV).lines); };
    for (const c of SH.commandsFor(row)) {
        run(c);
        for (const a of win ? ['/all', '-ano', 'query', 'start', '/svc', 'user'] : ['-a', '-l', 'aux', '-tulpn', '--list-units', '-i', '-h']) run(`${c} ${a}`);
    }
    for (const f of files(fs.root)) run(win ? `type "C:\\${f.path.join('\\')}"` : `cat '/${f.path.join('/')}'`);
    for (const line of win ? ['dir /s /a C:\\', 'net start', 'sc query', 'systeminfo'] : ['ls -laR /', 'find /', 'grep -r . /etc /var', 'systemctl list-units --type=service', 'dpkg -l', 'apt list --installed', 'journalctl']) run(line);
    return record;
}

test('an unscanned machine is the same whatever its row already knows about services', () => {
    const loud = 'Harrow Print Database Web Share Camera Router';
    const services = [135, 445, 3389, 22, 631, 5432, 80, 554, 53].map(port => ({
        name: 'sql', port, product: loud, label: loud, version: '9.9', findings: [{ id: 'zq-1', title: loud }],
        cli: { service: 'ssh', banner: 'Windows Samba ' + loud }
    }));
    const rich = { services, findings: [{ id: 'zq-1', title: loud }], versions: { 80: loud }, weaknesses: [{ id: 'zq-1', port: 80 }] };
    const names = [...KIND_NAMES.map(k => [k[0], k[1]]), ['Spare box', 'pc'], ['Unit 7', 'device']];
    const seen = { kinds: new Set(), systems: new Set() };
    for (const [name, kind] of names) {
        for (const label of [name, `Windows ${name}`]) {
            const row = { id: 'zq_row_u', host: 'HOST-07', kind, name: label, address: '10.20.1.9', scanned: false, session: { username: 'sam', displayName: 'Sam Okafor' } };
            const bare = everything(row);
            seen.kinds.add(SM.kindFor(row));
            seen.systems.add(bare.system);
            for (const [key, value] of [['services', services], ...Object.entries(rich).slice(1), ['all', rich]]) {
                const other = everything(key === 'all' ? { ...row, ...value } : { ...row, [key]: value });
                assert.equal(SM.kindFor({ ...row, services }), SM.kindFor(row), `${label}: kind`);
                assert.equal(other.system, bare.system, `${label}: system with ${key}`);
                assert.equal(other.root, bare.root, `${label}: files with ${key}`);
                for (const line of Object.keys(bare.out)) assert.equal(other.out[line], bare.out[line], `${label} with ${key}: ${line}`);
                assert.deepEqual(Object.keys(other.out), Object.keys(bare.out));
            }
        }
    }
    assert.deepEqual([...seen.systems].sort(), ['linux', 'windows']);
    assert.ok(seen.kinds.size >= 8, [...seen.kinds].join(' '));
});

test('systemOf: a pc is Windows unless its visible words or a clear Linux service say Linux; opts.system wins', () => {
    const pc = { id: 'zq_s1', kind: 'pc', host: 'DESK-4' };
    assert.equal(FS.systemOf(pc), 'windows');
    assert.equal(FS.systemOf({ ...pc, label: 'Ubuntu desktop' }), 'linux');
    assert.equal(FS.systemOf({ ...pc, scanned: true, services: [{ name: 'ssh', port: 22 }] }), 'linux');
    assert.equal(FS.systemOf({ ...pc, scanned: true, services: [{ name: 'smb', port: 445 }] }), 'windows');
    // An unscanned row's services are never read, and hidden fields never count
    assert.equal(FS.systemOf({ ...pc, services: [{ name: 'ssh', port: 22 }] }), 'windows');
    assert.equal(FS.systemOf({ ...pc, purpose: 'linux build box', role: 'linux' }), 'windows');
    assert.equal(FS.systemOf({ id: 'zq_s2', kind: 'device', host: 'CAM-2' }), 'linux');
    assert.equal(FS.fsFor(pc, null, { ...ENV, system: 'linux' }).system, 'linux');
    assert.equal(FS.fsFor({ ...pc, label: 'Linux' }, null, { ...ENV, system: 'windows' }).system, 'windows');
    assert.equal(FS.fsFor(pc, null, { ...ENV, system: 'beos' }).system, 'windows');
});

test('systemOf: a `system` set on the row wins over the words and a scan; a single-system kind still wins', () => {
    const pc = { id: 'zq_s3', kind: 'pc', host: 'DESK-5' };
    const ssh = { scanned: true, services: [{ name: 'ssh', port: 22 }] };
    const rdp = { scanned: true, services: [{ name: 'rdp', port: 3389 }] };
    assert.equal(FS.systemOf({ ...pc, system: 'linux' }), 'linux');
    assert.equal(FS.systemOf({ ...pc, system: 'linux', name: 'Windows PC', ...rdp }), 'linux');
    assert.equal(FS.systemOf({ ...pc, system: 'windows', label: 'Ubuntu desktop', ...ssh }), 'windows');
    for (const system of ['beos', 'Linux', '', null, 1, ['linux']]) {
        assert.equal(FS.systemOf({ ...pc, system }), 'windows', String(system));
        assert.equal(FS.systemOf({ ...pc, system, label: 'Ubuntu desktop' }), 'linux', String(system));
    }
    assert.equal(FS.systemOf({ ...pc, system: 'windows', machineKind: 'till' }), 'linux');
    assert.equal(FS.systemOf({ ...pc, system: 'linux', machineKind: 'office_pc' }), 'linux');
    assert.equal(FS.fsFor({ ...pc, system: 'linux' }, null, ENV).system, 'linux');
});

test('the client list of systems is the one in the schema and in NetworkModel', () => {
    const schema = JSON.parse(readFileSync(join(ROOT, 'scripts/scenario-schema.json'), 'utf8'));
    const enums = [];
    (function walk(n) {
        if (!n || typeof n !== 'object') return;
        if (n.properties?.system?.enum) enums.push(n.properties.system.enum);
        Object.values(n).forEach(walk);
    })(schema);
    assert.deepEqual(enums, [[...FS.SYSTEMS]]);
    const ruby = /\n\s*SYSTEMS = %w\[([^\]]*)\]/.exec(readFileSync(join(ROOT, 'lib/break_escape/network_model.rb'), 'utf8'));
    assert.deepEqual(ruby[1].trim().split(/\s+/), [...FS.SYSTEMS]);
});

test('on a PC set to linux, a planted sudo rule and cron job are there to be found in the shell', () => {
    const row = { id: 'zq_s4', kind: 'pc', name: 'Front desk PC', system: 'linux', session: { username: 'sam', displayName: 'Sam' } };
    const rule = '(root) NOPASSWD: /opt/deskbook/bin/dbctl *';
    const job = '*/5 * * * * root /opt/rota/sync.sh';
    const look = [{ via: 'sudo', shape: 'sudo_rule', rule, help: ['Usage: dbctl <command>'] },
        { via: 'cron', shape: 'root_job', file: '/etc/cron.d/rota', job, script: '/opt/rota/sync.sh', mode: '-rwxrwxr-x root frontdesk' }];
    // The first pass posts the look; with it recorded, the same line prints
    const run = (line, seen) => {
        const pass = (looked) => SH.run(line, {}, row, null, { ...ENV, session: { opened: 'signin' }, look, looked, lookSeen: seen });
        const text = pass(['sudo', 'cron']).lines.map(l => [l].flat().map(s => s.text ?? '').join('')).join('\n');
        const first = pass([]);
        return { text, via: first.request?.via, seen: first.look?.seen };
    };
    const sudo = run('sudo -l');
    assert.ok(sudo.text.includes(rule), sudo.text);
    assert.deepEqual(sudo.via, ['sudo']);
    const cron = run('cat /etc/cron.d/rota');
    assert.ok(cron.text.includes(job), cron.text);
    // The job's line is half of the mistake: it counts once its script's rights have been shown too
    assert.equal(cron.via, undefined);
    const rights = run('ls -l /opt/rota/sync.sh', cron.seen);
    assert.ok(rights.text.includes('-rwxrwxr-x'), rights.text);
    assert.equal(rights.via?.length, 1);
    assert.ok(['cron', 'perms'].includes(rights.via[0]), rights.via[0]);
});

test('the kind reads only the visible name, label, type and host; print is a whole word', () => {
    const dev = { id: 'zq_k1', kind: 'device', host: 'BOX-9' };
    assert.equal(SM.kindFor({ ...dev, purpose: 'camera' }), 'unknown');
    assert.equal(SM.kindFor({ ...dev, role: 'printer' }), 'unknown');
    assert.equal(SM.kindFor({ ...dev, label: 'Front camera' }), 'camera');
    assert.equal(SM.kindFor({ ...dev, type: 'printer' }), 'printer');
    assert.equal(SM.kindFor({ ...dev, name: 'blueprint archive' }), 'unknown');
    assert.equal(SM.kindFor({ ...dev, name: 'fingerprint reader' }), 'unknown');
    assert.equal(SM.kindFor({ ...dev, name: 'Print room' }), 'printer');
});

test('an ssh sign-in carries SSH_* and XDG_* variables; a reverse shell none', () => {
    const row = { id: 'zq_e1', kind: 'pc', host: 'PRN-01', address: '10.20.0.12', scanned: true, services: [{ name: 'ssh', port: 22 }], session: { username: 'svc_print' } };
    const env = (o) => Object.fromEntries(FS.fsFor(row, null, { ...ENV, from: '10.20.0.5', ...o }).facts.env);
    const sign = env({ session: { opened: 'signin' } });
    const sock = FS.fsFor(row, null, { ...ENV, from: '10.20.0.5', session: { opened: 'signin' } }).facts.sockets.find(s => s.state === 'ESTABLISHED');
    assert.equal(sign.SSH_CLIENT, `10.20.0.5 ${sock.peer.port} 22`);
    assert.equal(sign.SSH_CONNECTION, `10.20.0.5 ${sock.peer.port} 10.20.0.12 22`);
    assert.equal(sign.SSH_TTY, '/dev/pts/0');
    assert.match(sign.XDG_SESSION_ID, /^\d+$/);
    assert.match(sign.XDG_RUNTIME_DIR, /^\/run\/user\/10\d\d$/);
    const rev = env({});
    assert.ok(!Object.keys(rev).some(k => /^(SSH|XDG)_/.test(k)));
    assert.equal(Object.keys(sign).at(-1), '_');
});

test('Windows: a reverse shell goes out from cmd.exe to the listener; a sign-in is remote desktop on 3389', () => {
    const row = { id: 'zq_w1', kind: 'pc', host: 'WS-07', address: '10.20.0.30', scanned: true, services: [{ name: 'smb', port: 445 }], session: { displayName: 'Raffle' } };
    const at = (o) => FS.fsFor(row, null, { ...ENV, from: '10.20.0.5', ...o });
    const rev = at({});
    const out = rev.facts.sockets.find(s => s.state === 'ESTABLISHED');
    assert.equal(out.program, 'cmd.exe');
    assert.deepEqual(out.peer, { address: '10.20.0.5', port: 4444 });
    assert.ok(out.port >= 49152);
    assert.deepEqual(rev.facts.logins, []);
    assert.equal(rev.facts.session.signin, false);
    assert.equal(at({ session: { lport: 8443 } }).facts.sockets.find(s => s.state === 'ESTABLISHED').peer.port, 8443);
    const rdp = at({ session: { opened: 'signin' } });
    const inn = rdp.facts.sockets.find(s => s.state === 'ESTABLISHED');
    assert.equal(inn.port, 3389);
    assert.equal(inn.peer.address, '10.20.0.5');
    // The scan showed only 445: no 3389 listener. Where the scan shows 3389 open, its listener is the connection's program
    assert.ok(!rdp.facts.sockets.some(s => s.port === 3389 && s.state === 'LISTENING'));
    const open = FS.fsFor({ ...row, services: [...row.services, { name: 'ms-wbt-server', port: 3389 }] }, null, { ...ENV, from: '10.20.0.5', session: { opened: 'signin' } });
    const inn2 = open.facts.sockets.find(s => s.state === 'ESTABLISHED');
    assert.ok(open.facts.sockets.some(s => s.port === 3389 && s.state === 'LISTENING' && s.pid === inn2.pid));
    assert.match(rdp.facts.processes.find(p => p.pid === inn.pid).command, /TermService/);
    assert.equal(rdp.facts.logins.length, 1);
    assert.equal(rdp.facts.logins[0].minutes, null);
    assert.equal(rdp.facts.session.tty, 'RDP-Tcp#0');
    assert.equal(FS.fsFor(row, null, ENV).facts.sockets.filter(s => s.state === 'ESTABLISHED').length, 0, 'no from, no connection');
});

test('a Linux root has the usual folders, program files and the shadow group', () => {
    for (const row of ROWS.filter((r, i) => i % 3 !== 1)) {
        const fs = FS.fsFor(row, null, ENV);
        const top = fs.root.children.map(c => c.name);
        for (const name of ['bin', 'boot', 'dev', 'etc', 'home', 'lib', 'opt', 'proc', 'root', 'run', 'sbin', 'srv', 'sys', 'tmp', 'usr', 'var']) {
            assert.ok(top.includes(name), `/${name}`);
        }
        assert.ok(FS.nodeAt(fs, ['etc', 'group']).lines.includes('shadow:x:42:'));
        assert.ok(FS.nodeAt(fs, ['usr', 'bin', 'ls']).binary);
        for (const p of fs.facts.processes) {
            const path = p.command.split(' ')[0];
            if (path.startsWith('/')) assert.ok(FS.nodeAt(fs, path.slice(1).split('/')), `${path} is a file`);
        }
    }
});

test('Windows lists a desk session, small smss and, before any scan, the usual listeners, each owned by a listed process', () => {
    // A scanned row listens only where its scan showed a port open (the test above); an unscanned one has the usual set
    for (const row of ROWS.filter((r, i) => i % 3 === 1)) {
        const fs = FS.fsFor({ ...row, scanned: false }, null, { ...ENV, system: 'windows' });
        const { processes, sockets } = fs.facts;
        const desk = (name) => processes.filter(p => p.command === name && p.tty === 'Console').length;
        assert.ok(desk('csrss.exe') === 1 && desk('winlogon.exe') === 1 && desk('dwm.exe') === 1);
        assert.ok(processes.find(p => p.command === 'smss.exe').rss <= 1200);
        const listening = sockets.filter(s => s.state === 'LISTENING');
        for (const port of [135, 139, 49664, 49665, 49666, 49667, 49668, 49669]) assert.equal(listening.filter(s => s.port === port).length, 1, `port ${port}`);
        assert.equal(listening.find(s => s.port === 139).address, fs.address);
        for (const s of sockets) assert.ok(processes.some(p => p.pid === s.pid), `pid ${s.pid}`);
    }
});

test('system files date from the install, logs stay new, /proc is empty to ls and a version is printed once', () => {
    const row = makeRow(0, { services: [{ name: 'http', port: 80, product: 'Fooserve 2.1' }, { name: 'ssh', port: 22 }] });
    const fs = FS.fsFor(row, null, ENV);
    const at = (p) => FS.nodeAt(fs, p);
    assert.ok(at(['etc', 'passwd']).age > 30 * 86400 && at(['usr', 'bin', 'ls']).age === at(['etc']).age);
    assert.equal(at(['var', 'log', 'syslog']).age, undefined);
    assert.equal(at(['proc', 'meminfo']).bytes, 0);
    assert.deepEqual(at(['opt', 'fooserve-2-1', 'VERSION']).lines, ['Fooserve 2.1']);
    const win = FS.fsFor(makeRow(1), null, ENV);
    assert.ok(FS.nodeAt(win, ['Windows', 'win.ini']).age > 30 * 86400);
    for (let i = 0; i < 12; i += 3) {
        const auth = (when) => FS.nodeAt(FS.fsFor(makeRow(i), null, { env: { when } }), ['var', 'log', 'auth.log']).lines.length;
        const before = auth('2026-12-30 23:59');
        assert.ok(auth('2026-12-31 00:05') >= before || auth('2026-12-31 00:05') === 0, `row ${i}`);
    }
});
