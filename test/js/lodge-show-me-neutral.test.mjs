// Show-me and the other openers earn the right to ask (lodge_ask_<member>), never a clue: clues are dealt per game and the
// server answers each ask. So no lodge ink grants a cell, and no line that opens a member names a dealt value or an old mark.
// Failures name a file and line only, never the text.
// Run with: node test/js/lodge-show-me-neutral.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scenarios/eh_lodge/ink');
const MARK_WORDS = /codex|leaf|flask|glasses|tattoo|blue wave|inked|deep one|deepone|sigil|vestry reader|a mark on/i;
const inks = readdirSync(dir).filter((f) => f.endsWith('.ink'));
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, 'the lodge scenario renders');
const social = JSON.parse(r.stdout).social;
const CELLS = new Set(Object.keys(social.intelFacts).filter((k) => social.intelFacts[k].deduction));
// The dealt values (what someone is into or carries), without a leading article
const VALUES = Object.values(social.deduction.topicClues.clues).filter((c) => c.slot !== 'location' && c.x)
    .map((c) => c.x.replace(/^(a|an|the) /i, '').toLowerCase());
const MEMBERS = social.deduction.suspects;

const spoken = (line) => line.replace(/#.*$/, '').trim();
const isSpoken = (l) => spoken(l) && !/^(~|\/\/|->|\{|\}|===|=|VAR |EXTERNAL )/.test(l.trim());

test('no lodge ink line grants a clue cell', () => {
    assert.ok(CELLS.size >= 25, 'the scenario declares its cells');
    const bad = [];
    for (const f of inks) {
        readFileSync(join(dir, f), 'utf8').split('\n').forEach((line, i) => {
            for (const m of line.matchAll(/#\s*grant_fact\s*:\s*(\w+)/g)) if (CELLS.has(m[1])) bad.push(`${f}:${i + 1}`);
        });
    }
    assert.deepEqual(bad, [], 'ink lines that grant a cell');
});

test('every member has an opener in the ink, and the knot that grants it names no dealt value or mark', () => {
    assert.ok(VALUES.length >= 5, 'the dealt values were read');
    const opened = new Set();
    const bad = [];
    for (const f of inks) {
        const lines = readFileSync(join(dir, f), 'utf8').split('\n');
        lines.forEach((line, at) => {
            const m = line.match(/#grant_fact:lodge_ask_(\w+)/);
            if (!m) return;
            opened.add(m[1]);
            let from = at;
            while (from > 0 && !lines[from].startsWith('===')) from -= 1;
            for (let i = from + 1; i < lines.length && !lines[i].startsWith('==='); i += 1) {
                if (!isSpoken(lines[i])) continue;
                const said = spoken(lines[i]).toLowerCase();
                if (MARK_WORDS.test(said) || VALUES.some((v) => said.includes(v)) || /\b(secret|don't tell|tell anyone|habit)\b/.test(said)) bad.push(`${f}:${i + 1}`);
            }
        });
    }
    assert.deepEqual(MEMBERS.filter((id) => !opened.has(id)), [], 'members no ink line opens');
    assert.deepEqual(bad, [], 'lines in an opener knot that name a value, a mark or a secret');
});

test('show-me choices stay neutral', () => {
    let seen = 0;
    for (const f of inks) {
        readFileSync(join(dir, f), 'utf8').split('\n').forEach((line, i) => {
            if (!/^[+*] .*-> \w+_show\s*$/.test(line)) return;
            seen += 1;
            const label = line.match(/\[(.*)\]/)?.[1] ?? '';
            assert.ok(!MARK_WORDS.test(label) && !/wrist|tattoo/i.test(label), `${f}:${i + 1} choice names a mark`);
        });
    }
    assert.ok(seen >= 2, 'expected the show-me choices');
    assert.ok(!readFileSync(join(dir, 'ded_l_barman.ink'), 'utf8').includes('=== kwame_tattoo ==='), 'Kwame has no tattoo topic');
});
