// F5: the go-below tide rule on the page. Every case of test/fixtures/doom/rite_tide_cases.json through the page's two
// twins (deduction-strings.js riteTideFull and riteTriggerNow, read by the casebook's Make the call; apply-actions.js
// riteTideFull and resolveRiteTrigger('auto'), read by open_rite). test/models/break_escape/rite_tide_table_test.rb runs
// the same cases through the server's deduction_tide_full?, so the button shows exactly when going below would work.
// Run with: node test/js/rite-tide-table.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const { cases } = JSON.parse(readFileSync(join(here, '../fixtures/doom/rite_tide_cases.json'), 'utf8'));

const strings = await import(dataUrl(read('systems/deduction-strings.js')));
// apply-actions with its static imports stubbed, as eh-pq-finale-engine.test.mjs does
const actionsSrc = read('systems/apply-actions.js')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact(){return{granted:false};} export function readyToastText(){return "";} export function readyToastTitle(){return "";}')}'`);
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const actions = await import(dataUrl(actionsSrc));

function globalsFor(c) {
    const g = { ...c.globals };
    if (c.level !== null) g.doom_level = c.level;
    if (c.riteCrossed) g.doom_threshold_rite = true;
    return g;
}

test('the table has the F5 case and enough others', () => {
    assert.ok(cases.length >= 10);
    assert.ok(cases.some((c) => c.riteAt === null && c.level === c.max && c.full === true), 'full with no rite threshold');
});

test('every case: both page twins decide as the server does', () => {
    for (const c of cases) {
        const g = globalsFor(c);
        assert.equal(strings.riteTideFull(g, c.max), c.full, `${c.name}: deduction-strings riteTideFull`);
        assert.equal(actions.riteTideFull(g, c.max), c.full, `${c.name}: apply-actions riteTideFull`);
        assert.equal(strings.riteTriggerNow(g, c.max), c.trigger, `${c.name}: riteTriggerNow`);
        assert.equal(actions.resolveRiteTrigger('auto', g, c.max), c.trigger, `${c.name}: resolveRiteTrigger auto`);
    }
});

test('globals as the sync can hand them: a string level and a string rite flag', () => {
    assert.equal(strings.riteTideFull({ doom_level: '100' }, 100), true);
    assert.equal(strings.riteTideFull({ doom_threshold_rite: 'true' }, null), true);
    assert.equal(strings.riteTideFull({ doom_level: '' }, 0), false, 'an empty level is no level');
    assert.equal(actions.riteTideFull({ doom_level: '' }, 0), false);
    assert.equal(strings.riteTideFull(null, 100), false);
});
