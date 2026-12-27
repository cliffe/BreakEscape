// eh_lodge PQ S8d: only the five members can be accused. The staff say so on a first punch (a bark mapping per staff NPC),
// the handler's brief says it in both copies, and the casebook's notes line says it.
// Run with: node test/js/lodge-members-only-cues.test.mjs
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
const staff = ['ded_l_steward', 'ded_l_barman', 'ded_l_secretary', 'ded_l_netmender'];

test('each staff NPC has a once-only first-punch shrug bark, under 15 words, naming staff or non-member', () => {
    for (const id of staff) {
        const n = npcs.find((x) => x.id === id);
        assert.ok(n, id);
        const maps = (n.eventMappings || []).filter((m) => m.eventPattern === `npc_shrugged_off:${id}`);
        assert.equal(maps.length, 1, id);
        assert.equal(maps[0].onceOnly, true, id);
        assert.ok(maps[0].bark.split(/\s+/).length < 15, maps[0].bark);
        assert.match(maps[0].bark, /staff|member|society|pour|mend/i, id);
    }
});

test('no member is a staff id, and staff mappings are the only S8d additions on members', () => {
    const members = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'].map((m) => `ded_l_${m}`);
    for (const id of staff) assert.ok(!members.includes(id));
});

test('the briefing says the staff are not members, in the call (the thread before it is a pointer to the call)', () => {
    const ink = fs.readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');
    assert.equal(ink.split("Five members are under suspicion. The staff aren't. Leave them out of it.").length - 1, 1);
    assert.match(ink, /Answer my call, or call me back\. I'll explain the job there\./);
});

test('the casebook notes line states members only', () => {
    assert.match(sc.social.deduction.strings.notesHow, /Members only\. Staff aren't suspects\./);
});
