// m06 fund-find texts: PX leg 4 item 6 could not reach them live without solving the console, so this pins
// the wiring. Finding the fund sends exactly one text, split on irina_ko, and both open the fund call.
// Run with: node --test test/js/m06-fund-texts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env, LANG: 'C.UTF-8' };
const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  sc = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m06_follow_the_money/scenario.json.erb'))})
  puts JSON.generate(sc)`;
const r = rubySync(['-e', script], { encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout.trim().split('\n').pop());

const mappings = [];
(function walk(o) {
  if (Array.isArray(o)) return o.forEach(walk);
  if (o && typeof o === 'object') {
    if (Array.isArray(o.eventMappings)) mappings.push(...o.eventMappings);
    Object.values(o).forEach(walk);
  }
})(sc);
// The minder page and patrol mappings also listen to this event; the HaX fund texts are the ones that open the call.
const fund = mappings.filter((m) => m.eventPattern === 'global_variable_changed:found_architects_fund' && m.setGlobal?.fund_debrief_available === true);
// eslint-disable-next-line no-new-func
const holds = (m, value, globalVars) => new Function('value', 'globalVars', `return (${m.condition});`)(value, globalVars);

test('finding the fund has two texts, one per Irina fate', () => {
  assert.equal(fund.length, 2);
  for (const m of fund) {
    assert.equal(m.onceOnly, true);
    assert.equal(m.setGlobal?.fund_debrief_available, true);
    assert.match(m.sendTimedMessage?.message || '', /\$12\.8M/);
    assert.match(m.sendTimedMessage.message, /Call me/);
  }
});

test('exactly one fund text fires for each Irina fate, and none when the fund is unset', () => {
  for (const irina_ko of [true, false, undefined]) {
    const fired = fund.filter((m) => holds(m, true, { irina_ko }));
    assert.equal(fired.length, 1, `irina_ko=${irina_ko}`);
    const msg = fired[0].sendTimedMessage.message;
    if (irina_ko === true) assert.match(msg, /where she went down|copy/);
    else assert.match(msg, /trading floor/);
  }
  assert.equal(fund.filter((m) => holds(m, false, {})).length, 0);
});

test('a console trip does not change which fund text is sent', () => {
  for (const irina_ko of [true, false]) {
    const plain = fund.filter((m) => holds(m, true, { irina_ko }));
    const tripped = fund.filter((m) => holds(m, true, { irina_ko, console_tripped: true, console_warned: true }));
    assert.deepEqual(tripped, plain);
  }
});
