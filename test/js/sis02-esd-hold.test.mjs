// sis02 Slice 3: Helen holds the ESD on the player's word. The radios around the hold must be
// disjoint (exactly one alarm radio, no "get that ESD in" after a hold, no "good call" over a hold),
// the new mappings must sit last, and no station may be gated on the hold.
// Run with: node --test test/js/sis02-esd-hold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(join(here, '../../scenarios/sis02_energy/scenario.json.erb'), 'utf8');
const erb = raw.replace(/<%#[\s\S]*?%>/g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');

function matched(text, openAt, open, close) {
  let depth = 0, inStr = false;
  for (let i = openAt; i < text.length; i++) {
    const ch = text[i];
    if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) return text.slice(openAt, i + 1);
  }
  throw new Error('unbalanced');
}
const helenStart = erb.indexOf('"id": "helen_marsh_phone"');
const mapAt = erb.indexOf('[', erb.indexOf('"eventMappings"', helenStart));
const maps = JSON.parse(matched(erb, mapAt, '[', ']'));
const timersAt = erb.indexOf('[', erb.indexOf('"timers"'));
const timers = JSON.parse(matched(erb, timersAt, '[', ']').replace(/<%[\s\S]*?%>/g, ''));
const gvAt = erb.indexOf('{', erb.indexOf('"globalVariables"'));
const globals = JSON.parse(matched(erb, gvAt, '{', '}'));

const fires = (m, value, g) => !!new Function('value', 'globalVars', `return (${m.condition});`)(value, { ...globals, ...g });
const radios = (event, g) => maps.filter((m) => m.eventPattern === `global_variable_changed:${event}` && m.sendTimedMessage && fires(m, true, g)).map((m) => m.sendTimedMessage.message);

test('hold globals are declared false and the trace timer is wired', () => {
  assert.equal(globals.esd_held_by_helen, false);
  assert.equal(globals.h2_trace, false);
  assert.equal(globals.esd_stations_live, true);
  const t = timers.find((x) => x.id === 'h2_trace');
  assert.ok(t);
  assert.equal(t.startOnGlobal, 'helen_briefed');
  assert.equal(t.delayMs, 900000);
  assert.equal(t.cancelOnGlobal, 'esd_activated');
  assert.deepEqual(t.setGlobal, { h2_trace: true });
  assert.ok(t.onceOnly);
  const adv = timers.find((x) => x.id === 'h2_advisory');
  assert.equal(timers.indexOf(t), timers.indexOf(adv) + 1);
  assert.ok(t.delayMs < adv.delayMs);
});

test('new hold mappings are appended last on helen_marsh_phone, in order', () => {
  // Slice 5 appends a silent setGlobal mapping after the hold radios (hold_ended_by_alarm)
  const last = maps[maps.length - 1];
  assert.equal(last.eventPattern, 'global_variable_changed:hydrogen_alarm');
  assert.deepEqual(last.setGlobal, { hold_ended_by_alarm: true });
  assert.equal(globals.hold_ended_by_alarm, false);
  const tail = maps.slice(-7, -1).map((m) => `${m.eventPattern}|${m.sendTimedMessage.message.slice(0, 10)}`);
  assert.deepEqual(tail, [
    'global_variable_changed:h2_trace|Trace of h',
    'global_variable_changed:historian_flatline_found|Dead flat ',
    'global_variable_changed:historian_flatline_found|Dead flat ',
    'global_variable_changed:hydrogen_alarm|Gas alarm ',
    'global_variable_changed:hydrogen_alarm|Hydrogen a',
    "global_variable_changed:esd_activated|ESD's in. ",
  ]);
  const trace = maps.find((m) => m.eventPattern === 'global_variable_changed:h2_trace');
  assert.equal(maps.indexOf(trace), maps.length - 7);
});

test('a hazard shutdown argument silences the trace and "I held off" radios (stale hold)', () => {
  const stale = { esd_held_by_helen: true, shutdown_argument: 'hazard' };
  assert.equal(radios('h2_trace', stale).length, 0);
  assert.ok(!radios('esd_activated', { ...stale, early_esd_activation: true }).some((t) => t.includes('I held off')));
});

test('trace radio only while the hold is live', () => {
  const held = { esd_held_by_helen: true };
  assert.equal(radios('h2_trace', held).length, 1);
  assert.equal(radios('h2_trace', {}).length, 0);
  assert.equal(radios('h2_trace', { ...held, historian_flatline_found: true }).length, 0);
  assert.equal(radios('h2_trace', { ...held, esd_activated: true }).length, 0);
});

test('exactly one alarm radio in every state', () => {
  for (const held of [false, true]) for (const hist of [false, true]) {
    const r = radios('hydrogen_alarm', { esd_held_by_helen: held, historian_flatline_found: hist });
    assert.equal(r.length, 1, `held=${held} hist=${hist}: ${r.length}`);
  }
  assert.ok(radios('hydrogen_alarm', { esd_held_by_helen: true })[0].includes('The dial was right'));
  assert.ok(radios('hydrogen_alarm', { esd_held_by_helen: true, historian_flatline_found: true })[0].includes('One per cent'));
});

