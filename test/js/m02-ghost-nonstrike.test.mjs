// m02 S5: Ghost's non-strike lines. The keys text waits for first contact (and the keys line folds into
// `start`), the refused-then-paid reaction, the Bed 2 name in ransom_refused_response, the stale-bark guards.
// Run with: node --test test/js/m02-ghost-nonstrike.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const ghostSrc = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_phone_ghost.json'), 'utf8').replace(/^﻿/, '');
const sc = readFileSync(join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'), 'utf8');

function open(knot, vars = {}) {
    const s = new inkjs.Story(ghostSrc);
    s.BindExternalFunction('player_name', () => 'Agent', false);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    let text = '';
    const tags = [];
    while (s.canContinue) { text += s.Continue(); tags.push(...s.currentTags); }
    return { s, text, tags };
}

// The mapping objects in the Ghost list that carry a given message fragment.
function mappingWith(fragment) {
    const i = sc.indexOf(fragment);
    assert.ok(i > 0, `no mapping with ${fragment}`);
    const start = sc.lastIndexOf('{\n              "eventPattern"', i);
    const end = sc.indexOf('\n            }', i);
    return sc.slice(start, end);
}

test('Ghost keys text: no longer waits for first contact; it records that it was sent', () => {
    const m = mappingWith('You found the offline keys.');
    const cond = /"condition": "([^"]+)"/.exec(m)[1];
    const f = (value, globalVars) => new Function('value', 'globalVars', `return (${cond});`)(value, globalVars);
    assert.equal(f(true, { ghost_contacted_player: false }), true, 'keys found before the device: sent');
    assert.equal(f(true, {}), true);
    assert.equal(f(false, {}), false);
    assert.match(m, /"setGlobal": \{ "ghost_keys_text_sent": true \}/);
    assert.match(m, /"onceOnly": true/);
});

test('Ghost start: the keys line shows at first contact only when the keys were already found', () => {
    const had = open('start', { offline_keys_recovered: true });
    assert.match(had.text, /You've already been in the ward store/);
    assert.match(had.text, /Eight hours to the wards/);
    assert.match(had.text, /thirty minutes/);
    const none = open('start', { offline_keys_recovered: false });
    assert.doesNotMatch(none.text, /ward store/);
    assert.match(none.text, /That drill ran on a security override\./);
    assert.doesNotMatch(none.text, /sit with the word/);
    assert.ok(had.tags.includes('set_global:ghost_contacted_player:true'));
});

test('Ghost: refused then paid says so; plain pay does not', () => {
    const both = open('ransom_paid_response', { ghost_deal_refused: true, paid_ransom: true });
    assert.match(both.text, /You said no\. Then you paid\./);
    const plain = open('ransom_paid_response', { ghost_deal_refused: false, paid_ransom: true });
    assert.doesNotMatch(plain.text, /You said no/);
    assert.match(plain.text, /^Paid\./m);
    const dealPaid = open('ransom_paid_response', { ghost_deal_accepted: true, paid_ransom: true });
    assert.doesNotMatch(dealPaid.text, /You said yes to my keys, then paid me anyway/);
    assert.match(dealPaid.text, /^Paid\./m);
});

test('Ghost refused response: names Mrs Hargreaves only when her death is settled', () => {
    const settled = open('ransom_refused_response', { bed2_arrest_known_at_decision: true, bed2_warning_seen: true, ward_recovering: false });
    assert.match(settled.text, /Mrs Hargreaves/);
    assert.doesNotMatch(settled.text, /You knew before you chose/, 'the route text (m14) carries it now');
    for (const v of [
        {}, // the globals stay false until the strike slices set them
        { bed2_arrest_known_at_decision: true, bed2_warning_seen: false },
        { bed2_arrest_known_at_decision: false, bed2_warning_seen: true },
        { bed2_arrest_known_at_decision: true, bed2_warning_seen: true, ward_recovering: true },
    ]) assert.doesNotMatch(open('ransom_refused_response', v).text, /Hargreaves/, JSON.stringify(v));
});

test('Ghost: no stage directions left in spoken lines, delivery tags kept, wording changes', () => {
    assert.doesNotMatch(ghostSrc, /\*[a-z][^"*]{3,40}\*/);
    const r = open('ghost_final_statement');
    // the final-statement choices carry the lines; pick the second
    r.s.ChooseChoiceIndex(1);
    let text = ''; const tags = [];
    while (r.s.canContinue) { text += r.s.Continue(); tags.push(...r.s.currentTags); }
    assert.match(text, /There are others like me, and none of them will ring you first\./);
    assert.ok(tags.some((t) => t.includes('delivery: almost warm')), JSON.stringify(tags));
    const offer = open('on_console_again', {});
    assert.ok(offer.s.currentChoices.some((c) => c.text.includes("I'll take your keys, and the evidence goes public.")));
});

test('Ghost flag barks: reworded, dropped once the scene was heard, VARs set by the knots', () => {
    const p = mappingWith("You're in my backup server.");
    assert.doesNotMatch(p, /Answer me\./, 'S5-22: the demand is cut');
    assert.match(p, /"skipIfGlobal": "ghost_proftpd_scene_seen"/);
    assert.doesNotMatch(p, /ghost_contacted_player/, 'proftpd bark no longer waits for first contact (M1)');
    const b = mappingWith('Your field kit dropped for a second');
    assert.match(b, /That was me\./);
    assert.doesNotMatch(b, /Answer me\./, 'S5-22: the demand is cut');
    assert.match(b, /"skipIfGlobal": "ghost_backup_scene_seen"/);
    assert.doesNotMatch(b, /ghost_contacted_player/, 'database bark no longer waits for first contact (M1)');
    // in place: the count of eventMappings on the Ghost list is unchanged (no new mapping), and the bark is not in the other submit mappings
    assert.ok(!/ghost_contacted_player/.test(mappingWith('"setGlobal": { "flag_proftpd_submitted": true }')));
    assert.ok(open('on_proftpd_exploited').tags.includes('set_global:ghost_proftpd_scene_seen:true'));
    assert.ok(open('on_backup_located').tags.includes('set_global:ghost_backup_scene_seen:true'));
    assert.match(sc, /"ghost_proftpd_scene_seen": false/);
    assert.match(sc, /"ghost_backup_scene_seen": false/);
});
