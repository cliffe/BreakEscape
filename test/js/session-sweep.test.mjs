// Every file and command output of the shell on the demo_ops and test_ops machines (hack1 slice C, item 6; test_ops added in S1G): no other
// person, no password or flag, no advisory number, nothing that points at anyone, and no service of a
// machine that has not been scanned. Run with: node test/js/session-sweep.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view/cli-gen');
const SH = await import(pathToFileURL(join(NV, 'session-shell.js')));
const FS = await import(pathToFileURL(join(NV, 'session-fs.js')));

const ENV = { env: { when: '2026-12-31 22:02 GMT' } };
// Every demo and test hacking mission
const MISSIONS = readdirSync(new URL('../../scenarios/', import.meta.url)).filter(n => /^(demo|test)_ops_/.test(n)).sort();

// Every value Ruby would fill in gets its own stand-in, unique across missions, with a digit (so a password field
// filled by Ruby is one of the secrets looked for)
let filled = 0;
const standIn = () => `ErbFill${(filled += 1)}q`;
const STAND_IN = /^ErbFill\d+q$/;

/**
 * The template with each `<%= %>` replaced by its own stand-in (quoted when it stands as a bare JSON value) and
 * every other tag dropped, so it parses as JSON.
 */
function fillErb(source) {
    let out = '';
    let inString = false;
    for (let i = 0; i < source.length;) {
        if (source.startsWith('<%', i)) {
            const close = source.indexOf('%>', i + 2);
            const end = close < 0 ? source.length : close + 2;
            if (source[i + 2] === '=') out += inString ? standIn() : `"${standIn()}"`;
            i = end;
            continue;
        }
        const c = source[i];
        if (c === '\\' && inString) { out += source.slice(i, i + 2); i += 2; continue; }
        if (c === '"') inString = !inString;
        out += c;
        i += 1;
    }
    return out;
}

/** The machines of a mission (those on its networks), its people and its secrets. */
function mission(name) {
    // Not rendered: each value Ruby would fill in is a stand-in of its own, so a password filled that way is still looked for
    const source = readFileSync(new URL(`../../scenarios/${name}/scenario.json.erb`, import.meta.url), 'utf8');
    const sc = JSON.parse(fillErb(source));
    const addresses = Object.assign({}, ...Object.values(sc.networks || {}).map(n => n.cli?.hosts || {}));
    const objects = new Map();
    const people = new Map();
    const secrets = new Set();
    const walk = (o, key) => {
        if (Array.isArray(o)) return o.forEach(x => walk(x, x?.id));
        if (!o || typeof o !== 'object') return;
        const id = o.id || key;
        if (addresses[id] && !objects.has(id)) objects.set(id, o);
        // People: anyone with a two-word display name, with their username where the scenario gives one
        if (typeof o.displayName === 'string' && /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(o.displayName)) {
            people.set(o.displayName, o.creds?.username || o.username || people.get(o.displayName) || '');
        }
        for (const p of [o.password, o.creds?.password]) if (typeof p === 'string' && /\d/.test(p)) secrets.add(p);
        for (const [k, v] of Object.entries(o)) walk(v, k);
    };
    const { networks, ...world } = sc;
    walk(world, name);
    const machines = Object.keys(addresses).map((id) => {
        const o = objects.get(id) || {};
        return {
            id, host: o.host || `HOST-${addresses[id].address.split('.').pop()}`, kind: o.type === 'pc' || /_pc$/.test(id) ? 'pc' : 'device',
            name: o.name || 'Desk computer', ...addresses[id], services: o.services || []
        };
    });
    return { machines, people, secrets };
}

const files = (node, path = [], out = []) => {
    if (node.dir) for (const c of node.children) files(c, [...path, c.name], out);
    else out.push(path);
    return out;
};

