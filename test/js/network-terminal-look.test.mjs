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
    'utils/container-read.js', 'minigames/container/container-item-image.js', 'utils/read-action.js',
    'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js', 'minigames/ops-cracker/ops-cracker-model.js']) copy(f);
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const { TerminalRenderer } = await load('network-view-terminal.js');
const { offers: offersOf } = await load('view-controls.js');
const { commandFor } = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');
const LC = await load('local-console.js');
const { LOOK_NOTE, LOOK_FINE, LOOK_HALF } = await load('cli-gen/local-look.js');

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
            // As network_ops.rb: a job is found by its line or by its script's rights
            const hit = mistake && (mistake.shape === 'root_job' ? ['cron', 'perms'] : [mistake.via]).some(v => via.includes(v));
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

const FOUND = ['admin_password = made-up-one'];
const COMMANDS = {
    sudo: ['sudo -l'],
    cron: ['cat /etc/cron.d/rota', 'grep root /etc/cron.d/rota', 'grep -r root /etc/cron.d', 'grep -r root /etc', 'cat /etc/cron.d/*'],
    perms: ['ls -l /opt/rota/sync.sh', 'ls -l /opt/rota', 'find /opt -writable', 'find /opt -perm -o+w'],
    config: ['cat /etc/rota/db.conf', 'head /etc/rota/db.conf', 'tail /etc/rota/db.conf', 'grep a /etc/rota/db.conf', 'grep -r a /etc/rota', 'less /etc/rota/db.conf']
};
/** The other half of a job, shown first: its script's rights, or its own line. */
const FIRST = { cron: 'ls -l /opt/rota/sync.sh', perms: 'cat /etc/cron.d/rota' };
/** The mistake's own line, one of which must be in what the player was shown. */
const EVIDENCE = {
    sudo: /NOPASSWD: \/usr\/local\/bin\/dbctl/,
    cron: /\*\/5 \* \* \* \* root \/opt\/rota\/sync\.sh/,
    perms: /^-rwxrwxrwx.* (\/opt\/rota\/)?sync\.sh$|^\/opt\/rota\/sync\.sh$/m,
    config: /admin_password = made-up-one/
};

for (const [via, commands] of Object.entries(COMMANDS)) {
    for (const command of commands) {
        test(`${via}: "${command}" posts once and notes it, with the mistake's own line printed`, async () => {
            const t = setup({ mistake: LOOKS[via], lines: via === 'config' ? FOUND : undefined });
            await t.shell();
            if (FIRST[via]) {
                const half = await t.run(FIRST[via]);
                assert.ok(!noted(half), half);
                assert.ok(half.includes(LOOK_HALF[via === 'cron' ? 'rights' : 'job']), half);
                assert.deepEqual(t.posts, []);
                // What `clear` wiped was still shown
                await t.run('clear');
            }
            const first = await t.run(command);
            const mine = t.posts.filter(p => FIRST[via] ? /cron|perms/.test(p[1]) : p[1].includes(via));
            assert.equal(mine.length, 1, first);
            assert.equal(mine[0][0], t.pc);
            assert.ok(noted(first), first);
            assert.match(first.slice(first.indexOf('\n', 1)), EVIDENCE[via]);
            const again = await t.run(command);
            assert.equal(t.posts.length, 1, 'sent once');
            assert.ok(!noted(again));
        });
    }
}

test('a command that does not print the mistake notes nothing and sends nothing for it', async () => {
    for (const [via, commands] of Object.entries({
        sudo: ['sudo -l > /dev/null', 'sudo -l | wc -l', 'sudo -l; clear', 'cat /etc/sudoers'],
        cron: ['cat /etc/crontab', 'crontab -l', 'ls /etc/cron.d', 'ls -l /etc/cron.d', 'head -1 /etc/cron.d/rota', 'wc /etc/cron.d/rota', 'grep zzz /etc/cron.d/rota',
            'grep -l root /etc/cron.d/rota', 'cat /etc/cron.d/rota > /dev/null', 'cat /etc/cron.d/rota | head -1', 'cat /etc/cron.d/rota; clear', 'cat /opt/rota/sync.sh'],
        perms: ['ls /opt/rota', 'ls -l /opt', 'ls -l /opt/rota | head -1', 'find /opt -name sync.sh', 'find /tmp -writable', 'find /opt -writable | wc -l', 'find /opt -writable > /dev/null'],
        config: ['ls -l /etc/rota/db.conf', 'head -1 /etc/rota/db.conf', 'grep workers /etc/rota/db.conf', 'grep -c a /etc/rota/db.conf', 'wc /etc/rota/db.conf', 'cat /etc/rota/db.conf > /dev/null', 'file /etc/rota/db.conf']
    })) {
        const t = setup({ mistake: LOOKS[via], lines: FOUND });
        await t.shell();
        for (const command of commands) {
            const out = await t.run(command);
            assert.ok(!noted(out), out);
            assert.deepEqual(t.posts.filter(p => p[1].includes(via)), [], out);
            assert.doesNotMatch(t.text(), /Aa0-|admin_password/, command);
        }
    }
});

