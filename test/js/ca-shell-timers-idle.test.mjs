// Every shipped CA shell: a timer that lapses a colleague's choice (writes a `*_choice`, or the value 'silent') or
// ends a beat (writes a `*_done`) must carry idle protection, so it never fires under that colleague's open chat and
// waits a fair spell after one closes. Exceptions are listed below with their reason.
// Run with: node test/js/ca-shell-timers-idle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const scenarios = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios');
const PINNED = [/^ca_pre_/, /^ca_post_/, /^ca_annual_/, /^room_aw_/, /^hr_form_[ab]$/];
const names = readdirSync(scenarios).filter((n) => /^ca\d/.test(n) && !PINNED.some((r) => r.test(n)) &&
  existsSync(join(scenarios, n, 'scenario.json.erb')));

// timer id pattern -> why it needs no idle protection
const ALLOWED = [
  [/^kit_ca08_t_done/, 'ca08 has no colleague choice: nothing can lapse, and its close-done backstop is out of scope'],
  [/^kit_ca11_t_done/, 'ca11 has no colleague choice: done cannot write a no-answer value'],
  [/^ca12_t_grace$|^ca12_t_door_missed$/, 'ca12 world timers: a visitor reaches the door on their own clock, no colleague question is open'],
  [/^ca12d_t_v\d_done_(trust|flags)$/, 'ca12 debrief variants: beat-end flags for the walking visitors, no colleague choice'],
  [/^ca15_drop_t_(found|used)$/, 'ca15 drop-box world timers: the planted stick, no colleague choice'],
];

const parse = (n) => {
  const text = readFileSync(join(scenarios, n, 'scenario.json.erb'), 'utf8');
  try { return JSON.parse(text); } catch (e) { return JSON.parse(text.replace(/<%[\s\S]*?%>/g, '0')); }
};
const lapses = (t) => Object.entries(t.setGlobal || {}).some(([k, v]) => k.endsWith('_choice') || k.endsWith('_done') || v === 'silent');
const protectedTimer = (t) => Number(t.idleForMs) > 0 || t.waitUntilIdle === true;

test('there are CA shells to sweep and the sweep sees timers that write a choice', () => {
  assert.ok(names.length >= 15, names.join());
  const n = names.reduce((a, s) => a + (parse(s).timers || []).filter((t) => lapses(t)).length, 0);
  assert.ok(n >= 50, `only ${n}`);
});

for (const n of names) {
  test(`${n}: every timer that writes a choice, silent or done has idle protection`, () => {
    for (const t of parse(n).timers || []) {
      if (!lapses(t) || protectedTimer(t)) continue;
      assert.ok(ALLOWED.some(([re]) => re.test(t.id)), `${n}: timer ${t.id} writes a choice or done flag with no idleForMs or waitUntilIdle`);
    }
  });
  test(`${n}: a timer that can write a no-answer choice has idleForMs, not just waitUntilIdle (except _t_away)`, () => {
    for (const t of parse(n).timers || []) {
      const writesChoice = Object.entries(t.setGlobal || {}).some(([k]) => k.endsWith('_choice'));
      if (!writesChoice || /_t_away$/.test(t.id)) continue;
      // ca16: fires only for a player who never reached the colleague, so no closed chat needs a quiet spell
      if (/_t_unvisited$/.test(t.id) && /_heard !== true/.test(t.condition || '')) { assert.equal(t.waitUntilIdle, true); continue; }
      assert.ok(Number(t.idleForMs) > 0, `${n}: ${t.id} writes a choice without idleForMs`);
    }
  });
  test(`${n}: a done timer with idleForMs carries idleMaxWaitMs no larger than it`, () => {
    for (const t of parse(n).timers || []) {
      if (!/_t_done(_late)?$|_w2_t_done$/.test(t.id) || !(Number(t.idleForMs) > 0)) continue;
      assert.ok(Number(t.idleMaxWaitMs) > 0 && t.idleMaxWaitMs <= t.idleForMs, `${n}: ${t.id} needs an idleMaxWaitMs`);
    }
  });
}
