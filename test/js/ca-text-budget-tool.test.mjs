// B1: tools/ca_text_budget.mjs renders each item's feedback panel for every verdict, and the
// debrief, with the real engine, and prints a ranked list per shell. WARN only, exit 0.
// Run with: nice -n 10 node --test test/js/ca-text-budget-tool.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { wordCount, renderReport, ITEM_PANEL_BUDGET, DEBRIEF_BUDGET, listShells } from '../../tools/ca_text_budget.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const tool = join(root, 'tools/ca_text_budget.mjs');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
const run = (...args) => spawnSync('node', [tool, ...args], { encoding: 'utf8', cwd: root, env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 << 20 });

// The slip-scene test shell comes with slice A1; until it has landed, the step-away shell has the same
// defend round and key item.
const testShell = existsSync(join(root, 'scenarios/test_ca_slip_scene/scenario.json.erb')) ? 'test_ca_slip_scene' : 'test_ca_step_aways';

test('wordCount splits on whitespace and ignores blanks', () => {
    assert.equal(wordCount('  one  two\nthree '), 3);
    assert.equal(wordCount(''), 0);
    assert.equal(wordCount(null), 0);
});

test('report: ranks items longest first, flags those over budget and counts WARN lines', () => {
    const results = [{
        shell: 'demo', notes: [],
        items: [
            { id: 'short', panels: { trust: 30, report: 40 }, worst: 40 },
            { id: 'long', panels: { trust: ITEM_PANEL_BUDGET + 5, report: 20 }, worst: ITEM_PANEL_BUDGET + 5 }
        ],
        debrief: { words: DEBRIEF_BUDGET + 1, total: DEBRIEF_BUDGET + 100 }
    }];
    const text = renderReport(results);
    const lines = text.split('\n');
    assert.match(lines[0], /^== demo/);
    assert.match(lines[1], /WARN panel.*long/);
    assert.match(lines[2], /^\s+panel\s+40 words\s+short/);
    assert.match(text, /WARN debrief/);
    assert.match(text, /2 WARN \(item panel budget 180, debrief budget 480\); exit 0 either way/);
});

test('the combined shells are listed without twins unless asked', () => {
    const plain = listShells();
    assert.ok(plain.includes('ca01_invoice_fraud'));
    assert.ok(plain.every((n) => !n.endsWith('_defend')));
    assert.ok(listShells({ twins: true }).includes('ca01_invoice_fraud_defend'));
});

test('tool on a test shell: every item, every verdict, a debrief, exit 0', { skip }, () => {
    const r = run(testShell, '--json');
    assert.equal(r.status, 0, r.stderr);
    const [shell] = JSON.parse(r.stdout);
    assert.equal(shell.shell, testShell);
    assert.ok(shell.items.length >= 3, 'items measured');
    for (const it of shell.items) {
        for (const v of ['trust', 'report', 'delete']) assert.ok(it.panels[v] > 0, `${it.id} ${v} panel has words`);
        assert.equal(it.worst, Math.max(...Object.values(it.panels)));
    }
    assert.ok(shell.debrief.words > 0 && shell.debrief.total > shell.debrief.words, 'debrief counted without the item list');
});

test('tool on a real shell: the Verify verdict is measured and the ranked list prints', { skip }, () => {
    const r = run('ca01_invoice_fraud');
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^== ca01_invoice_fraud/m);
    assert.match(r.stdout, /verify:\d+/);
    assert.match(r.stdout, /debrief\s+\d+ words/);
    assert.match(r.stdout, /\d+ WARN \(item panel budget \d+, debrief budget \d+\); exit 0 either way/);
    const ranked = [...r.stdout.matchAll(/panel\s+(\d+) words/g)].map((m) => Number(m[1]));
    assert.deepEqual(ranked, [...ranked].sort((a, b) => b - a), 'longest first');
});

test('a shell that cannot be rendered is reported, not fatal', { skip }, () => {
    const r = run('no_such_shell_here');
    assert.equal(r.status, 0);
    assert.match(r.stdout, /error: /);
});
