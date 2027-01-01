// Looking round in the Console (CONTRACT_LOOK.md): the look commands, one post each, and check to run with `pc`.
// Run with: node test/js/network-terminal-look.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFixture, settle } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const tmp = mkdtempSync(join(tmpdir(), 'network-terminal-look-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
const copy = (f) => { mkdirSync(dirname(join(tmp, f)), { recursive: true }); writeFileSync(join(tmp, f), readFileSync(join(js, f), 'utf8')); };
const copyFolder = (rel) => {
    for (const name of readdirSync(join(js, rel))) {
        const sub = `${rel}/${name}`;
        if (statSync(join(js, sub)).isDirectory()) copyFolder(sub);
        else if (name.endsWith('.js')) copy(sub);
    }
};
copyFolder('minigames/network-view');
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js',
    'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js']) copy(f);
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const { TerminalRenderer } = await load('network-view-terminal.js');
const { offers: offersOf } = await load('view-controls.js');
const { commandFor } = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');
const LC = await load('local-console.js');
const { LOOK_NOTE, LOOK_FINE, fineLines } = await load('cli-gen/local-look.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const HOSTILE = '<img src=x onerror=alert(1)>\u202e\u001b[31m';
const LOOKS = {
    sudo: { via: 'sudo', shape: 'sudo_rule', rule: '(ALL) NOPASSWD: /usr/local/bin/dbctl', help: ['Usage: dbctl [start|stop|run FILE]'] },
    cron: { via: 'cron', shape: 'root_job', file: '/etc/cron.d/rota', job: '*/5 * * * * root /opt/rota/sync.sh', script: '/opt/rota/sync.sh', mode: '-rwxrwxr-x root frontdesk' },
    perms: { via: 'perms', shape: 'root_job', file: '/etc/cron.d/rota', job: '*/5 * * * * root /opt/rota/sync.sh', script: '/opt/rota/sync.sh', mode: '-rwxrwxrwx root root' },
    config: { via: 'config', shape: 'settings', file: '/etc/rota/db.conf' }
};
const WINDOWS_PERMS = { via: 'perms', shape: 'service_perms', service: 'BackupAgent', path: 'C:\\Program Files\\Backup\\agent.exe', acl: 'BUILTIN\\Users:(OI)(CI)(M)' };
const finding = (pc, extra = {}) => ({ id: `${pc}.this_machine.rule`, alias: 'f9', hostId: pc, service: 'this_machine', local: true,
    summary: 'Something here looks out of place. Test it to see what.', status: 'unconfirmed', kindHidden: true,
    needs: [{ kind: 'session', label: 'Linux PC', met: true }], ...extra });

let n = 0;
/** A Terminal in a shell on a PC. `mistake` is the look the machine has (or null), `found` what a look of `via` finds. */
function setup({ mistake = null, localLook = true, fail = false, windows = false, records = null, lines = undefined, session = {} } = {}) {
    LC.resetLocal();
    // pc-sessions.js sets the global on import: each test starts without another's sessions
    delete window.pcSessions;
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const t = { posts: [], sent: [], calls: [], records: [], root };
    const d = loadFixture('swept_hosts');
    const view = clone({ ...d.footholds[0], techniques: { local_misconfig: { name: 'Local misconfiguration', itemId: 'card_local_misconfig', worksOn: { class: 'misconfig' } } } });
    view.networks = [];
    if (localLook) view.localLook = true;
    const pc = view.hosts[0].id;
    t.pc = pc;
    Object.assign(view.hosts[0], { kind: 'pc', name: windows ? 'Windows PC' : 'Linux PC',
        session: { username: 'sam', displayName: 'Sam', ...(mistake ? { look: [mistake] } : {}), ...session } });
    window.ApiClient = {
        networkLook: async (id, via) => {
            t.posts.push([id, [...via]]);
            if (fail) { fail = false; throw new Error('offline'); }
            const hit = mistake && via.includes(mistake.via);
            return { success: true, looked: via, findings: hit ? [finding(id, lines ? { status: 'used', lines } : {})] : [] };
        },
        networkConfirm: async (foothold, body) => { t.sent.push(['confirm', foothold, body]); return { success: true, finding: finding(pc, { status: 'confirmed', kindHidden: false, class: 'misconfig' }) }; },
        networkTechnique: async (foothold, body) => {
            t.sent.push(['technique', foothold, body]);
            return { success: true, grant: 'session', session: { npcId: 'desk_admin', username: 'root', displayName: 'Desk administrator', via: 'technique', access: 'admin' } };
        }
    };
    window.fetch = async () => ({ ok: true, status: 200, json: async () => ({ contents: [], ...(records ? { records } : {}) }) });
    window.gameId = 1;
    const footholdId = `look_${(n += 1)}`;
    t.log = FMT.logFor(footholdId, { create: true });
    const offers = () => offersOf(view, {}).map(o => ({ ...o, command: commandFor(o, view) }));
    t.r = new TerminalRenderer({ loadRecords: async () => ({ openRecordsWindow: (o) => t.records.push(o) }) });
    t.r.mount(root, { perform: (o) => { t.calls.push(o); }, requestClose() {}, requestSkin: () => false });
    t.r.render(view, offers(), { footholdId });
    Object.assign(t, { view, footholdId });
    const input = root.querySelector('input');
    t.enter = async (text) => {
        input.value = text;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        for (let i = 0; i < 6; i++) await settle();
    };
    t.text = () => [...root.querySelectorAll('.network-term-line-out')].map(e => e.textContent).join('\n');
    t.shell = async () => { await t.enter('msfconsole'); await t.enter('sessions -i 1'); };
    /** What one shell line adds to the log. */
    t.run = async (line) => { const before = t.text().length; await t.enter(line); return t.text().slice(before); };
    return t;
}
const noted = (s) => s.includes(LOOK_NOTE);

const COMMANDS = {
    sudo: ['sudo -l'],
    cron: ['crontab -l', 'ls /etc/cron.d', 'cat /etc/cron.d/rota', 'grep root /etc/cron.d/rota', 'grep -r root /etc/cron.d',
        'grep -r root /etc'],
    perms: ['ls -l /opt/rota/sync.sh', 'ls -l /opt/rota', 'find /opt -writable', 'find /opt -perm -o+w'],
    config: ['cat /etc/rota/db.conf', 'head /etc/rota/db.conf', 'tail /etc/rota/db.conf', 'grep a /etc/rota/db.conf', 'grep -r a /etc/rota', 'less /etc/rota/db.conf']
};

for (const [via, commands] of Object.entries(COMMANDS)) {
    for (const command of commands) {
        test(`${via}: "${command}" posts once and shows the note on a machine with the mistake`, async () => {
            const t = setup({ mistake: LOOKS[via] });
            await t.shell();
            const first = await t.run(command);
            const mine = t.posts.filter(p => p[1].includes(via));
            assert.equal(mine.length, 1, first);
            assert.equal(mine[0][0], t.pc);
            assert.ok(noted(first), first);
            const again = await t.run(command);
            assert.equal(t.posts.filter(p => p[1].includes(via)).length, 1, 'sent once');
            assert.ok(!noted(again));
        });
    }
}

test('another mistake and a clean machine: the look is posted, no note', async () => {
    for (const mistake of [LOOKS.config, null]) {
        const t = setup({ mistake });
        await t.shell();
        for (const command of ['sudo -l', 'crontab -l', 'find / -writable']) assert.ok(!noted(await t.run(command)));
        assert.deepEqual(t.posts.map(p => p[1]), [['sudo'], ['cron'], ['perms']]);
        assert.ok(!t.text().includes('dbctl'));
    }
});

test('the machine agrees with the look from the first command', async () => {
    let t = setup({ mistake: LOOKS.sudo });
    await t.shell();
    assert.match(await t.run('sudo -l'), /NOPASSWD: \/usr\/local\/bin\/dbctl/);
    assert.match(await t.run('dbctl --help'), /Usage: dbctl/);
    assert.match(await t.run('sudo /usr/local/bin/dbctl --help'), /Usage: dbctl/);
    t = setup({ mistake: LOOKS.cron });
    await t.shell();
    assert.match(await t.run('ls -l /opt/rota/sync.sh'), /-rwxrwxr-x.*root\s+frontdesk/);
    assert.match(await t.run('cat /etc/cron.d/rota'), /\*\/5 \* \* \* \* root \/opt\/rota\/sync\.sh/);
    t = setup({ mistake: LOOKS.config, lines: ['user=rota', 'password=made-up-one'] });
    await t.shell();
    assert.match(await t.run('cat /etc/rota/db.conf'), /password=made-up-one/);
});

test('a failed post prints the output without the note and is tried again', async () => {
    const t = setup({ mistake: LOOKS.sudo, fail: true });
    await t.shell();
    const first = await t.run('sudo -l');
    assert.match(first, /NOPASSWD/);
    assert.ok(!noted(first));
    assert.ok(noted(await t.run('sudo -l')));
    assert.equal(t.posts.length, 2);
});

test('without localLook nothing new is printed or sent', async () => {
    const plain = setup({ localLook: false });
    await plain.shell();
    const dressed = setup({ localLook: false, mistake: LOOKS.sudo, records: { rows: [] } });
    await dressed.shell();
    // `records` is the desk's, not looking round's: it asks the desktop whatever the mission says
    const commands = ['sudo -l', 'crontab -l', 'ls -l /etc/cron.d', 'find /tmp -writable'];
    for (const t of [plain, dressed]) { t.out = []; for (const c of commands) t.out.push(await t.run(c)); }
    assert.deepEqual(dressed.out, plain.out);
    assert.equal(dressed.posts.length, 0);
    await dressed.run('records');
    assert.equal(dressed.records.length, 1);
    assert.equal(dressed.posts.length, 0);
});

test('records: the window when the PC has records, else an unknown command', async () => {
    let t = setup({ records: { title: 'Rota' } });
    await t.shell();
    await t.run('records');
    assert.equal(t.records.length, 1);
    assert.equal(t.records[0].pcId, t.pc);
    t = setup({});
    await t.shell();
    assert.match(await t.run('records'), /records: command not found|not found/);
    assert.equal(t.records.length, 0);
});

test('check, use, set SESSION and run on a local finding send pc and no foothold; the prompt turns admin', async () => {
    const t = setup({ mistake: LOOKS.sudo });
    await t.shell();
    await t.run('sudo -l');
    await t.enter('exit');
    await t.enter('use exploit/multi/local/setup_mistake_admin');
    await t.enter('show options');
    assert.match(t.text(), /SESSION/, t.text());
    assert.ok(!/RHOSTS/.test(t.text()), t.text());
    await t.enter('set SESSION 1');
    await t.enter('check');
    await t.enter('run');
    assert.deepEqual(t.sent, [
        ['confirm', null, { findingId: `${t.pc}.this_machine.rule`, pc: t.pc }],
        ['technique', null, { findingId: `${t.pc}.this_machine.rule`, itemId: 'card_local_misconfig', pc: t.pc }]
    ], t.text());
    assert.equal(t.calls.filter(o => o.action === 'use' || o.action === 'confirm').length, 0, 'nothing through the scene');
    await t.enter('sessions -i 1');
    assert.match(t.root.querySelector('.network-term-mark').textContent, /^root@.*#/);
});

test('hostile text in every look field stays text', async () => {
    const bad = (look) => Object.fromEntries(Object.entries(look).map(([k, v]) => [k,
        k === 'via' || k === 'shape' ? v : Array.isArray(v) ? [HOSTILE] : `${v}${HOSTILE}`]));
    for (const look of [...Object.values(LOOKS), WINDOWS_PERMS]) {
        const t = setup({ mistake: bad(look), windows: look === WINDOWS_PERMS, lines: [HOSTILE] });
        await t.shell();
        for (const c of ['sudo -l', 'dbctl --help', 'crontab -l', 'cat /etc/cron.d/rota', 'ls -l /opt/rota', 'cat /etc/rota/db.conf', 'schtasks', 'sc qc BackupAgent']) await t.run(c);
        assert.equal(t.root.querySelectorAll('img').length, 0);
        assert.ok(!/[\u202e\u001b]/.test(t.text()));
    }
});

test('Windows: icacls and sc qc on the service file are the perms look, schtasks the cron look', async () => {
    for (const command of ['icacls "C:\\Program Files\\Backup\\agent.exe"', 'sc qc BackupAgent']) {
        const t = setup({ mistake: WINDOWS_PERMS, windows: true });
        await t.shell();
        const out = await t.run(command);
        assert.deepEqual(t.posts.map(p => p[1]), [['perms']], out);
        assert.ok(noted(out), out);
        assert.match(out, command.startsWith('icacls') ? /Users:\(OI\)\(CI\)\(M\)/ : /BINARY_PATH_NAME\s+: C:\\Program Files\\Backup\\agent\.exe/);
    }
    const t = setup({ mistake: { ...LOOKS.cron, file: '', job: 'Rota sync', script: 'C:\\ProgramData\\rota\\sync.cmd' }, windows: true });
    await t.shell();
    const out = await t.run('schtasks');
    assert.match(out, /Rota sync/);
    assert.ok(noted(out), out);
});

// The real pc-sessions.js, filled from a login answer: get() leaves `look` out, so the Console must read localOf()
const { PcSessions } = await import(pathToFileURL(join(tmp, 'systems/pc-sessions.js')).href);
const PRINTED = {
    sudo: ['sudo -l', /NOPASSWD: \/usr\/local\/bin\/dbctl/],
    cron: ['cat /etc/cron.d/rota', /\*\/5 \* \* \* \* root \/opt\/rota\/sync\.sh/],
    perms: ['ls -l /opt/rota/sync.sh', /-rwxrwxrwx/],
    config: ['cat /etc/rota/db.conf', /password=made-up-one/]
};
for (const [via, [command, printed]] of Object.entries(PRINTED)) {
    test(`a login answer's look reaches the shell through pcSessions: ${via}`, async () => {
        const t = setup({ lines: ['password=made-up-one'] });
        const post = window.ApiClient.networkLook;
        window.ApiClient.networkLook = async (id, vias) => ({
            ...(await post(id, vias)), findings: vias.includes(via) ? [finding(id, via === 'config' ? { status: 'used', lines: ['password=made-up-one'] } : {})] : []
        });
        window.ApiClient.login = async () => ({ success: true, npcId: 'receptionist', username: 'sam', displayName: 'Sam', look: [LOOKS[via]] });
        window.pcSessions = new PcSessions();
        try {
            assert.equal((await window.pcSessions.signIn(t.pc, 'sam', 'made-up')).ok, true);
            assert.equal(window.pcSessions.get(t.pc).look, undefined);
            await t.shell();
            assert.match(await t.run(command), printed);
        } finally { delete window.pcSessions; }
    });
}

test('records: the window is shut on leaving the shell, on sign-out and on unmount, and not opened too late', async () => {
    const { default: Dispatcher } = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/npc-events.js')).href);
    for (const end of [(t) => t.enter('exit'), () => window.eventDispatcher.emit('pc_signed_out', { pcId: 'x' }), null]) {
        window.eventDispatcher = new Dispatcher();
        const t = setup({ records: { title: 'Rota' } });
        let closed = 0;
        t.r.options.loadRecords = async () => ({ openRecordsWindow: (o) => { t.records.push(o); return { close: () => { closed++; } }; } });
        await t.shell();
        await t.run('records');
        assert.equal(t.records.length, 1);
        if (end === null) t.r.unmount();
        else if (end.length) await end(t);
        else window.eventDispatcher.emit('pc_signed_out', { pcId: t.pc });
        assert.equal(closed, 1);
    }
    const t = setup({ records: { title: 'Rota' } });
    let release;
    t.r.options.loadRecords = () => new Promise(r => { release = () => r({ openRecordsWindow: (o) => t.records.push(o) }); });
    await t.shell();
    await t.run('records');
    await t.run('exit');
    release();
    await settle();
    assert.equal(t.records.length, 0);
    delete window.eventDispatcher;
});

test('a 404 from a look: said once, the session marked gone, the map asked again', async () => {
    const t = setup({ mistake: LOOKS.sudo });
    const gone = [];
    window.pcSessions = { markGone: (id) => gone.push(id), isGone: (id) => gone.includes(id), get: () => null };
    window.ApiClient.networkLook = async () => { throw Object.assign(new Error('no'), { status: 404 }); };
    let refetched = 0;
    t.r.ctx.refetch = () => { refetched++; };
    try {
        await t.shell();
        assert.match(await t.run('sudo -l'), /You are no longer signed in there\./);
        assert.deepEqual(gone, [t.pc]);
        assert.equal(refetched, 1);
    } finally { delete window.pcSessions; }
});

test('records: help and Tab list it exactly when typing it would work', async () => {
    const tab = async (t, text) => {
        const input = t.root.querySelector('input');
        input.value = text;
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
        for (let i = 0; i < 6; i++) await settle();
        return input.value.trim();
    };
    const LISTED = /open the staff records on this desk/;
    for (const [access, records, want] of [['admin', { title: 'Rota' }, true], ['admin', null, false], ['user', null, false]]) {
        const label = `${access} ${want}`;
        const t = setup({ records, session: { access } });
        await t.shell();
        assert.equal(LISTED.test(await t.run('help')), want, `help before records was ever asked for: ${label}`);
        const u = setup({ records, session: { access } });
        await u.shell();
        assert.equal(await tab(u, 'recor') === 'records', want, `Tab: ${label}`);
        await u.run('records');
        assert.equal(u.records.length, want ? 1 : 0, label);
    }
    // The desk stops offering them while the shell is open: help follows
    const t = setup({ records: { title: 'Rota' }, session: { access: 'admin' } });
    await t.shell();
    assert.match(await t.run('help'), LISTED);
    window.fetch = async () => ({ ok: true, status: 200, json: async () => ({ contents: [] }) });
    assert.doesNotMatch(await t.run('help'), LISTED);
});

test('records: a slow or failed desktop never drops `help`, the lines typed after it, or Tab', async () => {
    const pause = () => new Promise(r => setTimeout(r, 40));
    for (const fetched of [() => new Promise(() => {}), async () => { throw new Error('offline'); }]) {
        const t = setup({ session: { access: 'admin' } });
        t.r.options.recordsCheckMs = 10;
        await t.shell();
        window.fetch = fetched;
        const before = t.text().length;
        await t.enter('help');
        await t.enter('echo after-help');
        await pause();
        const out = t.text().slice(before);
        assert.match(out, /print the lines that match/);
        assert.match(out, /^after-help$/m);
        assert.doesNotMatch(out, /staff records/);
        const input = t.root.querySelector('input');
        input.value = 'whoa';
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
        await pause();
        assert.equal(input.value.trim(), 'whoami');
    }
});

test('a failed config look fails the line alike on every PC, and the next one sends it again', async () => {
    const { harmlessFor } = await load('cli-gen/local-look.js');
    const { hostSeed } = await load('cli-gen/session-fs.js');
    const out = [];
    for (const mistake of [LOOKS.config, null]) {
        const t = setup({ mistake, fail: true, lines: ['password=made-up-one'] });
        const file = mistake ? mistake.file : harmlessFor('linux', hostSeed({ id: t.pc, kind: 'pc', name: 'Linux PC' })).settings.file;
        await t.shell();
        const line = `cat ${file}; echo ran`;
        out.push((await t.run(line)).split(file).join('F'));
        assert.doesNotMatch(out.at(-1), /^ran$/m);
        assert.match(await t.run(line), /^ran$/m);
        assert.equal(t.posts.length, 2);
    }
    assert.equal(out[0], out[1]);
});

test('a failed cron look fails the line, the job unprinted, and the next one sends it again', async () => {
    const { harmlessFor } = await load('cli-gen/local-look.js');
    const { hostSeed } = await load('cli-gen/session-fs.js');
    for (const mistake of [LOOKS.cron, null]) {
        for (const read of [(f) => `cat ${f}`, (f) => `grep root ${f}`, () => 'grep -r root /etc/cron.d']) {
            const t = setup({ mistake, fail: true });
            const file = mistake ? mistake.file : harmlessFor('linux', hostSeed({ id: t.pc, kind: 'pc', name: 'Linux PC' })).job.file;
            await t.shell();
            const line = `${read(file)}; echo ran`;
            const first = (await t.run(line)).split('\n').slice(1).join('\n');
            assert.match(first, /so that line did not run/, line);
            assert.doesNotMatch(first, /\* \* \*|^ran$/m, line);
            assert.match(await t.run(line), /^ran$/m);
            assert.equal(t.posts.length, 2);
        }
    }
});

test('a Console look reaches pcSessions, which the map reads', async () => {
    const t = setup({ mistake: LOOKS.sudo });
    window.pcSessions = new PcSessions();
    window.pcSessions.load({ [t.pc]: { npcId: 'receptionist', username: 'sam', via: 'password', look: [LOOKS.sudo] } }, [t.pc]);
    try {
        await t.shell();
        assert.equal(window.pcSessions.localOf(t.pc).looked, undefined);
        await t.run('sudo -l');
        assert.deepEqual(window.pcSessions.localOf(t.pc).looked, ['sudo']);
    } finally { delete window.pcSessions; }
});

/** Find the mistake, then come back to the framework prompt with the local module ready to use. */
const moduleOnFind = async (t) => {
    await t.shell();
    await t.run('sudo -l');
    await t.enter('exit');
    await t.enter('use exploit/multi/local/setup_mistake_admin');
    await t.enter('set SESSION 1');
};

test('the map is asked again after a Console find, confirm and use', async () => {
    const t = setup({ mistake: LOOKS.sudo });
    let refetched = 0;
    t.r.ctx.refetch = () => { refetched++; };
    await t.shell();
    await t.run('crontab -l');
    assert.equal(refetched, 0, 'a look that found nothing');
    await t.run('sudo -l');
    assert.equal(refetched, 1, 'find');
    await t.enter('exit');
    await t.enter('use exploit/multi/local/setup_mistake_admin');
    await t.enter('set SESSION 1');
    await t.enter('check');
    assert.equal(refetched, 2, 'confirm');
    await t.enter('run');
    assert.equal(refetched, 3, 'use');
});

test('a 404 from confirm or use in the Console: said, the session marked gone, the map asked again', async () => {
    for (const [at, command] of [['networkConfirm', 'check'], ['networkTechnique', 'run']]) {
        const t = setup({ mistake: LOOKS.sudo });
        const gone = [];
        window.pcSessions = { markGone: (id) => gone.push(id), isGone: (id) => gone.includes(id), get: () => null };
        window.ApiClient[at] = async () => { throw Object.assign(new Error('no'), { status: 404 }); };
        try {
            await moduleOnFind(t);
            let refetched = 0;
            t.r.ctx.refetch = () => { refetched++; };
            if (command === 'run') await t.enter('check');
            const before = refetched;
            const out = await t.run(command);
            assert.match(out, /You are no longer signed in there\./, at);
            assert.deepEqual(gone, [t.pc], at);
            assert.equal(refetched, before + 1, at);
        } finally { delete window.pcSessions; }
    }
});

test('the Console drops the local finds and offers of a locked or signed-out PC', async () => {
    const LOCKED = { username: 'sam', locked: true };
    for (const [session, mirror] of [[LOCKED, null], [{ username: 'sam' }, { isGone: () => true, get: () => null }]]) {
        LC.resetLocal();
        window.pcSessions = mirror ?? undefined;
        try {
            const row = { id: 'pc1', kind: 'pc', session, findings: [finding('pc1')] };
            const view = { localLook: true, hosts: [row], networks: [] };
            const live = { ...view, hosts: [{ ...row, session: { username: 'sam' } }] };
            if (mirror === null) assert.equal(LC.addLocalOffers(LC.withLocal(live), []).length > 0, true);
            LC.learn('pc1', { findings: [finding('pc1')] });
            const out = LC.withLocal(view);
            assert.deepEqual(out.hosts[0].findings, []);
            assert.deepEqual(LC.addLocalOffers(out, []), []);
            // Not kept from before either: a later live row starts with nothing learnt
            delete window.pcSessions;
            assert.deepEqual(LC.withLocal({ ...view, hosts: [{ ...live.hosts[0], findings: [] }] }).hosts[0].findings, []);
        } finally { delete window.pcSessions; }
    }
});

// ---- Two attack cards held, and a wrong attack on a local finding ----
const { realismIds, realismFor } = await load('realism/index.js');
const WRONG = realismIds().filter(id => id !== 'local_misconfig');
const RIGHT = 'local_misconfig';
const card = (id) => ({ name: `Card ${id}`, itemId: `card_${id}`, worksOn: { class: 'vulnerability' } });
const modulePath = (id) => realismFor(id).module;

/** Two cards held in `order`, and `found` local findings on one PC. The server takes only the local card. */
async function twoCards(order, found = 1) {
    const t = setup({ mistake: LOOKS.sudo });
    const techniques = Object.fromEntries(order.map(id => [id, id === RIGHT
        ? { name: 'Local misconfiguration', itemId: `card_${id}`, worksOn: { class: 'misconfig' } } : card(id)]));
    t.view.techniques = techniques;
    const mine = (id, extra) => ({ ...finding(t.pc, extra), id: `${t.pc}.this_machine.${id}`, alias: id === 'rule' ? 'f9' : 'f10' });
    const ids = ['rule', 'settings'].slice(0, found);
    window.ApiClient.networkLook = async (id, via) => ({ success: true, looked: via, findings: via.includes('sudo') ? ids.map(i => mine(i)) : [] });
    const key = (body) => body.findingId.split('.').pop();
    window.ApiClient.networkConfirm = async (f, body) => { t.sent.push(['confirm', body.findingId]); return { success: true, finding: mine(key(body), { status: 'confirmed', kindHidden: false, class: 'misconfig' }) }; };
    window.ApiClient.networkTechnique = async (f, body) => {
        t.sent.push(['technique', body.findingId, body.itemId]);
        if (body.itemId !== `card_${RIGHT}`) return { success: false, reason: 'wrong_class', finding: mine(key(body), { status: 'confirmed', kindHidden: false, class: 'misconfig' }) };
        return { success: true, grant: 'session', session: { npcId: 'desk_admin', username: 'root', displayName: 'Desk administrator', via: 'technique', access: 'admin' } };
    };
    t.r.render(t.view, offersOf(t.view, {}).map(o => ({ ...o, command: commandFor(o, t.view) })), { footholdId: t.footholdId });
    await t.shell();
    await t.run('sudo -l');
    await t.enter('exit');
    return t;
}
const LOCAL_MODULE = modulePath(RIGHT);
const NO_SERVICE = /:0\b|unknown service|Signing in/i;

for (const order of [[RIGHT, 'default_logins'], ['default_logins', RIGHT]]) {
    test(`two cards (${order.join(', ')}): check then run with the right module sends its card and opens the admin session`, async () => {
        const t = await twoCards(order);
        const id = `${t.pc}.this_machine.rule`;
        await t.enter(`use ${LOCAL_MODULE}`);
        await t.enter('set SESSION 1');
        await t.enter('check');
        await t.enter('run');
        assert.deepEqual(t.sent, [['confirm', id], ['technique', id, `card_${RIGHT}`]], t.text());
        assert.ok(!t.text().includes('There is nothing more to find out here.'), t.text());
        await t.enter('sessions -i 1');
        assert.match(t.root.querySelector('.network-term-mark').textContent, /^root@.*#/);
    });

    test(`two cards (${order.join(', ')}): the wrong module is refused, then the right one works`, async () => {
        const t = await twoCards(order);
        const id = `${t.pc}.this_machine.rule`;
        await t.enter('exit -y'); // to the shell: a service module does not load for a finding with no service
        const said = await t.run('use default_logins f9');
        assert.deepEqual(t.sent.at(-1), ['technique', id, 'card_default_logins'], t.text());
        assert.match(said, /\[-\] This finding is real\./, said);
        assert.ok(!NO_SERVICE.test(t.text()), t.text());
        await t.enter('msfconsole');
        await t.enter(`use ${LOCAL_MODULE}`);
        await t.enter('set SESSION 1');
        await t.enter('run');
        assert.deepEqual(t.sent.at(-1), ['technique', id, `card_${RIGHT}`], t.text());
        await t.enter('sessions -i 1');
        assert.match(t.root.querySelector('.network-term-mark').textContent, /^root@.*#/);
    });
}

test('vulns says "on this machine" for a local finding, never its internal service name', async () => {
    const t = await twoCards([RIGHT, 'default_logins']);
    const said = await t.run('vulns');
    assert.match(said, / on this machine\b/, said);
    assert.ok(!said.includes('this_machine'), said);
});

test('two findings on one PC and two cards: every card on every finding is offered and sent', async () => {
    const t = await twoCards([RIGHT, 'default_logins'], 2);
    const [a, b] = ['rule', 'settings'].map(i => `${t.pc}.this_machine.${i}`);
    await t.enter('exit -y');
    for (const [line, sent] of [
        ['use default_logins f9', [a, 'card_default_logins']], ['use default_logins f10', [b, 'card_default_logins']],
        [`use ${RIGHT} f10`, [b, `card_${RIGHT}`]], [`use ${RIGHT} f9`, [a, `card_${RIGHT}`]]
    ]) {
        const alias = line.split(' ').pop();
        const said = await t.run(line);
        assert.deepEqual(t.sent.at(-1), ['technique', ...sent], `${line} (${alias}): ${said}`);
    }
});

for (const attack of WRONG) {
    test(`a wrong ${attack} on a local finding prints the typed line and the refusal, nothing of its own`, async () => {
        const t = await twoCards([RIGHT, attack]);
        await t.enter('exit -y');
        const said = await t.run(`use ${attack} f9`);
        assert.deepEqual(t.sent.at(-1), ['technique', `${t.pc}.this_machine.rule`, `card_${attack}`], said);
        const lines = [...t.root.querySelectorAll('.network-term-line-out')].map(e => e.textContent);
        const at = lines.findLastIndex(l => l.includes(`use ${attack} f9`));
        const after = lines.slice(at + 1).filter(l => l.trim());
        // The Run's own check (said of the finding, not of the attack), then the refusal
        const refusal = after.findIndex(l => l.startsWith('[-]'));
        assert.equal(refusal, after.length - 1, after.join('\n'));
        assert.ok(after.slice(0, refusal).every(l => /Checking whether f9|f9 is real|check tests the finding itself|You are signed in on .*, which this needs/.test(l)), after.join('\n'));
        assert.match(after[refusal], /^\[-\] This finding is real\. .*(different kind|didn't fit)/, after[refusal]);
        assert.ok(!NO_SERVICE.test(t.text()), t.text());
        assert.ok(!/no session was created/i.test(said), said);
    });
}

// ---- A look that finds nothing of its kind says why that thing is fine ----
const KINDS = ['sudo', 'cron', 'perms', 'config'];
/** The LOOK_FINE kinds in some output, in the order printed, one entry per printing. */
const fineIn = (out) => out.split('\n').map(l => KINDS.find(k => l.includes(LOOK_FINE[k]))).filter(Boolean);

test('fineLines: one line per new kind with no mistake of that kind, never the admin rules line on Windows', () => {
    const say = (...kinds) => kinds.map(k => LOOK_FINE[k]);
    assert.ok(Object.isFrozen(LOOK_FINE));
    assert.deepEqual(fineLines('linux', KINDS, [], []), say(...KINDS));
    assert.deepEqual(fineLines('linux', ['config', 'sudo'], [], []), say('sudo', 'config'));
    assert.deepEqual(fineLines('linux', KINDS, ['sudo', 'config'], []), say('cron', 'perms'));
    assert.deepEqual(fineLines('windows', KINDS, [], []), say('cron', 'perms', 'config'));
    assert.deepEqual(fineLines('linux', KINDS, [], [LOOKS.cron]), say('sudo', 'config'));
    assert.deepEqual(fineLines('linux', KINDS, [], [LOOKS.perms]), say('sudo', 'config'));
    assert.deepEqual(fineLines('windows', KINDS, [], [WINDOWS_PERMS]), say('cron', 'config'));
    assert.deepEqual(fineLines('linux', KINDS, [], [LOOKS.sudo, LOOKS.config]), say('cron', 'perms'));
});

test('a clean PC: each kind is said once, after the output, and not again after reopening the shell', async () => {
    const t = setup({});
    await t.shell();
    for (const [command, kind] of [['sudo -l', 'sudo'], ['crontab -l', 'cron'], ['find /opt -writable', 'perms']]) {
        const out = await t.run(command);
        assert.deepEqual(fineIn(out), [kind], out);
        assert.ok(out.trimEnd().endsWith(LOOK_FINE[kind]), out);
        assert.deepEqual(fineIn(await t.run(command)), []);
    }
    const out = await t.run('grep -r settings /etc');
    assert.deepEqual(fineIn(out), ['config'], out);
    await t.run('exit');
    await t.enter('sessions -i 1');
    for (const c of ['sudo -l', 'crontab -l', 'find /opt -writable', 'grep -r settings /etc']) assert.deepEqual(fineIn(await t.run(c)), [], c);
    for (const k of KINDS) assert.equal(t.text().split(LOOK_FINE[k]).length - 1, 1, k);
});

test('one command that makes two looks says both', async () => {
    const t = setup({});
    await t.shell();
    const out = await t.run('grep -r a /etc');
    assert.deepEqual(fineIn(out), ['cron', 'config'], out);
    assert.ok(!noted(out));
});

test('find / -perm -002 on a clean PC says one line for each look it makes', async () => {
    const t = setup({});
    await t.shell();
    const out = await t.run('find / -perm -002');
    assert.deepEqual(fineIn(out), t.posts.flatMap(p => p[1]), out);
    // It lists the job files too, as `ls` of their folder does
    assert.deepEqual(fineIn(out), ['cron', 'perms']);
});

test('both notes from one command: the fine line first, then the find', async () => {
    const t = setup({ mistake: LOOKS.config });
    await t.shell();
    const out = await t.run('grep -r a /etc');
    assert.deepEqual(fineIn(out), ['cron'], out);
    assert.ok(noted(out) && out.indexOf(LOOK_FINE.cron) < out.indexOf(LOOK_NOTE), out);
});

test('a job mistake gets neither the timed jobs line nor the programs line', async () => {
    for (const mistake of [LOOKS.cron, LOOKS.perms]) {
        const t = setup({ mistake });
        await t.shell();
        for (const c of ['crontab -l', 'ls -l /opt/rota', 'find / -perm -002']) assert.deepEqual(fineIn(await t.run(c)), [], c);
    }
});

test('no line before the answer or on a failed one; the next good answer says it', async () => {
    const t = setup({ fail: true });
    await t.shell();
    assert.deepEqual(fineIn(await t.run('sudo -l')), []);
    const post = window.ApiClient.networkLook;
    let release;
    window.ApiClient.networkLook = (id, via) => new Promise(r => { release = () => r(post(id, via)); });
    assert.deepEqual(fineIn(await t.run('sudo -l')), []);
    const before = t.text().length;
    release();
    for (let i = 0; i < 6; i++) await settle();
    assert.deepEqual(fineIn(t.text().slice(before)), ['sudo']);
});

test('a look made by the Look round button is not said by the Console, before or during its own', async () => {
    let t = setup({ session: { looked: ['sudo'] } });
    await t.shell();
    assert.deepEqual(fineIn(await t.run('sudo -l')), []);
    assert.equal(t.posts.length, 0);
    t = setup({});
    await t.shell();
    const post = window.ApiClient.networkLook;
    // The button's answer lands while the Console's look is still out
    window.ApiClient.networkLook = async (id, via) => { LC.learn(id, { looked: via }); return post(id, via); };
    assert.deepEqual(fineIn(await t.run('sudo -l')), []);
});

test('Windows: no admin rules line; the timed jobs line after schtasks', async () => {
    const t = setup({ windows: true, session: { looked: [] } });
    t.view.hosts[0].system = 'windows';
    await t.shell();
    assert.deepEqual(fineIn(await t.run('sudo -l')), []);
    assert.deepEqual(fineIn(await t.run('schtasks')), ['cron']);
    assert.ok(!t.text().includes(LOOK_FINE.sudo));
});

test('no module name printed for a PC with only a local finding has a brace', async () => {
    const t = setup({ mistake: LOOKS.sudo });
    t.view.techniques = Object.fromEntries(realismIds().map(id => [id, { ...card(id), worksOn: id === RIGHT ? { class: 'misconfig' } : {} }]));
    t.r.render(t.view, offersOf(t.view, {}).map(o => ({ ...o, command: commandFor(o, t.view) })), { footholdId: t.footholdId });
    await t.shell();
    await t.run('sudo -l');
    await t.enter('exit');
    for (const o of offersOf(t.view, {})) assert.ok(!String(commandFor(o, t.view)).includes('{'), commandFor(o, t.view));
    await t.enter('search');
    const all = await t.run('search all');
    const paths = [...all.matchAll(/^\s*\d+\s+((?:exploit|auxiliary|post)\/\S+)/gm)].map(m => m[1]);
    assert.ok(paths.some(p => p.endsWith('service_login')), all);
    for (const [n, path] of paths.entries()) {
        for (const c of [`info ${n}`, `use ${n}`, 'show options', 'info', 'check', 'back', `use ${path}`, 'back']) await t.enter(c);
    }
    assert.ok(!/[{}]/.test(t.text()), t.text().split('\n').filter(l => /[{}]/.test(l)).join('\n'));
});
