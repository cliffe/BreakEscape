// The kinds of machine with their own dressing (hack2 H3): till, NAS, door controller. Each is checked for
// scenery that is safe (no secret, no odd hour, no clue that leads nowhere) and consistent (every process has its
// program, settings and log; every path a file names is there; ss agrees with the scan). The eight older kinds
// must stay byte for byte as they were: their hashes were taken before any of this was written.
// Run with: node test/js/session-machine-kinds.test.mjs   (UPDATE_GOLDEN=1 rewrites the readable goldens)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const FIX = join(here, 'fixtures/network-view/machine-kinds');
const FS = await import(pathToFileURL(join(NV, 'cli-gen/session-fs.js')));
const SM = await import(pathToFileURL(join(NV, 'cli-gen/session-machine.js')));
const SH = await import(pathToFileURL(join(NV, 'cli-gen/session-shell.js')));
const FC = await import(pathToFileURL(join(NV, 'cli-gen/framework-console.js')));

const NIGHT = { env: { when: '2026-12-31 22:02 GMT' } };
const MORNING = { env: { when: '2027-01-01 10:30 GMT' }, from: '10.20.9.9', session: { opened: 'signin' } };
// 1 January is a bank holiday; then a Sunday, the May bank holiday (a first Monday), before opening, a first Monday
const VARIANTS = { night: NIGHT, morning: MORNING, noclock: {}, sunday: { env: { when: '2027-01-03 11:00' } },
    holiday: { env: { when: '2027-05-03 10:00' } }, early: { env: { when: '2027-01-05 08:10' } }, firstmonday: { env: { when: '2027-02-01 10:15' } } };

// ---------------------------------------------------------------------------------------------
// The eight older kinds: unchanged (the same rows and variants make-existing-hashes.mjs used)
// ---------------------------------------------------------------------------------------------

test('the eight older kinds are byte for byte as they were before the new kinds', () => {
    const PRODUCTS = ['Harrow Webserve', 'Tallis Helpdesk', 'Brackley PrintPanel', 'Quell Records', 'Marsh Share', 'Oriel Vista Cam', 'Fenwick Gate', 'Lumen Tally', 'Pellam Portal', 'Cask Files'];
    const KIND_NAMES = [['Intranet web server', 'device', [{ name: 'http', port: 80 }]], ['Reception desk PC', 'pc', [{ name: 'smb', port: 445 }]],
        ['Second floor printer', 'printer', [{ name: 'ipp', port: 631 }]], ['Records database', 'device', [{ name: 'sql', port: 5432 }]],
        ['Office file share', 'device', [{ name: 'smb', port: 445 }]], ['Car park camera', 'device', [{ name: 'rtsp', port: 554 }]],
        ['Office router', 'device', [{ name: 'http', port: 8080 }]], ['Spare box', 'device', [{ name: 'misc', port: 7000 }]]];
    const ACCOUNTS = [['sam', 'Sam Okafor'], ['raffle', 'Raffle'], ['svc_print', 'Print Service'], ['ada', 'Ada Brook'], ['jo', 'Jo Vale']];
    const makeRow = (i) => {
        const [name, kind, services] = KIND_NAMES[i % 8]; const [username, displayName] = ACCOUNTS[i % 5]; const product = PRODUCTS[i % 10];
        const linux = i % 3 !== 1;
        return { id: `zqid_${i}_row`, host: `HOST-${String(i).padStart(2, '0')}`, kind, name, address: `10.20.${i % 5}.${10 + i}`, scanned: true,
            services: [...(linux ? [{ name: 'ssh', port: 22 }] : [{ name: 'msrpc', port: 135 }]), ...services.map(s => ({ ...s, product, version: `${1 + (i % 4)}.${i % 7}` }))],
            session: { username, displayName, ...(i % 4 === 0 ? { access: 'admin' } : {}) } };
    };
    const variants = { plain: NIGHT, signin: { env: { when: '2027-01-01 10:30 GMT' }, from: '10.20.9.9', session: { opened: 'signin' } },
        noclock: {}, unscanned: 'u', linux: { ...NIGHT, system: 'linux' }, windows: { ...NIGHT, system: 'windows' } };
    const want = JSON.parse(readFileSync(join(FIX, 'existing-kinds.sha256.json'), 'utf8'));
    let n = 0;
    for (let i = 0; i < 24; i++) for (const [v, opts] of Object.entries(variants)) {
        const row = opts === 'u' ? { ...makeRow(i), scanned: false } : makeRow(i);
        const fs = FS.fsFor(row, null, opts === 'u' ? { ...NIGHT, from: '10.20.9.9' } : opts);
        const key = `${i} ${fs.kind} ${v}`;
        assert.equal(createHash('sha256').update(JSON.stringify({ kind: fs.kind, root: fs.root, facts: fs.facts })).digest('hex'), want[key], key);
        n++;
    }
    assert.equal(n, Object.keys(want).length);
});

// ---------------------------------------------------------------------------------------------
// The new kinds
// ---------------------------------------------------------------------------------------------

/**
 * Per kind: the row words that pick it, its package, and each program it runs with the settings and log that go
 * with it. `own` says which paths are the kind's own files (checked for paths that resolve).
 */
const KINDS = {
    till: {
        accounts: ['pos', 'dialout'],
        names: ['Front till 2', 'EPOS lane 1', 'Checkout', 'Café till'], services: [{ name: 'ssh', port: 22 }],
        programs: [['/opt/tallowgate/bin/posd', 'etc/tallowgate/lane.conf', 'var/log/tallowgate/posd.log'],
            ['/opt/tallowgate/bin/periphd', 'etc/tallowgate/lane.conf', 'var/log/tallowgate/periphd.log']],
        own: /^(etc\/tallowgate|etc\/cron\.d|var\/log\/tallowgate|var\/lib\/tallowgate|var\/spool\/tallowgate|opt\/tallowgate)\//
    },
    nas: {
        accounts: ['nasd', 'users', 'disk'],
        names: ['Office NAS', 'NAS-2', 'Network storage', 'Storage box'], services: [{ name: 'smb', port: 445 }],
        programs: [['/opt/cobblestack/bin/volmgrd', 'etc/cobblestack/volumes.conf', 'var/log/cobblestack/volmgrd.log'],
            ['/opt/cobblestack/bin/diskwatch', 'etc/cobblestack/volumes.conf', 'var/log/cobblestack/diskwatch.log']],
        own: /^(etc\/cobblestack\/|etc\/mdadm\/|etc\/smartd\.conf$|var\/log\/cobblestack\/|var\/lib\/cobblestack\/|opt\/cobblestack\/|srv\/share\/)/
    },
    door_controller: {
        accounts: ['doorward', 'dialout', 'gpio'],
        names: ['Door controller', 'Access control panel', 'Door card readers', 'ACS-1'], services: [{ name: 'ssh', port: 22 }],
        programs: [['/opt/doorward/bin/doorwardd', 'etc/doorward/doorward.conf', 'var/log/doorward/doorwardd.log'],
            ['/opt/doorward/bin/readerbus', 'etc/doorward/doorward.conf', 'var/log/doorward/events.log']],
        own: /^(etc\/doorward\/|var\/log\/doorward\/|var\/lib\/doorward\/|opt\/doorward\/)/
    }
};

const ACCOUNTS = [['jo', 'Jo Vale'], ['priya', 'Priya Natarajan'], ['tomasz', 'Tomasz Wrona'], ['bea', 'Bea Osei']];
function kindRow(kind, i, over = {}) {
    const k = KINDS[kind];
    const [username, displayName] = ACCOUNTS[i % ACCOUNTS.length];
    return {
        id: `zqid_${kind}_${i}`, host: `${kind.toUpperCase().replace('_', '-')}-${String(i).padStart(2, '0')}`, kind: 'device',
        name: k.names[i % k.names.length], address: `10.30.${i % 4}.${20 + i}`, scanned: true, services: k.services.map(s => ({ ...s })),
        session: { username, displayName, ...(i % 3 === 2 ? { access: 'admin' } : {}) }, ...over
    };
}
const rowsOf = (kind) => Array.from({ length: 12 }, (_, i) => kindRow(kind, i));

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
const STUBS = /^(usr|boot|dev|proc|sys|bin|sbin|lib)\/|^opt\/[^/]+\/bin\//;
const everyCase = (kind, fn) => { for (const row of rowsOf(kind)) for (const [v, opts] of Object.entries(VARIANTS)) fn(FS.fsFor(row, null, opts), row, v, opts); };