/** Every file's name and lines, and the output of every command the shell knows. */
function everything(row) {
    const fs = FS.fsFor(row, null, ENV);
    const win = fs.system === 'windows';
    const state = SH.enter(row, null, ENV).state;
    const out = [];
    const run = (line) => out.push(...SH.run(line, state, row, null, ENV).lines.map(l => l.map(s => s.text).join('')));
    for (const c of SH.commandsFor(row)) {
        run(c);
        for (const a of win ? ['/all', '-ano', 'query', 'start', '/svc', 'user'] : ['-a', '-l', 'aux', '-tulpn', '--list-units', '-i', '-h']) run(`${c} ${a}`);
    }
    for (const path of files(fs.root)) run(win ? `type "C:\\${path.join('\\')}"` : `cat '/${path.join('/')}'`);
    for (const line of win ? ['dir /s /a C:\\', 'net start', 'sc query', 'systeminfo', 'netstat -ano', 'tasklist /svc']
        : ['ls -laR /', 'find /', 'grep -r . /etc /var /home', 'ps aux', 'ss -tulpn', 'netstat -tulpn', 'systemctl list-units --type=service', 'dpkg -l', 'apt list --installed', 'journalctl']) run(line);
    out.push(...files(fs.root).map(p => p.join('/')), JSON.stringify(fs.facts));
    return out.join('\n');
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

test('the ERB stand-ins: one each, valid JSON inside a string or as a bare value, and a filled password is looked for', () => {
    const before = filled;
    const sc = JSON.parse(fillErb('{"a": "<%= x %>", "b": <%= y.to_json %>, "c": "p-<%= z %>-q", "d": [<% if t %>1<% end %>], "e": "say \\"<%= w %>\\""}'));
    assert.equal(filled - before, 4);
    const values = [sc.a, sc.b];
    assert.ok(values.every(v => STAND_IN.test(v)) && new Set(values).size === 2);
    assert.match(sc.c, /^p-ErbFill\d+q-q$/);
    assert.deepEqual(sc.d, [1]);
    assert.match(sc.e, /^say "ErbFill\d+q"$/);
});

test('demo_ops and test_ops machines: nothing but the session account, no secrets, no hints, no unscanned services', () => {
    const missions = MISSIONS.map(mission);
    const people = new Map(missions.flatMap(m => [...m.people]).sort((a, b) => a[1].length - b[1].length));
    const secrets = new Set(missions.flatMap(m => [...m.secrets]));
    assert.ok(people.size >= 5 && secrets.size >= 5, 'the fixtures name people and passwords');
    // A stand-in is looked for wherever a password field was filled by Ruby
    const standInSecrets = [...secrets].filter(x => /ErbFill\d+q/.test(x)).length;
    assert.ok(standInSecrets > 0, "some password is filled by ERB: its stand-in is looked for");
    let machines = 0;
    let withServices = 0;
    for (const m of missions) {
        for (const machine of m.machines) {
            for (const [displayName, username] of [...m.people].filter(p => p[1]).slice(0, 2)) {
                for (const access of ['user', 'admin']) {
                    for (const scanned of [true, false]) {
                        // one machine per account: an admin also finds the profiles of accounts signed in earlier
                        const row = { ...machine, id: `${machine.id}-${username}`, scanned, session: { username, displayName, ...(access === 'admin' ? { access } : {}) } };
                        const text = everything(row);
                        const where = `${machine.id} ${username} ${access} ${scanned ? 'scanned' : 'unscanned'}`;
                        machines += 1;
                        // The machine's own label is already on the player's screen ("AGNIESZKA-PC"): not a leak
                        const unlabelled = [machine.host, machine.name].reduce((t, l) => t.replace(new RegExp(escape(l), 'gi'), ''), text)
                            .replace(/Servicing stack/g, ''); // Windows' own words, and a character's surname is Stack
                        for (const [full, u] of people) {
                            if (full === displayName) continue;
                            const [first, ...rest] = full.split(' ');
                            const words = [full, ...(u ? [u] : []), rest.join(' '), `${first.toLowerCase()}_${rest.join('_').toLowerCase()}`, ...(first.length > 3 ? [first] : [])];
                            for (const w of words) assert.ok(!new RegExp(`\\b${escape(w)}\\b`, 'i').test(unlabelled), `${where}: names ${w}`);
                        }
                        for (const s of secrets) assert.ok(!text.includes(s), `${where}: prints a password`);
                        for (const bad of [/CVE-\d/i, /suspicious/i, /flag\{/i, /weak spot/i]) assert.ok(!bad.test(text), `${where}: ${bad}`);
                        if (scanned) continue;
                        for (const s of machine.services) {
                            withServices += 1;
                            for (const w of [s.product, slug(s.product)]) assert.ok(!text.toLowerCase().includes(w.toLowerCase()), `${where}: shows ${w}`);
                        }
                    }
                }
            }
        }
    }
    assert.ok(machines >= 40 && withServices > 0, `${machines} machines swept`);
    process.stderr.write(`# session-sweep: ${secrets.size} passwords looked for, ${standInSecrets} of them filled by ERB\n`);
});
