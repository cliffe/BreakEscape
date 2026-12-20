// m06 office delta fix 1: seated floor staff declare a work need on their own desk (so the typing loop plays),
// and floor bystanders hit back for 2, below the checkpoint guard's 3 (engine default is 10).
// Renders the scenario through the validator's ERB path (never rails runner).
// Run with: node --test test/js/m06-office-fix1.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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
const objects = [];
for (const room of Object.values(sc.rooms)) {
  for (const n of room.npcs || []) npcs.push(n);
  for (const o of room.objects || []) objects.push(o);
}
const npc = (id) => npcs.find((n) => n.id === id) || assert.fail(`no npc ${id}`);
const obj = (id) => objects.find((o) => o.id === id) || assert.fail(`no object ${id}`);

test('Lerato and Tomasz declare a work need served by their own desk', () => {
  for (const [id, desk] of [['lerato_dlamini', 'lerato_desk'], ['tomasz_wisniewski', 'tomasz_laptop']]) {
    const n = npc(id);
    assert.ok(n.needs.work, `${id} work need`);
    assert.ok(n.needs.work.decayPerMin > 0 && n.needs.work.urgentAt > 0, `${id} work need numbers`);
    assert.ok(n.needs.caffeine && n.needs.hunger, `${id} keeps caffeine and hunger`);
    assert.equal(n.needsHome, desk);
    assert.equal(n.seated, true);
    const a = obj(desk).affordance;
    assert.equal(a.satisfies, 'work');
    assert.ok(a.useFrom, `${desk} keeps useFrom`);
    assert.equal(obj(desk).offWhen, undefined, `${desk} has no offWhen (the player's PC would read "off")`);
  }
});

test('floor bystanders counter-hit for 2, keep leash, below the guard', () => {
  const guardDmg = (() => {
    let found = null;
    const walk = (v) => {
      if (!v || typeof v !== 'object') return;
      if (v.hostile && v.hostile.attackDamage === 3) found = v.hostile.attackDamage;
      for (const k of Object.keys(v)) walk(v[k]);
    };
    walk(sc.rooms);
    return found;
  })();
  assert.equal(guardDmg, 3, 'the guard stays at 3');
  for (const id of ['lerato_dlamini', 'tomasz_wisniewski', 'trader_npc']) {
    const h = npc(id).behavior.hostile;
    assert.equal(h.attackDamage, 2, id);
    assert.equal(h.leash, true, id);
    assert.ok(h.attackDamage < guardDmg, id);
  }
});

test('story NPC Irina is untouched', () => {
  assert.equal(npc('irina_volkova').behavior.hostile.attackDamage, undefined);
});
