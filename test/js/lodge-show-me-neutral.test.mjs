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
            if (!/#grant_fact:lodge_\w+_[bwom]\b/.test(line)) return;
            checked += 1;
            assert.doesNotMatch(line.replace(/#.*$/, ''), MARK_WORDS, `${f}:${i + 1} names a mark: ${line}`);
        });
    }
    assert.ok(checked >= 2, 'expected the Hargreaves and Quayle show-me grants');
});

const knotBody = (src, name) => (src.split(`=== ${name} ===`)[1] ?? '').split('\n===')[0];
const spoken = (body) => body.split('\n').filter((l) => l.trim() && !l.startsWith('~') && !l.startsWith('//') && !l.startsWith('->')).map((l) => l.replace(/#.*$/, '')).join('\n');

test('every spoken and narrated line in a dealt show-me grant knot is neutral, and Wrona\'s fixed line grants no dealt cell', () => {
    for (const [f, knot] of [['ded_l_hargreaves.ink', 'hargreaves_show_grant'], ['ded_l_quayle.ink', 'quayle_show_grant']]) {
        const body = knotBody(readFileSync(join(dir, f), 'utf8'), knot);
        assert.ok(/#grant_fact:lodge_\w+_b/.test(body), `${knot} grants the b cell`);
        assert.doesNotMatch(spoken(body), MARK_WORDS, `${knot} names a mark`);
        assert.doesNotMatch(spoken(body), /\b(secret|don't tell|tell anyone|habit)\b/i, `${knot} implies a secret`);
    }
    const w = knotBody(readFileSync(join(dir, 'ded_l_wrona.ink'), 'utf8'), 'wrona_show_grant');
    assert.ok(w.includes('blue wave'), 'Wrona\'s tattoo is his fixed trait, named in every deal');
    assert.doesNotMatch(w, /#grant_fact:lodge_\w+_[bwom]\b/, 'it grants no dealt cell');
    assert.ok(!/lodge_wrona_[bwom]\b/.test(w.replace(/lodge_wrona_have_1/g, '')), 'no dealt wrona cell is set');
});

test('show-me choices and the b-fact base text stay neutral', () => {
    const q = readFileSync(join(dir, 'ded_l_quayle.ink'), 'utf8');
    assert.doesNotMatch(q.match(/\+ .*quayle_show\n?/)?.[0] ?? '', /wrist|tattoo/i);
    const b = readFileSync(join(dir, 'ded_l_barman.ink'), 'utf8');
    assert.ok(!b.includes('=== kwame_tattoo ==='), 'Kwame has no tattoo topic');
    const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    for (const id of ['lodge_quayle_b', 'lodge_hargreaves_b']) {
        const m = erb.match(new RegExp(`"${id}": \\{\\s*"text": "([^"]*)",\\s*"label": "([^"]*)"`));
        assert.ok(m, id);
        assert.doesNotMatch(m[1] + ' ' + m[2], MARK_WORDS, id);
    }
});
