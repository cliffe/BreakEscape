// The console's wording: it says "vulnerability" (or "vuln"), never the friendlier phrase it replaced.
// Run with: node test/js/console-wording.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const GOLD = join(here, 'fixtures/network-view/cli-golden');
const load = (f) => import(pathToFileURL(join(NV, f)));

const OM = await load('ops-model.js');
const OLD = /weak[\s_-]*spot/i;
const check = (text, where) => assert.doesNotMatch(String(text), OLD, where);
/** Every string anywhere inside a value. */
const strings = (v) => (typeof v === 'string' ? [v] : (v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []));
const files = (dir, ext) => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory()
    ? files(join(dir, e.name), ext) : (e.name.endsWith(ext) ? [join(dir, e.name)] : [])));

const consoleFiles = [
    ...files(join(NV, 'cli-gen'), '.js'), ...files(join(NV, 'realism'), '.js'),
    ...readdirSync(NV).filter(f => /^terminal-.*\.js$/.test(f) || f === 'network-view-terminal.js').map(f => join(NV, f))
];

test('no text list, help page or refusal line the console prints uses the old phrase', async () => {
    let lists = 0;
    for (const file of consoleFiles) {
        const mod = await import(pathToFileURL(file));
        for (const [name, value] of Object.entries(mod)) {
            if (!/TEMPLATES|TEXT|LABEL|^default$/.test(name)) continue;
            lists++;
            for (const s of strings(value)) check(s, `${file} ${name}`);
        }
    }
    assert.ok(lists > 15, `${lists} lists read`);
    const help = await load('cli-gen/help-pages.js');
    for (const name of help.helpNames()) check(JSON.stringify(help.helpPage(name)), `help page ${name}`);
    const G = await load('terminal-grammar.js');
    for (const mode of ['shell', 'msf']) {
        for (const verb of [null, 'vulns', 'check', 'run', 'search', 'use']) check(G.helpFor(verb, { prompt: mode }).join('\n'), `help ${verb} ${mode}`);
    }
    for (const s of strings(OM.REFUSAL_TEXT)) check(s, 'refusal line');
});

test('no console source file holds the old phrase, in any string', () => {
    for (const file of consoleFiles) assert.doesNotMatch(readFileSync(file, 'utf8'), OLD, file);
});

test('no recorded console output uses the old phrase', () => {
    const all = files(GOLD, '.txt');
    assert.ok(all.length > 50, `${all.length} goldens read`);
    for (const file of all) check(readFileSync(file, 'utf8'), file);
});