test('historian radios: a hold lifts it, once; alarm already ended it; no hold behaves as before', () => {
  for (const marcus of [false, true]) {
    const g = { esd_held_by_helen: true, marcus_webb_contacted: marcus };
    const r = radios('historian_flatline_found', g);
    assert.equal(r.length, 1);
    assert.ok(r[0].includes('taking my hold off'));
    assert.ok(!r[0].includes('Somebody'));
    assert.equal(radios('historian_flatline_found', { ...g, hydrogen_alarm: true }).length, 0);
    const plain = radios('historian_flatline_found', { marcus_webb_contacted: marcus });
    assert.equal(plain.length, 1);
    assert.ok(plain[0].includes(marcus ? 'Somebody' : 'next to what the dial says'));
    // pressed already: the esd_activated variants, untouched by the hold
    assert.equal(radios('historian_flatline_found', { ...g, esd_activated: true }).length, 1);
    assert.ok(!radios('historian_flatline_found', { ...g, esd_activated: true })[0].includes('hold'));
  }
});

test('press radios: over the hold gets the acceptance, never "Good call"', () => {
  const base = { early_esd_activation: true };
  assert.ok(radios('esd_activated', base).some((t) => t.includes('Good call')));
  const held = radios('esd_activated', { ...base, esd_held_by_helen: true });
  assert.equal(held.length, 1);
  assert.ok(held[0].includes('I held off'));
  // a press after the historian is not over the hold
  assert.ok(!radios('esd_activated', { esd_held_by_helen: true, early_esd_activation: false }).some((t) => t.includes('I held off')));
});

test('credits: over the hold and not-held entries are disjoint', () => {
  const credits = [...erb.matchAll(/\{ "text": "(ESD pressed on the dial[^"]*)", "style": "entry", "condition": "([^"]*)" \}/g)];
  assert.equal(credits.length, 2);
  const ev = (cond, g) => !!new Function('globalVars', `return (${cond});`)({ ...globals, ...g });
  for (const held of [false, true]) {
    const g = { esd_held_by_helen: held, early_esd_activation: true, esd_before_dial: false, hydrogen_alarm: false };
    assert.equal(credits.filter((c) => ev(c[2], g)).length, 1, `held=${held}`);
  }
  assert.ok(credits.some((c) => c[1].includes('Helen held off')));
});

test('no station is gated on the hold', () => {
  assert.ok(!/authVar[^\n]*esd_held/.test(erb));
  assert.ok(!/unauthorizedText[^\n]*hold/i.test(erb));
});

// Slice 5 fix round: run the hold_ended_by_alarm condition against the globals each order leaves.
test('hold_ended_by_alarm fires only when the gas alarm, not the historian, ended a live hold', () => {
  const m = maps[maps.length - 1];
  assert.deepEqual(m.setGlobal, { hold_ended_by_alarm: true });
  const at = (g, value = true) => fires(m, value, g);
  // hold, then alarm
  assert.equal(at({ esd_held_by_helen: true }), true);
  // hold, then historian, then alarm: the historian ended the hold first
  assert.equal(at({ esd_held_by_helen: true, historian_flatline_found: true }), false);
  // alarm without a hold
  assert.equal(at({}), false);
  assert.equal(at({ esd_held_by_helen: false }), false);
  // hold, then ESD: the h2_advisory timer is cancelled by esd_activated, so the alarm never rises
  const adv = timers.find((x) => x.id === 'h2_advisory');
  assert.equal(adv.cancelOnGlobal, 'esd_activated');
  assert.ok(Object.values(adv.setGlobal || {}).includes(true) && 'hydrogen_alarm' in adv.setGlobal);
  // if the alarm event ever re-ran with the flag false, nothing fires
  assert.equal(at({ esd_held_by_helen: true }, false), false);
  // hold, alarm, then historian: the flag was already set at the alarm, and the mapping is once-only
  assert.equal(m.onceOnly, true);
  // and nothing else writes the flag, so a later historian find cannot clear it
  const writers = maps.filter((x) => x.setGlobal && 'hold_ended_by_alarm' in x.setGlobal);
  assert.equal(writers.length, 1);
  assert.equal(writers[0], m);
  assert.equal(maps.filter((x) => x.eventPattern === 'global_variable_changed:historian_flatline_found' && x.setGlobal && 'hold_ended_by_alarm' in x.setGlobal).length, 0);
  // same condition as the live-hold alarm radio
  const radio = maps.find((x) => x.eventPattern === 'global_variable_changed:hydrogen_alarm' && x.sendTimedMessage && x.sendTimedMessage.message.includes('The dial was right'));
  assert.ok(radio);
  for (const g of [{ esd_held_by_helen: true }, { esd_held_by_helen: true, historian_flatline_found: true }, {}]) {
    assert.equal(fires(radio, true, g), at(g), JSON.stringify(g));
  }
});
