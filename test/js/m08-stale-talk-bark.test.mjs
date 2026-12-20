// m08 PX leg 3: HaX's "He won't talk now. Put him down." bark must not fire once Nightshade has
// confessed (held at the choice) or given the coordinates. Rendered scenario, real evaluator.
// Run with: node --test test/js/m08-stale-talk-bark.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = (fn) => { const s = [console.log, console.warn, console.error]; console.log = console.warn = console.error = () => {}; try { return fn(); } finally { [console.log, console.warn, console.error] = s; } };

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m08_the_mole/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = rubySync(['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));

globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: { on() {}, off() {}, emit() {} } };
const mgr = readFileSync(join(js, 'systems/npc-manager.js'), 'utf8');
const from = mgr.indexOf('function safeEvaluateCondition(');
const to = mgr.indexOf('\n}\n', from) + 3;
const { safeEvaluateCondition } = await import(dataUrl(`import { parseLiteral } from '${pathToFileURL(join(js, 'utils/parse-literal.js')).href}';\n` + mgr.slice(from, to) +'\nexport { safeEvaluateCondition };'));

const all = [];
for (const r of Object.values(sc.rooms)) for (const n of r.npcs || []) for (const m of n.eventMappings || []) all.push(m);
const bark = all.filter((m) => /He won't talk now\. Put him down\./.test(m.sendTimedMessage?.message || ''));
const ev = (cond, g) => { window.gameState.globalVariables = { ...sc.globalVariables, ...g }; return quiet(() => !!safeEvaluateCondition(cond, { npcId: 'nightshade_confrontation', isHostile: true })); };

test('the Nightshade talk bark exists once', () => {
  assert.equal(bark.length, 1);
});

test('fires on a hostile Nightshade who has not confessed', () => {
  assert.equal(ev(bark[0].condition, {}), true);
});

test('silent once he is held at the choice (confessed) or has given the coordinates', () => {
  assert.equal(ev(bark[0].condition, { held_at_choice: true }), false);
  assert.equal(ev(bark[0].condition, { tomb_gamma_location_known: true }), false);
});

test('other NPCs keep the plain hostile condition', () => {
  const others = all.filter((m) => /won't talk to you while (he|she)'s like this/.test(m.sendTimedMessage?.message || ''));
  assert.ok(others.length > 0);
  for (const m of others) assert.doesNotMatch(m.condition, /held_at_choice/);
});
