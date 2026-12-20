// eh_lodge R12 (PQ 7c part 3): the quest rewards that set a member's tool global also unlock a real lock, so the validator
// derives required locks (relay cabinet, library drawer, Oduya's briefcase) and names them. With none, R12 errors. A tool in an AND gate (`requiresGlobal`, top level or under minigameData) leaves the lock no way in, so R12 errors.
// Run with: node test/js/lodge-required-locks.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function render() {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { cwd: root, input: fs.readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

function validate(file) {
    // The validator needs the json-schema gem: run the bundle's ruby with the caller's env (as
    // ca-guess-validator does). /usr/bin/ruby with a plain env has no gems on the CI runner.
    const r = rubySync(['scripts/validate_scenario.rb', file],
        { cwd: root, encoding: 'utf8', env: process.env, maxBuffer: 64 * 1024 * 1024 });
    return r.stdout + r.stderr;
}

function find(o, id) {
    if (Array.isArray(o)) { for (const x of o) { const f = find(x, id); if (f) return f; } return null; }
    if (o && typeof o === 'object') {
        if (o.id === id) return o;
        for (const v of Object.values(o)) { const f = find(v, id); if (f) return f; }
    }
    return null;
}

test('the lodge validator ran the dealer and raises no R12 error', () => {
    const out = validate('scenarios/eh_lodge/scenario.json.erb');
    assert.match(out, /DL50: \d+ deals counted/, 'the dealer ran');
    assert.doesNotMatch(out, /ERROR[^\n]*R12/);
    const m = out.match(/R12: required locks ([^\n]+)/);
    assert.ok(m, 'derived required locks are non-empty');
    for (const id of ['lodge_menon_flightcase', 'lodge_hargreaves_tote', 'lodge_oduya_briefcase']) assert.ok(m[1].includes(id), id);
});

test('a quest reward that unlocks no object leaves R12 with nothing and errors', () => {
    const data = render();
    for (const q of Object.values(data.social.deduction.quests)) q.reward = q.reward.filter((r) => r.type !== 'unlock_object');
    const dir = fs.mkdtempSync(join(os.tmpdir(), 'lodge-r12-'));
    const file = join(dir, 'scenario.json');
    fs.writeFileSync(file, JSON.stringify(data));
    assert.match(validate(file), /ERROR[^\n]*R12/);
});

test('the relay cabinet carries no inert tool gate and keeps a lockpick route', () => {
    const cabinet = find(render(), 'lodge_relay_cabinet');
    assert.ok(cabinet, 'cabinet exists');
    assert.equal(cabinet.requiresGlobal, undefined);
    assert.equal(cabinet.lockType, 'key');
    assert.notEqual(cabinet.pickable, false);
});

for (const where of ['top', 'minigameData']) {
    test(`a quest tool in an AND gate (${where}) on a lock is an R12 error`, () => {
        const data = render();
        const cabinet = find(data, 'lodge_relay_cabinet');
        if (where === 'top') cabinet.requiresGlobal = 'pq_ded_l_oduya_tool';
        else cabinet.minigameData = { requiresGlobal: 'pq_ded_l_oduya_tool' };
        const dir = fs.mkdtempSync(join(os.tmpdir(), 'lodge-r12-'));
        const file = join(dir, 'scenario.json');
        fs.writeFileSync(file, JSON.stringify(data));
        assert.match(validate(file), /ERROR[^\n]*R12|ERROR[^\n]*DL50[^\n]*R12/);
    });
}
