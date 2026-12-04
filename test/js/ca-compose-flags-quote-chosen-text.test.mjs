// X3: the composer's Red flags panel must only quote or describe wording the learner chose.
// Every CA (and test_ca) scenario's template options are composed in every from/greeting/
// pretext/ask combination, and each quoted fragment in a failed factor's red flag must appear
// in the composed text. ca06 once cited "today, or you'll be clamped" against a calm ask.
// Run with: node --test test/js/ca-compose-flags-quote-chosen-text.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const dir = mkdtempSync(join(tmpdir(), 'ca-compose-flags-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
mkdirSync(join(dir, 'systems'), { recursive: true });
writeFileSync(join(dir, 'systems/phish-rules.js'), readFileSync(join(root, 'public/break_escape/js/systems/phish-rules.js'), 'utf8'));
const { evaluateMessage } = await import(pathToFileURL(join(dir, 'systems/phish-rules.js')));

const PARTS = ['from', 'greeting', 'pretext', 'ask'];
const QUOTE = /(?:^|[\s(])['‘“"]((?:[^'’”"]|(?<=\w)['’](?=\w)){4,}?)['’”"](?=$|[\s.,;:!?)])/g;
const norm = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const quotesOf = (s) => [...s.matchAll(QUOTE)].map((m) => m[1]);

function composeCases(social) {
    const tpls = social.templates || {};
    const by = {};
    for (const [id, t] of Object.entries(tpls)) (by[t.part] = by[t.part] || []).push(id);
    const lists = PARTS.map((p) => by[p] || [null]);
    const out = [];
    const rec = (i, choice) => {
        if (i === PARTS.length) { out.push(choice); return; }
        for (const id of lists[i]) rec(i + 1, id ? { ...choice, [PARTS[i]]: id } : choice);
    };
    rec(0, {});
    return out;
}

let scenarios = 0;
let combos = 0;
for (const d of readdirSync(join(root, 'scenarios'))) {
    if (!/^(ca|test_ca)/.test(d)) continue;
    let sc;
    try { sc = JSON.parse(readFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), 'utf8')); } catch { continue; }
    const social = sc.social || {};
    if (!social.templates || !Object.keys(social.templates).length) continue;
    scenarios += 1;
    test(`${d}: red flags quote only the chosen wording`, () => {
        const ctx = { accounts: (social.mailClient || {}).accounts, people: social.people, templates: social.templates, payloadKit: social.payloadKit };
        const bad = [];
        for (const target of social.phishTargets || []) {
            for (const choice of composeCases(social)) {
                combos += 1;
                const message = { fromAccount: ((ctx.accounts || [{}])[0] || {}).id, to: 'x', targetId: target.id, subject: null,
                    headerFrom: { account: true }, templates: { ...choice }, slots: {}, attachment: null, link: null };
                const text = norm(PARTS.map((p) => (choice[p] ? social.templates[choice[p]].text : '')).join(' '));
                const result = evaluateMessage(target, message, ctx);
                for (const f of result.factors) {
                    if (f.pass) continue;
                    // redFlag shows in the panel; reply/line (the factor's fail text) feed the flip and debrief.
                    // The flip and debrief read the authored factorStrings directly (not the evaluated flag),
                    // so those strings must also hold for every combination in which the factor fails.
                    const fs = (target.factorStrings || {})[f.id] || {};
                    const st = fs[f.state] && typeof fs[f.state] === 'object' ? fs[f.state] : {};
                    for (const [field, str] of [['redFlag', f.redFlag], ['fail', f.reply], ['line', f.line],
                        ['authored redFlag', fs.redFlag], ['authored fail', fs.fail], ['authored state redFlag', st.redFlag], ['authored state fail', st.fail]]) {
                        if (!str) continue;
                        for (const q of quotesOf(str)) {
                            if (!text.includes(norm(q))) bad.push(`${target.id} ${JSON.stringify(choice)}: "${q}" not in composed text (${f.id}.${field})`);
                        }
                    }
                }
            }
        }
        assert.deepEqual([...new Set(bad)], [], 'a red flag quotes wording the learner did not choose');
    });
}

test('the walk covered the CA scenarios with compose options', () => {
    assert.ok(scenarios >= 8, `scenarios walked: ${scenarios}`);
    assert.ok(combos > 40, `combinations walked: ${combos}`);
});

test('urgencyFlag: the highest-urgency chosen template speaks, calm pairings stay silent', () => {
    const social = JSON.parse(readFileSync(join(root, 'scenarios/ca06_texts_and_qr/scenario.json.erb'), 'utf8')).social;
    const ctx = { accounts: social.mailClient.accounts, people: social.people, templates: social.templates, payloadKit: social.payloadKit };
    const target = social.phishTargets[0];
    const flag = (pretext, ask) => evaluateMessage(target, { fromAccount: ctx.accounts[0].id, to: 'x', targetId: target.id, subject: null,
        headerFrom: { account: true }, templates: { from: 'from_named', greeting: 'greet_generic', pretext, ask }, slots: {}, attachment: null, link: null }, ctx)
        .factors.find((f) => f.id === 'urgencyCalibrated');
    const calmAsk = flag('pretext_qr_permit', 'ask_scan_calm');
    assert.equal(calmAsk.pass, false);
    assert.ok(!/clamp/i.test(calmAsk.redFlag), calmAsk.redFlag);
    assert.match(calmAsk.redFlag, /Quick one before Friday/);
    const pushyAsk = flag('pretext_qr_permit_calm', 'ask_scan');
    assert.match(pushyAsk.redFlag, /clamped on Monday/);
    assert.equal(flag('pretext_qr_permit_calm', 'ask_scan_calm').pass, true);
});
