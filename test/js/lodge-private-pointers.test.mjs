// eh_lodge: two plain pointers towards the clues behind locks. Every member's portal profile carries
// one "where it is" line, so no profile stands out, and the handler sends one text, once, when the
// three public clue sources (mail log, library printouts, cloakroom coats) are all in.
// Messages name ids only, never the scenario's text.
// Run with: bin/test-js test/js/lodge-private-pointers.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const rendered = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: erb, encoding: 'utf8', maxBuffer: 1 << 28 });
assert.equal(rendered.status, 0, 'the scenario renders');
const scenario = JSON.parse(rendered.stdout);

const PUBLIC = ['lodge_public_mail', 'lodge_public_prints', 'lodge_public_coats'];
const EARNED_BY = { lodge_public_mail: 'tc_ded_l_quayle_interests_0', lodge_public_prints: 'tc_ded_l_wrona_interests_0', lodge_public_coats: 'tc_ded_l_oduya_belongings_0' };
const handler = Object.values(scenario.rooms).flatMap((r) => r.npcs || []).concat(scenario.startItemsInInventory || [])
    .find((n) => n.id === 'ded_l_handler');
const mappings = handler.eventMappings.filter((m) => m.setGlobal && 'lodge_public_told' in m.setGlobal);

// The `&&` of names, `!name` and `=== true` that these conditions use.
function holds(condition, globals, value) {
    return condition.split('&&').map((t) => t.trim()).every((term) => {
        if (term === 'data.value === true') return value === true;
        const m = /^(!?)globalVars\.(\w+)$/.exec(term);
        assert.ok(m, `a term outside the simple grammar in ${condition.length} characters`);
        assert.ok(m[2] in scenario.globalVariables, `${m[2]} is declared`);
        return m[1] ? !globals[m[2]] : !!globals[m[2]];
    });
}

function play(order, start = {}) {
    const globals = { ...start };
    let sent = 0;
    for (const name of order) {
        globals[name] = true;
        for (const m of mappings) {
            if (m.eventPattern !== `global_variable_changed:${name}` || !holds(m.condition, globals, true)) continue;
            Object.assign(globals, m.setGlobal);
            sent += 1;
        }
    }
    return sent;
}

test('the text comes once, whichever public source is read last', () => {
    const [a, b, c] = PUBLIC;
    for (const order of [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) {
        assert.equal(play(order), 1, order.join(', '));
        assert.equal(play([...order, ...order]), 1, `again: ${order.join(', ')}`);
    }
});

test('two sources out of three send nothing, nor does a case that is over', () => {
    for (const left of PUBLIC) assert.equal(play(PUBLIC.filter((n) => n !== left)), 0, `without ${left}`);
    for (const over of ['lodge_gone_below', 'deduction_closed', 'pq_finale']) {
        assert.equal(play(PUBLIC, { [over]: true }), 0, over);
    }
});

test('the three mappings say the same thing and give no count and no name', () => {
    assert.equal(mappings.length, 3);
    const texts = new Set(mappings.map((m) => m.sendTimedMessage.message));
    assert.equal(texts.size, 1);
    assert.doesNotMatch([...texts][0], /\d|\b(two|three|four|sign|signs|Quayle|Menon|Ravi|Oduya|Wrona|Tomasz|Hargreaves)\b/i);
    for (const m of mappings) assert.equal(m.sendTimedMessage.waitUntilIdle, true);
});

test('the server marks each public source when a cell only that source gives is earned', () => {
    const { onEarn } = scenario.social.deduction;
    for (const [key, cell] of Object.entries(EARNED_BY)) {
        const setters = Object.keys(onEarn).filter((c) => onEarn[c].some((a) => a.type === 'set_global' && a.key === key && a.value === true));
        assert.deepEqual(setters, [cell], key);
        // A public source can be read without opening anybody's bag: a route of its own, or a text the rail shows on sight.
        const onSight = Object.values(scenario.social.deduction.topicClues.objectTexts).some((t) => t.cell === cell && t.inSight === true);
        assert.ok(onSight || scenario.social.intelFacts[cell].deduction.routes.length > 0, `${key}: ${cell} has no route`);
    }
});

function profiles(node, path, out) {
    if (Array.isArray(node)) node.forEach((v, i) => profiles(v, `${path}[${i}]`, out));
    else if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node)) {
            const m = typeof v === 'string' && /^Members' portal\. Profile for ([^\n]+)\.\n/.exec(v);
            if (m) out.push({ who: m[1], path: `${path}.${k}`, text: v });
            else profiles(v, `${path}.${k}`, out);
        }
    }
    return out;
}

test('all five profiles carry one line beyond forum name and subscription', () => {
    const first = new Map(profiles(scenario, '', []).filter((p) => p.path.startsWith('.accountProfiles')).map((p) => [p.who, p.text]));
    assert.equal(first.size, 5);
    for (const [who, text] of first) assert.equal(text.split('\n').length, 5, who);
});
