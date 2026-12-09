// m03 opening: the invoice lines read differently when the player pulled the invoice in m02.
// Run with: node test/js/m03-zds-carryover.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const P = join(root, 'scenarios/m03_ghost_in_the_machine');
const JSON_TEXT = readFileSync(join(P, 'ink/m03_opening_briefing.json'), 'utf8').replace(/^﻿/, '');

function play(flag, pickText) {
    const s = new inkjs.Story(JSON_TEXT);
    s.allowExternalFunctionFallbacks = true;
    try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) { /* bound */ }
    assert.ok(s.variablesState.GlobalVariableExistsWithName('m02_lore_zds_invoice_found'));
    s.variablesState['m02_lore_zds_invoice_found'] = flag;
    const lines = [];
    for (let g = 0; g < 100; g++) {
        while (s.canContinue) lines.push(s.Continue().trim());
        if (!s.currentChoices.length) break;
        const i = s.currentChoices.findIndex(c => c.text.includes(pickText));
        s.ChooseChoiceIndex(i >= 0 ? i : 0);
        if (i >= 0 && lines.length > 2 && g > 0 && pickText) { while (s.canContinue) lines.push(s.Continue().trim()); break; }
    }
    return lines.join('\n');
}

test(':119 line', () => {
    const t = play(true, 'Did Zero Day sell Ghost the way in?');
    assert.match(t, /It's on the invoice you pulled at St\. Catherine's, with Zero Day's name on the sale\./);
    const f = play(false, 'Did Zero Day sell Ghost the way in?');
    assert.match(f, /They did\. We found the invoice at St\. Catherine's, with Zero Day's name on the sale\./);
    assert.ok(!/invoice you pulled/.test(f));
});

test(':125 line', () => {
    const t = play(true, 'The exploit at St. Catherine');
    assert.match(t, /you're the one who found the invoice\./);
    const f = play(false, 'The exploit at St. Catherine');
    assert.match(f, /Zero Day sold it to Ghost, and we have the invoice\./);
    assert.ok(!/the one who found the invoice/.test(f));
});

test('scenario imports the flag with the default name', () => {
    const erb = readFileSync(join(P, 'scenario.json.erb'), 'utf8');
    assert.match(erb, /"from": "m02_ransomed_trust", "var": "lore_zds_invoice_found",\s+"default": false/);
    assert.ok(!/lore_zds_invoice_found",[^}]*"as"/.test(erb));
});
