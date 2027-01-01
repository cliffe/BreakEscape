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
        names: ['Front till 2', 'EPOS lane 1', 'Checkout', 'Café till'], services: [{ name: 'ssh', port: 22 }],
        programs: [['/opt/harbourpos/bin/posd', 'etc/harbourpos/lane.conf', 'var/log/harbourpos/posd.log'],
            ['/opt/harbourpos/bin/periphd', 'etc/harbourpos/lane.conf', 'var/log/harbourpos/periphd.log']],
        own: /^(etc\/harbourpos|etc\/cron\.d|var\/log\/harbourpos|var\/lib\/harbourpos|var\/spool\/harbourpos|opt\/harbourpos)\//
    },
    nas: {
        names: ['Office NAS', 'NAS-2', 'Network storage', 'Storage box'], services: [{ name: 'ssh', port: 22 }, { name: 'smb', port: 445 }],
        programs: [['/opt/cobblestack/bin/volmgrd', 'etc/cobblestack/volumes.conf', 'var/log/cobblestack/volmgrd.log'],
            ['/opt/cobblestack/bin/diskwatch', 'etc/cobblestack/volumes.conf', 'var/log/cobblestack/diskwatch.log']],
        own: /^(etc\/cobblestack\/|etc\/mdadm\/|etc\/smartd\.conf$|var\/log\/cobblestack\/|var\/lib\/cobblestack\/|opt\/cobblestack\/|srv\/share\/)/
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
    assert.equal(pick('Shop checkout'), 'till');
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

test('a product a new kind\'s words match keeps the settings its ports give it', () => {
    // "POS" in a product name picks the till for the machine, never for the program's own settings
    const row = { id: 'zq_pos', host: 'SHOP-WEB', kind: 'device', name: 'Shop website', scanned: true,
        services: [{ name: 'http', port: 80, product: 'Harbour POS Web', version: '2.1' }], session: { username: 'jo', displayName: 'Jo Vale' } };
    const fs = FS.fsFor(row, null, NIGHT);
    const conf = files(fs.root).find(f => f.path[0] === 'etc' && /\.conf$/.test(f.node.name) && f.node.lines[0].includes('Harbour POS Web'));
    assert.ok(conf && conf.node.lines.includes('document_root = /var/www/html'), JSON.stringify(conf?.node.lines));
});

test('till: receipts, the end-of-day totals and the price list agree; sales only in opening hours', () => {
    for (const row of rowsOf('till')) {
        const fs = FS.fsFor(row, null, NIGHT);
        const plu = FS.nodeAt(fs, ['var', 'lib', 'harbourpos', 'plu.csv']).lines;
        const posd = FS.nodeAt(fs, ['var', 'log', 'harbourpos', 'posd.log']).lines;
        for (const l of posd.filter(x => /price list/.test(x))) assert.match(l, new RegExp(`: ${plu.length - 1} items$`));
        const spool = FS.nodeAt(fs, ['var', 'spool', 'harbourpos']);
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
