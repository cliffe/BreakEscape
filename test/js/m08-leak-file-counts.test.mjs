// m08 fixes v2 (item 2): the Leak Inquiry file shows no times before the player
// holds them. The count rows are neutral from the first open ("0 of 3"); each
// suspect's times show on his card once that fact is held, in any order, and the
// file opened before or after the evidence reads the same for the same holdings.
// Renders the real scenario ERB and builds the real board model.
// Run with: node test/js/m08-leak-file-counts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

globalThis.window = globalThis.window || {};
const { buildDeductionModel } = await import(pathToFileURL(join(root, 'public/break_escape/js/minigames/intel-board/deduction-model.js')));

const sc = skip ? null : render();
const TIME = /\d{1,2}:\d{2}/;
const FACT = { agent_vector: 'm08_door_vector', agent_phantom: 'm08_door_phantom', agent_nightshade: 'm08_door_nightshade' };
const globalsHolding = (facts) => Object.fromEntries(facts.map((f) => [`se_intel_${f}`, true]));
const model = (facts) => buildDeductionModel(sc.social, globalsHolding(facts), {});
const countsText = (m) => JSON.stringify(m.counts.map((r) => [r.label, r.line]));
const cardText = (m, s) => m.suspects.find((x) => x.id === s).slots.flatMap((y) => y.cells).map((c) => c.text).join(' ');

test('first open: 0 of 3, and no time anywhere in the counts or on the cards', { skip }, () => {
    const m = model([]);
    assert.match(m.progress.line, /^0 of 3\b/);
    assert.ok(!TIME.test(countsText(m)), `count rows show a time: ${countsText(m)}`);
    assert.ok(!/flight/i.test(countsText(m)), 'count rows give away the flight');
    for (const s of Object.keys(FACT)) assert.ok(!TIME.test(cardText(m, s)), `${s}'s card shows a time before it is held`);
});

test('each set of times shows once its fact is held, and only that set, in either order', { skip }, () => {
    for (const order of [['agent_vector', 'agent_phantom', 'agent_nightshade'], ['agent_nightshade', 'agent_phantom', 'agent_vector']]) {
        const held = [];
        for (const s of order) {
            held.push(s);
            const m = model(held.map((x) => FACT[x]));
            assert.match(m.progress.line, new RegExp(`^${held.length} of 3\\b`));
            for (const t of Object.keys(FACT)) {
                const shows = TIME.test(cardText(m, t));
                assert.equal(shows, held.includes(t), `${t} after ${held.join(',')}: times shown ${shows}`);
            }
            assert.ok(!TIME.test(countsText(m)), 'count rows stay neutral once held; the times are on the cards');
        }
    }
});

test('file opened after the evidence reads the same as one opened before it and kept open', { skip }, () => {
    const all = Object.values(FACT);
    const before = model([]); // opened first
    const after = model(all); // the printout read, then the file opened
    assert.notDeepEqual(before.counts.map((r) => r.found), after.counts.map((r) => r.found));
    assert.deepEqual(after.counts.map((r) => r.found), [1, 1, 1]);
    assert.match(cardText(after, 'agent_nightshade'), /10:15/);
    assert.match(cardText(after, 'agent_phantom'), /10:09/);
    assert.match(cardText(after, 'agent_vector'), /10:24/);
});
