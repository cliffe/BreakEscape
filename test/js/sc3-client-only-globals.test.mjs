// SC3 favour pull (FP-B, review R2-6): the client-only globals sc3_drawer_open and sc3_cupboard_open
// are written only by a HaX eventMapping and read only by the inks and HaX conditions. A server read
// (a reward, a container textVariant, a requireGlobal, a reward condition) or a server write would make
// them server globals and turn the client mapping into a DL33 error. sc3_pass_off is the reverse: it is
// written only by the favour rewards, never by a client mapping or trigger.
// Run with: node test/js/sc3-client-only-globals.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scenarios/showcase_deduction_favours');
const erb = join(dir, 'scenario.json.erb');
const out = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'puts ERB.new(File.read(ARGV[0])).result', erb], { encoding: 'utf8', env: plainRubyEnv() });
assert.equal(out.status, 0, out.stderr);
const scenario = JSON.parse(out.stdout);

const CLIENT_ONLY = ['sc3_drawer_open', 'sc3_cupboard_open'];

// Every place the token appears in the scenario JSON, as a path with the owning NPC id when there is one.
function hits(node, token, path = '', npc = null, acc = []) {
  if (Array.isArray(node)) node.forEach((v, i) => hits(v, token, `${path}[${i}]`, npc, acc));
  else if (node && typeof node === 'object') {
    const here = typeof node.id === 'string' && node.storyPath ? node.id : npc;
    for (const [k, v] of Object.entries(node)) {
      if (k === token) acc.push({ path: `${path}.${k}`, npc: here });
      hits(v, token, `${path}.${k}`, here, acc);
    }
  } else if (typeof node === 'string' && node.includes(token)) acc.push({ path, npc });
  return acc;
}

for (const token of CLIENT_ONLY) {
  test(`${token}: declared once, named only by HaX eventMappings`, () => {
    const found = hits(scenario, token);
    assert.ok(found.some((h) => h.path === `.globalVariables.${token}`), 'declared in globalVariables');
    for (const h of found) {
      const ok = h.path === `.globalVariables.${token}` || (h.npc === 'sc3_hax' && /\.eventMappings\[\d+\]\./.test(h.path));
      assert.ok(ok, `${token} named outside globals and the HaX mappings: ${h.path}`);
    }
  });
}

test('sc3_drawer_open is written by exactly one mapping and sc3_cupboard_open by exactly one', () => {
  for (const token of CLIENT_ONLY) {
    const writes = hits(scenario, token).filter((h) => /\.setGlobal\./.test(h.path));
    assert.equal(writes.length, 1, `${token} writers: ${JSON.stringify(writes)}`);
  }
});

test('sc3_pass_off is written only by favour rewards (no client write)', () => {
  const found = hits(scenario, 'sc3_pass_off');
  for (const h of found) {
    const ok = h.path === '.globalVariables.sc3_pass_off' || !/\.setGlobal\./.test(h.path);
    assert.ok(ok, `client write to sc3_pass_off: ${h.path}`);
  }
  const text = JSON.stringify(scenario.rooms);
  assert.ok(!/"setGlobal":\{[^}]*"sc3_pass_off"/.test(text), 'no mapping setGlobal of sc3_pass_off');
  const favours = scenario.social.deduction.favours;
  for (const f of Object.values(favours)) {
    assert.ok(f.reward.some((a) => a.type === 'set_global' && a.key === 'sc3_pass_off' && a.value === true), 'reward sets sc3_pass_off');
    assert.ok(f.reward.some((a) => a.type === 'revoke_card' && a.card_id === 'sc3_it_card'), 'reward revokes sc3_it_card');
    assert.ok(!JSON.stringify(f.reward).match(/sc3_drawer_open|sc3_cupboard_open/), 'reward names no client-only global');
  }
});

test('the inks name the client-only globals only as synced VARs and conditions (no assignment)', () => {
  const inkDir = join(dir, 'ink');
  for (const f of readdirSync(inkDir).filter((n) => n.endsWith('.ink'))) {
    const src = readFileSync(join(inkDir, f), 'utf8');
    for (const token of [...CLIENT_ONLY, 'sc3_pass_off']) {
      assert.ok(!new RegExp(`~\\s*${token}\\b`).test(src), `${f} assigns ${token}`);
      assert.ok(!new RegExp(`#set_global:${token}\\b`).test(src), `${f} tags a write of ${token}`);
    }
  }
});

test('the pass timer actions are all conditioned on !sc3_pass_off (R2-1)', () => {
  for (const id of ['sc3_it_pass_timer', 'sc3_it_pass_notice']) {
    const t = scenario.timers.find((x) => x.id === id);
    assert.ok(t, id);
    assert.equal(t.cancelOnGlobal, 'deduction_closed');
    for (const a of t.actions) assert.equal(a.condition, '!globalVars.sc3_pass_off', `${id} action ${a.type}`);
  }
});
