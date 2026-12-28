// scripts/validate_heard_techniques.rb: an id in mentionsTechniques or in an ink #heard: tag that
// is not in the scenario's `techniques` is an error naming the file and the id.
// Run with: node test/js/validator-heard-techniques.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function run(expr, input) {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'scripts/validate_heard_techniques.rb'))}
      data = JSON.parse(STDIN.read); puts JSON.generate(${expr})`;
    const r = rubySync(['-e', script], { input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const techniques = { tailgate: { name: 'Tailgating' } };
const mentions = (id) => ({
    techniques,
    rooms: { hall: { objects: [{ type: 'notes', mentionsTechniques: [id] }] } },
    social: { posts: [{ mentionsTechniques: [id] }] }
});

test('mentionsTechniques: a known id is clean', { skip }, () => {
    assert.deepEqual(run('check_heard_mentions(data)', mentions('tailgate')), []);
});

test('mentionsTechniques: an unknown id is an error naming the file and the id', { skip }, () => {
    const out = run('check_heard_mentions(data)', mentions('nonsense'));
    assert.equal(out.length, 2);
    assert.match(out[0], /ERROR.*scenario\.json\.erb 'rooms\.hall\.objects\[0\]\.mentionsTechniques'.*'nonsense'/);
});

test('#heard: a known id and a commented one are clean', { skip }, () => {
    const expr = `check_ink_heard_tags(["Hi. #heard:tailgate\\n", "// #heard:old\\n"], 'a.ink', data)`;
    assert.deepEqual(run(expr, { techniques }), []);
});

test('#heard: an unknown id is an error naming the file and the id', { skip }, () => {
    const out = run(`check_ink_heard_tags(["Hi. #heard:nonsense\\n"], 'a.ink', data)`, { techniques });
    assert.equal(out.length, 1);
    assert.match(out[0], /ERROR.*'a\.ink' line 1.*#heard:nonsense/);
});

test('a registered id the game would drop is an error, in the scenario and in ink', { skip }, () => {
    for (const id of ['SMB_relay', 'sql-injection', 'a'.repeat(65)]) {
        const registry = { [id]: { name: 'X' } };
        const out = run('check_heard_mentions(data)', { techniques: registry, rooms: [{ mentionsTechniques: [id] }] });
        assert.equal(out.length, 1, id);
        assert.match(out[0], /ERROR.*the game drops it/);
        const ink = run(`check_ink_heard_tags(["Hi. #heard:${id}\\n"], 'a.ink', data)`, { techniques: registry });
        assert.equal(ink.length, 1, id);
        assert.match(ink[0], /ERROR.*line 1.*the game drops it/);
    }
});

test('a technique card with a click of its own is an error; a plain one with onPickup is clean', { skip }, () => {
    const card = (extra) => ({ rooms: { hall: { objects: [{ type: 'technique_card', id: 'c', ...extra }] } } });
    assert.deepEqual(run('check_heard_mentions(data)', card({ onPickup: { setVariable: { a: true } }, locked: false })), []);
    for (const extra of [{ triggerOnInteract: [] }, { onInteract: { actions: [] } }, { readable: true }]) {
        const out = run('check_heard_mentions(data)', card(extra));
        assert.equal(out.length, 1);
        assert.match(out[0], /ERROR.*rooms\.hall\.objects\[0\].*technique_card with/);
    }
    assert.deepEqual(run('check_heard_mentions(data)', { rooms: [{ type: 'notes', triggerOnInteract: [] }] }), []);
});
