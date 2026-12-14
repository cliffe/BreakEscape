// R1 B1: a show-me narration must not name a mark that is fixed across deals. The dealt card carries the value.
// Run with: node test/js/lodge-show-me-neutral.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scenarios/eh_lodge/ink');
const MARK_WORDS = /codex|leaf|flask|glasses|tattoo|blue wave|inked|deep one|deepone|sigil|vestry reader|a mark on/i;
const inks = readdirSync(dir).filter((f) => f.endsWith('.ink'));

test('lines granting a dealt cell fact name no mark or clean noun', () => {
    let checked = 0;
    for (const f of inks) {
        const lines = readFileSync(join(dir, f), 'utf8').split('\n');
        lines.forEach((line, i) => {
            if (!/^\s*Narrator:/.test(line) || !/#grant_fact:lodge_\w+_[bwom]\b/.test(line)) return;
            checked += 1;
            assert.doesNotMatch(line.replace(/#.*$/, ''), MARK_WORDS, `${f}:${i + 1} names a mark: ${line}`);
        });
    }
    assert.ok(checked >= 2, 'expected the Hargreaves and Quayle show-me grants');
});

test('show-me choices, Kwame\'s tattoo knot and the b-fact base text stay neutral', () => {
    const q = readFileSync(join(dir, 'ded_l_quayle.ink'), 'utf8');
    assert.doesNotMatch(q.match(/\+ .*quayle_show\n?/)?.[0] ?? '', /wrist|tattoo/i);
    const b = readFileSync(join(dir, 'ded_l_barman.ink'), 'utf8');
    const knot = b.split('=== kwame_tattoo ===')[1].split('\n===')[0];
    assert.doesNotMatch(knot.split('\n').filter((l) => !l.startsWith('~')).join('\n'), MARK_WORDS);
    const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    for (const id of ['lodge_quayle_b', 'lodge_hargreaves_b']) {
        const m = erb.match(new RegExp(`"${id}": \\{\\s*"text": "([^"]*)",\\s*"label": "([^"]*)"`));
        assert.ok(m, id);
        assert.doesNotMatch(m[1] + ' ' + m[2], MARK_WORDS, id);
    }
});