/** A readable render of the kind's own parts: its files with owner and mode, processes and sockets. */
function render(fs) {
    const out = [`kind ${fs.kind}, system ${fs.system}, user ${fs.user}, groups ${fs.facts.groups.join(' ')}`, ''];
    for (const { path, node } of nodes(fs.root)) {
        const p = path.join('/');
        if (!p || STUBS.test(p) || /^(home|root)\//.test(p)) continue;
        out.push(`${node.mode} ${node.owner}:${node.group}${node.deny ? ` (${node.deny})` : ''} /${p}`);
    }
    for (const { path, node } of files(fs.root)) {
        const p = path.join('/');
        if (!KINDS[fs.kind].own.test(p) && !/^(etc\/(passwd|group|fstab)|proc\/(mdstat|mounts))$/.test(p)) continue;
        out.push('', `--- /${p}`, ...node.lines);
    }
    out.push('', '--- ps', ...fs.facts.processes.map(p => `${p.pid} ${p.ppid} ${p.user} ${p.start} ${p.command}`));
    out.push('', '--- sockets', ...fs.facts.sockets.map(s => `${s.proto} ${s.address}:${s.port} ${s.state} ${s.program}/${s.pid}`));
    out.push('', '--- mounts', ...fs.facts.mounts.map(m => `${m.source} ${m.target} ${m.percent}%`));
    return `${out.join('\n')}\n`;
}

// Words and shapes that must never appear: a secret, a hash-like run, an odd event or a way up that leads nowhere
const FORBIDDEN = [/password/i, /passphrase/i, /secret/i, /token/i, /api.?key/i, /private key/i, /BEGIN /, /ssh-(rsa|ed25519)/, /\$[0-9ay]\$/,
    /NOPASSWD/, /delet/i, /remov/i, /transfer/i, /upload/i, /exfil/i, /suspicious/i, /unauthori/i, /attack/i, /malware/i, /backdoor/i,
    /fail/i, /invalid user/i, /flag\{/i, /credential/i, /\bkey\b/i, /breach/i, /warning/i, /\berrors?\b(?!=)/i, /denied/i,
    /\b[0-9a-f]{16,}\b/i, /[A-Za-z0-9+/]{32,}={0,2}/, /\bsudo\b.*\b(ALL|NOPASSWD)\b.*/, /\bforced?\b/i, /\boverride\b/i, /\bmaster\b/i,
    /\bbypass/i, /\bdebug\b/i, /\bdefault (login|user|pin)\b/i, /\bpin\s*=/i, /card ?numbers?\s*[:=]/i];

for (const kind of Object.keys(KINDS)) {
    test(`${kind}: the words pick it, and the scan's system is Linux`, () => {
        for (const row of rowsOf(kind)) {
            assert.equal(SM.kindFor(row), kind, row.name);
            assert.equal(FS.systemOf(row), 'linux', row.name);
        }
    });

    test(`${kind}: the readable golden matches (UPDATE_GOLDEN=1 rewrites it)`, () => {
        const text = ['night', 'morning'].map(v => render(FS.fsFor(kindRow(kind, 0), null, VARIANTS[v]))).join('\n=====\n\n');
        const path = join(FIX, `${kind}.golden.txt`);
        if (process.env.UPDATE_GOLDEN === '1' || !existsSync(path)) writeFileSync(path, text);
        assert.equal(text, readFileSync(path, 'utf8'));
    });

    test(`${kind}: no secret, hash-like text, odd event or way up, in any file or fact`, () => {
        everyCase(kind, (fs, row, v) => {
            for (const { path, node } of files(fs.root)) {
                assert.ok(node.lines.length <= 60, `${path.join('/')}: ${node.lines.length} lines`);
                for (const l of node.lines) for (const re of FORBIDDEN) {
                    if (path.join('/') === 'etc/sudoers' && /^(root|Defaults)\s/.test(l)) continue;
                    assert.doesNotMatch(l, re, `${row.id} ${v} ${path.join('/')}: ${l}`);
                }
            }
            for (const re of FORBIDDEN.slice(0, 30)) assert.doesNotMatch(JSON.stringify(fs.facts), re);
            if (fs.user !== 'root') { assert.equal(fs.facts.sudo, null); assert.deepEqual(fs.facts.cron, []); }
            // No job of the kind's own runs as root or as the session's account
            const cronD = files(fs.root).filter(f => f.path[0] === 'etc' && f.path[1] === 'cron.d');
            for (const { node } of cronD) for (const l of node.lines.filter(x => /^[\d*]/.test(x))) {
                const user = l.split('\t')[1];
                assert.ok(user !== 'root' && user !== fs.account, l);
            }
        });
    });

    test(`${kind}: every dated line is in working hours; no clock, no dates`, () => {
        const stamp = /^(?:[A-Z][a-z]{2} [ \d]\d |\d{4}-\d\d-\d\d )(\d\d):\d\d:\d\d/;
        everyCase(kind, (fs, row, v) => {
            for (const { path, node } of files(fs.root)) for (const l of node.lines) {
                const m = stamp.exec(l);
                if (v === 'noclock') { assert.ok(!m, `${path.join('/')}: ${l}`); continue; }
                if (!m || l.includes(`user ${fs.user}`)) continue;
                assert.ok(+m[1] >= 8 && +m[1] <= 17, `${path.join('/')}: ${l}`);
            }
        });
    });

    test(`${kind}: every line of the kind's own files is a template from TEMPLATES, filled`, () => {
        const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const usable = SM.TEMPLATES.filter(t => !/<msg>$/.test(t) && (/^[#;] <\w+>$/.test(t) || t.replace(/<\w+>/g, '').replace(/\s/g, '').length >= 2));
        const res = usable.map(t => new RegExp(`^${esc(t).replace(/<\w+>/g, '.*')}$`, 's'));
        const prefix = /^(?:\d{4}-\d\d-\d\d \d\d:\d\d:\d\d )?[\w. -]+: /;
        everyCase(kind, (fs) => {
            for (const { path, node } of files(fs.root)) {
                const p = path.join('/');
                if (!KINDS[kind].own.test(p) || node.binary || node.name === 'VERSION' || STUBS.test(p)) continue;
                for (const l of node.lines) {
                    if (/^#?$/.test(l)) continue;
                    // A cron job line (T.cronJob): five time fields, a user, an absolute command
                    if (path[1] === 'cron.d' && /^[\d*/,-]+( [\d*/,-]+){4}\t[a-z][\w-]*\t\/\S+( [\w-]+)*$/.test(l)) continue;
                    const bare = /\.log$/.test(node.name) ? l.replace(prefix, '') : l;
                    assert.ok(SM.TEMPLATES.includes(l) || SM.TEMPLATES.includes(bare) || res.some(re => re.test(bare)), `${p}: ${l}`);
                }
            }
        });
    });

    test(`${kind}: 15 to 80 files beyond the stubs`, () => {
        everyCase(kind, (fs, row, v) => {
            const n = files(fs.root).filter(f => !STUBS.test(f.path.join('/'))).length;
            assert.ok(n >= 15 && n <= 80, `${row.id} ${v}: ${n} files`);
        });
    });

    test(`${kind}: every process has its program, settings and log; every path a kind file or command names is there`, () => {
        const PATH = /(?<![\w.:~])\/[A-Za-z0-9_.+-]+(?:\/[A-Za-z0-9_.+-]+)*/g;
        everyCase(kind, (fs, row, v) => {
            for (const [program, config, log] of KINDS[kind].programs) {
                assert.ok(fs.facts.processes.some(p => p.command.split(' ')[0] === program), `${row.id} ${v}: no process for ${program}`);
                for (const p of [program.slice(1), config, log]) assert.ok(FS.nodeAt(fs, p.split('/')), `${row.id} ${v}: ${p}`);
            }
            const named = [];
            for (const p of fs.facts.processes) if (!p.command.startsWith('[') && !/^(sshd:|-?bash$)/.test(p.command)) named.push(...(p.command.match(PATH) || []));
            for (const { path, node } of files(fs.root)) if (KINDS[kind].own.test(path.join('/')) && !node.binary) {
                // cron's own SHELL and PATH lines name the system's folders, not the kind's
                for (const l of node.lines.filter(x => !/^(SHELL|PATH)=/.test(x))) named.push(...(l.match(PATH) || []));
            }
            for (const p of new Set(named)) {
                if (p.includes('*')) continue;
                assert.ok(FS.nodeAt(fs, p.slice(1).split('/').filter(Boolean)), `${row.id} ${v}: ${p} is named but not there`);
            }
        });
    });

    test(`${kind}: ss agrees with the scan; every socket belongs to a listed process`, () => {
        everyCase(kind, (fs, row) => {
            const pids = new Set(fs.facts.processes.map(p => p.pid));
            for (const s of fs.facts.sockets) assert.ok(pids.has(s.pid), `${row.id}: socket ${s.port} pid ${s.pid}`);
            const listening = fs.facts.sockets.filter(s => s.state === 'LISTEN' || s.state === 'UNCONN').map(s => s.port).sort();
            assert.deepEqual(listening, row.services.map(s => s.port).sort());
        });
    });
}

// ---------------------------------------------------------------------------------------------
// Kind by kind
// ---------------------------------------------------------------------------------------------

test('kinds picked from words: new kinds are found, older ones keep their rows', () => {
    const pick = (name) => SM.kindFor({ name, kind: 'device' });
    assert.equal(pick('Till 3'), 'till');
    assert.equal(pick('Shop checkout 1'), 'till');
    assert.equal(pick('Online shop'), 'web_server');
    assert.equal(pick('Front door camera'), 'camera');
    assert.equal(pick('Office file share'), 'file_server');
    assert.equal(pick('Staff tills pos-2'), 'till');
    assert.equal(pick('Office NAS'), 'nas');
    assert.equal(pick('nas01'), 'nas');
    assert.equal(pick('Backup storage box'), 'nas');
    assert.equal(pick('Storage'), 'file_server');
    assert.equal(pick('Nasreen laptop'), 'office_pc');
    assert.equal(pick('Dynasty records'), 'database');
});

// [row, kind]: the kinds other than till are what origin/main gives the row
const TILL_WORDS = [
    [{ name: 'Checkout web server' }, 'web_server'],
    [{ name: 'Online checkout' }, 'unknown'],
    [{ name: 'Checkout API' }, 'unknown'],
    [{ name: 'Checkout' }, 'unknown'],
    [{ name: 'Web server', host: 'shop-pos' }, 'web_server'],
    [{ name: 'Reception', host: 'POS-3' }, 'office_pc'],
    [{ name: 'Spare box', host: 'POS-3' }, 'unknown'],
    [{ name: "Till's laptop", kind: 'pc' }, 'office_pc'],
    [{ name: 'Till Becker desktop', kind: 'pc' }, 'office_pc'],
    [{ name: 'Back office', host: 'POS-3', kind: 'pc' }, 'office_pc'],
    [{ name: 'Front till 2', kind: 'pc' }, 'office_pc'],
    [{ name: 'Front till 2' }, 'till'],
    [{ name: 'Till 1', host: 'SHOP-TILL' }, 'till'],
    [{ name: 'Checkout 3' }, 'till'],
    [{ name: 'Checkout lane 2' }, 'till'],
    [{ name: 'Self-checkout 4' }, 'till'],
    [{ name: 'POS terminal' }, 'till'],
    [{ label: 'POS 2' }, 'till'],
    // Till words count only in the first three words of the name or label
    [{ name: 'Ground floor second till' }, 'unknown'],
    [{ name: 'Spare box beside the till' }, 'unknown'],
    [{ name: 'Box kept for the POS' }, 'unknown'],
    [{ label: 'Screen above checkout 3' }, 'unknown'],
    [{ name: 'Shop floor till' }, 'till'],
    [{ name: 'Box', label: 'Front till 2' }, 'till']
];

test('the words that choose a till, and the rows that stay what they were', () => {
    for (const [row, kind] of TILL_WORDS) assert.equal(SM.kindFor({ kind: 'device', ...row }), kind, JSON.stringify(row));
    // A pc row stays an office PC when only a scanned product names a till
    const scanned = { name: 'Box', kind: 'pc', scanned: true, services: [{ name: 'http', port: 80, product: 'EPOS lane' }] };
    assert.equal(SM.kindFor(scanned), 'office_pc');
});

test('a product a new kind\'s words match keeps the settings its ports give it', () => {
    // "POS" in a product name picks the till for the machine, never for the program's own settings
    const row = { id: 'zq_pos', host: 'SHOP-WEB', kind: 'device', name: 'Shop website', scanned: true,
        services: [{ name: 'http', port: 80, product: 'Tallowgate POS Web', version: '2.1' }], session: { username: 'jo', displayName: 'Jo Vale' } };
    const fs = FS.fsFor(row, null, NIGHT);
    const conf = files(fs.root).find(f => f.path[0] === 'etc' && /\.conf$/.test(f.node.name) && f.node.lines[0].includes('Tallowgate POS Web'));
    assert.ok(conf && conf.node.lines.includes('document_root = /var/www/html'), JSON.stringify(conf?.node.lines));
});

test('till: receipts, the end-of-day totals and the price list agree; sales only in opening hours', () => {
    for (const row of rowsOf('till')) {
        const fs = FS.fsFor(row, null, NIGHT);
        const plu = FS.nodeAt(fs, ['var', 'lib', 'tallowgate', 'plu.csv']).lines;
        const posd = FS.nodeAt(fs, ['var', 'log', 'tallowgate', 'posd.log']).lines;
        for (const l of posd.filter(x => /price list/.test(x))) assert.match(l, new RegExp(`: ${plu.length - 1} items$`));
        const spool = FS.nodeAt(fs, ['var', 'spool', 'tallowgate']);
        let last = null;
        for (const f of spool.children) {
            const date = /receipts-(\d{4}-\d\d-\d\d)\.log/.exec(f.name)[1];
            const sales = f.lines.slice(1);
            const sunday = new Date(`${date}T12:00:00Z`).getUTCDay() === 0;
            for (const s of sales) {
                const [hh, mm] = s.slice(0, 5).split(':').map(Number);
                const minutes = hh * 60 + mm;
                assert.ok(sunday ? minutes >= 600 && minutes < 960 : minutes >= 510 && minutes < 1020, `${f.name}: ${s}`);
                const receipt = Number(/R(\d+)/.exec(s)[1]);
                if (last !== null) assert.equal(receipt, last + 1);
                last = receipt;
            }
            const end = posd.find(l => l.startsWith(date) && /end of day/.test(l));
            if (end) assert.match(end, new RegExp(`end of day: ${sales.length} sales`));
        }
    }
});

// Clocks every dressed kind is checked against: a Sunday, a bank holiday (and the first Monday of May), before the
// office opens, 1 January (a bank holiday), the first Monday of February in the middle of the morning, and none
const CLOCKS = { sunday: '2027-01-03 11:00', holiday: '2027-05-03 10:00', early: '2027-01-05 08:10', newyear: '2027-01-01 10:30',
    scrub: '2027-02-01 10:15', noclock: null };
const clockCases = (kind, fn) => {
    for (const row of rowsOf(kind)) for (const [v, when] of Object.entries(CLOCKS)) fn(FS.fsFor(row, null, when ? { env: { when } } : {}), row, v, when);
};

test('nas: df, the space checks, mdstat, the scrub and the disk hours agree, whatever the clock', () => {
    clockCases('nas', (fs, row, v, when) => {
        const at = `${row.id} ${v}`;
        const lines = (p) => FS.nodeAt(fs, p.split('/')).lines;
        const vol = fs.facts.mounts.find(m => m.target === '/srv/share');
        assert.equal(vol.source, '/dev/md0', at);
        assert.ok(lines('etc/fstab').includes('/dev/md0  /srv/share  ext4  defaults  0  2'), at);
        const volmgr = lines('var/log/cobblestack/volmgrd.log');
        for (const l of volmgr.filter(x => /space check/.test(x))) assert.match(l, new RegExp(`volume1 ${vol.percent}% used$`), at);
        // Scrubs: the first Monday of a month only, starting at 09:30, each finished before the next line of the day's work
        for (const l of volmgr.filter(x => /scrub of md0 started/.test(x))) {
            const [, date, hh, mm] = /^(\d{4}-\d\d-\d\d) (\d\d):(\d\d)/.exec(l);
            const d = new Date(`${date}T12:00:00Z`);
            assert.ok(d.getUTCDay() === 1 && d.getUTCDate() <= 7 && hh === '09' && mm === '30', `${at}: ${l}`);
        }
        const mdstat = lines('proc/mdstat');
        const blocks = Number(/(\d+) blocks/.exec(mdstat[2])[1]);
        assert.match(mdstat.find(l => /bitmap/.test(l)), new RegExp(`/${Math.ceil(blocks / 65536 / 2048)} pages`), at);
        const started = volmgr.filter(x => /scrub of md0 started/.test(x)).length;
        const finished = volmgr.filter(x => /scrub of md0 finished/.test(x)).length;
        const checking = mdstat.some(l => /check =/.test(l));
        assert.equal(checking, started > finished, `${at}: mdstat ${checking}, scrubs ${started}/${finished}`);
        if (v === 'scrub') assert.ok(started >= 1, `${at}: no scrub on the first Monday`);
        if (checking) assert.ok(mdstat.findIndex(l => /check =/.test(l)) < mdstat.findIndex(l => /bitmap/.test(l)), at);
        // Each disk's power-on hours go up 24 a day, give or take the hour the report fell in
        const watch = lines('var/log/cobblestack/diskwatch.log');
        for (const disk of ['sdb', 'sdc']) {
            const seen = watch.filter(l => l.includes(`${disk}: `)).map(l => ({ t: when ? Date.parse(`${l.slice(0, 10)}T${l.slice(11, 19)}Z`) / 1000 : null, h: Number(/(\d+) power-on hours/.exec(l)[1]) }));
            for (let i = 1; i < seen.length; i++) {
                if (!when) { assert.ok(seen[i].h > seen[i - 1].h, at); continue; }
                const hoursApart = (seen[i].t - seen[i - 1].t) / 3600;
                assert.ok(Math.abs(seen[i].h - seen[i - 1].h - hoursApart) <= 1, `${at} ${disk}: ${seen[i - 1].h} then ${seen[i].h}`);
            }
        }
        // Each share has its folder; each but the archive its README; a scanned file service's share_root is the volume
        const shares = lines('etc/cobblestack/shares.conf').filter(l => /^\[/.test(l)).map(l => l.slice(1, -1));
        assert.ok(shares.includes('office') && shares.includes('archive'), at);
        assert.ok(volmgr.every(l => !/share list loaded/.test(l) || l.endsWith(`: ${shares.length} shares`)), at);
        for (const s of shares) {
            assert.ok(FS.nodeAt(fs, ['srv', 'share', s])?.dir, `${at}: ${s}`);
            assert.equal(!!FS.nodeAt(fs, ['srv', 'share', s, 'README.txt']), s !== 'archive', `${at}: ${s} README`);
        }
        if (v === 'noclock') for (const l of [...volmgr, ...watch]) assert.doesNotMatch(l, /^\d{4}-/, at);
        assert.equal(fs.facts.processes.find(p => /diskwatch/.test(p.command)).user, 'nasd', at);
        assert.ok(!FS.nodeAt(fs, ['etc', 'cron.d']), `${at}: the NAS has no cron.d`);
    });
});

// ---------------------------------------------------------------------------------------------
// Accounts and groups
// ---------------------------------------------------------------------------------------------

/** One command's output, from the home folder. */
const sh = (row, line, opts = NIGHT) => SH.run(line, SH.enter(row, null).state, row, null, opts).lines.map(l => l.map(x => x.text).join('')).join('\n');
const etc = (fs, name) => FS.nodeAt(fs, ['etc', name]).lines.map(l => l.split(':'));

for (const kind of Object.keys(KINDS)) {
    test(`${kind}: id, id -G and /etc/group give one number for each group`, () => {
        for (const row of rowsOf(kind).filter(r => r.session.access !== 'admin')) {
            const number = Object.fromEntries(etc(FS.fsFor(row, null, NIGHT), 'group').map(l => [l[0], l[2]]));
            const named = [...sh(row, 'id').split('groups=')[1].matchAll(/(\d+)\(([^)]+)\)/g)];
            // The door controller's accounts are in their own group only
            assert.ok(named.length > (kind === 'door_controller' ? 0 : 1), row.id);
            for (const [, gid, g] of named) assert.equal(gid, number[g], `${row.id}: ${g}`);
            assert.deepEqual(sh(row, 'id -G').split(' '), sh(row, 'id -Gn').split(' ').map(g => number[g]), row.id);
            assert.equal(sh(row, 'id -g'), number[row.session.username], row.id);
        }
    });
}

for (const kind of Object.keys(KINDS)) {
    test(`${kind}: an account named like the kind's own user or group takes its numbers, and no name is listed twice`, () => {
        const usual = FS.fsFor(kindRow(kind, 0), null, NIGHT);
        for (const name of KINDS[kind].accounts) for (const access of [undefined, 'admin']) {
            const row = kindRow(kind, 0, { session: { username: name, displayName: 'Jo Vale', ...(access ? { access } : {}) } });
            const fs = FS.fsFor(row, null, NIGHT);
            const passwd = etc(fs, 'passwd');
            const group = etc(fs, 'group');
            for (const list of [passwd, group]) assert.equal(new Set(list.map(l => l[0])).size, list.length, `${name}: a name twice`);
            const line = passwd.find(l => l[0] === name);
            const service = etc(usual, 'passwd').find(l => l[0] === name);
            const own = etc(usual, 'group').find(l => l[0] === name);
            if (service) assert.deepEqual([line[2], line[3], line[5]], [service[2], service[3], service[5]], name);
            if (own) assert.equal(line[3], own[2], name);
            assert.ok(!group.find(l => l[0] === name)[3].split(',').includes(name), `${name}: a member of its own group`);
            if (access) continue;
            assert.match(sh(row, 'id'), new RegExp(`^uid=${line[2]}\\(${name}\\) gid=${line[3]}\\(${name}\\) groups=${line[3]}\\(${name}\\)`));
            assert.equal(sh(row, 'echo $HOME'), line[5]);
            assert.equal(sh(row, 'pwd'), line[5]);
            assert.match(sh(row, 'ls -a'), /\.bashrc/);
            // Still in the groups the service user was in
            for (const g of group.filter(l => l[3].split(',').includes(name))) assert.ok(sh(row, 'id -Gn').split(' ').includes(g[0]), g[0]);
            // The groups the service user was in take the account in its place
            if (service) for (const g of etc(usual, 'group').filter(l => l[3].split(',').includes(name))) assert.ok(group.find(l => l[0] === g[0])[3].split(',').includes(name), g[0]);
        }
    });
}

// ---------------------------------------------------------------------------------------------
// The till's days
// ---------------------------------------------------------------------------------------------

const DAY = 86400000;
const till = (row, when) => FS.fsFor(row, null, { env: { when } });
const spoolDates = (fs) => FS.nodeAt(fs, ['var', 'spool', 'tallowgate']).children.map(f => f.name.slice(9, 19));
const posdLog = (fs) => FS.nodeAt(fs, ['var', 'log', 'tallowgate', 'posd.log']).lines;

test('till: today\'s receipts whenever up since before opening, yesterday\'s only when it was up then; the log agrees', () => {
    const seen = { beforeOpening: 0, afterOpening: 0 };
    // Four weeks with no holiday, so every row passes through its boot day
    for (const row of rowsOf('till')) for (let i = 0; i < 28; i++) {
        const now = Date.UTC(2027, 1, 1, 22) + i * DAY;
        const iso = (t) => new Date(t).toISOString().slice(0, 10);
        const fs = till(row, `${iso(now)} 22:00`);
        const boot = now - fs.facts.uptimeSeconds * 1000;
        const opening = (t) => Date.parse(`${iso(t)}T${new Date(t).getUTCDay() === 0 ? '10:00' : '08:30'}:00Z`);
        const want = [now - DAY, now].filter(t => boot < opening(t)).map(iso);
        assert.deepEqual(spoolDates(fs), want, `${row.id} ${iso(now)} booted ${new Date(boot).toISOString()}`);
        for (const t of [now - DAY, now]) {
            assert.equal(posdLog(fs).some(l => l.startsWith(iso(t)) && /shift opened/.test(l)), want.includes(iso(t)), `${row.id} ${iso(t)} log`);
        }
        for (const l of posdLog(fs)) assert.ok(Date.parse(`${l.slice(0, 19).replace(' ', 'T')}Z`) >= boot, `before the boot: ${l}`);
        if (iso(boot) === iso(now - DAY)) seen[boot < opening(now - DAY) ? 'beforeOpening' : 'afterOpening']++;
    }
    assert.ok(seen.beforeOpening && seen.afterOpening, JSON.stringify(seen));
});

test('bank holidays are worked out, Easter and substitute days included', () => {
    const days = (y) => SM.bankHolidays(y).map(d => new Date(d * DAY).toISOString().slice(5, 10)).sort();
    assert.deepEqual(days(2022), ['01-03', '04-15', '04-18', '05-02', '05-30', '08-29', '12-26', '12-27']);
    assert.deepEqual(days(2026), ['01-01', '04-03', '04-06', '05-04', '05-25', '08-31', '12-25', '12-28']);
    assert.deepEqual(days(2027), ['01-01', '03-26', '03-29', '05-03', '05-31', '08-30', '12-27', '12-28']);
    assert.deepEqual(days(2038), ['01-01', '04-23', '04-26', '05-03', '05-31', '08-30', '12-27', '12-28']);
    assert.ok(SM.isBankHoliday(Date.UTC(2027, 2, 29) / DAY));
    assert.ok(!SM.isBankHoliday(Date.UTC(2027, 2, 30) / DAY));
});

test('till: closed on 25 December, Sunday hours on a bank holiday', () => {
    // Every row, on days after each date so that some were up at its opening
    const check = (date, rowsUp) => {
        let up = 0;
        for (const row of rowsOf('till')) {
            const fs = till(row, `${date} 22:00`);
            const file = FS.nodeAt(fs, ['var', 'spool', 'tallowgate', `receipts-${date}.log`]);
            const day = posdLog(fs).filter(l => l.startsWith(date) && /shift opened|sync:|end of day/.test(l));
            if (date.endsWith('12-25')) {
                assert.equal(file, null, `${row.id} ${date}`);
                assert.deepEqual(day, [], `${row.id} ${date}`);
                up++;
            } else if (file) {
                up++;
                for (const l of file.lines.slice(1)) assert.ok(l >= '10:00' && l < '16:00', `${row.id} ${date}: ${l}`);
                assert.equal(day.length, 3);
            }
        }
        assert.ok(up >= rowsUp, `${date}: ${up}`);
    };
    for (const date of ['2026-12-25', '2027-12-25', '2026-12-28', '2027-03-26', '2027-03-29', '2027-05-03', '2027-08-30']) check(date, 6);
});

test('till: the price list is dated by the log\'s last price-list update', () => {
    let n = 0;
    for (const row of rowsOf('till')) for (let i = 0; i < 28; i += 3) for (const time of ['07:00', '15:00']) {
        const now = Date.UTC(2027, 1, 1) + i * DAY + Number(time.slice(0, 2)) * 3600000;
        const fs = till(row, `${new Date(now).toISOString().slice(0, 10)} ${time}`);
        const last = posdLog(fs).filter(l => /price list updated/.test(l)).pop();
        if (!last) continue;
        const plu = FS.nodeAt(fs, ['var', 'lib', 'tallowgate', 'plu.csv']);
        assert.equal(plu.age, (now - Date.parse(`${last.slice(0, 19).replace(' ', 'T')}Z`)) / 1000, `${row.id} ${last}`);
        n++;
    }
    assert.ok(n > 100, String(n));
});

test('till: a day\'s receipt numbers are the same whichever day they are read', () => {
    let n = 0;
    for (const row of rowsOf('till')) {
        const seen = new Map();
        for (let i = 0; i < 20; i++) {
            const fs = till(row, `${new Date(Date.UTC(2026, 11, 18) + i * DAY).toISOString().slice(0, 10)} 22:00`);
            for (const f of FS.nodeAt(fs, ['var', 'spool', 'tallowgate']).children) {
                if (seen.has(f.name)) { assert.deepEqual(f.lines, seen.get(f.name), `${row.id} ${f.name}`); n++; }
                seen.set(f.name, f.lines);
            }
        }
    }
    assert.ok(n > 100, String(n));
});

test('till: stamps are VAT exempt, not zero rated', () => {
    let n = 0;
    for (const row of rowsOf('till')) {
        const plu = FS.nodeAt(till(row, '2027-02-03 12:00'), ['var', 'lib', 'tallowgate', 'plu.csv']).lines;
        for (const l of plu.filter(x => /stamp/.test(x))) { assert.match(l, /,exempt$/); n++; }
    }
    assert.ok(n > 0);
});

test('till: the made-up product is Tallowgate POS, in its files, paths and processes', () => {
    everyCase('till', (fs) => {
        const all = JSON.stringify([fs.root, fs.facts]);
        assert.doesNotMatch(all, new RegExp(['harb', 'ou?r'].join(''), 'i'));
        assert.match(all, /Tallowgate POS/);
        assert.ok(fs.facts.processes.some(p => p.command.startsWith('/opt/tallowgate/bin/posd ')));
    });
});

// ---------------------------------------------------------------------------------------------
// The words that choose the NAS and the door controller
// ---------------------------------------------------------------------------------------------

// [row, kind]: every row that is not a NAS or door controller gives what origin/main gives it
const NAS_DOOR_WORDS = [
    [{ name: 'Office NAS' }, 'nas'],
    [{ name: 'NAS-2' }, 'nas'],
    [{ name: 'Backup storage box' }, 'nas'],
    [{ name: 'Spare box', host: 'nas01' }, 'nas'],
    [{ name: 'Office NAS', kind: 'pc' }, 'file_server'],
    [{ name: 'Box', host: 'nas-3', kind: 'pc' }, 'file_server'],
    [{ name: 'NAS web server' }, 'web_server'],
    [{ name: 'NAS camera' }, 'camera'],
    [{ name: 'NAS router' }, 'router'],
    [{ name: 'Spare box', host: 'cam-nas-2' }, 'camera'],
    [{ name: 'Storage' }, 'file_server'],
    [{ name: 'Office file share' }, 'file_server'],
    [{ name: 'Nasreen laptop' }, 'office_pc'],
    // NAS words count only in the first three words of the name or label
    [{ name: 'Spare box beside the NAS' }, 'file_server'],
    [{ name: 'Door controller' }, 'door_controller'],
    [{ name: 'Access control panel' }, 'door_controller'],
    [{ name: 'Door card readers' }, 'door_controller'],
    [{ name: 'Badge reader hub' }, 'door_controller'],
    [{ name: 'ACS-1' }, 'door_controller'],
    [{ name: 'Spare box', host: 'doorctl-2' }, 'door_controller'],
    [{ name: 'Door controller', kind: 'pc' }, 'office_pc'],
    [{ name: 'Front door camera' }, 'camera'],
    [{ name: 'Door entry camera' }, 'camera'],
    [{ name: 'Network access control' }, 'unknown'],
    [{ name: 'Network access control server' }, 'unknown'],
    [{ name: 'Till card reader' }, 'till'],
    [{ name: 'Card reader' }, 'unknown'],
    [{ name: 'Door controller web server' }, 'web_server'],
    [{ name: 'Door controller router' }, 'router'],
    [{ name: 'Access control records' }, 'door_controller'],
    // Door words count only in the first three words too
    [{ name: 'Laptop by the door controller' }, 'office_pc'],
    [{ name: 'Records kept near the access panel' }, 'database']
];

test('the words that choose a NAS or a door controller, and the rows that stay what they were', () => {
    for (const [row, kind] of NAS_DOOR_WORDS) assert.equal(SM.kindFor({ kind: 'device', ...row }), kind, JSON.stringify(row));
});

test('port 445 alone: a NAS is Linux, a file share or a box with no kind word stays Windows', () => {
    const row = (name, product) => ({ id: 'smb_only', host: 'HOST-01', kind: 'device', name, address: '10.20.1.9', scanned: true,
        services: [{ name: 'smb', port: 445, ...(product ? { product } : {}) }] });
    for (const r of [row('Office file share'), row('Spare box'), row('Unit 7', 'Marsh Share')]) assert.equal(FS.systemOf(r), 'windows', r.name);
    assert.equal(FS.systemOf(row('Box 3', 'Cobblestack NAS')), 'linux');
});

// ---------------------------------------------------------------------------------------------
// The door controller's days
// ---------------------------------------------------------------------------------------------

const at = (fs, p) => FS.nodeAt(fs, p.split('/'));
const dayOfStamp = (l) => Date.parse(`${l.slice(0, 10)}T00:00:00Z`) / DAY;
const tOf = (l) => Date.parse(`${l.slice(0, 19).replace(' ', 'T')}Z`) / 1000;
const weekdayOf = (abs) => new Date(abs * DAY).getUTCDay();
const DOOR_LOGS = ['var/log/doorward/doorwardd.log', 'var/log/doorward/events.log'];
// Every row on every day from 14 December 2026 to 10 January 2027 (Christmas and New Year), at 07:00 and 22:00, and the usual variants
function doorCases(fn) {
    const opts = [...Object.values(VARIANTS)];
    for (let i = 0; i < 28; i++) for (const time of ['07:00', '22:00']) opts.push({ env: { when: `${new Date(Date.UTC(2026, 11, 14) + i * DAY).toISOString().slice(0, 10)} ${time}` } });
    for (const row of rowsOf('door_controller')) for (const o of opts) fn(FS.fsFor(row, null, o), row, o);
}

test('door_controller: no door events on weekends or bank holidays; door 1 by card only before 08:30; held open over 30 s', () => {
    const seen = { held: 0, early: 0, office: 0, days: 0 };
    doorCases((fs, row, o) => {
        const when = o.env?.when || 'none';
        const listed = new Set(at(fs, 'etc/doorward/holidays.conf').lines.filter(l => /^\d/.test(l)).map(l => l.slice(0, 10)));
        const daemon = at(fs, DOOR_LOGS[0]).lines;
        const events = at(fs, DOOR_LOGS[1]).lines;
        for (const l of [...daemon, ...events]) {
            if (!/^\d{4}-/.test(l)) continue;
            const abs = dayOfStamp(l);
            const time = l.slice(11, 19);
            if (/door \d|office hours/.test(l)) {
                assert.ok(weekdayOf(abs) >= 1 && weekdayOf(abs) <= 5, `${row.id} ${when}: a weekend: ${l}`);
                assert.ok(!SM.isBankHoliday(abs) && !listed.has(l.slice(0, 10)), `${row.id} ${when}: a bank holiday: ${l}`);
                seen.office++;
            } else if (/clock checked/.test(l)) assert.ok(time >= '12:00:00' && time < '12:01:00', l);
            if (/door 1 opened by card/.test(l)) { assert.ok(time >= '08:00:00' && time < '08:30:00', `${row.id} ${when}: ${l}`); seen.early++; }
            assert.doesNotMatch(l, /door 1 opened by exit button|door 1 held/, l);
            const held = /held open (\d+) s/.exec(l);
            if (held) {
                assert.ok(+held[1] > 30 && +held[1] <= 75, l);
                // The button that opened it, that many seconds before
                const opener = events.find(x => tOf(x) === tOf(l) - +held[1]);
                assert.ok(opener && opener.includes(`door ${l.split('door ')[1].split(' ')[0]} opened`), `${row.id} ${when}: ${l}`);
                seen.held++;
            }
            if (/office hours began/.test(l)) {
                // Unlocked at 08:30, or at the start if the panel started later that morning, then locked at 17:30
                assert.ok(time === '08:30:00' || daemon.some(x => /starting/.test(x) && x.slice(0, 10) === l.slice(0, 10)), l);
                const shut = daemon.find(x => x.startsWith(`${l.slice(0, 10)} 17:30:00`));
                if (o.env && Date.parse(`${o.env.when.slice(0, 10)}T${o.env.when.slice(11, 16)}:00Z`) / 1000 > tOf(l) + 9 * 3600) assert.ok(shut, `${row.id} ${when}: not locked: ${l}`);
                seen.days++;
            }
        }
    });
    assert.ok(seen.held > 20 && seen.early > 100 && seen.days > 100, JSON.stringify(seen));
});

test('door_controller: holidays.conf lists this year\'s and next year\'s bank holidays, named as gov.uk names them', () => {
    const listOf = (when) => at(FS.fsFor(kindRow('door_controller', 0), null, { env: { when } }), 'etc/doorward/holidays.conf').lines.filter(l => /^\d/.test(l));
    const names = (list, y) => list.filter(l => l.startsWith(`${y}-`)).map(l => `${l.slice(5, 10)} ${l.slice(12)}`);
    const list2022 = listOf('2022-06-01 10:00');
    assert.deepEqual(names(list2022, 2022), ['01-03 New Year\'s Day (substitute day)', '04-15 Good Friday', '04-18 Easter Monday', '05-02 Early May bank holiday',
        '05-30 Spring bank holiday', '08-29 Summer bank holiday', '12-26 Boxing Day', '12-27 Christmas Day (substitute day)']);
    assert.deepEqual(names(list2022, 2023).slice(-2), ['12-25 Christmas Day', '12-26 Boxing Day']);
    assert.deepEqual(names(listOf('2020-03-01 10:00'), 2020).slice(-2), ['12-25 Christmas Day', '12-28 Boxing Day (substitute day)']);
    const list2027 = listOf('2027-01-01 10:30');
    assert.deepEqual(names(list2027, 2027).slice(-2), ['12-27 Christmas Day (substitute day)', '12-28 Boxing Day (substitute day)']);
    assert.deepEqual(names(list2027, 2028)[0], '01-03 New Year\'s Day (substitute day)');
    for (const y of [2027, 2028]) assert.deepEqual(list2027.filter(l => l.startsWith(`${y}-`)).map(l => dayOfStamp(l)), SM.bankHolidays(y).slice().sort((a, b) => a - b));
    assert.deepEqual(at(FS.fsFor(kindRow('door_controller', 0), null, {}), 'etc/doorward/holidays.conf').lines.filter(l => /^\d/.test(l)), []);
});

test('door_controller: no door code, card number, person or room in its files; the card list is the service account\'s alone', () => {
    const people = /\b(Jo|Vale|Priya|Natarajan|Tomasz|Wrona|Bea|Osei)\b/;
    doorCases((fs, row) => {
        for (const { path, node } of files(fs.root)) {
            if (!KINDS.door_controller.own.test(path.join('/'))) continue;
            for (const l of node.lines) {
                const bare = l.replace(/\d{4}-\d\d-\d\d|\d\d:\d\d(:\d\d)?|\d+\.\d+\.\d+/g, '');
                assert.doesNotMatch(bare, /\d{3,}/, `${path.join('/')}: ${l}`);
                assert.doesNotMatch(l, people, l);
                assert.doesNotMatch(l, /\b(room|office \d|code|pin|badge \d|card \d|user)\b/i, `${path.join('/')}: ${l}`);
            }
        }
        const cards = at(fs, 'var/lib/doorward/cards.db');
        assert.deepEqual([cards.lines, cards.owner, cards.mode], [[], 'doorward', '-rw-------'], row.id);
    });
    const plain = kindRow('door_controller', 0);
    assert.match(sh(plain, 'cat /var/lib/doorward/cards.db'), /Permission denied/);
    assert.match(sh(plain, 'ls /var/lib/doorward'), /Permission denied/);
});

// ---------------------------------------------------------------------------------------------
// NAS and door controller: a machine booted yesterday (before or after the office opens) or weeks ago
// ---------------------------------------------------------------------------------------------

const BOOT_LOGS = { nas: ['var/log/cobblestack/volmgrd.log', 'volmgrd', /starting/], door_controller: ['var/log/doorward/doorwardd.log', 'doorwardd', /starting/] };
for (const kind of ['nas', 'door_controller']) {
    test(`${kind}: the logs, process start and file dates agree for a machine booted yesterday or weeks ago`, () => {
        const seen = { yesterdayEarly: 0, yesterdayLate: 0, weeks: 0 };
        const [logPath, prog, startRe] = BOOT_LOGS[kind];
        for (const row of rowsOf(kind)) for (let i = 0; i < 28; i++) for (const time of ['07:00', '10:00', '22:00']) {
            const now = Date.UTC(2027, 1, 1) / 1000 + i * 86400 + Number(time.slice(0, 2)) * 3600;
            const iso = (t) => new Date(t * 1000).toISOString().slice(0, 19).replace('T', ' ');
            const fs = FS.fsFor(row, null, { env: { when: `${iso(now).slice(0, 10)} ${time}` } });
            const boot = now - fs.facts.uptimeSeconds;
            const at2 = `${row.id} ${iso(now)} booted ${iso(boot)}`;
            const bootDay = Math.floor(boot / 86400);
            const nowDay = Math.floor(now / 86400);
            if (nowDay - bootDay === 1) seen[(boot % 86400) < 8.5 * 3600 ? 'yesterdayEarly' : 'yesterdayLate']++;
            else if (nowDay - bootDay >= 14) seen.weeks++;
            // No line of the kind's own logs before the boot or after now; the start line, where the log still holds it, at the daemon's start
            const own = files(fs.root).filter(f => KINDS[kind].own.test(f.path.join('/')) && /\.log$/.test(f.node.name));
            for (const { node } of own) for (const l of node.lines) {
                assert.ok(tOf(l) >= boot && tOf(l) <= now - 60, `${at2}: ${l}`);
            }
            const log = at(fs, logPath).lines;
            const startLine = log.find(l => startRe.test(l));
            const proc = fs.facts.processes.find(p => p.command.includes(`/bin/${prog} `));
            const p = new Date((boot + 5) * 1000);
            const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][p.getUTCMonth()];
            assert.equal(proc.start, now - (boot + 5) < 86400 ? iso(boot + 5).slice(11, 16) : `${month}${String(p.getUTCDate()).padStart(2, '0')}`, at2);
            // The NAS's volume manager log runs from the boot; the door panel's is rotated each week
            const kept = kind === 'nas' || boot + 5 >= (nowDay - 6) * 86400;
            assert.equal(!!startLine, kept, `${at2}: start line`);
            if (startLine) assert.equal(tOf(startLine), boot + 5, at2);
            // Each day since the boot that has had its noon: a clock check (door) or a space check (NAS)
            for (let d = Math.max(bootDay + (kind === 'nas' ? 1 : 0), nowDay - 6); d <= nowDay; d++) {
                const stamp = new Date(d * DAY).toISOString().slice(0, 10);
                const re = kind === 'nas' ? /space check/ : /clock checked/;
                if (now >= d * 86400 + 12 * 3600 + 120) assert.ok(log.some(l => l.startsWith(stamp) && re.test(l)), `${at2}: no ${re} on ${stamp}`);
            }
            if (kind === 'door_controller') {
                // The card list changed before the boot and after the install
                const cards = at(fs, 'var/lib/doorward/cards.db');
                assert.ok(cards.age > fs.facts.uptimeSeconds && cards.age <= at(fs, 'opt/doorward/VERSION').age, at2);
                // On the boot day, if it was an office day, door 1 was unlocked no earlier than the panel's start
                const w = weekdayOf(bootDay);
                const unlock = log.find(l => l.startsWith(iso(boot).slice(0, 10)) && /office hours began/.test(l));
                if (kept && w >= 1 && w <= 5 && !SM.isBankHoliday(bootDay)) {
                    assert.ok(unlock, `${at2}: no unlock on the boot day`);
                    assert.equal(tOf(unlock), Math.max(bootDay * 86400 + 8.5 * 3600, boot + 8), at2);
                }
            }
        }
        assert.ok(seen.yesterdayEarly && seen.yesterdayLate && seen.weeks, JSON.stringify(seen));
    });
}

// ---------------------------------------------------------------------------------------------
// `machineKind`: the mission says what the machine is
// ---------------------------------------------------------------------------------------------

const SETTABLE = SM.KINDS.map(k => k.id).filter(id => id !== 'unknown');

test('machineKind comes first, for pc and device rows alike', () => {
    for (const kind of ['pc', 'device']) for (const id of SETTABLE) {
        assert.equal(SM.kindFor({ kind, name: 'Office PC', machineKind: id }), id, `${kind} ${id}`);
    }
});

test('a machineKind that is not a kind is ignored and the guess stands', () => {
    for (const row of [{ kind: 'pc', name: 'Front till 2' }, { kind: 'device', name: 'Front till 2' }, { kind: 'device', name: 'Box' }]) {
        const guess = SM.kindFor(row);
        for (const machineKind of ['toaster', 'unknown', 'Till', '', 7, { till: true }, ['till'], null]) {
            assert.equal(SM.kindFor({ ...row, machineKind }), guess, JSON.stringify(machineKind));
        }
    }
});

test('a session on a pc row with machineKind till is a till, and the mission\'s account works', () => {
    const row = { id: 'till_pc', kind: 'pc', name: 'Front till 2', host: 'till-02', machineKind: 'till', scanned: true,
        services: [{ name: 'ssh', port: 22, product: 'Remote sign-in', version: '2.0' },
            { name: 'pos', port: 8443, product: 'Tallowgate POS', version: '3.1' }],
        session: { username: 'tillop', displayName: 'Till operator', via: 'technique' } };
    assert.equal(FS.fsFor(row, null, NIGHT).kind, 'till');
    assert.match(sh(row, 'cat /etc/group'), /^pos:x:105:.*\btillop\b/m);
    assert.match(sh(row, 'ls /opt/tallowgate'), /VERSION/);
    assert.match(sh(row, 'ls -l /var/spool/tallowgate'), /pos\s+pos\s.*receipts-2026-12-31\.log/);
    assert.match(sh(row, 'id'), /^uid=\d+\(tillop\) gid=\d+\(tillop\) groups=.*105\(pos\)/);
    assert.equal(sh(row, 'echo $HOME'), '/home/tillop');
    assert.equal(sh(row, 'pwd'), '/home/tillop');
    assert.match(sh(row, 'ls -a'), /\.bashrc/);
    // The console passes the PC's desktop list; the till has the Desktop folder like any other machine
    const desk = { ...NIGHT, desktop: { items: [{ id: 'n1', type: 'notes', name: 'Cash up' }], settled: true } };
    assert.match(sh(row, 'ls', desk), /Desktop/);
    assert.match(sh(row, 'ls Desktop', desk), /Cash/);
});

test('the Ruby list, the schema definition and KINDS name the same kinds', () => {
    const root = join(here, '../..');
    const rubyList = (name) => new RegExp(`${name} = %w\\[([^\\]]*)\\]`)
        .exec(readFileSync(join(root, 'lib/break_escape/network_model.rb'), 'utf8'))[1].trim().split(/\s+/);
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
    const uses = [];
    const walk = (node) => {
        if (node === null || typeof node !== 'object') return;
        if (node.machineKind && node !== schema.definitions) uses.push(node.machineKind);
        Object.values(node).forEach(walk);
    };
    walk(schema);
    assert.equal(uses.length, 2);
    for (const use of uses) assert.equal(use.$ref, '#/definitions/machineKind');
    for (const list of [rubyList('MACHINE_KINDS'), schema.definitions.machineKind.enum]) assert.deepEqual([...list].sort(), [...SETTABLE].sort());
    // Which kinds are not Linux only: the Ruby constant and `systems` agree
    for (const k of SM.KINDS) assert.ok(k.systems.join() === 'linux' || k.systems.join() === 'linux,windows', k.id);
    assert.deepEqual(rubyList('MACHINE_KINDS_ANY_SYSTEM').sort(), SETTABLE.filter(id => SM.KINDS.find(k => k.id === id).systems.length > 1).sort());
});

// A set kind built for one system decides the system, scanned or not
const LINUX_ONLY = SETTABLE.filter(id => SM.KINDS.find(k => k.id === id).systems.length === 1);
const tillPc = (over = {}) => ({ id: 'till_pc', kind: 'pc', name: 'Front till 2', host: 'till-02', machineKind: 'till',
    session: { username: 'tillop', displayName: 'Till operator', via: 'technique' }, ...over });

test('an unscanned till pc with machineKind is Linux, with the till\'s home, files and processes', () => {
    for (const row of [tillPc(), tillPc({ scanned: true, services: [{ name: 'pos', port: 8443 }] })]) {
        assert.equal(FS.systemOf(row), 'linux');
        const fs = FS.fsFor(row, null, NIGHT);
        assert.equal(fs.system, 'linux');
        assert.equal(`/${fs.home.join('/')}`, '/home/tillop');
        assert.match(sh(row, 'ls /opt/tallowgate'), /VERSION/);
        assert.ok(fs.facts.processes.some(p => /\bposd\b/.test(p.command)));
    }
});

test('a scan never changes the system of a row with a set kind', () => {
    const scans = [[], [{ name: 'ssh', port: 22 }], [{ name: 'msrpc', port: 135 }], [{ name: 'smb', port: 445 }],
        [{ name: 'rdp', port: 3389 }], [{ name: 'pos', port: 8443 }]];
    for (const kind of ['pc', 'device']) for (const machineKind of LINUX_ONLY) {
        const row = { id: 'x', kind, name: 'Box', machineKind };
        assert.equal(FS.systemOf(row), 'linux', `${kind} ${machineKind}`);
        for (const services of scans) assert.equal(FS.systemOf({ ...row, scanned: true, services }), 'linux', `${kind} ${machineKind}`);
    }
});

test('an office_pc set on a Windows-named row stays Windows; a Linux-only kind does not', () => {
    const row = { id: 'x', kind: 'pc', name: 'Windows office PC', machineKind: 'office_pc' };
    assert.equal(FS.systemOf(row), 'windows');
    assert.equal(FS.systemOf({ ...row, machineKind: 'till' }), 'linux');
});

test('the sessions table gives an unscanned till the Linux type, as the shell does', () => {
    const typeOf = (row) => JSON.stringify(FC.sessions({ networks: [{ id: 'lan', hosts: [row] }] }));
    const row = tillPc({ responding: true });
    const linux = typeOf(tillPc({ responding: true, machineKind: undefined, name: 'Linux box' }));
    const windows = typeOf(tillPc({ responding: true, machineKind: undefined, name: 'Windows box' }));
    const type = (out) => /shell [^"]*(linux|windows)/i.exec(out)?.[0];
    assert.ok(type(linux) && type(windows) && type(linux) !== type(windows), `${linux}\n${windows}`);
    assert.equal(type(typeOf(row)), type(linux));
    assert.equal(FS.systemFor(row), FS.systemOf(row));
});

// A sign-in PC with the NAS or door controller kind set, as a mission writes it
const SET_PCS = {
    nas: { account: 'nasop', name: 'Stock storage box', host: 'nas-01', conf: '/etc/cobblestack/volumes.conf', opt: '/opt/cobblestack',
        user: 'nasd', processes: [/volmgrd/, /diskwatch/] },
    door_controller: { account: 'doorop', name: 'Back door reader', host: 'door-ctl-01', conf: '/etc/doorward/doorward.conf', opt: '/opt/doorward',
        user: 'doorward', processes: [/doorwardd/, /readerbus/, /doorio/] }
};
const setPc = (kind, over = {}) => {
    const k = SET_PCS[kind];
    return { id: `${kind}_pc`, kind: 'pc', name: k.name, host: k.host, machineKind: kind, session: { username: k.account, via: 'technique' }, ...over };
};
const ownFilesThere = (row, k) => {
    const fs = FS.fsFor(row, null, NIGHT);
    for (const p of [k.conf, `${k.opt}/VERSION`]) assert.ok(FS.nodeAt(fs, p.slice(1).split('/')), `${row.id}: ${p}`);
    for (const re of k.processes) assert.ok(fs.facts.processes.some(p => re.test(p.command)), `${row.id}: ${re}`);
    assert.ok(fs.facts.processes.some(p => p.user === k.user), `${row.id}: no ${k.user} process`);
    assert.match(sh(row, 'cat /etc/passwd'), new RegExp(`^${k.user}:`, 'm'));
};

for (const [kind, k] of Object.entries(SET_PCS)) {
    test(`${kind}: a pc with machineKind is Linux with the mission's account, unscanned and scanned`, () => {
        for (const row of [setPc(kind), setPc(kind, { scanned: true, services: [{ name: 'smb', port: 445 }] })]) {
            assert.equal(FS.systemOf(row), 'linux');
            const fs = FS.fsFor(row, null, NIGHT);
            assert.deepEqual([fs.kind, fs.system, `/${fs.home.join('/')}`], [kind, 'linux', `/home/${k.account}`]);
            assert.match(sh(row, 'id'), new RegExp(`^uid=\\d+\\(${k.account}\\) `));
            assert.equal(sh(row, 'pwd'), `/home/${k.account}`);
            const desk = { ...NIGHT, desktop: { items: [{ id: 'n1', type: 'notes', name: 'Cash up' }], settled: true } };
            // A NAS and a door controller have no screen: their list is ~/files
            const dir = ['nas', 'door_controller'].includes(kind) ? 'files' : 'Desktop';
            assert.match(sh(row, 'ls', desk), new RegExp(`^${dir}\\b`, 'm'));
            assert.match(sh(row, `ls ${dir}`, desk), /Cash/);
            ownFilesThere(row, k);
        }
    });

    test(`${kind}: admin on the set pc keeps the kind's files`, () => {
        ownFilesThere(setPc(kind, { session: { username: `${k.account}adm`, access: 'admin', via: 'technique' } }), k);
    });
}

test('door_controller: only admin on the set pc can read /var/lib/doorward', () => {
    const admin = setPc('door_controller', { session: { username: 'dooradm', access: 'admin', via: 'technique' } });
    assert.match(sh(setPc('door_controller'), 'ls /var/lib/doorward'), /Permission denied/);
    assert.match(sh(admin, 'ls /var/lib/doorward'), /cards\.db/);
    assert.equal(sh(admin, 'file /var/lib/doorward/cards.db'), '/var/lib/doorward/cards.db: data');
});

// The scan and the files agree: a scanned program that is the kind's own product gives its version, and nothing twice
const OWN = {
    till: { folder: 'tallowgate', main: 'posd', products: ['Tallowgate POS', 'Tallowgate'], port: 8443, made: /^4\./ },
    nas: { folder: 'cobblestack', main: 'volmgrd', products: ['Cobblestack', 'Cobblestack NAS'], port: 445, made: /^2\./ },
    door_controller: { folder: 'doorward', main: 'doorwardd', products: ['Doorward'], port: 8080, made: /^3\./ }
};
const ownRow = (kind, product, version, over = {}) => ({ id: `${kind}_v`, kind: 'pc', name: 'Box', host: 'box-1', machineKind: kind, scanned: true,
    services: [{ name: 'ssh', port: 22 }, { name: 'panel', port: OWN[kind].port, product, ...(version ? { version } : {}) }],
    session: { username: 'sam', via: 'technique' }, ...over });
const textAt = (fs, p) => FS.nodeAt(fs, p.split('/')).lines.join('\n');
const versionFile = (fs, kind) => textAt(fs, `opt/${OWN[kind].folder}/VERSION`);
const dpkgOf = (fs, kind) => [...textAt(fs, 'var/log/dpkg.log').matchAll(new RegExp(`(?:installed|configure) (${OWN[kind].folder}\\S*):amd64 (\\S+)`, 'g'))].map(m => `${m[1]} ${m[2]}`);

for (const [kind, o] of Object.entries(OWN)) {
    test(`${kind}: the scanned version is the one in VERSION, the packages and the files; one set of processes; the port is ${o.main}'s`, () => {
        for (const product of o.products) {
            const fs = FS.fsFor(ownRow(kind, product, '9.4'), null, NIGHT);
            assert.equal(versionFile(fs, kind), `${product} 9.4`);
            assert.deepEqual([...new Set(dpkgOf(fs, kind))], [`${o.folder} 9.4`], product);
            assert.equal(dpkgOf(fs, kind).length, 2);
            const all = files(fs.root).map(f => f.node.lines.join('\n')).join('\n');
            assert.doesNotMatch(all, new RegExp(`${product} [2-4]\\.\\d`), product);
            const commands = fs.facts.processes.map(p => p.command);
            assert.ok(!commands.some(c => c.startsWith('/usr/sbin/') && c.includes(o.folder)), commands.join('\n'));
            const mains = fs.facts.processes.filter(p => p.command.includes(`/bin/${o.main}`));
            assert.equal(mains.length, 1);
            assert.equal(new Set(commands).size, commands.length);
            const sock = fs.facts.sockets.filter(s => s.port === o.port && s.state === 'LISTEN');
            assert.deepEqual(sock.map(s => [s.program, s.pid]), [[o.main, mains[0].pid]]);
            for (const e of ['etc', 'var/log', 'var/lib']) {
                const names = FS.nodeAt(fs, e.split('/')).children.map(c => c.name).filter(n => n.startsWith(o.folder));
                assert.ok(names.every(n => n === o.folder), `${e}: ${names}`);
            }
            const users = textAt(fs, 'etc/passwd').split('\n').filter(l => l.startsWith('_') && !l.startsWith('_apt:'));
            assert.deepEqual(users, []);
        }
    });

    test(`${kind}: unscanned, or scanned with no version, keeps the made-up version`, () => {
        const plain = versionFile(FS.fsFor(ownRow(kind, o.products[0], '9.4', { scanned: false }), null, NIGHT), kind);
        assert.match(plain.split(' ').pop(), o.made);
        const noVersion = versionFile(FS.fsFor(ownRow(kind, o.products[0]), null, NIGHT), kind);
        assert.equal(noVersion.split(' ').pop(), plain.split(' ').pop());
    });

    test(`${kind}: a scan showing a different product changes nothing of the kind's`, () => {
        const plain = FS.fsFor(ownRow(kind, o.products[0], '9.4', { scanned: false }), null, NIGHT);
        const other = FS.fsFor(ownRow(kind, 'Marsh Share', '9.4'), null, NIGHT);
        assert.equal(versionFile(other, kind), versionFile(plain, kind));
        assert.deepEqual(dpkgOf(other, kind), dpkgOf(plain, kind));
        assert.ok(other.facts.processes.some(p => p.command.startsWith('/usr/sbin/marsh-share')));
        assert.equal(other.facts.sockets.find(s => s.port === o.port).program, 'marsh-share');
    });
}

test('a till whose name or hostname ends in a number is that lane in every file and in ps', () => {
    const laneIn = (over) => {
        const fs = FS.fsFor(kindRow('till', 2, over), null, VARIANTS[Object.keys(VARIANTS)[0]]);
        const said = new Set();
        for (const { path, node } of files(fs.root)) {
            if (!path.join('/').includes('tallowgate')) continue;
            for (const l of node.lines || []) for (const m of l.matchAll(/(?:\blane |^number = |--lane )(\d+)/gi)) said.add(m[1]);
        }
        for (const p of fs.facts.processes) for (const m of String(p.command ?? p.cmd ?? '').matchAll(/--lane (\d+)/g)) said.add(m[1]);
        return [...said];
    };
    assert.deepEqual(laneIn({ name: 'Front till 2', host: 'till-07' }), ['2'], 'the name wins');
    assert.deepEqual(laneIn({ name: 'Front till', host: 'till-07' }), ['7'], 'else the hostname');
    const drawn = laneIn({ name: 'Front till', host: 'till' });
    assert.ok(drawn.length === 1 && +drawn[0] >= 1 && +drawn[0] <= 4, 'else a made-up one');
});

const nasRow = (services, over = {}) => ({ id: 'nas_r', kind: 'device', name: 'Office NAS', host: 'nas-01', scanned: true, services,
    session: { username: 'sam', via: 'technique' }, ...over });

test('a scanned product naming Windows or Microsoft makes a NAS-named row Windows, as the scan says', () => {
    for (const product of ['Windows file sharing', 'Microsoft file sharing']) {
        assert.equal(FS.systemOf(nasRow([{ name: 'smb', port: 445, product }], { name: 'Network storage' })), 'windows', product);
    }
    assert.equal(FS.systemOf(nasRow([{ name: 'smb', port: 445, product: 'Cobblestack' }])), 'linux');
});

const TWO = [{ name: 'ssh', port: 22 }, { name: 'http', port: 5000, product: 'Cobblestack Web', version: '2.6' }, { name: 'smb', port: 445, product: 'Cobblestack NAS' }];

test('two listeners of the kind\'s own product each have their own descriptor', () => {
    const row = nasRow(TWO, { session: { username: 'sam', access: 'admin' } });
    const out = SH.run('ss -tlnp', SH.enter(row, null).state, row, null, NIGHT).lines.map(l => l.map(x => x.text).join('')).join('\n');
    const held = [...out.matchAll(/"volmgrd",pid=(\d+),fd=(\d+)/g)].map(m => `${m[1]} ${m[2]}`);
    assert.equal(held.length, 2, out);
    assert.equal(new Set(held).size, 2, out);
});

test('with two matches the NAS takes the one on 445, the others the shortest name', () => {
    // The 445 product has no version: its name stands, with the other's version
    assert.equal(versionFile(FS.fsFor(nasRow(TWO), null, NIGHT), 'nas'), 'Cobblestack NAS 2.6');
    const door = ownRow('door_controller', 'Doorward Web Panel', '2.6');
    door.services.push({ name: 'api', port: 9000, product: 'Doorward', version: '3.9' });
    assert.equal(versionFile(FS.fsFor(door, null, NIGHT), 'door_controller'), 'Doorward 3.9');
});

test('a glob does not look inside a folder the account can\'t read', () => {
    const row = ownRow('door_controller', 'Doorward', '1.8', { session: { username: 'doorop' } });
    const state = SH.enter(row, null).state;
    for (const line of ['ls /var/lib/doorward/*', 'cat /var/lib/doorward/*', 'cat /var/lib/*/cards.db']) {
        const out = SH.run(line, state, row, null, NIGHT).lines.map(l => l.map(x => x.text).join('')).join('\n');
        assert.equal((out.match(/cards\.db/g) || []).length, (line.match(/cards\.db/g) || []).length, `${line}\n${out}`);
    }
    assert.match(SH.run('ls /opt/doorward/*', state, row, null, NIGHT).lines.map(l => l.map(x => x.text).join('')).join('\n'), /doorwardd/);
});