test('another mistake and a clean machine: a kind with everything seen is marked as looked at, no note', async () => {
    for (const mistake of [LOOKS.config, null]) {
        const t = setup({ mistake });
        await t.shell();
        for (const command of ['sudo -l', 'crontab -l', 'find / -writable', 'grep -r root /etc/cron.d']) assert.ok(!noted(await t.run(command)));
        assert.deepEqual(t.posts.map(p => p[1]), [['sudo'], ['perms'], ['cron']]);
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

test('Windows: icacls on the service file is the perms look, schtasks the cron look; sc qc only says where the program is', async () => {
    const s = setup({ mistake: WINDOWS_PERMS, windows: true });
    await s.shell();
    const half = await s.run('icacls "C:\\Program Files\\Backup\\agent.exe"');
    assert.ok(!noted(half) && half.includes(LOOK_HALF.rights), half);
    assert.deepEqual(s.posts, []);
    LC.resetLocal();
    await s.run('exit');
    await s.enter('sessions -i 1');
    const entry = await s.run('sc qc BackupAgent');
    assert.match(entry, /BINARY_PATH_NAME\s+: C:\\Program Files\\Backup\\agent\.exe/);
    assert.ok(!noted(entry), entry);
    assert.deepEqual(s.posts, []);
    const rights = await s.run('icacls "C:\\Program Files\\Backup\\agent.exe"');
    assert.deepEqual(s.posts.map(p => p[1]), [['perms']], rights);
    assert.ok(noted(rights), rights);
    assert.match(rights, /Users:\(OI\)\(CI\)\(M\)/);
    const t = setup({ mistake: { ...LOOKS.cron, file: '', job: 'Rota sync', script: 'C:\\ProgramData\\rota\\sync.cmd' }, windows: true });
    await t.shell();
    const out = await t.run('schtasks');
    assert.match(out, /C:\\ProgramData\\rota\\sync\.cmd/, 'the task names its script');
    assert.ok(!noted(out) && out.includes(LOOK_HALF.job), out);
    const script = await t.run('icacls C:\\ProgramData\\rota\\sync.cmd');
    assert.ok(noted(script), script);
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

test('a failed config or cron look fails the line, the mistake unprinted, and the next one sends it again', async () => {
    for (const [mistake, line] of [[LOOKS.config, 'cat /etc/rota/db.conf'], [LOOKS.cron, 'cat /etc/cron.d/rota'], [LOOKS.cron, 'grep root /etc/cron.d/rota'],
        [LOOKS.cron, 'grep -r root /etc/cron.d']]) {
        const t = setup({ mistake, fail: true, lines: mistake === LOOKS.config ? FOUND : undefined });
        await t.shell();
        if (mistake === LOOKS.cron) await t.run(FIRST.cron);
        const first = (await t.run(`${line}; echo ran`)).split('\n').slice(1).join('\n');
        assert.match(first, /so that line did not run/, line);
        assert.doesNotMatch(first, /\* \* \*|password|^ran$/m, line);
        const next = await t.run(`${line}; echo ran`);
        assert.match(next, /^ran$/m);
        assert.match(next, EVIDENCE[mistake.via]);
        assert.equal(t.posts.length, 2);
    }
});

test('a clean PC waits for no answer: a failed one changes nothing on the screen', async () => {
    const t = setup({ fail: true });
    await t.shell();
    const out = await t.run('find / -writable; cat /etc/cron.d/*; echo ran');
    assert.match(out, /^ran$/m);
    assert.deepEqual(fineIn(out), ['cron', 'perms']);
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
        assert.ok(after.slice(0, refusal).every(l => /Checking whether f9|f9 is real|Something here looks out of place|You are signed in on .*, which this needs/.test(l)), after.join('\n'));
        assert.match(after[refusal], /^\[-\] This finding is real\. .*(different kind|didn't fit)/, after[refusal]);
        assert.ok(!NO_SERVICE.test(t.text()), t.text());
        assert.ok(!/no session was created/i.test(said), said);
    });
}

// ---- A look that finds nothing of its kind says why that thing is fine ----
const KINDS = ['sudo', 'cron', 'perms', 'config'];
/** The LOOK_FINE kinds in some output, in the order printed, one entry per printing. */
const fineIn = (out) => out.split('\n').map(l => KINDS.find(k => l.includes(LOOK_FINE[k]) || (k === 'perms' && l.includes(LOOK_FINE.permsNone)))).filter(Boolean);

test('a clean PC: each kind is said once, after the output, and not again after reopening the shell', async () => {
    const t = setup({});
    await t.shell();
    for (const [command, kind] of [['sudo -l', 'sudo'], ['find / -writable', 'perms'], ['cat /etc/cron.d/*', 'cron']]) {
        const out = await t.run(command);
        assert.deepEqual(fineIn(out), [kind], out);
        assert.ok(out.trimEnd().endsWith(kind === 'perms' ? LOOK_FINE.permsNone : LOOK_FINE[kind]), out);
        assert.deepEqual(fineIn(await t.run(command)), []);
    }
    const out = await t.run('cat /etc/*/*.conf');
    assert.deepEqual(fineIn(out), ['config'], out);
    await t.run('exit');
    await t.enter('sessions -i 1');
    for (const c of ['sudo -l', 'cat /etc/cron.d/*', 'find / -writable', 'cat /etc/*/*.conf']) assert.deepEqual(fineIn(await t.run(c)), [], c);
    for (const k of KINDS) assert.equal(fineIn(t.text()).filter(x => x === k).length, 1, k);
});

test('a clean PC: the job line alone asks about its script, and the rights of that script answer it', async () => {
    const t = setup({});
    await t.shell();
    const half = await t.run('cat /etc/cron.d/*');
    assert.ok(half.includes(LOOK_HALF.job), half);
    assert.deepEqual(fineIn(half), []);
    const script = half.match(/root (\/opt\S+)/)[1];
    assert.deepEqual(fineIn(await t.run(`ls -l ${script}`)), ['perms']);
    // The script's own line has answered it: nothing is asked or said again
    const again = await t.run('cat /etc/cron.d/*');
    assert.deepEqual(fineIn(again), [], again);
    assert.ok(!again.includes(LOOK_HALF.job), again);
});

test('one command that makes two looks says both', async () => {
    const t = setup({});
    await t.shell();
    await t.run('find / -writable');
    const out = await t.run('cat /etc/cron.d/* /etc/*/*.conf');
    assert.deepEqual(fineIn(out), ['cron', 'config'], out);
    assert.ok(!noted(out));
});

test('a folder listing or a search that shows no rights says nothing of them', async () => {
    const t = setup({});
    await t.shell();
    for (const c of ['crontab -l', 'cat /etc/crontab', 'ls /etc/cron.d', 'ls /opt', 'find /opt', 'find / -perm -u=s']) assert.deepEqual(fineIn(await t.run(c)), [], c);
    assert.deepEqual(t.posts, []);
});

test('both notes from one command: the fine line first, then the find', async () => {
    const t = setup({ mistake: LOOKS.config, lines: FOUND });
    await t.shell();
    await t.run('find / -writable');
    const out = await t.run('grep -r a /etc');
    assert.deepEqual(fineIn(out), ['cron'], out);
    assert.ok(noted(out) && out.indexOf(LOOK_FINE.cron) < out.indexOf(LOOK_NOTE), out);
});

test('a job mistake gets neither the timed jobs line nor the programs line', async () => {
    for (const mistake of [LOOKS.cron, LOOKS.perms]) {
        const t = setup({ mistake });
        await t.shell();
        for (const c of ['cat /etc/cron.d/rota', 'ls -l /opt/rota', 'find / -perm -002']) assert.deepEqual(fineIn(await t.run(c)), [], c);
    }
});

test('a look made by the Look round button is not said by the Console', async () => {
    const t = setup({ session: { looked: ['sudo'] } });
    await t.shell();
    assert.deepEqual(fineIn(await t.run('sudo -l')), []);
    assert.equal(t.posts.length, 0);
});

test('Windows: no admin rules line; the timed jobs line after schtasks', async () => {
    const t = setup({ windows: true, session: { looked: [] } });
    t.view.hosts[0].system = 'windows';
    await t.shell();
    assert.deepEqual(fineIn(await t.run('sudo -l')), []);
    const jobs = await t.run('schtasks');
    assert.deepEqual(fineIn(jobs), []);
    assert.ok(jobs.includes(LOOK_HALF.job), jobs);
    assert.ok(!t.text().includes(LOOK_FINE.sudo));
    // The same PC with the script's rights shown first
    const u = setup({ windows: true, session: { looked: [] } });
    u.view.hosts[0].system = 'windows';
    await u.shell();
    for (const script of jobs.match(/C:\\\S+\.(cmd|bat|ps1|exe)/g)) await u.run(`icacls ${script}`);
    const fine = await u.run('schtasks');
    assert.deepEqual(fineIn(fine), ['cron'], fine);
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
