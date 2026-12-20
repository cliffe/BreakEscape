// m04 office delta (4.1 to 4.3): the three new credits lines, and the unchanged "ALL THIRTEEN",
// "EVERYONE ON SITE", "OFFICE STAFF: hurt" and "ROBERT VANCE: knocked down" lines, for every route.
// Run through the repo's own credits code: closing-sequence.js (imported as is) with the music-events
// evaluator (evaluateCondition, cut out of scenario-music-events.js by source text, not retyped). The
// scenario is rendered by the validator's ERB renderer (no rails runner: the CI node job has no DB).
// Run with: node --test test/js/m04-office-delta-credits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = (fn) => { const s = [console.log, console.warn, console.error]; console.log = console.warn = console.error = () => {}; try { return fn(); } finally { [console.log, console.warn, console.error] = s; } };

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m04_critical_failure/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = rubySync(['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));

globalThis.window = { gameState: { globalVariables: {} } };
const ev = readFileSync(join(js, 'music/scenario-music-events.js'), 'utf8');
const from = ev.indexOf('function evaluateCondition(');
assert.ok(from >= 0, 'evaluateCondition not found in scenario-music-events.js: the test cannot cut it out, update the extraction');
// Cut to the function's matching closing brace (brace counting).
const open = ev.indexOf('{', ev.indexOf(')', from));
let depth = 0, to = -1;
for (let i = open; i < ev.length; i++) {
    if (ev[i] === '{') depth++;
    else if (ev[i] === '}' && --depth === 0) { to = i + 1; break; }
}
assert.ok(open > from && to > open, 'could not find the closing brace of evaluateCondition in scenario-music-events.js: update the extraction');
const fnSrc = ev.slice(from, to);
assert.ok(/\breturn\b/.test(fnSrc) && fnSrc.trimEnd().endsWith('}'), 'extracted evaluateCondition looks wrong (no return, or not closed): update the extraction');
const { evaluateCondition } = await import(dataUrl("const TAG = '[test]';\n" + fnSrc + '\nexport { evaluateCondition };'));
assert.equal(typeof evaluateCondition, 'function', 'evaluateCondition did not extract as a function');
const { replayEndingEntry } = await import(dataUrl(readFileSync(join(js, 'music/closing-sequence.js'), 'utf8')));

const base = () => ({ ...sc.globalVariables });
const rows = (g) => {
    const globals = { ...base(), ...g };
    window.gameState.globalVariables = globals;
    const found = quiet(() => replayEndingEntry(sc.music.events, globals, (c, d) => evaluateCondition(c, d)));
    assert.ok(found, 'an ending entry holds');
    return found.sequence.map((l) => l.text);
};

const STAFF_HIT = "OFFICE STAFF: struck by us, and they'll remember it";
const STAFF_HURT = "OFFICE STAFF: hurt, and that's on you";
const CREW_SWING = 'NIGHT CREW: one of them took a swing from us';
const VANCE_HIT = 'ROBERT VANCE: struck in his own office, by us';
const VANCE_KO = 'ROBERT VANCE: knocked down in his own office, by us';
const THIRTEEN = 'ALL THIRTEEN ON SITE WALKED OUT';
const NOT_ON_FEET = 'EVERYONE ON SITE GOT OUT ALIVE: not all of them on their own feet';
const NEW_LINES = [STAFF_HIT, CREW_SWING, VANCE_HIT];
const WON = { attack_prevented: true, racks_vented: false };

test('the three new globals are declared false', () => {
    for (const k of ['office_staff_attacked', 'robert_vance_attacked', 'night_crew_struck']) {
        assert.equal(sc.globalVariables[k], false, k);
    }
});

test('no hit: none of the new lines, and the base lines are as before', () => {
    const r = rows(WON);
    for (const l of NEW_LINES) assert.ok(!r.includes(l), l);
    assert.ok(r.includes(THIRTEEN));
    assert.ok(!r.includes(STAFF_HURT) && !r.includes(VANCE_KO));
});

test('a hit on Ibrahim or Joanne, no KO: the struck line only; everyone still walked out', () => {
    const r = rows({ ...WON, office_staff_attacked: true });
    assert.ok(r.includes(STAFF_HIT));
    assert.ok(!r.includes(STAFF_HURT));
    assert.ok(!r.includes(CREW_SWING) && !r.includes(VANCE_HIT));
    assert.ok(r.includes(THIRTEEN));
    assert.ok(!r.includes(NOT_ON_FEET));
});

test('a hit then a KO (either of the pair): the hurt line only', () => {
    for (const ko of ['ibrahim_ko', 'joanne_ko']) {
        const r = rows({ ...WON, office_staff_attacked: true, [ko]: true });
        assert.ok(!r.includes(STAFF_HIT), `${ko}: struck line hidden`);
        assert.ok(r.includes(STAFF_HURT), `${ko}: hurt line shown`);
        assert.ok(r.includes(NOT_ON_FEET) && !r.includes(THIRTEEN), `${ko}: not on their feet`);
    }
});

test('a KO with no recorded hit: the hurt line only', () => {
    const r = rows({ ...WON, ibrahim_ko: true });
    assert.ok(r.includes(STAFF_HURT) && !r.includes(STAFF_HIT));
});

test('the night crew took a punch: the swing line; everyone still walked out', () => {
    const r = rows({ ...WON, night_crew_struck: true });
    assert.ok(r.includes(CREW_SWING));
    assert.ok(!r.includes(STAFF_HIT) && !r.includes(VANCE_HIT));
    assert.ok(r.includes(THIRTEEN) && !r.includes(NOT_ON_FEET));
});

test('Vance hit, no KO: the struck line; Vance hit then KO: the knocked-down line only', () => {
    const hit = rows({ ...WON, robert_vance_attacked: true });
    assert.ok(hit.includes(VANCE_HIT) && !hit.includes(VANCE_KO));
    assert.ok(hit.includes(THIRTEEN));
    const ko = rows({ ...WON, robert_vance_attacked: true, robert_vance_ko: true });
    assert.ok(!ko.includes(VANCE_HIT) && ko.includes(VANCE_KO));
    assert.ok(ko.includes(NOT_ON_FEET) && !ko.includes(THIRTEEN));
});

const VANCE_NEVER_MET = 'ROBERT VANCE: never met, you went round him';

test('Vance punched, never talked to: "never met" hidden, "struck" shown', () => {
    const r = rows({ ...WON, robert_vance_attacked: true, vance_spoken: false, vance_is_ally: false });
    assert.ok(!r.includes(VANCE_NEVER_MET), 'never-met line hidden');
    assert.ok(r.includes(VANCE_HIT), 'struck line shown');
    const clean = rows({ ...WON, vance_spoken: false, vance_is_ally: false });
    assert.ok(clean.includes(VANCE_NEVER_MET), 'never-met line still shows with no punch');
});

test('all three at once: each new line shows once and the others are unchanged', () => {
    const r = rows({ ...WON, office_staff_attacked: true, robert_vance_attacked: true, night_crew_struck: true });
    for (const l of NEW_LINES) assert.equal(r.filter((t) => t === l).length, 1, l);
});
