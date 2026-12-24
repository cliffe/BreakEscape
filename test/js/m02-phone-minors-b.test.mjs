// m02 phone play B3-B7: cracker text waits for the case to close, lockbox says flag, insider task wording, offline text holds for Bed 4.
// Run with: node test/js/m02-phone-minors-b.test.mjs
// Run with: node --test test/js/m02-m1-ghost-channel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m02_ransomed_trust/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const findNpc = (node, id) => {
    if (Array.isArray(node)) { for (const x of node) { const f = findNpc(x, id); if (f) return f; } return null; }
    if (node && typeof node === 'object') {
        if (node.id === id && Array.isArray(node.eventMappings)) return node;
        for (const x of Object.values(node)) { const f = findNpc(x, id); if (f) return f; }
    }
    return null;
};
const GHOST = findNpc(SC, 'ghost').eventMappings;
const HAX = findNpc(SC, 'agent_0x99').eventMappings;
const holds = (m, value, globalVars, data = {}) =>
    !m.condition || new Function('value', 'globalVars', 'data', `return (${m.condition});`)(value, globalVars, data);
const all = n => { const out = []; const walk = x => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { out.push(x); Object.values(x).forEach(walk); } }; walk(n); return out; };
const byId = id => all(SC).find(o => o.id === id);

test('B3: the cracker pickup no longer opens Ghost over the case; a text waits for the player to be idle', () => {
    const rows = GHOST.filter(m => m.eventPattern === 'item_picked_up:pin-cracker');
    assert.equal(rows.length, 2);
    assert.equal(rows[0].condition, 'false', 'the old phone-chat row is retired, not deleted');
    const live = rows[1];
    assert.equal(GHOST.indexOf(live), GHOST.length - 1, 'appended last (indexed)');
    assert.equal(live.conversationMode, undefined);
    assert.equal(live.sendTimedMessage.waitUntilIdle, true);
    assert.equal(live.sendTimedMessage.targetKnot, 'on_cracker_taken');
    assert.equal(byId('entropy_field_case').contents.map(c => c.id).join(','), 'pin_cracker,entropy_asset_tag');
});

test('B4: lockbox text and objective say flag, as the flag-lock screen does', () => {
    const box = byId('entropy_staging_cache');
    assert.equal(box.lockType, 'flag');
    assert.match(box.observations, /flag/);
    assert.doesNotMatch(box.observations, /code/);
    assert.match(all(SC).find(o => o.taskId === 'submit_ghost_log_flag').title, /use its flag on the ENTROPY lockbox/);
});

test('B6: the insider task title fits what ticks it (the first lead, any setter)', () => {
    assert.equal(all(SC).find(o => o.taskId === 'unmask_gather_evidence').title, 'Get a first lead on someone on staff working for ENTROPY');
});

test('B7: HaX offline-keys text holds while Bed 4 is live; its side effects still run at the decision', () => {
    const m = HAX.find(x => x.eventPattern === 'global_variable_changed:backup_recovery_source' && x.condition === "value === 'offline_keys_only'");
    assert.equal(m.holdWhileGlobal, 'bed4_crisis_live');
    assert.equal(m.setGlobal.bed4_crisis_live, true, 'the row sets the global itself, so the event is never held, only the text');
    assert.equal(m.completeTask, 'make_ransom_decision');
    assert.ok(holds(m, 'offline_keys_only', {}));
});
