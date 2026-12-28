// A closed bag stays closed on every layout: no rule that sets the panel's display may outrank [hidden] (live play 5).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../../public/break_escape/css/inventory-bag.css', import.meta.url), 'utf8');
const rule = css.match(/#bag-panel-shade\[hidden\],\s*#bag-panel\[hidden\]\s*\{([^}]*)\}/);
assert.ok(rule, 'the closed rule is there');
assert.match(rule[1], /display:\s*none\s*!important/);
for (const [, sel, body] of css.matchAll(/([^{}]*#bag-panel[^{}]*)\{([^{}]*)\}/g)) {
    if (!sel.includes('[hidden]')) assert.doesNotMatch(body, /display:[^;]*!important/, sel.trim());
}
console.log('ok - a closed bag is hidden on every layout');
