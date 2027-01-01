// The help pages (cli-gen/help-pages.js): flags and commands match what the grammar takes, in both
// directions, and the layout. The grammar's lists aren't exported, so they are read from its source.
// Run with: node test/js/cli-gen-help.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const H = await import(pathToFileURL(join(NV, 'cli-gen/help-pages.js')));
const GRAMMAR = readFileSync(join(NV, 'terminal-grammar.js'), 'utf8');
const text = (lines) => lines.map(l => l.map(s => s.text).join(''));

const listed = (name) => {
    const body = new RegExp(`const ${name} = (?:Object\\.freeze\\()?\\[([^\\]]*)\\]`).exec(GRAMMAR)[1];
    const words = [...body.matchAll(/'([^']+)'/g)].map(m => m[1]);
    return body.includes('...GAME_VERBS') ? [...listed('GAME_VERBS'), ...words] : words;
};

/** The flags a `-h` page lists: `-sS/sT` is -sS and -sT. */
const pageFlags = () => text(H.helpPage('nmap')).filter(l => /^ {2}-/.test(l))
    .flatMap(l => l.trim().split(':')[0].split(' ')[0].split('/'))
    .map(f => (f.startsWith('-') ? f : `-${f}`));

test('nmap -h lists every flag the grammar takes, and no other but -h', () => {
    const taken = [...listed('VALUE_FLAGS'), ...listed('KNOWN_FLAGS')];
    assert.ok(taken.length > 20);
    const shown = pageFlags();
    for (const f of taken) assert.ok(shown.includes(f), `${f} is taken and not listed`);
    for (const f of shown) assert.ok(f === '-h' || taken.includes(f), `${f} is listed and not taken`);
    assert.equal(new Set(shown).size, shown.length);
});

test('nmap -h: the sections in the real order, and idle flags marked', () => {
    const out = text(H.helpPage('nmap'));
    assert.deepEqual(out.filter(l => /^[A-Z][A-Z /]+:$/.test(l)), [
        'TARGET SPECIFICATION:', 'HOST DISCOVERY:', 'SCAN TECHNIQUES:', 'PORT SPECIFICATION AND SCAN ORDER:',
        'SERVICE/VERSION DETECTION:', 'SCRIPT SCAN:', 'OS DETECTION:', 'TIMING AND PERFORMANCE:',
        'FIREWALL/IDS EVASION AND SPOOFING:', 'OUTPUT:', 'MISC:', 'EXAMPLES:'
    ]);
    const idle = (flag) => out.find(l => l.startsWith(`  ${flag}`)).includes('(accepted, no effect here)');
    for (const f of ['-O', '-Pn', '-sC', '-oA']) assert.ok(idle(f), f);
    assert.ok(!idle('--script'));
    // a flag that only partly works says what it does, on its own line or the one below
    const says = (flag) => {
        const i = out.findIndex(l => l.startsWith(`  ${flag}`));
        return out[i].includes('(') ? out[i] : out[i + 1];
    };
    assert.match(says('-sn'), /a network is swept either way; refused for one machine/);
    assert.match(says('-sU'), /only used with --script/);
    assert.ok(!idle('-p '));
    // -sV and -A change the report, so neither is marked idle
    assert.ok(!idle('-sV') && !idle('-A'));
    assert.match(says('-A'), /adds the versions/);
    // the grammar lines those notes rest on
    assert.match(GRAMMAR, /if \(flags\.has\('-sn'\)\) return message\(T\.NMAP_SN_HOST\)/);
    assert.doesNotMatch(GRAMMAR, /NMAP_P_IGNORED/);
    assert.equal(out[0], 'Nmap 7.95 ( https://nmap.org )');
    assert.match(out[1], /^Usage: nmap/);
    assert.deepEqual(H.helpPage('db_nmap'), H.helpPage('nmap'));
});

