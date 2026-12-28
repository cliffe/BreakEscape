// eh_lodge's locked cases and bags have a way in: each is a pickable key lock and Gwen's drawer holds a lockpick.
// Run with: node test/js/lodge-required-locks.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function render() {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { cwd: root, input: fs.readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

function find(o, id) {
    if (Array.isArray(o)) { for (const x of o) { const f = find(x, id); if (f) return f; } return null; }
    if (o && typeof o === 'object') {
        if (o.id === id) return o;
        for (const v of Object.values(o)) { const f = find(v, id); if (f) return f; }
    }
    return null;
}

// The four locks the quest tools used to open. Member quests are relic errands now and reward no tool: the way in is the member's own key or a lockpick.
test('every lock a quest tool used to open is pickable, and there is a lockpick to get', () => {
    const data = render();
    for (const id of ['lodge_relay_cabinet', 'lodge_menon_flightcase', 'lodge_hargreaves_tote', 'lodge_oduya_briefcase']) {
        const lock = find(data, id);
        assert.ok(lock, id);
        assert.equal(lock.lockType, 'key', id);
        assert.notEqual(lock.pickable, false, id);
        assert.equal(lock.requiresGlobal, undefined, `${id}: no AND gate`);
        assert.equal(lock.minigameData?.requiresGlobal, undefined, `${id}: no AND gate`);
    }
    assert.equal(find(data, 'lodge_gwen_drawer')?.contents?.some((c) => c.type === 'lockpick'), true);
});
