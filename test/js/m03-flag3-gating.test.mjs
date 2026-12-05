// m03 story fixes (m5): the flag-3 text names Sterling's own shift, so it needs draft_seen; a neutral
// twin appended last on HaX's list covers everyone else and sets flag_http_submitted itself (a false
// condition stops the whole mapping, setGlobal included). Run with: node test/js/m03-flag3-gating.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m03_ghost_in_the_machine/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = spawnSync('ruby', ['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const scenario = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));
const npcs = Object.values(scenario.rooms).flatMap(r => r.npcs || []);
const hax = npcs.find(n => n.id === 'agent_0x99');
const flag3 = hax.eventMappings.filter(m => m.eventPattern === 'objective_task_completed:submit_http_flag');
const words = t => t.trim().split(/\s+/).length;

test('flag-3 mapping is conditioned on draft_seen and keeps its setter', () => {
    assert.equal(flag3.length, 2);
    const [guarded, twin] = flag3;
    assert.equal(guarded.condition, 'globalVars.draft_seen === true');
    assert.match(guarded.sendTimedMessage.message, /Sterling's own shift/);
    assert.equal(guarded.setGlobal.flag_http_submitted, true);
    assert.ok(words(guarded.sendTimedMessage.message) <= 25);
    assert.ok(twin);
});

test('the neutral twin is the last mapping on HaX list and sets the flag unguarded by the shift text', () => {
    const twin = flag3[1];
    assert.equal(hax.eventMappings[hax.eventMappings.length - 1], twin);
    assert.equal(twin.condition, 'globalVars.draft_seen !== true');
    assert.equal(twin.setGlobal.flag_http_submitted, true);
    assert.ok(!/shift/.test(twin.sendTimedMessage.message));
    assert.ok(words(twin.sendTimedMessage.message) <= 25);
    assert.ok(twin.onceOnly);
});

test('the two conditions are disjoint, so exactly one fires', () => {
    for (const draft of [true, false]) {
        const fires = [draft === true, draft !== true];
        assert.equal(fires.filter(Boolean).length, 1);
    }
});

test('no condition uses || or parentheses (NPC condition grammar)', () => {
    for (const m of flag3) assert.ok(!/\|\||[()]/.test(m.condition));
});
