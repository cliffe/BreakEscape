// The panel's Mythos button asks once with the most a run can cost and the balance, and starts only on a yes.
// window.gameConfirm is faked: each question is recorded and answered by the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { assistantWallet, forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');

let asked = [];
test.beforeEach(() => {
    forgetAssistantMemory();
    asked = [];
    window.gameConfirm = (text, yes, no, options) => new Promise(resolve => asked.push({ text, yes, no, options, resolve }));
});
test.afterEach(() => { delete window.gameConfirm; window.MinigameFramework?.endMinigame?.(false, null); });

const root = (h) => h.view().container;
const q = (h, s) => root(h).querySelector(s);
const HAIL = '[data-panel-host="web"] [data-hail]';
const press = async (h) => { const el = q(h, HAIL); assert.ok(el, 'no Mythos button'); el.click(); await settle(); };
const statusText = (h) => q(h, '[data-panel-host="web"] .nv-hail-status')?.textContent ?? null;
const uses = (h) => h.calls.filter(c => c[0] === 'technique');
/** Every request that scans, checks or attacks (the view's own fetch left out). */
const sent = (h) => h.calls.filter(c => c[0] !== 'network');
const tick = () => new Promise(r => setTimeout(r, 10));
const step = async (h, answer) => { await h.release(answer); await tick(); await settle(); };
const answer = async (i, yes) => { asked[i].resolve(yes); await tick(); await settle(); };
const left = (h) => assistantWallet(h.view().assistant).left();

const WRONG = { success: false, reason: 'wrong_class' };

/** The fixture's machine `web` with `n` held cards that all match. */
function body(n = 3) {
    const b = loadFixture('techniques');
    b.techniques = {};
    for (let i = 1; i <= n; i++) b.techniques[`a${i}`] = { name: `Attack ${i}`, summary: '', itemId: `card_${i}` };
    delete b.techniqueHints;
    const entry = b.footholds[0];
    for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        for (const f of host.findings) { delete f.fits; if (f.hostId === 'web') Object.assign(f, { status: 'confirmed', needs: [] }); }
    }
    return b;
}
const open = (b) => mount(b, { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0 } });

const webRows = (b) => [b.footholds[0], ...b.footholds[0].networks].flatMap(x => x.hosts).filter(r => r.id === 'web');
const QUESTION = 'Use Mythos on Web gateway? Up to 1,200 tokens. You have 12,000.';

test('a press asks one question, with the most the run can cost and the balance; nothing is sent before it', async () => {
    const h = await open(body(3));
    await press(h);
    assert.equal(asked.length, 1);
    assert.deepEqual([asked[0].text, asked[0].yes, asked[0].no], [QUESTION, 'Use Mythos', 'Not now']);
    assert.ok(asked[0].options.armMs > 0, 'a press already under way cannot answer it');
    assert.equal(sent(h).length, 0);
    assert.equal(left(h), 12000);
    assert.equal(statusText(h), null);
    // A second press, by click or by call, while the question is open asks nothing more
    await press(h);
    h.view().hailPress('web');
    await settle();
    assert.equal(asked.length, 1);
    assert.equal(uses(h).length, 0);
    await answer(0, false);
    h.end();
});

test('no: nothing sent, nothing spent, and the next press asks again', async () => {
    const h = await open(body(3));
    await press(h);
    await answer(0, false);
    assert.equal(uses(h).length, 0);
    assert.equal(left(h), 12000);
    assert.equal(statusText(h), null);
    assert.equal(q(h, HAIL).textContent, 'Mythos');
    await press(h);
    assert.equal(asked.length, 2);
    assert.equal(asked[1].text, QUESTION);
    await answer(1, false);
    assert.equal(uses(h).length, 0);
    h.end();
});

test('yes starts exactly one run; Stop then asks nothing', async () => {
    const h = await open(body(3));
    await press(h);
    h.view().hailPress('web');
    await answer(0, true);
    assert.equal(asked.length, 1);
    assert.equal(statusText(h), 'Trying 1 of 3: Attack 1');
    assert.equal(uses(h).length, 1);
    assert.equal(q(h, HAIL).textContent, 'Stop');
    await press(h);
    assert.equal(asked.length, 1, 'Stop asks nothing');
    await step(h, WRONG);
    assert.equal(uses(h).length, 1);
    assert.equal(statusText(h), 'Stopped. Tried 1 attack.');
    h.end();
});

test('a second run asks again from the balance now, and the ceiling is the attacks left', async () => {
    const h = await open(body(3));
    await press(h);
    await answer(0, true);
    for (let i = 0; i < 3; i++) await step(h, WRONG);
    assert.equal(statusText(h), 'Not compromised. Tried 3 attacks.');
    const now = left(h);
    assert.ok(now < 12000);
    await press(h);
    assert.equal(asked.length, 2);
    assert.equal(asked[1].text, `Use Mythos on Web gateway? Up to 1,200 tokens. You have ${now.toLocaleString('en-GB')}.`);
    await answer(1, false);
    assert.equal(left(h), now);
    h.end();
});

test('a machine not yet looked over: the price of each step, and what the player has', async () => {
    const b = body(3);
    for (const r of webRows(b)) r.scanned = false;
    const h = await open(b);
    await press(h);
    assert.equal(asked.length, 1);
    assert.equal(asked[0].text, 'Use Mythos on Web gateway? 400 tokens to look it over, 800 for the first attack, then 200 for each one after. It stops as soon as one works. Trying all 3 of your attacks once comes to 1,600, or more if one fits two vulnerabilities. You have 12,000.');
    await answer(0, false);
    assert.equal(uses(h).length, 0);
    assert.equal(sent(h).length, 0, 'no scan before the yes');
    h.end();
});

test('a machine already taken asks nothing', async () => {
    const b = body(3);
    for (const r of webRows(b)) r.session = { displayName: 'Sam', via: 'technique' };
    const h = await open(b);
    if (q(h, HAIL)) await press(h); else h.view().hailPress('web');
    await settle();
    assert.equal(asked.length, 0);
    assert.equal(uses(h).length, 0);
    h.end();
});

test('a press that cannot spend anything asks nothing', async () => {
    const h = await mount(body(3), { hold: true, params: { assistant: { tokens: 100 }, hailGapMs: 0 } });
    if (q(h, HAIL)) await press(h); else h.view().hailPress('web');
    await settle();
    assert.equal(asked.length, 0);
    assert.equal(uses(h).length, 0);
    assert.equal(left(h), 100);
    h.end();
});

test('several findings, the last attack on the last one works: the run gets in at or under the figure asked', async () => {
    // One run tries every held attack on each finding, so it can pay for the same card twice
    const b = body(3);
    for (const r of webRows(b)) r.findings.push({ ...r.findings[0], id: 'web.web.second', alias: 'f2', summary: 'Summary for f2.' });
    const h = await open(b);
    await press(h);
    assert.equal(asked[0].text, 'Use Mythos on Web gateway? Up to 1,800 tokens. You have 12,000.');
    await answer(0, true);
    for (let i = 0; i < 5; i++) await step(h, WRONG);
    assert.equal(uses(h).length, 6, 'all six pairs tried, none stopped by the cap');
    await step(h, { success: true, grant: 'session', session: { pcId: 'web' }, finding: null });
    assert.ok(12000 - left(h) <= 1800, `spent ${12000 - left(h)}`);
    assert.doesNotMatch(statusText(h) ?? '', /Stopped/);
    h.end();
});
