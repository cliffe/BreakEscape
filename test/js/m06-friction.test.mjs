// m06 friction pass: the coffee-off cue, the badge task closing at pickup, the shorter bystander chase,
// and the Priya hub with no forced chains. Renders the scenario through the validator's ERB path.
// Run with: node --test test/js/m06-friction.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env, LANG: 'C.UTF-8' };
const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  sc = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m06_follow_the_money/scenario.json.erb'))})
  puts JSON.generate(sc)`;
const r = rubySync(['-e', script], { encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout.trim().split('\n').pop());

const npcs = [];
for (const room of Object.values(sc.rooms)) for (const n of room.npcs || []) npcs.push(n);
const npc = (id) => npcs.find((n) => n.id === id) || assert.fail(`no npc ${id}`);
const allTasks = [];
for (const aim of sc.objectives || []) for (const t of aim.tasks || []) allTasks.push(t);
const task = (id) => allTasks.find((t) => t.taskId === id) || assert.fail(`no task ${id}`);

test('item 1: a bystander says why the coffee is off, appended last, and only one of them speaks', () => {
  const l = npc('lerato_dlamini').eventMappings;
  const t = npc('tomasz_wisniewski').eventMappings;
  const cues = [l[l.length - 1], t[t.length - 2], t[t.length - 1]];
  for (const m of cues) {
    assert.equal(m.eventPattern, 'global_variable_changed:floor_staff_upset');
    assert.match(m.condition, /value === true/);
    assert.ok(m.bark && /coffee/.test(m.bark) && /copier/.test(m.bark), 'bark names the machine and the copier');
    assert.ok(!m.onceOnly, 'repeatable after a Restart (cooldown only)');
  }
  assert.match(l[l.length - 1].condition, /!globalVars\.lerato_struck/);
  assert.match(t[t.length - 2].condition, /lerato_struck === true/, 'Tomasz covers only when Lerato cannot');
  assert.match(t[t.length - 1].condition, /lerato_ko === true/, 'Tomasz covers only when Lerato cannot');
});

test('item 2: take_executive_badge completes on pickup, not on room entry', () => {
  const t = task('take_executive_badge');
  assert.equal(t.type, 'collect_items');
  assert.equal(t.status, 'active');
  for (const id of ['executive_access_badge', 'relayed_executive_badge']) assert.ok(t.targetItemIds.includes(id), id);
  assert.equal(task('take_executive_badge').optional, true, 'no dead task if the player gets in without it');
  assert.equal(task('access_satoshi_office').skipsOnComplete, undefined, 'no E-A1 key in m01-m10');
});

test('item 3: staff and the analyst give up a chase within a short range', () => {
  for (const id of ['trader_npc', 'lerato_dlamini', 'tomasz_wisniewski', 'blockchain_analyst']) {
    const h = npc(id).behavior.hostile;
    assert.equal(h.leash, true, id);
    assert.ok(h.chaseRange > 0 && h.chaseRange <= 160, `${id} chaseRange ${h.chaseRange}`);
  }
});

test('item 5: Priya ink has no cycling hub filler, mixer is sticky, moral_conflict exits to the hub', () => {
  const ink = readFileSync(join(root, 'scenarios/m06_follow_the_money/ink/m06_npc_analyst.ink'), 'utf8');
  assert.ok(!/\{&What else\?/.test(ink), 'hub filler cycle removed');
  const mixer = ink.split('\n').find((l) => /How would you follow money through a mixer/.test(l));
  assert.match(mixer, /^\s*\+ /, 'mixer option is sticky');
  const mc = ink.split('=== moral_conflict ===')[1].split('\n===')[0];
  assert.match(mc, /-> hub/, 'moral_conflict can return to the hub');
  for (const k of ['audit_response', 'transaction_work', 'destination_discussion', 'irina_flagging', 'monero_forensics', 'forensics_discussion']) {
    const body = (ink.split(`=== ${k} ===`)[1] || '').split('\n===')[0];
    const opts = body.split('\n').filter((x) => /^\s*[*+] /.test(x));
    assert.ok(opts.length <= 1 || /^\s*-> hub\s*$/m.test(body), `${k} has no forced two-way menu without a hub exit`);
  }
});
