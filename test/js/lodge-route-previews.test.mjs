// MISTAKES_COST_INFO_PLAN slice J (rule 1c): every route object in eh_lodge says what kind of thing it offers, and its
// examine line becomes "Nothing here you don't already have." once every cell it offers is held (item e).
// Pure data plus conditional-text.js (no window). Run with: node test/js/lodge-route-previews.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { indexScenario, objectOf } from './helpers/lodge-route-audit.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dataUrl = (file) => 'data:text/javascript;base64,' + Buffer.from(readFileSync(join(root, file), 'utf8')).toString('base64');
const { resolveObjectField, routeObjectHeld, ROUTE_HELD_TEXT } = await import(dataUrl('public/break_escape/js/utils/conditional-text.js'));
const D = await import(dataUrl('public/break_escape/js/systems/social-deduction.js'));

function render(name) {
    const r = spawnSync('ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(join(root, `scenarios/${name}/scenario.json.erb`), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
const sc = render('eh_lodge');
const ix = indexScenario(sc);

// object id -> set of cells the audit says it offers (every non-talk route, over every cell)
const offers = new Map();
for (const c of ix.cells) for (const r of c.routes) {
    if (r.via === 'npc') continue;
    const o = objectOf(ix, r, c);
    if (!offers.has(o)) offers.set(o, new Set());
    offers.get(o).add(c.id);
}
const nodeOf = (id) => ix.containers.get(id).node;
const heldGlobals = (facts) => Object.fromEntries(facts.map((f) => [`se_intel_${f}`, true]));

test('the audit finds the route objects this slice covers (19)', () => {
    assert.equal(offers.size, 19);
});

test('every route object carries routeFacts equal to the cells the audit says it offers', () => {
    for (const [id, cells] of offers) {
        const node = nodeOf(id);
        assert.ok(Array.isArray(node.routeFacts) && node.routeFacts.length, `${id} has routeFacts`);
        assert.deepEqual([...node.routeFacts].sort(), [...cells].sort(), `${id} routeFacts match the audit`);
    }
});

test('no other object carries routeFacts', () => {
    for (const info of ix.containers.values()) {
        if (info.item) continue;
        if (info.node.routeFacts !== undefined) assert.ok(offers.has(info.obj), `${info.obj} is a route object`);
    }
});

test('every route object has preview text: its observations say what kind of thing it offers', () => {
    const KIND = /\b(where|who|when|carr(y|ies)|wear|post(s|ed|ing)?|forum|online|borrowed|reading|belongs?|record)\b/i;
    for (const id of offers.keys()) {
        const obs = nodeOf(id).observations;
        assert.equal(typeof obs, 'string', `${id} has observations`);
        assert.match(obs, KIND, `${id}: the preview names a kind of thing`);
        assert.ok(obs.length > 40, `${id}: more than a bare label`);
    }
});

test('no preview names a suspect as guilty, gives the answer, or shows a route count', () => {
    const names = ix.ded.suspects.flatMap((s) => {
        const p = (sc.npcs || []).find((n) => n.id === s) || {};
        return [s.replace(/^ded_l_/, ''), ...(p.displayName ? p.displayName.split(/\s+/) : [])];
    }).filter((n) => n.length > 2);
    const FORBID = /\b(guilty|culprit|cultist|cult\b|sworn|scribe|tidemark(ed)?\b|murder|killer|drowned|sigil|tattoo|deepone|codex)\b/i;
    const COUNT = /\b(two|three|four|five|another|second|third|other|more|extra|several|both|either)\s+(way|ways|route|routes|source|sources|clue|clues|copy|copies)\b|\b\d+\s+(routes?|ways?|clues?)\b/i;
    for (const id of offers.keys()) {
        const obs = nodeOf(id).observations;
        assert.doesNotMatch(obs, FORBID, `${id}: no answer or profile word in the preview`);
        assert.doesNotMatch(obs, COUNT, `${id}: no route count`);
        assert.doesNotMatch(obs, /\b(guilty|innocent|proves?|proof)\b/i, `${id}: no verdict word`);
        for (const n of names) assert.doesNotMatch(obs, new RegExp(`${n}[^.]*\\b(is|are|was)\\b[^.]*\\b(guilty|member of the circle)\\b`, 'i'), `${id}: ${n} is not named guilty`);
    }
});

test('previews read the same way for every suspect: no object preview is more specific for Quayle', () => {
    // Quayle's extra physical route gets no wording of its own: her name appears in no preview sentence the plan adds
    for (const id of offers.keys()) {
        const added = nodeOf(id).observations;
        assert.doesNotMatch(added, /\bQuayle\b/, `${id}: preview names no suspect`);
    }
});

test('examine line: not held and partly held keep the normal text; fully held reads "Nothing here you don\'t already have."', () => {
    assert.equal(ROUTE_HELD_TEXT, "Nothing here you don't already have.");
    for (const [id, cells] of offers) {
        const node = nodeOf(id);
        const all = [...cells];
        assert.equal(resolveObjectField(node, 'observations', null, {}), node.observations, `${id}: nothing held`);
        for (const missing of all) {
            const rest = all.filter((c) => c !== missing);
            assert.equal(resolveObjectField(node, 'observations', null, heldGlobals(rest)), node.observations, `${id}: ${missing} missing, normal text`);
        }
        assert.equal(resolveObjectField(node, 'observations', null, heldGlobals(all)), ROUTE_HELD_TEXT, `${id}: all held`);
        assert.equal(resolveObjectField(node, 'text', null, heldGlobals(all)), node.text ?? null, `${id}: text is never switched`);
    }
});

test('held means the casebook\'s held: routeObjectHeld agrees with heldFromGlobals', () => {
    const intel = sc.social.intelFacts;
    const ids = Object.keys(intel);
    for (const [id, cells] of offers) {
        const node = nodeOf(id);
        const half = [...cells].slice(0, Math.max(1, cells.size - 1));
        for (const g of [{}, heldGlobals(half), heldGlobals([...cells]), { ...heldGlobals([...cells]), [`se_intel_${[...cells][0]}`]: false }, { ...heldGlobals([...cells]), [`se_intel_${[...cells][0]}`]: 'true' }]) {
            const held = new Set(D.heldFromGlobals(g, intel));
            assert.equal(routeObjectHeld(node, g), cells.size > 0 && [...cells].every((c) => held.has(c)), id);
        }
    }
    assert.ok(ids.length > 0);
});

test('an object with no routeFacts, or an empty list, never switches', () => {
    const all = { se_intel_a: true };
    assert.equal(resolveObjectField({ observations: 'Plain.' }, 'observations', null, all), 'Plain.');
    assert.equal(resolveObjectField({ observations: 'Plain.', routeFacts: [] }, 'observations', null, all), 'Plain.');
    assert.equal(resolveObjectField({ observations: 'Plain.', routeFacts: ['a'] }, 'observations', null, all), ROUTE_HELD_TEXT);
});

test('test_mistakes_cost_info: its route objects carry routeFacts that name real facts', () => {
    const t = render('test_mistakes_cost_info');
    const facts = t.social.intelFacts;
    const objs = Object.values(t.rooms).flatMap((r) => r.objects || []).filter((o) => o.routeFacts);
    assert.ok(objs.length >= 3);
    for (const o of objs) for (const f of o.routeFacts) assert.ok(facts[f], `${o.id}: ${f} is an intel fact`);
});
