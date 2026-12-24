// m02 S2 fix r1: credits agree with the debrief when Reeves is knocked out after an arrest, and the two
// Ghost "Ward 3" lines (appended mappings) keep their conditions and plain wording.
// Run with: node --test test/js/m02-s2-credits-ghost-strike.test.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const credits = SC.music.events.find(e => e.credits).credits;
const shownFor = (over) => {
    const G = { ...SC.globalVariables, ...over };
    return credits.filter(c => !c.condition || new Function('globalVars', `return (${c.condition});`)(G)).map(c => c.text);
};
const reeves = (over) => shownFor(over).filter(t => t.startsWith('GRAHAM REEVES'));

test('credits: arrested then knocked out shows only Neutralised', () => {
    const out = reeves({ insider_asset_arrested: true, night_security_supervisor_ko: true });
    assert.equal(out.length, 1, out.join('|'));
    assert.match(out[0], /Neutralised/);
});
test('credits: arrested alone shows Identified and detained; KO alone shows Neutralised', () => {
    const a = reeves({ insider_asset_arrested: true });
    assert.equal(a.length, 1);
    assert.match(a[0], /Identified and detained/);
    const k = reeves({ night_security_supervisor_ko: true });
    assert.equal(k.length, 1);
    assert.match(k[0], /Neutralised/);
});

const findAll = (n, f, out = []) => {
    if (Array.isArray(n)) n.forEach(x => findAll(x, f, out));
    else if (n && typeof n === 'object') { if (f(n)) out.push(n); Object.values(n).forEach(x => findAll(x, f, out)); }
    return out;
};
test('Ghost Ward 3 lines: one for paying, one for the keys, plain wording', () => {
    const ghost = findAll(SC, n => n.id === 'ghost' && Array.isArray(n.eventMappings))[0];
    const maps = ghost.eventMappings.filter(m => m.eventPattern === 'global_variable_changed:ghost_strike_go' && m.sendTimedMessage);
    const paid = maps.find(m => /paid_ransom/.test(m.condition || ''));
    const keys = maps.find(m => /ghost_keys_used/.test(m.condition || ''));
    assert.equal(paid.sendTimedMessage.message, "You read my log. Ward 3's pumps were next. You paid, so I'll leave them alone.");
    assert.equal(keys.sendTimedMessage.message, "You read my log. Ward 3's pumps were next. You took my keys, so they're safe from me.");
    for (const m of [paid, keys]) { assert.equal(m.onceOnly, true); assert.ok(!/paper/.test(m.sendTimedMessage.message)); }
});

// The hospital headline: exactly one of two lines, on every ending. The pharmacy line shows only when Ghost
// locked it again after a broken promise; a save from before the setting existed counts as not locked.
const headline = (G) => credits
    .filter(c => /^ST\. CATHERINE'S REGIONAL:/.test(c.text))
    .filter(c => !c.condition || new Function('globalVars', `return (${c.condition});`)(G)).map(c => c.text);
test('credits: the hospital headline follows the pharmacy', () => {
    const restored = ["ST. CATHERINE'S REGIONAL: CLINICAL SYSTEMS RESTORED"];
    const relocked = ["ST. CATHERINE'S REGIONAL: WARDS RESTORED; PHARMACY LOCKED AGAIN BY GHOST"];
    const without = { ...SC.globalVariables };
    delete without.ghost_pharmacy_relocked;
    const endings = [{ ghost_keys_used: true }, { paid_ransom: true }, { ward_recovering: true }, {}];
    for (const e of endings) {
        for (const exposed_hospital of [true, false]) {
            const over = { ransom_decision_made: true, exposed_hospital, ...e };
            const label = JSON.stringify(over);
            assert.deepEqual(headline({ ...without, ...over }), restored, `missing: ${label}`);
            assert.deepEqual(headline({ ...without, ...over, ghost_pharmacy_relocked: false }), restored, `false: ${label}`);
            assert.deepEqual(headline({ ...without, ...over, ghost_pharmacy_relocked: true }), relocked, `true: ${label}`);
        }
    }
});
