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
const VARIANTS = { night: NIGHT, morning: MORNING, noclock: {} };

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
            assert.ok(named.length > 1, row.id);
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
            if (service) assert.ok(group.find(l => l[0] === 'dialout')[3].split(',').includes(name));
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
