// m06 endings check: what HaX says about Priya Raghavan in the debrief agrees with her credits
// line on every route (knocked out, struck, left alone; with and without her write-up).
// Run with: node test/js/m06-debrief-credits-raghavan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { renderScenario, holds, root } from './helpers/mapping-sim.mjs';

const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || inkjs.default.Story;
const debrief = readFileSync(join(root, 'scenarios/m06_follow_the_money/ink/m06_closing_debrief.json'), 'utf8').replace(/^\uFEFF/, '');

const { scenario, error } = renderScenario('m06_follow_the_money');
assert.ok(scenario, 'm06 renders: ' + String(error).slice(0, 300));

// Every credits entry that names her, wherever the block sits in the scenario.
const entries = [];
(function walk(v) {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    if (typeof v.text === 'string' && v.text.startsWith('PRIYA RAGHAVAN') && typeof v.condition === 'string') entries.push(v);
    Object.values(v).forEach(walk);
})(scenario);

const FLAGS = ['analyst_spoken', 'analyst_walked_through', 'analyst_told', 'analyst_ko', 'analyst_struck', 'found_blockchain_evidence'];

function creditsFor(g) {
    return entries.filter((e) => holds(e.condition, { globals: g, data: {} })).map((e) => e.text);
}

function debriefFor(g) {
    const story = new Story(debrief);
    for (const [k, v] of Object.entries(g)) if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v;
    story.ChoosePathString('cover_and_staff');
    const out = [];
    while (story.canContinue) out.push(story.Continue().trim());
    return out.filter((l) => /Raghavan/.test(l));
}

// Every combination the game can reach: told and walked through both need a talk first.
const routes = [];
for (let i = 0; i < 1 << FLAGS.length; i++) {
    const g = Object.fromEntries(FLAGS.map((f, b) => [f, Boolean(i & (1 << b))]));
    if ((g.analyst_walked_through || g.analyst_told) && !g.analyst_spoken) continue;
    routes.push(g);
}

test('the credits hold her four outcomes, never two at once', () => {
    assert.equal(entries.length, 4);
    for (const g of routes) assert.ok(creditsFor(g).length <= 1, JSON.stringify(g));
});

test('knocked out: both say so, and the debrief credits her work only when it reached the player', () => {
    for (const g of routes.filter((r) => r.analyst_ko)) {
        const said = debriefFor(g);
        assert.match(creditsFor(g)[0], /Knocked out; had done nothing wrong/, JSON.stringify(g));
        assert.equal(said.length, 1, JSON.stringify(g));
        assert.match(said[0], /woke up on the lab floor/);
        assert.equal(/drew us the money/.test(said[0]), g.found_blockchain_evidence, JSON.stringify(g));
    }
});

test('not knocked out: neither says she was', () => {
    for (const g of routes.filter((r) => !r.analyst_ko)) {
        assert.ok(!/Knocked out/.test(creditsFor(g).join()), JSON.stringify(g));
        assert.ok(!/lab floor|drew us the money/.test(debriefFor(g).join()), JSON.stringify(g));
    }
});

test('no credits line claims her graph gave us the money', () => {
    for (const e of entries) assert.ok(!/drew us|the money/i.test(e.text));
});
