// m03 Phase 2 slice 4: the guard, Sterling and next-hospital credits rows for every route, run through
// the repo's own credits code: closing-sequence.js (imported as is) with the music-events evaluator
// (evaluateCondition, cut out of scenario-music-events.js by source text, not retyped). The scenario
// is rendered by the validator's ERB renderer (no rails runner: the CI node job has no DB).
// Run with: node --test test/js/m03-phase2-s4-credits.test.mjs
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
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m03_ghost_in_the_machine/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = rubySync(['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));

globalThis.window = { gameState: { globalVariables: {} } };
const ev = readFileSync(join(js, 'music/scenario-music-events.js'), 'utf8');
const from = ev.indexOf('function evaluateCondition(');
assert.ok(from >= 0, 'evaluateCondition not found in scenario-music-events.js: the test cannot cut it out, update the extraction');
// Cut to the function's matching closing brace (brace counting, so a nested block or a later
// top-level function cannot move the cut).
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
// The credits rows the real replay shows for these globals (victoria_fate given so the ending entry holds).
const rows = (g) => {
    const globals = { ...base(), ...g };
    window.gameState.globalVariables = globals;
    const found = quiet(() => replayEndingEntry(sc.music.events, globals, (c, d) => evaluateCondition(c, d)));
    assert.ok(found, 'an ending entry holds');
    return found.sequence.map((l) => l.text);
};
const GUARD = /^THE GUARD/;
const guard = (g) => rows(g).filter((t) => GUARD.test(t));
const sterling = (g) => rows(g).filter((t) => /^VICTORIA STERLING/.test(t));
const hospital = (g) => rows(g).filter((t) => /HOSPITAL/.test(t));
const G1 = 'THE GUARD: LIED TO, AND BELIEVED';
const G2 = 'THE GUARD: LIED TO, AND WENT TO CHECK WITH STERLING';
const G3 = 'THE GUARD: LIED TO; YOU REACHED STERLING BEFORE HE COULD CHECK';
const G4 = 'THE GUARD: TOLD WHO YOU WERE';
const G5 = 'THE GUARD: TOLD WHO YOU WERE, AND WENT STRAIGHT TO STERLING';
const G7 = 'THE GUARD: CAUGHT YOU RUNNING, AND RADIOED STERLING';
const CAUGHT = 'THE GUARD: CAUGHT YOU, AND KNOWS YOUR FACE';
const F = { victoria_fate: 'arrested', sterling_site_traded: false };

test('guard rows: one row per route', () => {
    assert.deepEqual(guard({ ...F, guard_lie_believed: true }), [G1], 'believed, no walk');
    assert.deepEqual(guard({ ...F, terry_to_sterling: true, sterling_alerted: true }), [G2], 'lie, reached her');
    assert.deepEqual(guard({ ...F, terry_to_sterling: true }), [G2], 'notebook, beat him');
    assert.deepEqual(guard({ ...F, terry_to_sterling: true, guard_lie_believed: true }), [G3], 'excuse, beat him');
    assert.deepEqual(guard({ ...F, guard_told_safetynet: true, terry_to_sterling: true, sterling_alerted: true }), [G5], 'told, reached her');
    assert.deepEqual(guard({ ...F, guard_told_safetynet: true }), [G4], 'told, no walk');
    // Told SAFETYNET, Terry walked, the player beat him (no alert): the told-only row, no debrief guard line.
    assert.deepEqual(guard({ ...F, guard_told_safetynet: true, terry_to_sterling: true }), [G4], 'told, Terry walked, beat him');
});

test('guard rows: lie then knockout shows none of G1-G7 and the knockout row', () => {
    const r = rows({ ...F, terry_to_sterling: true, sterling_alerted: true, guard_knocked_out: true });
    for (const g of [G1, G2, G3, G4, G5, G7]) assert.ok(!r.includes(g), g);
    assert.ok(r.some((t) => /KNOCKED OUT ON SHIFT/.test(t)));
});

test('guard rows: bribe with walk state shows PAID OFF only', () => {
    assert.deepEqual(guard({ ...F, guard_bribed: true, terry_to_sterling: true, sterling_alerted: true }),
        ['THE GUARD: PAID OFF, five hundred of ours in his pocket']);
});

test('guard rows: told then a Run radio shows no told row (accepted gap, pinned)', () => {
    assert.deepEqual(guard({ ...F, guard_told_safetynet: true, sterling_alerted: true }), []);
});

test('guard rows: radio route shows G7 only, even when caught once', () => {
    assert.deepEqual(guard({ ...F, sterling_alerted: true }), [G7]);
    assert.deepEqual(guard({ ...F, sterling_alerted: true, guard_detection_count: 1 }), [G7]);
    assert.ok(!guard({ ...F, sterling_alerted: true, guard_detection_count: 1 }).includes(CAUGHT));
    assert.deepEqual(guard({ ...F, guard_detection_count: 1 }), [CAUGHT], 'caught, no alert: the old row');
});

test('Sterling escaped rows: exactly one, by sterling_gone', () => {
    assert.deepEqual(sterling({ victoria_fate: 'escaped' }).filter((t) => /ESCAPED/.test(t)),
        ['VICTORIA STERLING: ESCAPED, walked past you; the evidence stayed, she didn\'t']);
    assert.deepEqual(sterling({ victoria_fate: 'escaped', sterling_gone: true }).filter((t) => /ESCAPED/.test(t)),
        ['VICTORIA STERLING: ESCAPED, warned, and gone before you reached her']);
});

test('hospital rows: one per danny_named_sites x next_site_sold; Danny KO without a sale is not SOLD', () => {
    const N = 'NINE MORE HOSPITALS ON THE SAME FTP BUILD: named by Foster, patched before the next job';
    const SN = 'THE NEXT HOSPITAL: SOLD LAST NIGHT, patched before use once Foster named the sites';
    const SU = 'THE NEXT HOSPITAL: SOLD LAST NIGHT, still unpatched, somewhere on the 214-site survey';
    const NEI = 'THE NEXT HOSPITAL: somewhere on the 214-site survey, still running St. Catherine\'s build';
    assert.deepEqual(hospital({ ...F, danny_named_sites: true, next_site_sold: false }), [N]);
    assert.deepEqual(hospital({ ...F, danny_named_sites: true, next_site_sold: true }), [SN]);
    assert.deepEqual(hospital({ ...F, danny_named_sites: false, next_site_sold: true }), [SU]);
    assert.deepEqual(hospital({ ...F, danny_named_sites: false, next_site_sold: false }), [NEI]);
    const ST = 'THE NEXT HOSPITAL: SOLD LAST NIGHT, patched before use once Sterling named it';
    assert.deepEqual(hospital({ ...F, danny_named_sites: false, next_site_sold: true, sterling_site_traded: true }), [ST]);
    assert.deepEqual(hospital({ ...F, danny_named_sites: true, next_site_sold: true, sterling_site_traded: true }), [ST], 'Danny named the sites too: one row');
    assert.deepEqual(hospital({ ...F, danny_ko: true, danny_fate: 'ko', next_site_sold: false }), [NEI]);
    const STOP = 'THE NEXT HOSPITAL: SALE STOPPED, Sterling\'s phone seized with the offer unanswered; the site is still unpatched';
    assert.deepEqual(hospital({ ...F, sale_offer_closed: true }), [STOP]);
    assert.deepEqual(hospital({ ...F, sale_offer_closed: true, next_site_sold: true }), [SU], 'she accepted in the room: not stopped');
    assert.deepEqual(hospital({ ...F, sale_offer_closed: true, next_site_sold: true, sterling_site_traded: true }), [ST], 'traded then arrested: not stopped');
    assert.deepEqual(hospital({ ...F, sale_offer_closed: true, danny_named_sites: true }), [N], 'stopped, then Danny named the sites: one row');
});
