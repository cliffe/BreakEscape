// Run: node test/js/no-usual-fit.test.mjs
import assert from 'node:assert/strict';
import { attacksFor, noUsualFit } from '../../public/break_escape/js/minigames/network-view/attack-fit.js';

// Two bare database services, alike on screen, with different real weaknesses underneath
const view = { techniques: {
    flaw: { name: 'Flaw', worksOn: { class: 'unpatched' } },
    sniff: { name: 'Sniff', worksOn: { class: 'cleartext' } }
} };
const service = { name: 'db', port: 5432 };
const a = { id: 'a', services: [service] };
const fa = { id: 'fa', service: 'db', class: 'unpatched', fits: ['flaw'] };
const fb = { id: 'fb', service: 'db', class: 'weak_auth' };

assert.deepEqual(attacksFor(view, a, fa), attacksFor(view, a, fb));
assert.deepEqual(attacksFor(view, a, fa), ['flaw', 'sniff']);
assert.equal(noUsualFit(view, a, fa), true);
assert.equal(noUsualFit(view, a, fb), true);
assert.equal(noUsualFit({ techniques: {} }, a, fa), false);
console.log('no-usual-fit: ok');
