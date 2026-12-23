// eh_lodge content 4d: the key-safe code Siobhan sends on the desk line is handed to the notepad
// (give_item:notes, the m05/m10 mechanism), and Wrona's duffel has an always-visible observation.
// The code itself is never printed: the assertions compare the note with the key safe's own answer
// and report a fixed message, without echoing either.
// Run with: node test/js/lodge-key-safe-note.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { cwd: root, input: src, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const npcs = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []);
const objs = Object.values(sc.rooms).flatMap((rm) => rm.objects || []);
const line = npcs.find((n) => n.id === 'ded_l_secretary_line');
const inkSrc = fs.readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_secretary_line.ink'), 'utf8');
const compiled = fs.readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_secretary_line.json'), 'utf8');

test('the desk line holds one notes item for the key-safe code', () => {
    const held = (line.itemsHeld || []).filter((i) => i.type === 'notes' && i.id === 'lodge_key_safe_code');
    assert.equal(held.length, 1);
    assert.ok(held[0].text && held[0].name);
});

test('the note carries the code the key safe takes in this deal, and the ink never speaks it', () => {
    const note = line.itemsHeld.find((i) => i.id === 'lodge_key_safe_code');
    const safe = objs.find((o) => o.id === 'lodge_key_safe');
    const digits = (t) => String(t).replace(/(\d)[ -](?=\d)/g, '$1');
    assert.ok(safe && /^\d{4}$/.test(String(safe.requires)), 'the key safe takes four digits');
    assert.ok(digits(note.text).includes(String(safe.requires)), 'note text holds the key safe code');
    assert.ok(!/\d{4}/.test(digits(inkSrc.replace(/^\s*\/\/.*$/gm, ''))), 'no four-digit run in the ink');
});

test('one line hands the note over, once, in the compiled ink too', () => {
    const lines = inkSrc.split('\n').filter((l) => l.includes('give_item:notes:lodge_key_safe_code'));
    assert.equal(lines.length, 1);
    assert.equal(compiled.split('give_item:notes:lodge_key_safe_code').length - 1, 1);
});

test('Wrona duffel: plain observation, no hint at the contents', () => {
    const d = objs.find((o) => o.id === 'lodge_wrona_duffel');
    assert.equal(d.observations, "Wrona's duffel. He keeps it at his feet. He keeps his tablet case separate.");
    assert.equal(d.takeable, false);
});
