// A machine already taken does not offer Mythos: the panel's button and the room's outline follow the
// Compromised tag. One Compromised with a vulnerability still open keeps the offer and says what is left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');
const { badgeOf } = await imp('minigames/network-view/network-view-map.js');
test.beforeEach(() => forgetAssistantMemory());
test.afterEach(() => window.MinigameFramework?.endMinigame?.(false, null));

const q = (h, s) => h.view().container.querySelector(s);
const HAIL = '[data-panel-host="web"] [data-hail]';
const statusText = (h) => q(h, '[data-panel-host="web"] .nv-hail-status')?.textContent ?? null;
const webRows = (b) => [b.footholds[0], ...b.footholds[0].networks].flatMap(x => x.hosts).filter(r => r.id === 'web');

/** The fixture's machine `web` with three held cards that all match, and `extra` more vulnerabilities. */
function body(extra = 0) {
    const b = loadFixture('techniques');
    b.techniques = {};
    for (let i = 1; i <= 3; i++) b.techniques[`a${i}`] = { name: `Attack ${i}`, summary: '', itemId: `card_${i}` };
    delete b.techniqueHints;
    for (const row of webRows(b)) {
        for (const f of row.findings) { delete f.fits; Object.assign(f, { status: 'confirmed', needs: [] }); }
        for (let i = 0; i < extra; i++) row.findings.push({ ...row.findings[0], id: `${row.findings[0].id}_more${i}` });
    }
    return b;
}
const open = (b) => mount(b, { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0 } });
const recordOnFirst = (b) => { for (const row of webRows(b)) Object.assign(row.findings[0], { workedWith: 'a1', workedGrant: 'record' }); };

test('a record taken and nothing left: Compromised, and no Mythos button', async () => {
    const b = body(0);
    recordOnFirst(b);
    const h = await open(b);
    assert.equal(badgeOf(webRows(b)[0], null, null, h.view().view), 'in');
    assert.equal(q(h, HAIL), null);
    assert.equal(q(h, '[data-panel-host="web"] .nv-hail-meter'), null);
    h.end();
});

test('a record taken and a second vulnerability open: the button stays and says what is left', async () => {
    const b = body(1);
    recordOnFirst(b);
    const h = await open(b);
    assert.ok(q(h, HAIL), 'offered');
    assert.equal(statusText(h), 'Compromised. One vulnerability here is still open.');
    assert.doesNotMatch(statusText(h), /Attack \d/, 'no attack named');
    h.end();
});

test('two still open: the count', async () => {
    const b = body(2);
    recordOnFirst(b);
    const h = await open(b);
    assert.equal(statusText(h), 'Compromised. 2 vulnerabilities here are still open.');
    h.end();
});

test('a session open on it: no Mythos button', async () => {
    const b = body(1);
    for (const row of webRows(b)) row.session = { displayName: 'Sam', via: 'technique', finding: row.findings[0].id };
    const h = await open(b);
    assert.equal(q(h, HAIL), null);
    h.end();
});

test('not Compromised: offered, with no "left" line', async () => {
    const h = await open(body(1));
    assert.ok(q(h, HAIL));
    assert.equal(statusText(h), null);
    h.end();
});
