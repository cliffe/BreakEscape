// The framework console's banner (cli-gen/msf-banner.js): our own drawings picked by a seed, then
// the version and count lines.
// Run with: node test/js/msf-banner.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const { banner, ART_COUNT, TEMPLATES, TIP_COUNT, BANNER_ORDER } = await import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/network-view/cli-gen/msf-banner.js')));
const text = (lines) => lines.map(l => l.map(s => s.text).join(''));
const boxed = (lines) => text(lines).filter(l => l.includes('=['));

test('the seed picks the drawing: every one is reachable, and a seed repeats', () => {
    assert.ok(ART_COUNT >= 3 && ART_COUNT <= 4);
    const seen = new Set(Array.from({ length: ART_COUNT }, (_, i) => text(banner(i)).join('\n')));
    assert.equal(seen.size, ART_COUNT);
    for (const seed of [7, -3, 'game-12', '', undefined]) assert.deepEqual(banner(seed), banner(seed));
});

test('every line is plain ASCII and the drawings are at most 60 wide', () => {
    for (let i = 0; i < ART_COUNT; i++) {
        for (const l of banner(i, { exploits: 1 })) {
            for (const s of l) assert.match(s.text, /^[ -~]*$/);
            if (l[0].cls === 'note') assert.ok(l[0].text.length <= 60, l[0].text);
        }
    }
    assert.ok(TEMPLATES.every(t => t.length <= 78));
});

test('the version and count lines, with the brackets at column 65', () => {
    const lines = boxed(banner(0, { exploits: 12, auxiliary: 3, post: 0, payloads: 5, encoders: 1, nops: 1, evasion: 2 }));
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^ {7}=\[ metasploit v6\.4\.0-dev +\]$/);
    assert.match(lines[1], /^\+ -- --=\[ 12 exploits - 3 auxiliary - 5 payloads +\]$/);
    assert.match(lines[2], /^\+ -- --=\[ 0 post - 1 encoders - 1 nops - 2 evasion +\]$/);
    for (const l of lines) assert.equal(l.length, 65, l);
});

test('counts past 999 carry a thousands comma', () => {
    const lines = boxed(banner(0, { exploits: 2654, auxiliary: 1000000, payloads: 999 }));
    assert.match(lines[1], /2,654 exploits - 1,000,000 auxiliary - 999 payloads/);
});

test('the parts come in the one settled order: tip, Starting line, drawing, version block', () => {
    assert.deepEqual([...BANNER_ORDER], ['tip', 'starting', 'art', 'version']);
    assert.ok(Object.isFrozen(BANNER_ORDER));
    const t = text(banner(1, { exploits: 1 }));
    assert.match(t[0], /^Metasploit tip: \S/);
    assert.equal(t[1], '[*] Starting the Metasploit Framework console...');
    const art = t.findIndex((l, i) => i > 1 && l.trim() !== '');
    const box = t.findIndex(l => l.includes('=['));
    assert.ok(art > 1 && box > art);
    assert.equal(t[t.length - 1], '');
});

test('the seed picks the tip too; every tip is our own console advice', () => {
    const tips = new Set(Array.from({ length: 40 }, (_, i) => text(banner(i))[0]));
    assert.equal(tips.size, TIP_COUNT);
    for (const tip of tips) {
        assert.ok(tip.length <= 78, tip);
        // console commands only: no game verbs
        assert.doesNotMatch(tip, /\b(open|signin|sweep|panels|desktop)\b/);
    }
});

test('a missing count is left out, and a line with none is dropped', () => {
    const lines = boxed(banner(0, { exploits: 4, auxiliary: 2 }));
    assert.equal(lines.length, 2);
    assert.match(lines[1], /4 exploits - 2 auxiliary +\]$/);
    assert.equal(boxed(banner(0)).length, 1);
    assert.equal(boxed(banner(0, { exploits: '<b>', nops: -1, evasion: 1.5 })).length, 1);
});
