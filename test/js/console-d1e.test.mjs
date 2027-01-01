// The exact-text rows for the console: real line first, our note after it
// Run with: node test/js/console-d1e.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { loadFixture } from './support/network-view-harness.mjs';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/minigames/network-view');
const G = await import(pathToFileURL(join(dir, 'terminal-grammar.js')));
const C = await import(pathToFileURL(join(dir, 'view-controls.js')));
const F = await import(pathToFileURL(join(dir, 'terminal-format.js')));

const clone = (v) => JSON.parse(JSON.stringify(v));
const body = loadFixture('techniques');
const view = { ...clone(body.footholds[0]), techniques: clone(body.techniques ?? body.footholds[0].techniques ?? {}) };
const offers = C.offers(view, {});
const MSF = Object.freeze({ prompt: 'msf', module: null, technique: null });
const p = (line, mode = MSF) => G.parse(line, offers, view, mode);
const m1 = G.modulesOf(view)[0];
const inModule = () => p(`use ${m1.findingId}`).mode ?? p(`use ${m1.alias}`).mode;

const local = (r, name) => { assert.equal(r.kind, 'local', JSON.stringify(r)); assert.equal(r.name, name); return r.args; };
const refusedLine = (r) => { assert.notEqual(r.kind, 'offer', JSON.stringify(r)); return r; };

test('row 43: setting an unknown option warns as the tool does, echoes the value, then our note', () => {
    const a = local(refusedLine(p('set LHOST 10.0.0.9', inModule())), 'msf.setUnused');
    assert.equal(a.warning, '[!] Unknown datastore option: LHOST.');
    assert.equal(a.value, '10.0.0.9');
    assert.equal(a.note, 'This module does not use LHOST. Type show options.');
});

test('rows 43 and 44: what is kept is capped in number and length', () => {
    let mode = inModule();
    for (let i = 0; i < 12; i++) mode = p(`set OPT${i} ${'x'.repeat(300)}`, mode).mode ?? mode;
    assert.equal(Object.keys(mode.extra).length, 8);
    assert.ok(Object.values(mode.extra).every(v => v.length <= 40));
});

test('row 44: unset of an unknown option reads as the tool does', () => {
    const a = local(refusedLine(p('unset LHOST', inModule())), 'msf.unset');
    assert.equal(a.name, 'LHOST');
});

test('row 50: NAME=value on a line with no module sends nothing', () => {
    const r = refusedLine(p('run RHOSTS=10.20.0.13'));
    assert.deepEqual(r.lines, ['[-] Unknown command: run. Run the help command for more details.']);
});

test('row 68: setg is set, unsetg is unset', () => {
    const mode = inModule();
    assert.equal(local(p('setg LHOST 1.2.3.4', mode), 'msf.setUnused').warning, '[!] Unknown datastore option: LHOST.');
    assert.equal(local(p('unsetg LHOST', mode), 'msf.unset').name, 'LHOST');
});

test('row 69: a global option is taken, with a note that it does nothing here', () => {
    const a = local(refusedLine(p('set VERBOSE true')), 'msf.setUnused');
    assert.equal(a.warning, null);
    assert.equal(a.note, 'This console ignores VERBOSE.');
});

const printed = (line, mode = MSF) => {
    const r = refusedLine(p(line, mode));
    return F.localLines(r, view, r.mode ?? mode, {}).map(l => l.map(s => s.text).join('').trimEnd());
};

test('row 16: a search with no hits reads as the tool does, then our note', () => {
    assert.deepEqual(printed('search zzz'), ['[-] No results from search', 'Type search on its own to list them all.']);
});

test('row 11: use on an exploit says no payload was configured; another module type says nothing', () => {
    const use = (module) => F.localLines({ kind: 'local', name: 'msf.use', args: { module } }, view, MSF, {}).map(l => l[0].text);
    assert.deepEqual(use('exploit/multi/http/x'), ['[*] No payload configured, defaulting to generic/console_shell']);
    assert.deepEqual(use('auxiliary/scanner/x'), []);
});

test('FIX_L2 F: set with no module echoes as the tool does, then one note that agrees with it', () => {
    const a = local(refusedLine(p('set PASSWORD abc')), 'msf.setUnused');
    assert.equal(a.warning, null);
    assert.equal(a.note, 'Nothing uses PASSWORD until a module is loaded: use <number>, then set it.');
    const out = printed('set PASSWORD abc');
    assert.equal(out.length, 2, out.join('\n'));
    assert.ok(!out.some(l => /Select a module first/.test(l)), out.join('\n'));
});

test('row 21: show options with no module lists the global options, then our note', () => {
    const out = printed('show options');
    assert.deepEqual(out.slice(0, 4), ['', 'Global Options:', '===============', '']);
    assert.match(out[4], /^ {3}Option +Current Setting +Description$/);
    assert.match(out.find(l => /^ {3}LogLevel /.test(l)), /^ {3}LogLevel +0 +Verbosity of logs \(default 0, max 3\)$/);
    assert.equal(out.at(-1), 'Select a module first: search, then use <number>.');
});

test('row 64: jobs prints the empty list', () => {
    assert.deepEqual(printed('jobs'), ['Jobs', '====', '', 'No active jobs.']);
});

test('row 65: version prints both builds', () => {
    assert.deepEqual(printed('version'), ['Framework: 6.4.0-dev', 'Console  : 6.4.0-dev']);
});
