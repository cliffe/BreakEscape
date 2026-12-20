// lab_physical_pentest S7 opt-in: each task carrying completeRequires has a reconcile mapping
// (task -> trigger global -> NPC eventMapping `global_variable_changed:<global>`, value === true,
// onceOnly, completeTask: <task>), the shape objectives-manager's reconcileWithGameState re-posts after a reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(render_erb_to_json(ARGV[0]))`;
    const r = rubySync(['-e', script, join(root, 'scenarios/lab_physical_pentest/scenario.json.erb')], {
        encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const EXPECTED = {
    store_picked: { global: 'kp_store_picked', spec: { roomUnlocked: 'store_room' } },
    use_creds: { global: 'kp_signed_in', spec: { signedIn: ['hot_desk_pc', 'store_controller'] } }
};

test('lab gated tasks carry their specs and a onceOnly value===true global mapping', { skip }, () => {
    const s = render();
    const tasks = Object.fromEntries(s.objectives.flatMap(a => a.tasks).map(t => [t.taskId, t]));
    const gated = Object.keys(tasks).filter(id => tasks[id].completeRequires).sort();
    assert.deepEqual(gated, Object.keys(EXPECTED).sort(), 'exactly these lab tasks are gated');

    const mappings = [];
    const walk = n => {
        if (Array.isArray(n)) return n.forEach(walk);
        if (n && typeof n === 'object') {
            if (Array.isArray(n.eventMappings)) mappings.push(...n.eventMappings);
            Object.values(n).forEach(walk);
        }
    };
    walk(s.rooms);
    for (const [id, want] of Object.entries(EXPECTED)) {
        assert.deepEqual(tasks[id].completeRequires, want.spec);
        assert.ok(id in tasks && s.globalVariables[want.global] === false, `${want.global} starts false`);
        const m = mappings.filter(x => x.completeTask === id && x.eventPattern === `global_variable_changed:${want.global}`);
        assert.equal(m.length, 1, `${id}: one reconcile mapping`);
        assert.equal(m[0].condition, 'value === true');
        assert.equal(m[0].onceOnly, true);
        assert.equal(m[0].delayMs, undefined, 'no delayMs');
    }
});
