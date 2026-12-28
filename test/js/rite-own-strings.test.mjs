// E1: a mission's own words for the rite screen (`doom.riteStrings`): opt-in, today's words otherwise, text only.
// Real source against jsdom. Run with: bin/test-js test/js/rite-own-strings.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
globalThis.window = dom.window;
const { riteView, openRiteScreen, riteOwnStrings, RITE_OWN_MAX, RITE_STRINGS } = await import('../../public/break_escape/js/ui/rite-screen.js');
const doc = dom.window.document;

const tiers = [{ at: 0, label: 'Quiet' }, { at: 50, label: 'Roused' }];
const data = { ok: true, level: 62, max: 100, drift: 0, causes: [] };
const make = (strings, extra = {}) => riteView({ trigger: 'seal', data, tiers, strings, ...extra });
const HOSTILE = '<img src=x onerror=alert(1)>';

test('with no riteStrings, an empty set or junk, the view is exactly today\'s', () => {
  const today = {
    trigger: 'seal', hasX: true, title: 'THE RITE', level: 62, max: 100, fillPercent: 62, tideLine: 'Tide 62 of 100',
    tierLabel: 'ROUSED', belowLine: 'Below: ROUSED.', because: 'Nothing makes it harder yet.', causes: [], unavailable: false, earlyLine: '', startLine: '', driftLine: '', atRite: [],
    sentence: 'Any cultist you haven\'t caught will be down there.', goNote: ''
  };
  for (const strings of [undefined, null, {}, 'THE END', ['x'], 7]) assert.deepEqual(make(strings), today, JSON.stringify(strings));
});

test('each key replaces its own line, and below leaves the tier line alone', () => {
  const v = make({ title: 'THE STORM', tide: 'Storm <level> of <max>', below: 'They are still out there.', why: 'Why it broke', noCauses: 'It came anyway.', go: 'PUT TO SEA' });
  assert.equal(v.title, 'THE STORM');
  assert.equal(v.tideLine, 'Storm 62 of 100');
  assert.equal(v.sentence, 'They are still out there.');
  assert.equal(v.belowLine, 'Below: ROUSED.');
  assert.deepEqual(v.words, { why: 'Why it broke', noCauses: 'It came anyway.', go: 'PUT TO SEA' });
});

test('<readout> is the gauge\'s own display', () => {
  const display = { format: 'band', bands: [{ from: 0, label: 'Calm' }, { from: 50, label: 'Gale' }] };
  assert.equal(make({ tide: 'Weather: <readout>' }, { display }).tideLine, 'Weather: Gale');
});

test('unknown keys, non-strings, blank and over-long values are ignored', () => {
  assert.deepEqual(riteOwnStrings({ restart: 'No', sentence: 'No', title: 5, why: '   ', go: 'x'.repeat(RITE_OWN_MAX.go + 1) }), {});
  assert.deepEqual(riteOwnStrings({ go: 'x'.repeat(RITE_OWN_MAX.go) }), { go: 'x'.repeat(RITE_OWN_MAX.go) });
  assert.deepEqual(make({ restart: 'No', atRite: 'No' }), make());
});

test('the screen shows the mission\'s words, and a hostile string stays text', () => {
  const handle = openRiteScreen({ doc, view: make({ title: HOSTILE, tide: HOSTILE, why: HOSTILE, noCauses: HOSTILE, go: '<b>GO</b>', below: HOSTILE }) });
  const overlay = doc.querySelector('.rite-overlay');
  assert.equal(overlay.querySelectorAll('img, b').length, 0);
  for (const sel of ['.rite-title', '.rite-tide', '.rite-heading', '.rite-why .rite-line', '.rite-sentence']) {
    assert.equal(overlay.querySelector(sel).textContent, HOSTILE, sel);
  }
  assert.equal(overlay.querySelector('.rite-go').textContent, '<b>GO</b>');
  assert.equal(overlay.getAttribute('aria-label'), HOSTILE);
  handle.close();
  const plain = openRiteScreen({ doc, view: make() });
  assert.equal(doc.querySelector('.rite-heading').textContent, RITE_STRINGS.why);
  assert.equal(doc.querySelector('.rite-go').textContent, RITE_STRINGS.go);
  plain.close();
});

test('the runtime hands the mission\'s doom.riteStrings to the view', () => {
  const src = readFileSync(new URL('../../public/break_escape/js/systems/deduction-runtime.js', import.meta.url), 'utf8');
  assert.match(src, /riteView\(\{[^\n]*strings: scenario\?\.doom\?\.riteStrings/);
});

test('start gives the starting amount the mission\'s words, at most 80 characters, as text', () => {
  const withStart = { ...data, start: 20 };
  assert.equal(RITE_OWN_MAX.start, 80);
  assert.equal(make({ start: 'The sea was already up.' }, { data: withStart }).startLine, '+20 The sea was already up.');
  assert.equal(make({ start: 'x'.repeat(81) }, { data: withStart }).startLine, `+20 ${RITE_STRINGS.start}`);
  assert.equal(make({ start: 'The sea was already up.' }).startLine, '');
  const handle = openRiteScreen({ doc, view: make({ start: HOSTILE }, { data: withStart }) });
  assert.equal(doc.querySelectorAll('.rite-overlay img').length, 0);
  assert.equal(doc.querySelector('.rite-start').textContent, `+20 ${HOSTILE}`);
  handle.close();
});

test('early has no default, takes at most 120 characters, and stays text', () => {
  const early = (value) => make({ early: value }, { trigger: 'tide' }).earlyLine;
  assert.equal(RITE_OWN_MAX.early, 120);
  assert.equal('early' in RITE_STRINGS, false);
  assert.equal(early('x'.repeat(120)), 'x'.repeat(120));
  assert.equal(early('x'.repeat(121)), '');
  const handle = openRiteScreen({ doc, view: make({ early: HOSTILE }, { trigger: 'tide' }) });
  assert.equal(doc.querySelectorAll('.rite-overlay img').length, 0);
  assert.equal(doc.querySelector('.rite-early').textContent, HOSTILE);
  handle.close();
});

test('<reading> fills like <readout> in a mission\'s tide line', () => {
  const display = { format: 'unit', unit: 'ft' };
  const v = make({ tide: '<reading> / <readout>' }, { display });
  assert.ok(!v.tideLine.includes('<'), v.tideLine);
  assert.equal(v.tideLine.split(' / ')[0], v.tideLine.split(' / ')[1]);
});

test('limits count characters as the validator and schema do, not UTF-16 units', () => {
  const go = `${'x'.repeat(RITE_OWN_MAX.go - 1)}\u{1F30A}`; // at the limit, two units for the last character
  assert.deepEqual(riteOwnStrings({ go }), { go });
  assert.deepEqual(riteOwnStrings({ go: `${go}x` }), {});
});
