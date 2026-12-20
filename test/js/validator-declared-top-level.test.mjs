// The declared top level (SCENARIO_FORMAT_HARDENING_PLAN step 6a-1).
// Every top-level key the rendered corpus uses is declared in scripts/scenario-schema.json, so a
// new secret-bearing top-level block cannot slip in undeclared. Also: cryptexConfig and combination
// are declared on both definitions/room and definitions/item, and the two authored answer copies
// (cryptexConfig.answer, combination) carry the server-only marks.
// Run with: node test/js/validator-declared-top-level.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const VALIDATOR = join(root, 'scripts/validate_scenario.rb');
const SCHEMA_PATH = join(root, 'scripts/scenario-schema.json');
const schema = JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'));
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
  test('ruby is available (required under CI)', () => {
    assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
  });
}

test('corpus: every top-level key in a rendered scenario is declared in the schema', { skip }, () => {
  const prog = `$PROGRAM_NAME = 'x'
require ${JSON.stringify(VALIDATOR)}
schema = JSON.parse(File.read(${JSON.stringify(SCHEMA_PATH)}))
declared = schema['properties'].keys
hits = []
failed = []
n = 0
Dir.glob(File.join(${JSON.stringify(root)}, 'scenarios/*/scenario.json.erb')).sort.each do |f|
  d = begin; render_erb_to_json(f); rescue StandardError => e; failed << "#{f}: #{e.class}: #{e.message[0, 200]}"; next; end
  d = d.first if d.is_a?(Array)
  next unless d.is_a?(Hash)
  n += 1
  d.keys.each do |k|
    next if k.is_a?(String) && k.start_with?('_')
    hits << "#{File.basename(File.dirname(f))}: #{k}" unless declared.include?(k)
  end
end
puts JSON.generate({ 'scenarios' => n, 'hits' => hits.uniq.sort, 'failed' => failed })`;
  const r = rubySync(['-e', prog], { encoding: 'utf8', env, cwd: root, maxBuffer: 64 << 20 });
  assert.equal(r.status, 0, r.stderr);
  const { scenarios, hits, failed } = JSON.parse(r.stdout.trim().split('\n').pop());
  assert.deepEqual(failed, [], 'every scenario renders: a render failure is a failure, not a skip');
  assert.ok(scenarios > 150, `only ${scenarios} scenarios rendered`);
  assert.deepEqual(hits, [], `undeclared top-level keys: ${JSON.stringify(hits)}`);
});

test('the nine previously-undeclared top-level keys are declared', () => {
  const nine = ['scenario_id', 'scenario_name', 'name', 'description', 'exportGlobals',
    'importGlobals', 'validSprites', 'timedMessages', 'showTitleScreen'];
  for (const k of nine) {
    assert.ok(schema.properties[k], `top-level key '${k}' is not declared`);
    assert.ok(schema.properties[k].type, `top-level key '${k}' has no type`);
  }
});

test('playerRegen is declared and matches the keys player-regen.js reads', () => {
  const src = readFileSync(join(root, 'public/break_escape/js/systems/player-regen.js'), 'utf8');
  const read = src.match(/for \(const k of \[([^\]]+)\]\)/)[1].match(/'(\w+)'/g).map((x) => x.slice(1, -1));
  const obj = schema.properties.playerRegen.oneOf.find((o) => o.type === 'object');
  assert.deepEqual(Object.keys(obj.properties).sort(), [...read, 'enabled'].sort());
  assert.ok(schema.properties.playerRegen.oneOf.some((o) => o.type === 'boolean' && o.enum[0] === false), 'false turns regen off');
});

test('cryptexConfig and combination are declared on both room and item', () => {
  const room = schema.definitions.room.properties;
  const item = schema.definitions.item.properties;
  for (const [where, p] of [['room', room], ['item', item]]) {
    assert.ok(p.cryptexConfig, `cryptexConfig not declared on ${where}`);
    assert.ok(p.cryptexConfig.properties && p.cryptexConfig.properties.answer,
      `cryptexConfig.answer not declared on ${where}`);
    assert.ok(p.combination, `combination not declared on ${where}`);
  }
});

test('the two authored answer copies and requires carry the server-only marks', () => {
  for (const where of ['room', 'item']) {
    const p = schema.definitions[where].properties;
    assert.equal(p.cryptexConfig.properties.answer['x-serverOnly'], true,
      `cryptexConfig.answer on ${where} is not x-serverOnly`);
    assert.deepEqual(p.combination['x-serverOnly'], { whenLockType: ['combination'] },
      `combination on ${where} lacks the whenLockType mark`);
    assert.deepEqual(p.requires['x-serverOnly'], { unlessLockType: ['biometric', 'bluetooth', 'rfid'] },
      `requires on ${where} lacks the unlessLockType mark`);
  }
});