test('help lists every command of the console, and only those, game verbs last', () => {
    const out = text(H.helpPage('help'));
    const commands = out.filter(l => /^ {4}(?!Command |-)\S/.test(l)).map(l => l.trim().split(/\s+/)[0]);
    const verbs = listed('MSF_VERBS');
    for (const v of verbs) assert.ok(commands.includes(v), `${v} is not listed`);
    // exploit is the grammar's alias of run
    assert.match(GRAMMAR, /exploit: 'run'/);
    for (const c of commands) assert.ok(c === 'exploit' || verbs.includes(c), `${c} is not a command`);
    assert.equal(new Set(commands).size, commands.length);
    const game = out.indexOf('Game Commands');
    assert.ok(out.findIndex(l => /^ {4}nmap /.test(l)) > game, 'nmap is the system program, not a core command');
    assert.deepEqual(out.filter((l, i) => /^=+$/.test(out[i + 1] ?? '')), [
        'Core Commands', 'Module Commands', 'Database Backend Commands', 'Credentials Backend Commands', 'Game Commands'
    ]);
    const after = out.slice(game).join('\n');
    for (const v of listed('GAME_VERBS')) assert.match(after, new RegExp(`^ {4}${v} +Game command`, 'm'));
});

test('a usage page has Usage: and OPTIONS:', () => {
    for (const name of ['search', 'sessions', 'use', 'set', 'run', 'show', 'hosts', 'services', 'creds']) {
        const out = text(H.helpPage(name));
        assert.ok(out[0].startsWith(`Usage: ${name}`), name);
        assert.ok(out.includes('OPTIONS:'), name);
        assert.ok(out.some(l => /^ {4}-h, --help +\S/.test(l)), name);
    }
    assert.ok(text(H.helpPage('sessions')).some(l => /^ {4}-i, --interact <id> +\S/.test(l)));
});

test('every flag the grammar ignores is on its command\'s page, marked', () => {
    const blocks = /const MSF_FLAGS = [\s\S]*?const SHELL_FLAGS = .*\n/.exec(GRAMMAR)[0];
    const found = [...blocks.matchAll(/(\w+): valueless\(([^)]*)\)/g)];
    assert.ok(found.length >= 7);
    for (const [, verb, list] of found) {
        const out = text(H.helpPage(verb));
        for (const [, flag] of list.matchAll(/'([^']+)'/g)) {
            const i = out.findIndex(l => l.startsWith(`    ${flag} `));
            assert.ok(i >= 0, `${verb} ${flag} is not listed`);
            assert.match(`${out[i]}${out[i + 1]}`, /\(accepted, no effect here\)/, `${verb} ${flag}`);
        }
    }
});

test('names, unknown names, and fresh lines each time', () => {
    for (const n of H.helpNames()) assert.ok(H.helpPage(n).length, n);
    for (const n of ['', '<b>', 'toString', '__proto__', 'constructor', null, undefined]) assert.equal(H.helpPage(n), null);
    H.helpPage('nmap')[0][0].text = 'changed';
    assert.match(H.helpPage('nmap')[0][0].text, /^Nmap 7\.95/);
});

test('lines fit in 78 characters and name no simulation', () => {
    for (const n of H.helpNames()) {
        for (const l of text(H.helpPage(n))) {
            assert.ok(l.length <= 78 || l.startsWith('SEE THE MAN PAGE'), `${n}: ${l}`); // nmap's own line
            assert.ok(!/simulat/i.test(l), l);
        }
    }
});

test('show options and show payloads', () => {
    const out = text(H.optionsTable('auxiliary/scanner/http/x', [{ name: 'RHOSTS', value: '<b>\u0007', required: 'yes', description: 'The target' }]));
    assert.deepEqual(out, [
        '',
        'Module options (auxiliary/scanner/http/x):',
        '',
        '   Name    Current Setting  Required  Description',
        '   ----    ---------------  --------  -----------',
        '   RHOSTS  <b>\ufffd             yes       The target',
        '',
        '',
        'View the full module info with the info, or info -d command.'
    ]);
    assert.deepEqual(text(H.payloadsLines()), ['Payloads are chosen for you in this console.']);
});

test('the sessions page has no note against its long forms, and msfconsole -q, --quiet is a working option', () => {
    const sessions = text(H.helpPage('sessions'));
    assert.ok(!sessions.some(l => /not taken|long forms/.test(l)), sessions.join('\n'));
    assert.ok(sessions.some(l => /^ {4}-l, --list +\S/.test(l)));
    const msf = text(H.helpPage('msfconsole'));
    const quiet = msf.find(l => /-q, --quiet/.test(l));
    assert.ok(quiet, msf.join('\n'));
    assert.doesNotMatch(quiet, /no effect/);
    assert.match(quiet, /banner/);
});
