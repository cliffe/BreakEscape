/** The console's display text for each attack (network-view/realism/). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'public/break_escape/js/minigames/network-view/realism');
const names = JSON.parse(readFileSync(join(root, 'config/break_escape/attack_names.json'), 'utf8'));

// The repository folder is not an ES module package, so the files are imported from a copy
const tmp = mkdtempSync(join(tmpdir(), 'network-realism-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
cpSync(dir, tmp, { recursive: true });
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
const { realismFor, realismIds, fill, FALLBACKS } = await import(pathToFileURL(join(tmp, 'index.js')).href);

const REFUSALS = ['not_found', 'not_responding', 'not_confirmed', 'false_positive', 'no_grant', 'fixed',
    'wrong_class', 'wrong_family', 'wrong_product', 'wrong_version', 'need_unmet', 'no_answer'];
const VALUES = { host: '10.20.0.12', port: 8080, product: 'Corvane PrintDesk', version: '3.1',
    advisory: 'CVE-0000-31416', user: 'svc_print', session: 1, reason: 'It is patched.', need: 'You need the manual first.' };

function strings(value, out = []) {
    if (typeof value === 'string') out.push(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(v => strings(v, out));
    return out;
}
const allStrings = () => strings([...realismIds().map(realismFor), FALLBACKS]);

test('every technique id in attack_names.json has an entry, and no other', () => {
    assert.deepEqual(realismIds().sort(), Object.keys(names.techniques).sort());
    for (const id of realismIds()) assert.equal(realismFor(id).id, id);
    assert.equal(realismFor('nonsense'), null);
    assert.equal(realismFor('toString'), null);
    assert.equal(realismFor(undefined), null);
});

test('the catalog names every built-in finding family', () => {
    for (const id of ['shared', 'leftover', 'pairing', 'service_mode', 'common_password']) {
        assert.ok(names.families[id]?.name && names.families[id]?.about, id);
    }
});

test('a module path takes its protocol from the service kind', () => {
    const path = 'auxiliary/scanner/{proto}/x';
    assert.equal(fill(path, { kind: 'print' }), 'auxiliary/scanner/printer/x');
    assert.equal(fill(path, { kind: 'web', proto: 'RTSP' }), 'auxiliary/scanner/rtsp/x');
    assert.equal(fill(path, { kind: 'constructor' }), 'auxiliary/scanner/misc/x');
});

test('a console entry is complete; a talk or page entry has no module', () => {
    for (const id of realismIds()) {
        const e = realismFor(id);
        assert.ok(e.title, id);
        for (const code of REFUSALS) assert.ok(e.failures[code], `${id} ${code}`);
        if (!e.console) { assert.equal(e.module, null); continue; }
        // A move made from inside a session has no host, port or product to name
        if (e.local) { assert.match(e.module, /^exploit\/multi\/local\/[a-z0-9_]+$/, id); assert.deepEqual(e.options, [], id); }
        else {
        assert.match(fill(e.module, VALUES), /^(exploit|auxiliary|post)\/[a-z0-9_/]+corvane_printdesk[a-z0-9_]*$/);
        assert.ok(e.options.some(o => o.name === 'RHOSTS') && e.options.some(o => o.name === 'RPORT'), id);
        }
        assert.ok(e.checking.length && e.running.length, id);
        for (const grant of ['session', 'credential', 'record']) assert.ok(e.success[grant]?.length, `${id} ${grant}`);
    }
});

test('no placeholder is left, with values or without', () => {
    for (const values of [VALUES, {}, undefined, null]) {
        for (const s of allStrings()) assert.doesNotMatch(fill(s, values), /[{}]/, s);
    }
});

test('fill never throws', () => {
    const hostile = { get host() { return ''; }, port: NaN, product: { toString() { throw new Error('no'); } }, version: null };
    assert.equal(fill('{host}:{port} {product} {version} {nope}', hostile), 'target:0 unknown service (unknown version)');
    assert.equal(fill(undefined, VALUES), '');
    assert.equal(fill('{user}', { user: '$& {host}' }), '$& {host}');
    assert.equal(fill('{constructor}', VALUES), '');
});

test('names are not copied from the catalog', () => {
    const own = [...Object.values(names.techniques), ...Object.values(names.families)].map(n => n.name.toLowerCase());
    for (const s of allStrings()) for (const n of own) assert.ok(!s.toLowerCase().includes(n), `${s} repeats ${n}`);
});

test('no real vendor, public address or CVE number', () => {
    // The one address allowed is the help page the real tool names in its own RHOSTS description
    const src = readdirSync(dir).map(f => readFileSync(join(dir, f), 'utf8')).join('\n')
        .replace(/The target host\(s\), see https:\/\/docs\.metasploit\.com\/docs\/[\w\/.-]+/g, '');
    assert.doesNotMatch(src, /CVE-(?!0000-|\d{4}-9\d{5}\b)\d/i); // the placeholder year 0000, or the shown form with its leading 9
    assert.doesNotMatch(src, /metasploit|microsoft|cisco|apache|nginx|oracle|vmware|fortinet|juniper|d-link|netgear|hikvision|wordpress|phpbb|vbulletin|discourse|samba|openssh|canon|epson|brother|lexmark|ubiquiti|zyxel|synology|qnap|citrix|atlassian/i);
    for (const [ip] of src.matchAll(/\b\d{1,3}(\.\d{1,3}){3}\b/g)) assert.match(ip, /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/);
    assert.doesNotMatch(src, /https?:\/\//);
});

test('a written output line shows placeholder ids and dates for the start day, never year 0000', async () => {
    const { findingCli } = await import('../../public/break_escape/js/minigames/network-view/cli-gen/defaults.js');
    const output = ['CVE-0000-31416', 'Disclosed: 0000-08-21', 'Risk: high  Disclosed: 0000-08-21', 'Disclosed: 2023-05-14'];
    const cli = findingCli({ id: 'f', class: 'unpatched', cli: { output } }, {}, { day: '2027-03-01', numbers: {} });
    const [id] = cli.advisories;
    assert.match(id, /^CVE-2027-9\d{5}$/);
    assert.deepEqual(cli.output,
        [id, `Disclosed: ${cli.disclosure}`, `Risk: high  Disclosed: ${cli.disclosure}`, 'Disclosed: 2023-05-14']);
});