test('the top-level secret blocks carry whole-record server-only marks', () => {
  const P = schema.properties;
  assert.equal(P.flags['x-serverOnly'], true);
  assert.equal(schema.definitions.task.properties.targetFlags['x-serverOnly'], true, 'task.targetFlags (flag answers) is server-only');
  for (const k of ['flags', 'hintOnlyFlags', 'network', 'linkName', 'linkStoreIn']) {
    assert.equal(schema.definitions.item.properties[k]['x-serverOnly'], true, `item.${k} is server-only`);
  }
  assert.equal(schema.definitions.room.properties.network['x-serverOnly'], true, 'room.network is server-only');
  assert.equal(P.roles['x-serverOnly'], true);
  assert.equal(P.accountProfiles['x-serverOnly'], true);
  assert.equal(P.accountProfiles['x-servedBy'], 'GET /container');
  for (const k of ['networks', 'networkLinks', 'resources']) {
    assert.equal(P[k]['x-serverOnly'], true, `${k} not x-serverOnly`);
    assert.deepEqual(P[k]['x-servedBy'], ['GET /network', 'GET /container'], `${k} servedBy`);
  }
});

test('NPC server-only records are marked, and the six non-shipping habits are marked per leaf', () => {
  const npc = schema.definitions.npc.properties;
  for (const k of ['role', 'creds', 'awareness', 'workNeeds', 'frustration', 'workarounds', 'feed']) {
    assert.equal(npc[k]['x-serverOnly'], true, `npc.${k} not x-serverOnly`);
  }
  assert.deepEqual(npc.creds.properties.password['x-servedBy'],
    [{ route: 'GET /login_accounts', key: 'postitNote' }, 'GET /capture_secrets']);
  const h = npc.habits.properties;
  for (const k of ['locksScreen', 'writesDown', 'password', 'passwordPattern', 'holdsDoors', 'usb']) {
    assert.equal(h[k]['x-serverOnly'], true, `habits.${k} not x-serverOnly`);
  }
  // screen and print ship: they must NOT be server-only.
  assert.ok(!h.screen['x-serverOnly'], 'habits.screen must ship');
  assert.ok(!h.print['x-serverOnly'], 'habits.print must ship');
});

test('the three capture secrets carry x-serverOnly and GET /capture_secrets', () => {
  const capture = schema.properties.social.properties.landingPages.items.properties.capture.properties.secret;
  assert.equal(capture['x-serverOnly'], true, 'landingPages[].capture.secret not x-serverOnly');
  assert.equal(capture['x-servedBy'], 'GET /capture_secrets', 'capture.secret servedBy');
  const npc = schema.definitions.npc.properties;
  const usePayload = npc.usePayload.properties.secret;
  assert.equal(npc.usePayload['x-free-data'], true, 'usePayload stays free data');
  assert.equal(usePayload['x-serverOnly'], true, 'usePayload.secret not x-serverOnly');
  assert.equal(usePayload['x-servedBy'], 'GET /capture_secrets', 'usePayload.secret servedBy');
  const addCapture = schema.definitions.eventMapping.properties.addCapture.properties.secret;
  assert.equal(addCapture['x-serverOnly'], true, 'addCapture.secret not x-serverOnly');
  assert.equal(addCapture['x-servedBy'], 'GET /capture_secrets', 'addCapture.secret servedBy');
});

// Ops core S1 (OPS_CORE_PLAN.md 9.1): `hosts` is declared, server-only, served by the two network routes,
// and its map node carries no patternProperties (key-name rules live in scripts/validate_network_ops.rb).
test('hosts is declared as a server-only id map', () => {
  const hosts = schema.properties.hosts;
  assert.ok(hosts, "top-level key 'hosts' is not declared");
  assert.equal(hosts['x-serverOnly'], true);
  assert.equal(hosts['x-id-map'], true);
  assert.deepEqual(hosts['x-servedBy'], ['GET /network', 'POST /network/scan', 'POST /network/check', 'POST /network/confirm']);
  assert.equal(hosts.patternProperties, undefined);
  assert.equal(hosts.additionalProperties.additionalProperties, false);
});

// Ops core S3 (OPS_CORE_PLAN.md 9.1): `techniques` is declared, server-only, served by GET /network, capped at
// 32 entries, and its map node carries no patternProperties (key-name rules live in scripts/validate_network_ops.rb).
test('techniques is declared as a server-only id map', () => {
  const techniques = schema.properties.techniques;
  assert.ok(techniques, "top-level key 'techniques' is not declared");
  assert.equal(techniques['x-serverOnly'], true);
  assert.equal(techniques['x-id-map'], true);
  assert.deepEqual(techniques['x-servedBy'], ['GET /network']);
  assert.equal(techniques.maxProperties, 32);
  assert.equal(techniques.patternProperties, undefined);
  assert.equal(techniques.additionalProperties.additionalProperties, false);
});
